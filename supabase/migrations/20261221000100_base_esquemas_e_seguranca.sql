-- =============================================================================
-- Semear — 1/7: esquemas, extensões e funções de base (segurança e criptografia)
-- =============================================================================
-- Regras desta base:
--   * Só o esquema "api" será exposto pela API do Supabase (Data API / PostgREST).
--     Os demais esquemas guardam os dados e NÃO são acessíveis de fora.
--   * Nenhum segredo fica neste arquivo. As chaves de criptografia são criadas pelo
--     proprietário diretamente no Supabase Vault (ver docs/BANCO_DE_DADOS.md, §4).
--   * Toda tabela tem RLS ligado e nenhuma permissão para anon/authenticated: ninguém de fora lê nada.
-- =============================================================================

-- Extensões (no Supabase ficam no esquema "extensions").
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- Esquemas por assunto. Nomes em português para leitura por quem não programa.
create schema if not exists escola;      -- estrutura da escola: anos, bimestres, turmas, componentes
create schema if not exists pessoas;     -- alunos, responsáveis, profissionais e vínculos
create schema if not exists sensivel;    -- dados sensíveis, sempre criptografados
create schema if not exists frequencia;  -- chamada diária
create schema if not exists boletim;     -- boletins, notas, pareceres e versões publicadas
create schema if not exists auditoria;   -- trilha de auditoria encadeada por hash
create schema if not exists privado;     -- funções internas (criptografia, gatilhos)
create schema if not exists api;         -- ÚNICA porta de entrada exposta pela API

comment on schema escola     is 'Estrutura da escola: instituição, anos letivos, etapas, bimestres, turmas, componentes e regras.';
comment on schema pessoas    is 'Alunos, responsáveis, profissionais, matrículas e vínculos. Sem dados sensíveis.';
comment on schema sensivel   is 'Saúde, endereços, documentos, contatos e restrições judiciais. Conteúdo sempre criptografado.';
comment on schema frequencia is 'Chamada diária por turma e dia letivo, com histórico de correções.';
comment on schema boletim    is 'Boletins por aluno e bimestre, notas, pareceres, fluxo de revisão e versões publicadas imutáveis.';
comment on schema auditoria  is 'Registro de quem fez o quê e quando, encadeado por hash (não pode ser alterado).';
comment on schema privado    is 'Funções internas. Ninguém de fora executa nada daqui.';
comment on schema api        is 'Única porta de acesso exposta pela API. Só funções e visões com verificação de permissão.';

-- Fechar tudo por padrão: o público e os papéis do Supabase não enxergam os esquemas de dados.
do $$
declare
  s text;
  r text;
begin
  foreach s in array array['escola','pessoas','sensivel','frequencia','boletim','auditoria','privado','api'] loop
    execute format('revoke all on schema %I from public', s);
    execute format('alter default privileges in schema %I revoke all on tables from public', s);
    execute format('alter default privileges in schema %I revoke all on sequences from public', s);
    execute format('alter default privileges in schema %I revoke execute on functions from public', s);
    foreach r in array array['anon','authenticated'] loop
      if exists (select 1 from pg_roles where rolname = r) then
        execute format('revoke all on schema %I from %I', s, r);
        execute format('alter default privileges in schema %I revoke all on tables from %I', s, r);
        execute format('alter default privileges in schema %I revoke all on sequences from %I', s, r);
        execute format('alter default privileges in schema %I revoke execute on functions from %I', s, r);
      end if;
    end loop;
  end loop;
end $$;

-- O esquema "api" é o único que usuários autenticados podem "ver". O que existe nele
-- (funções com verificação de permissão) vem na etapa de logins e permissões.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    grant usage on schema api to authenticated;
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- Usuário atual (vem do login do Supabase Auth). Centralizado para trocar num só lugar.
-- -----------------------------------------------------------------------------
create or replace function privado.usuario_atual()
returns uuid
language sql
stable
set search_path = ''
as $$ select auth.uid() $$;
comment on function privado.usuario_atual() is 'Identificador do usuário logado (Supabase Auth). Nulo quando não há login.';

