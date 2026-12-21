-- =============================================================================
-- Semear — 3/7: pessoas e vínculos (sem dados sensíveis; esses ficam em "sensivel")
-- O e-mail e a senha de quem faz login ficam no Supabase Auth (auth.users), nunca aqui.
-- =============================================================================

create table pessoas.usuarios (
  id             uuid primary key references auth.users (id) on delete restrict,
  nome_exibicao  text not null check (length(nome_exibicao) between 2 and 120),
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid,
  versao_linha   integer not null default 1,
  desativado_em  timestamptz
);
comment on table pessoas.usuarios is 'Quem faz login (equipe e responsáveis). Liga o login do Supabase ao nome exibido nas telas.';

create table pessoas.vinculos (
  id             uuid primary key default gen_random_uuid(),
  usuario_id     uuid not null references pessoas.usuarios (id),
  papel          text not null check (papel in ('gestor', 'coordenador', 'professor', 'responsavel')),
  inicia_em      date not null default current_date,
  encerra_em     date,
  criado_em      timestamptz not null default now(),
  criado_por     uuid,
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid,
  versao_linha   integer not null default 1,
  unique (usuario_id, papel),
  check (encerra_em is null or encerra_em >= inicia_em)
);
comment on table  pessoas.vinculos is 'Papel de cada usuário em cada escola: gestão, coordenação, professor(a) ou responsável.';
comment on column pessoas.vinculos.encerra_em is 'Preenchido quando a pessoa deixa a função; o acesso termina nessa data.';

create table pessoas.turmas_do_profissional (
  id             uuid primary key default gen_random_uuid(),
  vinculo_id     uuid not null,
  turma_id       uuid not null,
  funcao         text not null check (funcao in ('docente', 'coordenacao')),
  componente_id  uuid,
  inicia_em      date not null default current_date,
  encerra_em     date,
  criado_em      timestamptz not null default now(),
  criado_por     uuid,
  foreign key (vinculo_id) references pessoas.vinculos (id),
  foreign key (turma_id) references escola.turmas (id),
  foreign key (componente_id) references escola.componentes_curriculares (id),
  check (encerra_em is null or encerra_em >= inicia_em)
);
comment on table  pessoas.turmas_do_profissional is 'Quais turmas cada professor(a) ou coordenador(a) atende. Define o que cada um pode ver.';
comment on column pessoas.turmas_do_profissional.componente_id is 'Disciplina lecionada (vazio = turma inteira, como na Educação Infantil e nos anos iniciais).';
create unique index turmas_do_profissional_unico on pessoas.turmas_do_profissional
  (vinculo_id, turma_id, funcao, coalesce(componente_id, '00000000-0000-0000-0000-000000000000'::uuid));

create table pessoas.alunos (
  id                  uuid primary key default gen_random_uuid(),
  nome_completo       text not null check (length(nome_completo) between 3 and 160),
  nome_social         text check (length(nome_social) between 2 and 160),
  data_nascimento     date not null,
  matricula           text not null check (length(matricula) between 1 and 30),
  foto_caminho        text check (foto_caminho ~ '^alunos/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|webp)$'),
  foto_consentida_em  timestamptz,
  foto_consentida_por uuid,
  criado_em           timestamptz not null default now(),
  criado_por          uuid,
  atualizado_em       timestamptz not null default now(),
  atualizado_por      uuid,
  versao_linha        integer not null default 1,
  arquivado_em        timestamptz,
  unique (matricula),
  check (foto_caminho is null or foto_consentida_em is not null)
);
comment on table  pessoas.alunos is 'Aluno(a). Nome e nascimento ficam abertos (são necessários para listas e idade) e protegidos por permissão.';
comment on column pessoas.alunos.foto_caminho is 'Caminho da foto no armazenamento privado do Supabase (bucket privado, link temporário). Nunca a imagem em si.';
comment on column pessoas.alunos.foto_consentida_em is 'Foto é opcional e só pode existir com consentimento do responsável registrado.';
create index alunos_por_nome on pessoas.alunos (nome_completo);

create table pessoas.matriculas (
  id             uuid primary key default gen_random_uuid(),
  aluno_id       uuid not null,
  turma_id       uuid not null,
  situacao       text not null default 'ativa' check (situacao in ('ativa', 'transferida', 'concluida', 'cancelada')),
  inicia_em      date not null,
  encerra_em     date,
  criado_em      timestamptz not null default now(),
  criado_por     uuid,
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid,
  versao_linha   integer not null default 1,
  foreign key (aluno_id) references pessoas.alunos (id),
  foreign key (turma_id) references escola.turmas (id),
  check (encerra_em is null or encerra_em >= inicia_em),
  check ((situacao = 'ativa') = (encerra_em is null))
);
comment on table pessoas.matriculas is 'Aluno(a) em uma turma, com início, fim e situação. Um aluno tem no máximo uma matrícula ativa.';
create unique index matriculas_uma_ativa on pessoas.matriculas (aluno_id) where situacao = 'ativa';
create index matriculas_por_turma on pessoas.matriculas (turma_id);

