-- =============================================================================
-- Semear — 7/7: auditoria, regras de integridade do boletim e trancamento (RLS)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Auditoria encadeada: cada evento guarda o hash do anterior (ADR-0009).
-- Se alguém apagar ou mudar um evento por fora, a corrente quebra e a verificação acusa.
-- -----------------------------------------------------------------------------
create table auditoria.eventos (
  id              bigint generated always as identity primary key,
  ocorrido_em     timestamptz not null default now(),
  ator_id         uuid,
  ator_papel      text check (ator_papel in ('gestor', 'coordenador', 'professor', 'responsavel', 'sistema')),
  acao            text not null check (acao ~ '^[a-z_]+\.[a-z_]+$'),
  recurso_tipo    text not null check (length(recurso_tipo) between 2 and 60),
  recurso_id      uuid,
  resumo          text not null check (length(resumo) between 1 and 300),
  detalhes        jsonb not null default '{}' check (jsonb_typeof(detalhes) = 'object'),
  hash_anterior   text,
  hash            text not null default ''
);
comment on table  auditoria.eventos is 'Quem fez o quê, quando e em qual registro. Base do "histórico de alterações" das telas. Nunca muda.';
comment on column auditoria.eventos.acao    is 'Ex.: boletim.publicar, chamada.corrigir, saude.consultar.';
comment on column auditoria.eventos.resumo  is 'Frase curta para as telas. Proibido conter dado sensível (saúde, endereço, documento).';
comment on column auditoria.eventos.hash    is 'SHA-256 deste evento somado ao hash do evento anterior.';
create index eventos_por_recurso on auditoria.eventos (recurso_tipo, recurso_id, ocorrido_em desc);
create index eventos_por_data on auditoria.eventos (ocorrido_em desc);

create or replace function privado.encadear_evento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Um evento por vez, para a corrente não bifurcar.
  perform pg_advisory_xact_lock(hashtextextended('semear.auditoria.eventos', 0));
  select e.hash into new.hash_anterior
    from auditoria.eventos e
   order by e.id desc
   limit 1;
  new.hash := encode(extensions.digest(
    concat_ws('|', coalesce(new.hash_anterior, ''), new.ocorrido_em, new.ator_id, new.ator_papel,
              new.acao, new.recurso_tipo, new.recurso_id, new.resumo, new.detalhes::text),
    'sha256'), 'hex');
  return new;
end $$;
create trigger encadear before insert on auditoria.eventos for each row execute function privado.encadear_evento();
create trigger imutavel before update or delete on auditoria.eventos for each row execute function privado.impedir_alteracao();

create table auditoria.acessos_sensiveis (
  id              bigint generated always as identity primary key,
  acessado_em     timestamptz not null default now(),
  usuario_id      uuid not null,
  tabela          text not null check (tabela in ('saude_alunos', 'enderecos', 'documentos_pessoais', 'contatos_responsaveis', 'restricoes_judiciais', 'autorizados_a_buscar')),
  registro_id     uuid not null,
  finalidade      text not null check (length(finalidade) between 3 and 120)
);
comment on table auditoria.acessos_sensiveis is 'Cada vez que alguém abre um dado sensível decifrado: quem, quando, qual registro e para quê. Nunca muda.';
create trigger imutavel before update or delete on auditoria.acessos_sensiveis for each row execute function privado.impedir_alteracao();