-- -----------------------------------------------------------------------------
-- Carimbo de atualização: data, autor e versão da linha (controle de edição simultânea).
-- -----------------------------------------------------------------------------
create or replace function privado.carimbar_atualizacao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.versao_linha is distinct from old.versao_linha then
    raise exception 'versao_linha é controlada pelo banco' using errcode = '42501';
  end if;
  new.atualizado_em := now();
  new.atualizado_por := privado.usuario_atual();
  new.versao_linha := old.versao_linha + 1;
  return new;
end $$;
comment on function privado.carimbar_atualizacao() is 'Gatilho: registra quando e por quem a linha mudou e soma 1 na versão da linha.';

-- Registros que não podem mudar depois de gravados (versões publicadas, correções, auditoria).
create or replace function privado.impedir_alteracao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Registro imutável: % não pode ser alterado nem apagado', tg_table_schema || '.' || tg_table_name
    using errcode = '42501';
end $$;
comment on function privado.impedir_alteracao() is 'Gatilho: bloqueia UPDATE e DELETE em registros imutáveis.';

-- -----------------------------------------------------------------------------
-- Criptografia de campo (AES-256 via pgcrypto). As chaves ficam no Supabase Vault,
-- criadas pelo proprietário; este código só sabe o NOME da chave, nunca o valor.
--   semear_chave_dados_sensiveis -> cifra o conteúdo (saúde, endereço, documentos...)
--   semear_chave_indice_cego     -> gera o "índice cego" (permite achar um CPF sem decifrar)
-- -----------------------------------------------------------------------------
create or replace function privado.chave(nome text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  valor text;
begin
  select ds.decrypted_secret into valor from vault.decrypted_secrets ds where ds.name = nome;
  if valor is null or length(valor) < 32 then
    raise exception 'Chave "%" ausente ou curta no Vault. O proprietário deve criá-la (docs/BANCO_DE_DADOS.md §4).', nome
      using errcode = '28000';
  end if;
  return valor;
end $$;
comment on function privado.chave(text) is 'Lê uma chave do Supabase Vault pelo nome. Uso interno exclusivo das funções de criptografia.';

create or replace function privado.cifrar(texto text)
returns bytea
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if texto is null then
    return null;
  end if;
  return extensions.pgp_sym_encrypt(texto, privado.chave('semear_chave_dados_sensiveis'), 'cipher-algo=aes256, compress-algo=0');
end $$;
comment on function privado.cifrar(text) is 'Cifra um texto com AES-256. Resultado ilegível sem a chave do Vault.';

create or replace function privado.decifrar(cifrado bytea)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if cifrado is null then
    return null;
  end if;
  return extensions.pgp_sym_decrypt(cifrado, privado.chave('semear_chave_dados_sensiveis'));
end $$;
comment on function privado.decifrar(bytea) is 'Decifra um campo. Só pode ser chamada pelas funções da api que verificam permissão e registram o acesso.';

create or replace function privado.indice_cego(texto text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  normalizado text;
begin
  if texto is null then
    return null;
  end if;
  -- Normaliza (sem espaços, pontos e traços; minúsculas) para "123.456.789-00" e "12345678900" coincidirem.
  normalizado := lower(regexp_replace(texto, '[\s.\-/()]', '', 'g'));
  return encode(extensions.hmac(normalizado, privado.chave('semear_chave_indice_cego'), 'sha256'), 'hex');
end $$;
comment on function privado.indice_cego(text) is 'Impressão digital (HMAC-SHA256) de um valor, para busca e para impedir duplicidade sem guardar o valor aberto.';

-- Ninguém de fora executa funções internas.
revoke execute on all functions in schema privado from public;
do $$
declare
  r text;
begin
  foreach r in array array['anon','authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke execute on all functions in schema privado from %I', r);
    end if;
  end loop;
end $$;
