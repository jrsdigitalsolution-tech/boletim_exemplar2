-- =============================================================================
-- Semear — 2/7: estrutura da escola
-- O Semear atende UMA escola: "escola.instituicao" tem uma linha só, e as demais
-- tabelas não repetem de qual escola é o dado.
-- =============================================================================

-- Ajuste das descrições do arquivo 1 (já aplicado): a escola usa trimestres.
comment on schema escola  is 'Estrutura da escola: instituição, anos letivos, etapas, trimestres, turmas, componentes e regras.';
comment on schema boletim is 'Boletins por aluno e trimestre, notas, pareceres, fluxo de revisão e versões publicadas imutáveis.';

create table escola.instituicao (
  id             uuid primary key default gen_random_uuid(),
  unica          boolean not null default true unique check (unica),
  nome           text not null check (length(nome) between 3 and 200),
  nome_curto     text not null check (length(nome_curto) between 2 and 60),
  codigo_inep    text check (codigo_inep ~ '^\d{8}$'),
  fuso_horario   text not null default 'America/Sao_Paulo',
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid,
  versao_linha   integer not null default 1,
  arquivado_em   timestamptz
);
comment on table  escola.instituicao is 'Dados da escola (uma linha só): nome, INEP e fuso horário.';
comment on column escola.instituicao.unica is 'Trava que impede cadastrar uma segunda escola.';
comment on column escola.instituicao.codigo_inep  is 'Código INEP da escola (8 dígitos), quando houver.';
comment on column escola.instituicao.fuso_horario is 'Fuso usado para definir "hoje" na chamada e nos prazos (a confirmar com a escola).';

create table escola.anos_letivos (
  id             uuid primary key default gen_random_uuid(),
  ano            integer not null check (ano between 2000 and 2100),
  rotulo         text not null check (length(rotulo) between 1 and 40),
  inicia_em      date not null,
  termina_em     date not null,
  situacao       text not null default 'planejado' check (situacao in ('planejado', 'em_andamento', 'encerrado')),
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid,
  versao_linha   integer not null default 1,
  unique (ano),
  check (termina_em > inicia_em)
);
comment on table escola.anos_letivos is 'Ano letivo (ex.: 2026), com início, fim e situação.';

create table escola.etapas (
  id             uuid primary key default gen_random_uuid(),
  tipo           text not null check (tipo in ('infantil', 'fundamental_iniciais', 'fundamental_finais')),
  nome           text not null check (length(nome) between 3 and 80),
  ordem          smallint not null check (ordem between 1 and 20),
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid,
  versao_linha   integer not null default 1,
  unique (tipo)
);
comment on table  escola.etapas is 'Etapas de ensino: Educação Infantil, Fundamental anos iniciais e anos finais.';
comment on column escola.etapas.tipo is 'infantil = sem notas, com indicadores e parecer; fundamental = notas por componente.';

create table escola.periodos_avaliativos (
  id             uuid primary key default gen_random_uuid(),
  ano_letivo_id  uuid not null,
  nome           text not null check (length(nome) between 3 and 40),
  ordem          smallint not null check (ordem between 1 and 3),
  inicia_em      date not null,
  termina_em     date not null,
  situacao       text not null default 'futuro' check (situacao in ('futuro', 'atual', 'encerrado')),
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid,
  versao_linha   integer not null default 1,
  unique (ano_letivo_id, ordem),
  foreign key (ano_letivo_id) references escola.anos_letivos (id),
  check (termina_em >= inicia_em)
);
comment on table escola.periodos_avaliativos is 'Trimestres do ano letivo (1º, 2º e 3º), com datas e situação (futuro, atual, encerrado). Cada trimestre gera um boletim.';
create unique index periodos_um_atual_por_ano on escola.periodos_avaliativos (ano_letivo_id) where situacao = 'atual';

create table escola.dias_sem_aula (
  id             uuid primary key default gen_random_uuid(),
  data           date not null,
  motivo         text not null check (motivo in ('feriado', 'recesso', 'ponto_facultativo', 'planejamento', 'outro')),
  descricao      text check (length(descricao) <= 120),
  criado_em      timestamptz not null default now(),
  unique (data)
);
comment on table escola.dias_sem_aula is 'Dias de semana sem aula (feriados, recessos). Sábados e domingos já não contam como dia letivo.';

create table escola.turmas (
  id             uuid primary key default gen_random_uuid(),
  ano_letivo_id  uuid not null,
  etapa_id       uuid not null,
  nome           text not null check (length(nome) between 1 and 80),
  turno          text not null check (turno in ('manha', 'tarde', 'integral')),
  ilustracao     text not null default 'book' check (ilustracao in ('blocks', 'sprout', 'pencil', 'book', 'globe', 'backpack', 'star')),
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid,
  versao_linha   integer not null default 1,
  arquivado_em   timestamptz,
  unique (ano_letivo_id, nome),
  foreign key (ano_letivo_id) references escola.anos_letivos (id),
  foreign key (etapa_id) references escola.etapas (id)
);
comment on table  escola.turmas is 'Turma de um ano letivo (ex.: "Infantil 4 — Girassol", turno manhã).';
comment on column escola.turmas.ilustracao is 'Desenho que identifica a turma nas telas.';

