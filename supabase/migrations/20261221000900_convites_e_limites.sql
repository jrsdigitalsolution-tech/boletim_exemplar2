-- =============================================================================
-- Semear — 9: só entra quem a escola convidou; limite de tentativas e de uso
-- =============================================================================

-- E-mail tem normalização própria (só minúsculas e sem espaços nas pontas): pontos e
-- traços fazem parte do endereço e não podem ser removidos como no CPF.
create or replace function privado.indice_email(email text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when email is null then null
              else encode(extensions.hmac(lower(btrim(email)), privado.chave('semear_chave_indice_cego'), 'sha256'), 'hex') end
$$;
comment on function privado.indice_email(text) is 'Impressão digital de um e-mail, para achar o convite sem guardar o e-mail aberto.';
revoke execute on function privado.indice_email(text) from public;

-- -----------------------------------------------------------------------------
-- Convites: a gestão cadastra o e-mail antes. Sem convite válido, a conta não é criada,
-- nem por Google nem por e-mail e senha.
-- -----------------------------------------------------------------------------
create table pessoas.convites (
  id              uuid primary key default gen_random_uuid(),
  email_cifrado   bytea not null,
  email_indice    text not null check (email_indice ~ '^[0-9a-f]{64}$'),
  nome_completo   text not null check (length(nome_completo) between 3 and 160),
  papel           text not null check (papel in ('gestor', 'coordenador', 'professor', 'responsavel')),
  responsavel_id  uuid references pessoas.responsaveis (id),
  criado_por      uuid not null references pessoas.usuarios (id),
  criado_em       timestamptz not null default now(),
  expira_em       timestamptz not null default now() + interval '14 days',
  aceito_em       timestamptz,
  usuario_id      uuid references pessoas.usuarios (id),
  revogado_em     timestamptz,
  check ((papel = 'responsavel') = (responsavel_id is not null)),
  check (expira_em > criado_em)
);
comment on table  pessoas.convites is 'Autorização prévia da escola para alguém criar conta. E-mail criptografado; o convite vale 14 dias e é usado uma vez.';
comment on column pessoas.convites.responsavel_id is 'Para famílias: qual cadastro de responsável esta conta vai assumir.';
create unique index convites_um_pendente_por_email on pessoas.convites (email_indice) where aceito_em is null and revogado_em is null;
alter table pessoas.convites enable row level security;
revoke all on table pessoas.convites from public;

-- Convite válido para este e-mail (pendente, não revogado, dentro do prazo).
create or replace function privado.convite_valido(email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.id from pessoas.convites c
   where c.email_indice = privado.indice_email(email)
     and c.aceito_em is null and c.revogado_em is null and c.expira_em > now()
   limit 1
$$;
revoke execute on function privado.convite_valido(text) from public;

-- Gancho "Before User Created" do Supabase Auth: recusa com mensagem clara quem não foi
-- convidado. O proprietário liga em Authentication -> Hooks (ver guia, §8).
create or replace function privado.gancho_antes_de_criar_usuario(evento jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if privado.convite_valido(evento -> 'user' ->> 'email') is null then
    return jsonb_build_object('error', jsonb_build_object(
      'http_code', 403,
      'message', 'Este e-mail não foi autorizado pela escola. Procure a secretaria.'));
  end if;
  return '{}'::jsonb;
end $$;
comment on function privado.gancho_antes_de_criar_usuario(jsonb) is 'Gancho do Supabase Auth: só cria conta com convite válido.';

-- Segunda trava, que vale mesmo se o gancho estiver desligado: ao nascer a conta no
-- Supabase Auth, o banco exige o convite, cria o usuário com o papel e marca o convite.
create or replace function privado.ao_criar_conta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  conv pessoas.convites;
begin
  select * into conv from pessoas.convites c where c.id = privado.convite_valido(new.email) for update;
  if conv.id is null then
    raise exception 'Conta sem convite da escola' using errcode = '42501';
  end if;
  insert into pessoas.usuarios (id, nome_exibicao) values (new.id, conv.nome_completo);
  insert into pessoas.vinculos (usuario_id, papel, criado_por) values (new.id, conv.papel, conv.criado_por);
  if conv.responsavel_id is not null then
    update pessoas.responsaveis set usuario_id = new.id where id = conv.responsavel_id;
  end if;
  update pessoas.convites set aceito_em = now(), usuario_id = new.id where id = conv.id;
  insert into auditoria.eventos (ator_id, ator_papel, acao, recurso_tipo, recurso_id, resumo)
  values (new.id, conv.papel, 'conta.criar', 'usuario', new.id, 'Conta criada a partir de convite');
  return new;
end $$;
create trigger semear_exigir_convite after insert on auth.users for each row execute function privado.ao_criar_conta();

-- -----------------------------------------------------------------------------
-- Senha errada: 5 erros em 15 minutos bloqueiam a conta por 15 minutos.
-- Gancho "Password Verification Attempt" do Supabase Auth (ver guia, §8: depende do plano).
-- Os limites nativos do Supabase Auth por IP e o CAPTCHA valem sempre, com ou sem o gancho.
-- -----------------------------------------------------------------------------
create table auditoria.tentativas_de_senha (
  id          bigint generated always as identity primary key,
  usuario_id  uuid not null,
  valida      boolean not null,
  tentada_em  timestamptz not null default now()
);
comment on table auditoria.tentativas_de_senha is 'Tentativas de senha por conta, para bloquear adivinhação. Guardadas por 30 dias (a validar).';
create index tentativas_recentes on auditoria.tentativas_de_senha (usuario_id, tentada_em desc);
alter table auditoria.tentativas_de_senha enable row level security;
revoke all on table auditoria.tentativas_de_senha from public;

create or replace function privado.gancho_tentativa_de_senha(evento jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  conta uuid := (evento ->> 'user_id')::uuid;
  erros integer;
begin
  select count(*) into erros from auditoria.tentativas_de_senha t
   where t.usuario_id = conta and not t.valida and t.tentada_em > now() - interval '15 minutes';
  delete from auditoria.tentativas_de_senha t where t.usuario_id = conta and t.tentada_em < now() - interval '30 days';
  insert into auditoria.tentativas_de_senha (usuario_id, valida) values (conta, (evento ->> 'valid')::boolean);
  if erros >= 5 then
    return jsonb_build_object('decision', 'reject',
      'message', 'Muitas tentativas. Por segurança, a conta ficou bloqueada por 15 minutos.',
      'should_logout_user', false);
  end if;
  return jsonb_build_object('decision', 'continue');
end $$;
comment on function privado.gancho_tentativa_de_senha(jsonb) is 'Gancho do Supabase Auth: bloqueia por 15 minutos após 5 senhas erradas.';

-- -----------------------------------------------------------------------------
-- Limite de uso por pessoa e por ação (ex.: 60 salvamentos por minuto). As funções da
-- api chamam privado.limitar() antes de trabalhar; passou do limite, recebe erro 429.
-- -----------------------------------------------------------------------------
create table privado.uso_por_janela (
  usuario_id  uuid not null,
  acao        text not null,
  janela      timestamptz not null,
  contagem    integer not null default 1,
  primary key (usuario_id, acao, janela)
);
comment on table privado.uso_por_janela is 'Contador de uso por pessoa, ação e minuto. Apagado depois de 1 dia.';
alter table privado.uso_por_janela enable row level security;
revoke all on table privado.uso_por_janela from public;

create or replace function privado.limitar(acao text, maximo integer, janela interval default interval '1 minute')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  inicio timestamptz := to_timestamp(floor(extract(epoch from now()) / extract(epoch from janela)) * extract(epoch from janela));
  total integer;
begin
  if auth.uid() is null then
    raise exception 'Entre na sua conta para continuar' using errcode = '28000';
  end if;
  delete from privado.uso_por_janela d where d.usuario_id = auth.uid() and d.janela < now() - interval '1 day';
  insert into privado.uso_por_janela as u (usuario_id, acao, janela) values (auth.uid(), acao, inicio)
  on conflict (usuario_id, acao, janela) do update set contagem = u.contagem + 1
  returning u.contagem into total;
  if total > maximo then
    raise exception 'Muitas solicitações seguidas. Aguarde um instante e tente de novo.'
      using errcode = 'PT429', hint = 'limite_de_uso'; -- PT429: a API responde HTTP 429
  end if;
end $$;
comment on function privado.limitar(text, integer, interval) is 'Conta o uso da pessoa nesta ação e recusa acima do máximo da janela.';

-- Ganchos rodam como "supabase_auth_admin": só ele chama estas funções; ninguém mais.
revoke execute on function privado.gancho_antes_de_criar_usuario(jsonb), privado.gancho_tentativa_de_senha(jsonb),
  privado.ao_criar_conta(), privado.limitar(text, integer, interval) from public;
do $$
declare
  r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke execute on function privado.gancho_antes_de_criar_usuario(jsonb), privado.gancho_tentativa_de_senha(jsonb), privado.indice_email(text), privado.convite_valido(text) from %I', r);
    end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    grant usage on schema privado to supabase_auth_admin;
    grant execute on function privado.gancho_antes_de_criar_usuario(jsonb), privado.gancho_tentativa_de_senha(jsonb) to supabase_auth_admin;
  end if;
end $$;