create table pessoas.responsaveis (
  id             uuid primary key default gen_random_uuid(),
  usuario_id     uuid references pessoas.usuarios (id),
  nome_completo  text not null check (length(nome_completo) between 3 and 160),
  criado_em      timestamptz not null default now(),
  criado_por     uuid,
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid,
  versao_linha   integer not null default 1,
  arquivado_em   timestamptz,
  unique (usuario_id)
);
comment on table  pessoas.responsaveis is 'Responsável pelo aluno. Telefone, e-mail de contato, CPF e endereço ficam criptografados em "sensivel".';
comment on column pessoas.responsaveis.usuario_id is 'Login no portal da família, se a pessoa tiver acesso.';

create table pessoas.alunos_responsaveis (
  id                  uuid primary key default gen_random_uuid(),
  aluno_id            uuid not null,
  responsavel_id      uuid not null,
  parentesco          text not null check (parentesco in ('mae', 'pai', 'madrasta', 'padrasto', 'avo_materna', 'avo_paterna', 'avo_materno', 'avo_paterno', 'tia', 'tio', 'irma', 'irmao', 'madrinha', 'padrinho', 'tutor_legal', 'outro')),
  acessa_portal       boolean not null default false,
  autorizado_a_buscar boolean not null default true,
  contato_principal   boolean not null default false,
  criado_em           timestamptz not null default now(),
  criado_por          uuid,
  atualizado_em       timestamptz not null default now(),
  atualizado_por      uuid,
  versao_linha        integer not null default 1,
  encerrado_em        timestamptz,
  unique (aluno_id, responsavel_id),
  foreign key (aluno_id) references pessoas.alunos (id),
  foreign key (responsavel_id) references pessoas.responsaveis (id)
);
comment on table  pessoas.alunos_responsaveis is 'Ligação entre aluno e responsável: parentesco, se vê o portal e se pode buscar a criança.';
comment on column pessoas.alunos_responsaveis.acessa_portal is 'Só vê boletins e frequência quem tem esta marcação e nenhuma restrição judicial vigente.';

create table pessoas.autorizados_a_buscar (
  id                  uuid primary key default gen_random_uuid(),
  aluno_id            uuid not null,
  nome_completo       text not null check (length(nome_completo) between 3 and 160),
  parentesco          text not null check (length(parentesco) between 2 and 40),
  documento_cifrado   bytea,
  telefone_cifrado    bytea,
  autorizado_por      uuid not null,
  autorizado_em       timestamptz not null default now(),
  valido_ate          date,
  revogado_em         timestamptz,
  foreign key (aluno_id) references pessoas.alunos (id),
  foreign key (autorizado_por) references pessoas.responsaveis (id)
);
comment on table  pessoas.autorizados_a_buscar is 'Outras pessoas (ex.: tia, vizinha) que um responsável autorizou a buscar a criança.';
comment on column pessoas.autorizados_a_buscar.documento_cifrado is 'Documento de identificação, criptografado (privado.cifrar).';
comment on column pessoas.autorizados_a_buscar.telefone_cifrado  is 'Telefone, criptografado (privado.cifrar).';

create table pessoas.avisos_de_busca (
  id                     uuid primary key default gen_random_uuid(),
  aluno_id               uuid not null,
  data                   date not null,
  responsavel_id         uuid,
  autorizado_id          uuid,
  avisado_por            uuid not null,
  avisado_em             timestamptz not null default now(),
  cancelado_em           timestamptz,
  unique (aluno_id, data),
  foreign key (aluno_id) references pessoas.alunos (id),
  foreign key (responsavel_id) references pessoas.responsaveis (id),
  foreign key (avisado_por) references pessoas.responsaveis (id),
  foreign key (autorizado_id) references pessoas.autorizados_a_buscar (id),
  check ((responsavel_id is null) <> (autorizado_id is null))
);
comment on table pessoas.avisos_de_busca is 'Aviso do dia: "hoje quem busca é a Tia Marta", informado pela família. Aparece no passaporte do aluno.';

create trigger carimbo before update on pessoas.usuarios            for each row execute function privado.carimbar_atualizacao();
create trigger carimbo before update on pessoas.vinculos            for each row execute function privado.carimbar_atualizacao();
create trigger carimbo before update on pessoas.alunos              for each row execute function privado.carimbar_atualizacao();
create trigger carimbo before update on pessoas.matriculas          for each row execute function privado.carimbar_atualizacao();
create trigger carimbo before update on pessoas.responsaveis        for each row execute function privado.carimbar_atualizacao();
create trigger carimbo before update on pessoas.alunos_responsaveis for each row execute function privado.carimbar_atualizacao();

create index alunos_responsaveis_por_responsavel on pessoas.alunos_responsaveis (responsavel_id);
create index vinculos_por_usuario on pessoas.vinculos (usuario_id);