-- -----------------------------------------------------------------------------
-- Integridade do boletim
-- 1) Conteúdo só muda enquanto o boletim está em rascunho, em elaboração ou devolvido.
-- 2) Atividades com pontos só no Fundamental; indicadores só na Educação Infantil.
-- -----------------------------------------------------------------------------
create or replace function privado.etapa_do_boletim(boletim_alvo uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select e.tipo
    from boletim.boletins b
    join pessoas.matriculas m on m.id = b.matricula_id
    join escola.turmas t on t.id = m.turma_id
    join escola.etapas e on e.id = t.etapa_id
   where b.id = boletim_alvo
$$;

create or replace function privado.exigir_boletim_editavel()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  alvo uuid := case when tg_op = 'DELETE' then old.boletim_id else new.boletim_id end;
  situacao_atual text;
  etapa text;
begin
  select b.situacao into situacao_atual from boletim.boletins b where b.id = alvo;
  if situacao_atual not in ('rascunho', 'em_elaboracao', 'devolvido') then
    raise exception 'Boletim % está "%" e não pode ser editado', alvo, situacao_atual using errcode = '42501';
  end if;
  if tg_op <> 'DELETE' then
    etapa := privado.etapa_do_boletim(alvo);
    if tg_argv[0] = 'fundamental' and etapa = 'infantil' then
      raise exception 'Educação Infantil não tem atividades com pontos nem pareceres por componente' using errcode = '23514';
    elsif tg_argv[0] = 'infantil' and etapa <> 'infantil' then
      raise exception 'Indicadores por campo de experiência são só da Educação Infantil' using errcode = '23514';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger editavel before insert or update or delete on boletim.atividades
  for each row execute function privado.exigir_boletim_editavel('fundamental');
create trigger editavel before insert or update or delete on boletim.pareceres_componentes
  for each row execute function privado.exigir_boletim_editavel('fundamental');
create trigger editavel before insert or update or delete on boletim.registros_infantil
  for each row execute function privado.exigir_boletim_editavel('infantil');

create or replace function privado.proteger_parecer_geral()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.parecer_geral is distinct from old.parecer_geral and old.situacao not in ('rascunho', 'em_elaboracao', 'devolvido') then
    raise exception 'Parecer só pode mudar enquanto o boletim está em elaboração' using errcode = '42501';
  end if;
  if new.aluno_id <> old.aluno_id or new.periodo_id <> old.periodo_id or new.matricula_id <> old.matricula_id then
    raise exception 'Aluno, matrícula e trimestre de um boletim não mudam' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger proteger before update on boletim.boletins for each row execute function privado.proteger_parecer_geral();

-- Chamada concluída: mudança de marcação só como correção registrada.
create or replace function privado.registrar_correcao_chamada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  concluida boolean;
begin
  select c.situacao = 'concluida' into concluida from frequencia.chamadas c where c.id = new.chamada_id;
  if concluida and (new.marcacao, new.motivo_justificativa) is distinct from (old.marcacao, old.motivo_justificativa) then
    if privado.usuario_atual() is null then
      raise exception 'Correção de chamada concluída exige um usuário identificado' using errcode = '42501';
    end if;
    insert into frequencia.correcoes (chamada_id, aluno_id, marcacao_anterior, motivo_anterior, marcacao_nova, motivo_novo, corrigido_por)
    values (new.chamada_id, new.aluno_id, old.marcacao, old.motivo_justificativa, new.marcacao, new.motivo_justificativa, privado.usuario_atual());
  end if;
  return new;
end $$;
create trigger correcao after update on frequencia.marcacoes for each row execute function privado.registrar_correcao_chamada();

-- -----------------------------------------------------------------------------
-- Trancamento: RLS ligado em todas as tabelas, sem nenhuma política, e sem permissão
-- de tabela para anon/authenticated. Resultado: nenhum usuário lê ou grava nada diretamente.
-- O acesso virá só pelas funções do esquema "api" (etapa de logins e permissões), que
-- verificam papel e turma antes de cada leitura ou gravação.
-- Não usamos FORCE: as funções da api pertencem ao dono das tabelas e precisam ler por ele;
-- quem bloqueia o acesso direto é a falta de permissão + RLS para os papéis do Supabase.
-- -----------------------------------------------------------------------------
do $$
declare
  t record;
  r text;
begin
  for t in
    select n.nspname as esquema, c.relname as tabela
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where c.relkind = 'r'
       and n.nspname in ('escola', 'pessoas', 'sensivel', 'frequencia', 'boletim', 'auditoria')
  loop
    execute format('alter table %I.%I enable row level security', t.esquema, t.tabela);
    execute format('revoke all on table %I.%I from public', t.esquema, t.tabela);
    foreach r in array array['anon', 'authenticated'] loop
      if exists (select 1 from pg_roles where rolname = r) then
        execute format('revoke all on table %I.%I from %I', t.esquema, t.tabela, r);
      end if;
    end loop;
  end loop;
end $$;

revoke execute on all functions in schema privado from public;
do $$
declare
  r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke execute on all functions in schema privado from %I', r);
      execute format('revoke all on all sequences in schema auditoria from %I', r);
    end if;
  end loop;
end $$;
