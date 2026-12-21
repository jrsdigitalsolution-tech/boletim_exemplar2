# DATABASE.md — Modelagem de dados

> Proposta da Fase 0. **Atualização (21/12/2026):** o DDL do Supabase está em [supabase/migrations/](supabase/migrations/), com nomes em português, e é explicado em linguagem simples em [docs/BANCO_DE_DADOS.md](docs/BANCO_DE_DADOS.md) ([ADR-0016](docs/adr/0016-supabase-esquema-api-e-criptografia.md)). Onde este arquivo e o SQL divergirem, vale o SQL.

## 1. Convenções

- **Identificadores**: UUIDv7 (`uuidv7()` nativo no PostgreSQL 18, ou gerado na aplicação) — ordenáveis no tempo, não enumeráveis.
- **Tenant**: toda tabela de domínio tem `institution_id uuid not null`. PK simples `id`, mais `unique (institution_id, id)` para FKs compostas.
- **Auditoria de linha**: `created_at`, `created_by`, `updated_at`, `updated_by`, `row_version int` (controle otimista).
- **Exclusão**: lógica (`archived_at`) para cadastros; física apenas por rotina formal de eliminação (LGPD) registrada.
- **Números**: `numeric(7,4)` para notas e pesos; nunca `float`.
- **Datas**: `timestamptz` em UTC; `date` para datas civis (nascimento, início de período).
- **Enums**: tabelas de domínio ou `text` + `check`, para permitir configuração por instituição.

## 2. Entidades e relacionamentos

```
institutions ─┬─< institution_memberships >── users ──< sessions / mfa_factors
              │          └─< membership_roles >── roles ──< role_permissions >── permissions
              ├─< school_years ──< assessment_periods
              ├─< education_stages (infantil | fund. anos iniciais | fund. anos finais; nomes configuráveis)
              ├─< classes (turma: school_year, stage, turno, nome)
              │      ├─< enrollments >── students
              │      └─< teaching_assignments >── teachers (= membership com perfil docente)
              │                 └── curriculum_components (fundamental) | experience_fields (infantil)
              ├─< students ──< student_guardians >── guardians (→ users)
              │                      └─ access_restriction (ex.: decisão judicial)
              ├─< grading_rule_sets ──< grading_rule_versions (imutáveis após aprovação)
              ├─< learning_objectives (BNCC: código, campo, faixa etária)
              ├─< assessments (fundamental: componente, período, peso, tipo, recuperação?)
              │      └─< assessment_results (aluno, valor, status: PENDING|GRADED|ABSENT|EXEMPT)
              ├─< development_records (infantil: aluno, campo de experiências, objetivo, observação, indicador qualitativo)
              ├─< attendance_summaries (aluno, período, componente?, aulas dadas, faltas)
              ├─< attendance_sheets (turma, data civil, período, status NOT_STARTED|IN_PROGRESS|COMPLETED, row_version,
              │      │                completed_at/by — ADR-0012; único por (institution_id, class_id, date))
              │      ├─< attendance_entries (aluno, marca PRESENT|ABSENT|JUSTIFIED, reason CERTIFICATE|INFORMED — sem texto livre)
              │      └─< attendance_corrections (ator, ts, diff antes→depois; somente INSERT)
              ├─< pedagogical_opinions (pareceres: aluno, período, autor, texto)
              ├─< report_cards (aluno, matrícula, período, estado, rule_version_id, row_version)
              │      ├─< report_card_transitions (de → para, ator, motivo, ts)
              │      ├─< report_card_review_comments
              │      └─< report_card_versions (IMUTÁVEL: n.º versão, snapshot jsonb, sha256, publicado_por, aprovado_por, ts,
              │                 supersedes_version_id, rectification_id)
              │                 └─< documents (PDF: storage_key, sha256, tamanho, mime)
              ├─< rectifications (motivo, solicitante, autorizador, versão anterior, nova versão)
              ├─< notifications ──< notification_events (QUEUED|SENT|FAILED|DELIVERED|VIEWED|ACKNOWLEDGED)
              ├─< guardian_acknowledgements (responsável, versão do boletim, ts)
              └─< audit_events (encadeados por hash)
platform_access_grants (break-glass: operador, instituição, motivo, aprovador da escola, expires_at)
```

