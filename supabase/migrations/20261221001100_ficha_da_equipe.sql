-- =============================================================================
-- Semear — 11: ficha da equipe (professores e colaboradores)
-- Vale também para quem não entra no sistema (secretaria, portaria, cozinha, limpeza).
-- Celular, e-mail e CPF ficam criptografados (privado.cifrar); "_indice" serve só para
-- achar duplicados sem decifrar. Acesso só pelas funções do esquema "api".
-- =============================================================================

create table pessoas.equipe (
  id              uuid primary key default gen_random_uuid(),
  nome_completo   text not null check (length(nome_completo) between 3 and 160),
  funcao          text not null check (funcao in ('professor', 'coordenador', 'gestor', 'secretaria', 'apoio', 'portaria', 'cozinha', 'limpeza', 'outro')),
  celular_cifrado bytea,
  email_cifrado   bytea,
  email_indice    text check (email_indice ~ '^[0-9a-f]{64}$'),
  cpf_cifrado     bytea,
  cpf_indice      text check (cpf_indice ~ '^[0-9a-f]{64}$'),
  admitido_em     date check (admitido_em <= current_date),
  desligado_em    date,
  usuario_id      uuid unique references pessoas.usuarios (id),
  convite_id      uuid references pessoas.convites (id),
  criado_em       timestamptz not null default now(),
  criado_por      uuid references pessoas.usuarios (id),
  atualizado_em   timestamptz not null default now(),
  atualizado_por  uuid references pessoas.usuarios (id),
  versao_linha    integer not null default 1,
  check ((email_cifrado is null) = (email_indice is null)),
  check ((cpf_cifrado is null) = (cpf_indice is null)),
  check (desligado_em is null or admitido_em is null or desligado_em >= admitido_em),
  -- Só professor, coordenação e gestão entram no sistema; para eles o e-mail é obrigatório.
  check ((usuario_id is null and convite_id is null) or (funcao in ('professor', 'coordenador', 'gestor') and email_indice is not null))
);
comment on table  pessoas.equipe is 'Ficha básica de cada pessoa que trabalha na escola, com ou sem acesso ao sistema.';
comment on column pessoas.equipe.funcao        is 'Função na escola. Só professor, coordenador e gestor podem receber convite para entrar.';
comment on column pessoas.equipe.celular_cifrado is 'Celular com DDD, criptografado.';
comment on column pessoas.equipe.email_cifrado is 'E-mail de trabalho, criptografado. É para ele que vai o convite.';
comment on column pessoas.equipe.cpf_cifrado   is 'CPF, criptografado. Finalidade e retenção: a validar com o jurídico da escola.';
comment on column pessoas.equipe.desligado_em  is 'Saída da escola. Preenchida, encerra o acesso ao sistema.';
comment on column pessoas.equipe.usuario_id    is 'Conta de login, depois que o convite é aceito.';

-- Um e-mail e um CPF por pessoa ativa na equipe.
create unique index equipe_email_unico on pessoas.equipe (email_indice) where desligado_em is null;
create unique index equipe_cpf_unico   on pessoas.equipe (cpf_indice)   where desligado_em is null;

-- Turmas da ficha: reaproveita pessoas.turmas_do_profissional depois que a conta existe;
-- antes disso, a turma escolhida fica aqui para o convite.
create table pessoas.equipe_turmas (
  equipe_id uuid not null references pessoas.equipe (id) on delete cascade,
  turma_id  uuid not null references escola.turmas (id),
  primary key (equipe_id, turma_id)
);
comment on table pessoas.equipe_turmas is 'Turmas que a pessoa atende (professor e coordenação), escolhidas na ficha.';

-- Fechado por padrão: ninguém lê ou grava direto; só as funções da "api".
alter table pessoas.equipe        enable row level security;
alter table pessoas.equipe_turmas enable row level security;
revoke all on table pessoas.equipe, pessoas.equipe_turmas from public, anon, authenticated;
