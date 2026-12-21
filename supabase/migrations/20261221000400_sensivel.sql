-- =============================================================================
-- Semear — 4/7: dados sensíveis (LGPD art. 11 e art. 14: dados de saúde e de crianças)
-- Regra: toda coluna terminada em "_cifrado"/"_cifrada" guarda o conteúdo criptografado
-- (privado.cifrar). Sem a chave do Vault o conteúdo é ilegível, inclusive num backup.
-- Colunas "_indice" guardam só a impressão digital (privado.indice_cego), para buscas.
-- Base legal e prazos de guarda: a validar com o jurídico e a escola (PRIVACY.md).
-- =============================================================================

create table sensivel.saude_alunos (
  id                 uuid primary key default gen_random_uuid(),
  aluno_id           uuid not null,
  categoria          text not null check (categoria in ('alergia', 'condicao_de_saude', 'medicacao', 'restricao_alimentar', 'necessidade_educacional')),
  descricao_cifrada  bytea not null,
  cuidados_cifrados  bytea,
  origem             text not null check (origem in ('informado_pela_familia', 'laudo_apresentado')),
  registrado_por     uuid not null references pessoas.usuarios (id),
  registrado_em      timestamptz not null default now(),
  atualizado_em      timestamptz not null default now(),
  atualizado_por     uuid,
  versao_linha       integer not null default 1,
  arquivado_em       timestamptz,
  foreign key (aluno_id) references pessoas.alunos (id)
);
comment on table  sensivel.saude_alunos is 'Alergias, condições de saúde, medicações, restrições alimentares e necessidades educacionais. Conteúdo criptografado.';
comment on column sensivel.saude_alunos.categoria is 'Só a categoria fica aberta: o passaporte mostra "Atenção à saúde" sem dizer o quê.';
comment on column sensivel.saude_alunos.descricao_cifrada is 'Ex.: "alergia a amendoim", criptografado. Só a gestão, com permissão, decifra.';
comment on column sensivel.saude_alunos.origem is 'O documento (laudo) em si não é guardado na plataforma.';
create index saude_por_aluno on sensivel.saude_alunos (aluno_id) where arquivado_em is null;

create table sensivel.enderecos (
  id                    uuid primary key default gen_random_uuid(),
  aluno_id              uuid,
  responsavel_id        uuid,
  logradouro_cifrado    bytea not null,
  numero_cifrado        bytea,
  complemento_cifrado   bytea,
  bairro_cifrado        bytea not null,
  cep_cifrado           bytea,
  cidade_cifrada        bytea not null,
  uf                    char(2) not null check (uf ~ '^[A-Z]{2}$'),
  principal             boolean not null default true,
  criado_em             timestamptz not null default now(),
  criado_por            uuid,
  atualizado_em         timestamptz not null default now(),
  atualizado_por        uuid,
  versao_linha          integer not null default 1,
  arquivado_em          timestamptz,
  foreign key (aluno_id) references pessoas.alunos (id),
  foreign key (responsavel_id) references pessoas.responsaveis (id),
  check ((aluno_id is null) <> (responsavel_id is null))
);
comment on table  sensivel.enderecos is 'Endereço do aluno ou do responsável (um dos dois). Tudo criptografado, menos a UF.';
create unique index enderecos_um_principal on sensivel.enderecos (coalesce(aluno_id, responsavel_id)) where principal and arquivado_em is null;

create table sensivel.documentos_pessoais (
  id               uuid primary key default gen_random_uuid(),
  aluno_id         uuid,
  responsavel_id   uuid,
  tipo             text not null check (tipo in ('cpf', 'rg', 'certidao_nascimento', 'nis', 'cartao_sus')),
  numero_cifrado   bytea not null,
  numero_indice    text not null check (numero_indice ~ '^[0-9a-f]{64}$'),
  criado_em        timestamptz not null default now(),
  criado_por       uuid,
  arquivado_em     timestamptz,
  foreign key (aluno_id) references pessoas.alunos (id),
  foreign key (responsavel_id) references pessoas.responsaveis (id),
  check ((aluno_id is null) <> (responsavel_id is null)),
  unique (tipo, numero_indice)
);
comment on table  sensivel.documentos_pessoais is 'CPF, RG, certidão, NIS e cartão SUS, só se a escola precisar (a validar). Número criptografado.';
comment on column sensivel.documentos_pessoais.numero_indice is 'Impressão digital do número: permite achar um CPF e evitar cadastro duplicado sem guardar o CPF aberto.';

create table sensivel.contatos_responsaveis (
  id              uuid primary key default gen_random_uuid(),
  responsavel_id  uuid not null,
  tipo            text not null check (tipo in ('celular', 'telefone_fixo', 'email')),
  valor_cifrado   bytea not null,
  valor_indice    text not null check (valor_indice ~ '^[0-9a-f]{64}$'),
  principal       boolean not null default false,
  verificado_em   timestamptz,
  criado_em       timestamptz not null default now(),
  criado_por      uuid,
  arquivado_em    timestamptz,
  foreign key (responsavel_id) references pessoas.responsaveis (id),
  unique (responsavel_id, tipo, valor_indice)
);
comment on table sensivel.contatos_responsaveis is 'Telefones e e-mails de contato dos responsáveis, criptografados. O e-mail de login fica no Supabase Auth.';

create table sensivel.restricoes_judiciais (
  id                          uuid primary key default gen_random_uuid(),
  aluno_id                    uuid not null,
  responsavel_id              uuid,
  tipo                        text not null check (tipo in ('sem_acesso_ao_portal', 'proibido_buscar', 'proibido_contato')),
  descricao_cifrada           bytea,
  referencia_processo_cifrada bytea,
  vigente_desde               date not null,
  vigente_ate                 date,
  registrado_por              uuid not null references pessoas.usuarios (id),
  registrado_em               timestamptz not null default now(),
  revogado_em                 timestamptz,
  foreign key (aluno_id) references pessoas.alunos (id),
  foreign key (responsavel_id) references pessoas.responsaveis (id),
  check (vigente_ate is null or vigente_ate >= vigente_desde)
);
comment on table sensivel.restricoes_judiciais is 'Decisões judiciais sobre guarda ou contato. Bloqueiam portal e busca da pessoa indicada. Detalhes criptografados.';

create table sensivel.consentimentos (
  id              uuid primary key default gen_random_uuid(),
  aluno_id        uuid not null,
  responsavel_id  uuid not null,
  finalidade      text not null check (finalidade in ('foto_do_aluno', 'dados_de_saude', 'comunicacao_por_whatsapp')),
  texto_versao    text not null check (length(texto_versao) between 1 and 40),
  concedido_em    timestamptz not null default now(),
  revogado_em     timestamptz,
  foreign key (aluno_id) references pessoas.alunos (id),
  foreign key (responsavel_id) references pessoas.responsaveis (id)
);
comment on table  sensivel.consentimentos is 'Consentimentos dados pelos responsáveis (foto, saúde, WhatsApp), com a versão do texto aceito e a revogação.';
comment on column sensivel.consentimentos.texto_versao is 'Versão do termo apresentado (o texto do termo é definido com o jurídico).';

create trigger carimbo before update on sensivel.saude_alunos for each row execute function privado.carimbar_atualizacao();
create trigger carimbo before update on sensivel.enderecos    for each row execute function privado.carimbar_atualizacao();
