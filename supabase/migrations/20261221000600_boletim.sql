-- =============================================================================
-- Semear — 6/7: boletins
-- Rascunho (editável) -> revisão -> aprovação -> publicação (versão imutável com hash).
-- Educação Infantil: indicadores + observações + parecer, sem nota nem aprovação.
-- Fundamental: atividades com pontos por componente + pareceres.
-- A frequência do boletim vem da chamada diária (frequencia.*), não é digitada aqui.
-- =============================================================================

create table boletim.boletins (
  id              uuid primary key default gen_random_uuid(),
  aluno_id        uuid not null,
  matricula_id    uuid not null,
  periodo_id      uuid not null,
  regra_versao_id uuid,
  situacao        text not null default 'rascunho' check (situacao in (
                    'rascunho', 'em_elaboracao', 'aguardando_revisao', 'devolvido',
                    'aprovado', 'publicado', 'retificado', 'arquivado')),
  parecer_geral   text not null default '' check (length(parecer_geral) <= 2000),
  criado_em       timestamptz not null default now(),
  criado_por      uuid,
  atualizado_em   timestamptz not null default now(),
  atualizado_por  uuid,
  versao_linha    integer not null default 1,
  unique (aluno_id, periodo_id),
  foreign key (aluno_id) references pessoas.alunos (id),
  foreign key (matricula_id) references pessoas.matriculas (id),
  foreign key (periodo_id) references escola.periodos_avaliativos (id),
  foreign key (regra_versao_id) references escola.regras_avaliativas_versoes (id)
);
comment on table  boletim.boletins is 'Boletim de um aluno em um trimestre, com a situação no fluxo (rascunho até publicado).';
comment on column boletim.boletins.parecer_geral is 'Parecer descritivo apresentado à família após a publicação. Não registrar saúde nem dados sensíveis.';
comment on column boletim.boletins.regra_versao_id is 'Versão da regra de cálculo usada; fica fixa depois da publicação.';
create index boletins_por_periodo_situacao on boletim.boletins (periodo_id, situacao);

-- Fundamental: atividades avaliativas (soma de pontos por trimestre).
create table boletim.atividades (
  id              uuid primary key default gen_random_uuid(),
  boletim_id      uuid not null,
  componente_id   uuid not null,
  rotulo          text not null check (length(rotulo) between 1 and 80),
  tipo            text not null default 'regular' check (tipo in ('regular', 'recuperacao')),
  pontos_maximos  numeric(7,4) not null check (pontos_maximos > 0),
  situacao        text not null default 'pendente' check (situacao in ('pendente', 'lancada', 'ausente', 'dispensada')),
  pontos          numeric(7,4) check (pontos >= 0),
  ordem           smallint not null default 1,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now(),
  atualizado_por  uuid,
  versao_linha    integer not null default 1,
  foreign key (boletim_id) references boletim.boletins (id) on delete cascade,
  foreign key (componente_id) references escola.componentes_curriculares (id),
  check ((situacao = 'lancada') = (pontos is not null)),
  check (pontos is null or pontos <= pontos_maximos)
);
comment on table  boletim.atividades is 'Atividades do trimestre em cada componente (Fundamental), com os pontos obtidos.';
comment on column boletim.atividades.situacao is 'pendente = não lançada; lancada = tem pontos (inclusive 0); ausente; dispensada. Vazio nunca vira zero.';
create index atividades_por_boletim on boletim.atividades (boletim_id, componente_id, ordem);

create table boletim.pareceres_componentes (
  id              uuid primary key default gen_random_uuid(),
  boletim_id      uuid not null,
  componente_id   uuid not null,
  texto           text not null default '' check (length(texto) <= 2000),
  atualizado_em   timestamptz not null default now(),
  atualizado_por  uuid,
  versao_linha    integer not null default 1,
  unique (boletim_id, componente_id),
  foreign key (boletim_id) references boletim.boletins (id) on delete cascade,
  foreign key (componente_id) references escola.componentes_curriculares (id)
);
comment on table boletim.pareceres_componentes is 'Parecer do professor em cada componente do Fundamental.';

-- Educação Infantil: um registro por campo de experiência.
create table boletim.registros_infantil (
  id              uuid primary key default gen_random_uuid(),
  boletim_id      uuid not null,
  campo_id        uuid not null,
  indicador_id    uuid,
  observacao      text not null default '' check (length(observacao) <= 1200),
  atualizado_em   timestamptz not null default now(),
  atualizado_por  uuid,
  versao_linha    integer not null default 1,
  unique (boletim_id, campo_id),
  foreign key (boletim_id) references boletim.boletins (id) on delete cascade,
  foreign key (campo_id) references escola.campos_experiencia (id),
  foreign key (indicador_id) references escola.indicadores_qualitativos (id)
);
comment on table  boletim.registros_infantil is 'Educação Infantil: nível (Iniciando, Em evolução, Consolidando) e observações em cada campo de experiência.';

