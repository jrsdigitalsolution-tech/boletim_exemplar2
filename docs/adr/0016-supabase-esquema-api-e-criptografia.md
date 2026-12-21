# ADR-0016 — Supabase com um só esquema exposto (`api`), nomes em português e criptografia de campo pelo Vault

**Status:** Proposto (estrutura escrita; ainda não executada em nenhum banco) · 2026-12-21

**Contexto:** O proprietário pediu o banco no Supabase, com um único esquema de acesso controlado, nomes legíveis por quem não programa e dados sensíveis de crianças e famílias criptografados, com os segredos sob controle exclusivo dele. A arquitetura original (ADR-0001, ADR-0003, ADR-0008) previa API NestJS e `app.tenant_id` por transação.

**Decisão:**
- **Esquemas por assunto** (`escola`, `pessoas`, `sensivel`, `frequencia`, `boletim`, `auditoria`, `privado`) não expostos; **só `api` é exposto** pela Data API. Na etapa 2, o `api` terá funções que verificam papel, turma e vínculo antes de cada leitura ou gravação.
- **Nomes em português** (tabelas, colunas e valores, ex.: `falta_justificada`). A camada de API traduz para os códigos dos contratos (`ABSENT`, `JUSTIFIED`...). Substitui a convenção em inglês do DATABASE.md.
- **Uma escola só** (decisão do proprietário, 21/12/2026): sem `instituicao_id` nas tabelas; `escola.instituicao` tem uma única linha, travada. Substitui o multi-tenant do ADR-0003 para este produto. **Ano em 3 trimestres**, cada um com um boletim (substitui os 4 bimestres do ADR-0014). RLS ligado em todas as tabelas, sem políticas e sem permissões para `anon`/`authenticated`. Sem `FORCE`, porque as funções da `api` pertencem ao dono das tabelas.
- **Criptografia de campo** com `pgcrypto` (AES-256) e chaves no **Supabase Vault**, criadas pelo proprietário com valor gerado dentro do próprio Supabase. "Índice cego" (HMAC-SHA256 com chave separada) para busca e unicidade de CPF e contatos.
- **Imutabilidade** por gatilho em versões publicadas, PDFs, histórico, correções e auditoria (ADR-0009), com auditoria encadeada por hash.
- Login pelo **Supabase Auth** (`auth.users`); `pessoas.usuarios` liga o login ao nome. Detalhes na etapa 2, que revisará o ADR-0008.

**Alternativas:**
- *Criptografia na aplicação* (servidor próprio ou Edge Function com AES-256-GCM e chave em segredo do servidor): o texto aberto nunca passa pelo banco, mas exige um servidor. Fica como evolução se a análise de risco pedir.
- *Expor as tabelas com políticas RLS*: mais simples, mas abre a estrutura inteira e espalha regra em muitas políticas.

**Consequências:**
- O texto aberto passa como parâmetro de função no banco. Conferir no projeto Supabase que os logs do Postgres não registram os parâmetros dos comandos (`log_statement`, pgaudit) — a validar na etapa de operação.
- Perder a chave do Vault torna os dados cifrados irrecuperáveis: o proprietário precisa de cópia de segurança.
- A conversão de códigos (português ↔ contratos) fica na `api`, com testes.
- **A validar:** bases legais, prazos de guarda, documentos necessários e o teste em um projeto Supabase de teste.