create table escola.componentes_curriculares (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null check (length(nome) between 2 and 80),
  tipos_de_etapa text[] not null check (tipos_de_etapa <@ array['fundamental_iniciais', 'fundamental_finais'] and cardinality(tipos_de_etapa) > 0),
  ordem          smallint not null default 1,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid,
  versao_linha   integer not null default 1,
  arquivado_em   timestamptz,
  unique (nome)
);
comment on table escola.componentes_curriculares is 'Disciplinas do Fundamental (Língua Portuguesa, Matemática...). A Educação Infantil não tem componentes com nota.';

create table escola.campos_experiencia (
  id             uuid primary key default gen_random_uuid(),
  codigo         text not null check (length(codigo) between 1 and 10),
  nome           text not null check (length(nome) between 3 and 120),
  descricao      text not null check (length(descricao) <= 500),
  ordem          smallint not null default 1,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid,
  versao_linha   integer not null default 1,
  unique (codigo)
);
comment on table escola.campos_experiencia is 'Campos de experiência da BNCC usados no boletim da Educação Infantil.';

create table escola.indicadores_qualitativos (
  id             uuid primary key default gen_random_uuid(),
  rotulo         text not null check (length(rotulo) between 2 and 40),
  descricao      text not null check (length(descricao) <= 200),
  nivel          smallint not null check (nivel between 1 and 5),
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid,
  versao_linha   integer not null default 1,
  unique (nivel)
);
comment on table  escola.indicadores_qualitativos is 'Níveis da Educação Infantil: Iniciando, Em evolução, Consolidando (nomes a validar com a coordenação).';
comment on column escola.indicadores_qualitativos.nivel is 'Ordem do nível (1 = Iniciando). Não é nota e não gera aprovação.';

create table escola.regras_avaliativas (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null check (length(nome) between 3 and 120),
  criado_em      timestamptz not null default now()
);
comment on table escola.regras_avaliativas is 'Regra de cálculo das notas (ex.: soma de pontos por trimestre). As versões ficam em regras_avaliativas_versoes.';

create table escola.regras_avaliativas_versoes (
  id             uuid primary key default gen_random_uuid(),
  regra_id       uuid not null,
  numero_versao  integer not null check (numero_versao > 0),
  rotulo         text not null check (length(rotulo) between 3 and 160),
  definicao      jsonb not null check (jsonb_typeof(definicao) = 'object'),
  aprovada_em    timestamptz,
  aprovada_por   uuid,
  criado_em      timestamptz not null default now(),
  unique (regra_id, numero_versao),
  foreign key (regra_id) references escola.regras_avaliativas (id)
);
comment on table  escola.regras_avaliativas_versoes is 'Versões da regra. Depois de aprovada, a versão não muda; os boletins guardam qual versão usaram.';
comment on column escola.regras_avaliativas_versoes.definicao is 'Escala, casas decimais, arredondamento, média de referência e recuperação, em JSON validado (sem código executável).';

create or replace function privado.impedir_alteracao_regra_aprovada()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.aprovada_em is not null then
    raise exception 'Versão de regra aprovada não pode ser alterada nem apagada; crie uma nova versão' using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger regra_aprovada_imutavel before update or delete on escola.regras_avaliativas_versoes
  for each row execute function privado.impedir_alteracao_regra_aprovada();

create table escola.regras_por_etapa (
  id               uuid primary key default gen_random_uuid(),
  ano_letivo_id    uuid not null,
  etapa_id         uuid not null,
  regra_versao_id  uuid not null,
  criado_em        timestamptz not null default now(),
  unique (ano_letivo_id, etapa_id),
  foreign key (ano_letivo_id) references escola.anos_letivos (id),
  foreign key (etapa_id) references escola.etapas (id),
  foreign key (regra_versao_id) references escola.regras_avaliativas_versoes (id)
);
comment on table escola.regras_por_etapa is 'Qual versão de regra vale para cada etapa em cada ano letivo.';

-- Carimbo de atualização nas tabelas editáveis.
create trigger carimbo before update on escola.instituicao              for each row execute function privado.carimbar_atualizacao();
create trigger carimbo before update on escola.anos_letivos             for each row execute function privado.carimbar_atualizacao();
create trigger carimbo before update on escola.etapas                   for each row execute function privado.carimbar_atualizacao();
create trigger carimbo before update on escola.periodos_avaliativos     for each row execute function privado.carimbar_atualizacao();
create trigger carimbo before update on escola.turmas                   for each row execute function privado.carimbar_atualizacao();
create trigger carimbo before update on escola.componentes_curriculares for each row execute function privado.carimbar_atualizacao();
create trigger carimbo before update on escola.campos_experiencia       for each row execute function privado.carimbar_atualizacao();
create trigger carimbo before update on escola.indicadores_qualitativos for each row execute function privado.carimbar_atualizacao();

create index turmas_por_ano on escola.turmas (ano_letivo_id);