### Separação de dados sensíveis
Dados de saúde, laudos, necessidades educacionais específicas e restrições judiciais ficam em tabelas próprias (`student_sensitive_records`, `guardian_access_restrictions`) com permissões específicas e **criptografia em nível de campo** (AES-256-GCM, chave fora do banco). Não entram no snapshot do boletim, exceto se a instituição configurar explicitamente e houver base legal.

## 3. Educação infantil vs. fundamental

| Aspecto | Infantil | Fundamental |
|---|---|---|
| Unidade de registro | `development_records` por campo de experiências / objetivo | `assessments` + `assessment_results` por componente |
| Expressão | Texto descritivo + indicador qualitativo configurável (ex.: "em desenvolvimento") | Nota/conceito conforme regra versionada |
| Resultado | Parecer descritivo; **sem** aprovação/reprovação | Média por período, recuperação, resultado anual conforme regimento |
| Restrição técnica | `check` impede `assessments` numéricos em turmas de etapa infantil | — |

## 4. Motor de regras avaliativas

`grading_rule_versions.definition` (jsonb validado por schema Zod) descreve, **sem código executável** (nada de `eval`):
escala (ex.: 0–10, conceitos), casas decimais, modo de arredondamento (`HALF_UP`, `HALF_EVEN`, `CEIL_STEP_0_5`…), fórmula da média (ponderada por peso, aritmética), política de recuperação (`REPLACE_IF_HIGHER`, `AVERAGE_WITH_ORIGINAL`, `REPLACE`), tratamento de `ABSENT` (conta como zero? exige recuperação?) e `EXEMPT` (removida do denominador), média mínima e frequência mínima **definidas pela escola**.
Uma versão aprovada é imutável; boletins referenciam a versão vigente no momento da apuração.

Status distintos de resultado: `PENDING` (não lançado) · `GRADED` com valor (inclusive **0**) · `ABSENT` (ausente na avaliação) · `EXEMPT` (dispensado). Valor nulo nunca é tratado como zero implicitamente.

## 5. Isolamento e RLS

```sql
-- Padrão aplicado a toda tabela com institution_id (ilustrativo)
alter table students enable row level security;
alter table students force row level security;
create policy tenant_isolation on students
  using (institution_id = current_setting('app.tenant_id', true)::uuid)
  with check (institution_id = current_setting('app.tenant_id', true)::uuid);
```
- Roles: `app_migrator` (dono do esquema, usado só em migrações), `app_user` (DML, sem `BYPASSRLS`), `app_readonly_reporting` (futuro).
- A API executa cada requisição em transação com `set local app.tenant_id`, `app.user_id`; sem tenant definido, a policy retorna zero linhas (fail-closed).
- Autorização fina (professor só vê suas turmas) é feita na camada de aplicação; RLS é a rede de segurança de tenant. Policies adicionais por escopo poderão ser avaliadas se o custo de desempenho for aceitável.

## 6. Imutabilidade documental

- `report_card_versions`, `documents` (publicados), `rectifications` e `audit_events`: trigger `BEFORE UPDATE OR DELETE` que lança exceção; `app_user` recebe apenas `INSERT, SELECT`.
- Exceção legal (ex.: ordem de eliminação, restrição de tratamento): procedimento `legal_erasure(...)` executável apenas pelo role de operação controlada, exigindo registro prévio em `legal_erasure_requests` com aprovação dupla; substitui conteúdo por marcador de eliminação, preserva hash e metadados mínimos de existência. Procedimento **a validar juridicamente**.
- `audit_events.prev_hash` + `hash` formam cadeia; verificação periódica detecta adulteração; exportação diária do último hash para armazenamento WORM (Fase 6).

## 7. Índices iniciais previstos

`(institution_id, class_id, date)` único em attendance_sheets; `(sheet_id, student_id)` único em attendance_entries; `(institution_id, school_year_id)` em classes; `(institution_id, class_id)` em enrollments; `(institution_id, student_id, assessment_period_id)` único em report_cards; `(institution_id, state)` em report_cards para o dashboard; `(report_card_id, version_number)` único em versions; `(institution_id, occurred_at desc)` em audit_events.

## 8. Retenção (proposta, a validar)

Documentos escolares oficiais têm guarda prolongada segundo normas dos sistemas de ensino (variam por estado/município). **A tabela de prazos será definida com a secretaria escolar e o jurídico**; ver [PRIVACY.md](PRIVACY.md) §5.