create table boletim.historico_situacoes (
  id              uuid primary key default gen_random_uuid(),
  boletim_id      uuid not null,
  acao            text not null check (acao in ('iniciar', 'enviar', 'devolver', 'retomar', 'aprovar', 'reabrir', 'publicar', 'retificar', 'arquivar')),
  situacao_antes  text not null,
  situacao_depois text not null,
  motivo          text check (length(motivo) <= 1000),
  feito_por       uuid references pessoas.usuarios (id),
  feito_em        timestamptz not null default now(),
  foreign key (boletim_id) references boletim.boletins (id)
);
comment on table  boletim.historico_situacoes is 'Cada mudança de situação do boletim (enviar, devolver, aprovar, publicar...), com motivo quando exigido. Não pode ser alterado.';
comment on column boletim.historico_situacoes.feito_por is 'Vazio quando a ação foi do próprio sistema (ex.: retificação).';
create index historico_por_boletim on boletim.historico_situacoes (boletim_id, feito_em);

create table boletim.comentarios_revisao (
  id              uuid primary key default gen_random_uuid(),
  boletim_id      uuid not null,
  autor_id        uuid not null references pessoas.usuarios (id),
  texto           text not null check (length(texto) between 1 and 1000),
  criado_em       timestamptz not null default now(),
  resolvido_em    timestamptz,
  foreign key (boletim_id) references boletim.boletins (id)
);
comment on table boletim.comentarios_revisao is 'Comentários da coordenação na revisão do boletim. Visíveis só para a equipe.';

create table boletim.versoes_publicadas (
  id                   uuid primary key default gen_random_uuid(),
  boletim_id           uuid not null,
  numero_versao        integer not null check (numero_versao > 0),
  conteudo             jsonb not null check (jsonb_typeof(conteudo) = 'object'),
  sha256               text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  regra_rotulo         text not null,
  publicada_em         timestamptz not null default now(),
  publicada_por        uuid not null references pessoas.usuarios (id),
  aprovada_por         uuid not null references pessoas.usuarios (id),
  substitui_versao_id  uuid,
  chave_idempotencia   uuid not null,
  unique (boletim_id, numero_versao),
  unique (chave_idempotencia),
  foreign key (boletim_id) references boletim.boletins (id),
  foreign key (substitui_versao_id) references boletim.versoes_publicadas (id)
);
comment on table  boletim.versoes_publicadas is 'Fotografia oficial do boletim no momento da publicação. Nunca muda; uma correção gera nova versão.';
comment on column boletim.versoes_publicadas.sha256 is 'Impressão digital do conteúdo: prova que o documento não foi alterado depois de publicado.';
comment on column boletim.versoes_publicadas.chave_idempotencia is 'Evita publicar duas vezes se o botão for tocado de novo ou a internet cair no meio.';
comment on column boletim.versoes_publicadas.conteudo is 'Não inclui dados de saúde, endereço nem documentos.';

create table boletim.documentos_pdf (
  id              uuid primary key default gen_random_uuid(),
  versao_id       uuid not null,
  caminho_storage text not null check (caminho_storage ~ '^boletins/[0-9a-f-]{36}/[0-9a-f-]{36}\.pdf$'),
  sha256          text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  tamanho_bytes   integer not null check (tamanho_bytes between 1 and 20000000),
  gerado_em       timestamptz not null default now(),
  unique (versao_id),
  foreign key (versao_id) references boletim.versoes_publicadas (id)
);
comment on table boletim.documentos_pdf is 'PDF gerado de cada versão publicada, guardado no armazenamento privado do Supabase.';

create table boletim.retificacoes (
  id                  uuid primary key default gen_random_uuid(),
  versao_anterior_id  uuid not null,
  versao_nova_id      uuid,
  motivo              text not null check (length(motivo) between 10 and 1000),
  solicitada_por      uuid not null references pessoas.usuarios (id),
  solicitada_em       timestamptz not null default now(),
  autorizada_por      uuid references pessoas.usuarios (id),
  autorizada_em       timestamptz,
  foreign key (versao_anterior_id) references boletim.versoes_publicadas (id),
  foreign key (versao_nova_id) references boletim.versoes_publicadas (id),
  check ((autorizada_por is null) = (autorizada_em is null)),
  check (autorizada_por is null or autorizada_por <> solicitada_por)
);
comment on table boletim.retificacoes is 'Pedido de correção de um boletim já publicado: motivo, quem pediu e quem autorizou (pessoas diferentes).';

create table boletim.ciencias_responsaveis (
  id              uuid primary key default gen_random_uuid(),
  versao_id       uuid not null,
  responsavel_id  uuid not null,
  visualizado_em  timestamptz not null default now(),
  ciente_em       timestamptz,
  unique (versao_id, responsavel_id),
  foreign key (versao_id) references boletim.versoes_publicadas (id),
  foreign key (responsavel_id) references pessoas.responsaveis (id)
);
comment on table boletim.ciencias_responsaveis is 'Quando o responsável abriu o boletim e quando deu ciência.';

create trigger carimbo before update on boletim.boletins              for each row execute function privado.carimbar_atualizacao();
create trigger carimbo before update on boletim.atividades            for each row execute function privado.carimbar_atualizacao();
create trigger carimbo before update on boletim.pareceres_componentes for each row execute function privado.carimbar_atualizacao();
create trigger carimbo before update on boletim.registros_infantil    for each row execute function privado.carimbar_atualizacao();

create trigger imutavel before update or delete on boletim.historico_situacoes for each row execute function privado.impedir_alteracao();
create trigger imutavel before update or delete on boletim.versoes_publicadas  for each row execute function privado.impedir_alteracao();
create trigger imutavel before update or delete on boletim.documentos_pdf      for each row execute function privado.impedir_alteracao();
