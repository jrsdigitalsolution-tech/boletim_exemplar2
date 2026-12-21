-- =============================================================================
-- Semear — 5/7: chamada diária (ADR-0012)
-- Justificativa só por categoria, sem texto livre (evita registrar saúde por escrito).
-- O atestado em si não é guardado na plataforma.
-- =============================================================================

create table frequencia.chamadas (
  id             uuid primary key default gen_random_uuid(),
  turma_id       uuid not null,
  periodo_id     uuid not null,
  data           date not null check (extract(isodow from data) between 1 and 5),
  situacao       text not null default 'nao_iniciada' check (situacao in ('nao_iniciada', 'em_andamento', 'concluida')),
  concluida_em   timestamptz,
  concluida_por  uuid references pessoas.usuarios (id),
  criado_em      timestamptz not null default now(),
  criado_por     uuid,
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid,
  versao_linha   integer not null default 1,
  unique (turma_id, data),
  foreign key (turma_id) references escola.turmas (id),
  foreign key (periodo_id) references escola.periodos_avaliativos (id),
  check ((situacao = 'concluida') = (concluida_em is not null))
);
comment on table  frequencia.chamadas is 'Uma chamada por turma e por dia letivo (segunda a sexta), com situação e quem concluiu.';
comment on column frequencia.chamadas.versao_linha is 'Impede que duas pessoas salvem a mesma chamada ao mesmo tempo sem perceber.';

create table frequencia.marcacoes (
  id                    uuid primary key default gen_random_uuid(),
  chamada_id            uuid not null,
  aluno_id              uuid not null,
  marcacao              text not null check (marcacao in ('presente', 'falta', 'falta_justificada')),
  motivo_justificativa  text check (motivo_justificativa in ('atestado_apresentado', 'outro_motivo_informado')),
  registrado_em         timestamptz not null default now(),
  registrado_por        uuid references pessoas.usuarios (id),
  atualizado_em         timestamptz not null default now(),
  atualizado_por        uuid,
  versao_linha          integer not null default 1,
  unique (chamada_id, aluno_id),
  foreign key (chamada_id) references frequencia.chamadas (id),
  foreign key (aluno_id) references pessoas.alunos (id),
  check (motivo_justificativa is null or marcacao = 'falta_justificada')
);
comment on table  frequencia.marcacoes is 'Presença de cada aluno em cada chamada: presente, falta ou falta justificada.';
comment on column frequencia.marcacoes.motivo_justificativa is 'Só a categoria: "atestado apresentado" ou "outro motivo informado". Nunca texto livre.';
create index marcacoes_por_aluno on frequencia.marcacoes (aluno_id);

create table frequencia.correcoes (
  id                   uuid primary key default gen_random_uuid(),
  chamada_id           uuid not null,
  aluno_id             uuid not null,
  marcacao_anterior    text check (marcacao_anterior in ('presente', 'falta', 'falta_justificada')),
  motivo_anterior      text check (motivo_anterior in ('atestado_apresentado', 'outro_motivo_informado')),
  marcacao_nova        text not null check (marcacao_nova in ('presente', 'falta', 'falta_justificada')),
  motivo_novo          text check (motivo_novo in ('atestado_apresentado', 'outro_motivo_informado')),
  corrigido_por        uuid not null references pessoas.usuarios (id),
  corrigido_em         timestamptz not null default now(),
  foreign key (chamada_id) references frequencia.chamadas (id),
  foreign key (aluno_id) references pessoas.alunos (id)
);
comment on table frequencia.correcoes is 'Histórico de correções de chamadas já concluídas (antes e depois, quem e quando). Não pode ser alterado.';

create trigger carimbo before update on frequencia.chamadas  for each row execute function privado.carimbar_atualizacao();
create trigger carimbo before update on frequencia.marcacoes for each row execute function privado.carimbar_atualizacao();
create trigger imutavel before update or delete on frequencia.correcoes for each row execute function privado.impedir_alteracao();

create index chamadas_por_periodo on frequencia.chamadas (periodo_id, turma_id);
