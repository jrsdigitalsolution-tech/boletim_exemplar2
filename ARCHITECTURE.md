# ARCHITECTURE.md — Arquitetura

> Estado: **arquitetura aprovada; frontend implementado na Fase 1** (protótipo com API simulada). Versões fixadas conforme [ADR-0010](docs/adr/0010-politica-dependencias.md): React 19.3, React Router 8.5, Vite 8.3, TypeScript 6.0, TanStack Query 5, React Hook Form 7, Zod 4 (`jitless`), Motion 14 (LazyMotion), React Aria Components 1.22, Recharts 3, Vitest 5, Playwright 1.65, ESLint 10. Ver [ADRs](docs/adr/).

## 1. Visão geral

**Monólito modular** (ADR-0001) com frontend SPA separado, um único banco PostgreSQL multi-tenant protegido por **Row-Level Security** (ADR-0003) e um worker assíncrono para PDFs e notificações.

```
                    ┌─────────────────────────────── Navegador ───────────────────────────────┐
                    │  apps/web — React + Vite + TS estrito                                     │
                    │  React Router · TanStack Query (cache só em memória) · RHF + Zod · Motion │
                    └───────────────▲───────────────────────────────────────────────────────────┘
                                    │ HTTPS · cookie de sessão HttpOnly/Secure/SameSite · CSRF token
                    ┌───────────────┴───────────────────────────────────────────────────────────┐
                    │  apps/api — NestJS (monólito modular)                                      │
                    │  Guards: Autenticação → Tenant → RBAC+Escopo → Política do recurso         │
                    │  Módulos: identity · institution · people · academic · assessment ·        │
                    │           report-card · documents · guardian-portal · notifications · audit│
                    │  Cada request: transação com SET LOCAL app.tenant_id / app.user_id         │
                    └──────┬──────────────────────────┬──────────────────────────┬──────────────┘
                           │                          │                          │
                 ┌─────────▼────────┐      ┌──────────▼─────────┐     ┌──────────▼──────────┐
                 │ PostgreSQL       │      │ Fila (pg-boss,     │     │ Storage S3-compat.  │
                 │ RLS FORCE        │◄─────┤ no próprio PG)     │     │ bucket privado      │
                 │ triggers de      │      └──────────┬─────────┘     │ (MinIO local)       │
                 │ imutabilidade    │                 │               └──────────▲──────────┘
                 └──────────────────┘      ┌──────────▼─────────┐                │
                                           │ apps/worker        │────────────────┘
                                           │ PDF (Chromium      │
                                           │ headless) · envio  │
                                           │ de notificações    │
                                           └────────────────────┘
```

## 2. Stack e justificativas

| Camada | Escolha | Justificativa | Alternativas consideradas |
|---|---|---|---|
| Linguagem | TypeScript `strict` em tudo | Tipos compartilhados front/back, menos defeitos | — |
| Frontend | React + Vite | Exigido; ecossistema maduro, build rápido | — |
| Roteamento | React Router (modo biblioteca/SPA) | Exigido; `lazy` por rota para code splitting | TanStack Router |
| Dados remotos | TanStack Query, **sem persister** | Cache em memória, invalidação, retry; nada persiste no disco | SWR |
| Formulários | React Hook Form + Zod | Validação tipada; mesmos schemas reutilizados na API | Formik |
| Primitivas acessíveis | **React Aria Components** (ADR-0005) | Acessibilidade de referência (teclado, leitor de tela, i18n de datas pt-BR), manutenção ativa pela Adobe, sem estilo imposto | Radix Primitives, Base UI |
| Animação | Motion for React (`motion`) | Exigido; layout animations e transições compartilhadas; suporta `useReducedMotion` | CSS puro (usado para microinterações simples) |
| Ícones | Lucide | Exigido; tree-shakeable, licença ISC | — |
| Gráficos | Recharts | Exigido; SVG, suficiente para indicadores de processo | visx |
| Estilo | CSS Modules + CSS Custom Properties (tokens) | Sem runtime, sem dependência de framework utilitário, tema por instituição via variáveis | Tailwind, vanilla-extract |
| Backend | NestJS | Exigido; módulos/DI casam com monólito modular; Guards para autorização | Fastify puro |
| Adaptador HTTP | Fastify (via `@nestjs/platform-fastify`) | Desempenho e hooks de segurança | Express |
| Acesso a dados | **Drizzle ORM + SQL explícito** (ADR-0004) | SQL-first, transações simples para `SET LOCAL` de RLS, migrações versionadas que aceitam SQL puro (policies, triggers) | Prisma (atrito com RLS/pooling), Kysely |
| Banco | PostgreSQL (versão suportada mais recente; 18 se disponível no provedor) | RLS, `numeric` exato, `uuidv7()`, JSONB, maturidade | — |
| Precisão numérica | `numeric` no banco + `decimal.js` no motor de regras | Sem erros de ponto flutuante em médias oficiais | big.js |
| Fila | pg-boss (ADR-0006) | Usa o próprio PostgreSQL: zero infraestrutura extra no início | BullMQ + Redis (adotar quando escala exigir) |
| PDF | HTML → PDF com Chromium headless via Playwright, `tagged: true` (ADR-0007, decisão final na Fase 4) | Texto selecionável, fontes embutidas, PDF etiquetado, mesmo design system | Typst, pdfmake |
| Autenticação | **Sessões opacas no servidor** + Argon2id + TOTP (MFA) + WebAuthn opcional (ADR-0008, **requer aprovação**) | Revogação imediata, sem tokens no navegador, sem dependência de fornecedor | Keycloak/Zitadel auto-hospedado; IdP SaaS |
| Storage | S3-compatível privado (MinIO local) | Portável entre provedores; acesso sempre mediado pela API | — |
| API | REST + OpenAPI 3.1 gerado do código | Exigido; contrato verificável | — |
| Observabilidade | Logs JSON (pino) sanitizados + OpenTelemetry | Padrão aberto, sem lock-in | — |
| Testes | Vitest, Testing Library, Playwright, axe-core | Exigido | — |
| Monorepo | npm workspaces (ADR-0002) | npm já instalado, nenhuma ferramenta extra | pnpm, Turborepo (avaliar se o build crescer) |

## 3. Estrutura inicial de diretórios

```
boletim/
├── AGENTS.md  README.md  *.md (documentação raiz)
├── .claude/settings.json          # regras deny para agentes
├── .env.example                   # valores fictícios
├── docs/
│   ├── adr/                       # decisões arquiteturais
│   ├── REQUIREMENTS.md  NAVIGATION.md  THREAT_MODEL.md  DATA_INVENTORY.md  TOOLING.md
├── apps/
│   ├── web/                       # SPA React
│   │   └── src/
│   │       ├── app/               # providers, router, layout (sidebar, topbar)
│   │       ├── features/          # dashboard/ classes/ students/ student-profile/ report-editor/ history/
│   │       ├── components/        # componentes de domínio compartilhados
│   │       ├── mocks/             # dados sintéticos (Fase 1)
│   │       └── lib/               # api client, formatação, i18n
│   ├── api/                       # NestJS
│   │   └── src/modules/
│   │       ├── identity/          # usuários, sessões, MFA
│   │       ├── institution/       # tenants, anos letivos, etapas, períodos, branding
│   │       ├── people/            # alunos, professores, responsáveis, vínculos
│   │       ├── academic/          # turmas, matrículas, componentes, atribuições
│   │       ├── assessment/        # avaliações, notas, registros infantis, frequência
│   │       ├── report-card/       # boletins, máquina de estados, publicação, retificação
│   │       ├── documents/         # PDFs, storage privado, verificação
│   │       ├── guardian-portal/   # leitura e ciência pelos responsáveis
│   │       ├── notifications/     # adaptadores (e-mail, WhatsApp, push) — desligados
│   │       └── audit/             # trilha de auditoria encadeada
│   └── worker/                    # jobs: PDF, notificações
├── packages/
│   ├── ui/                        # Design System (componentes React acessíveis)
│   ├── tokens/                    # design tokens + motion tokens (CSS vars + TS)
│   ├── illustrations/             # biblioteca visual (SVG/WebP/AVIF)
│   ├── contracts/                 # schemas Zod + tipos de API compartilhados
│   └── grading-engine/            # motor puro de regras avaliativas (100% testado)
├── db/
│   ├── migrations/                # SQL versionado (tabelas, RLS, triggers)
│   └── seeds/                     # somente dados sintéticos
└── infra/
    ├── docker/                    # compose de desenvolvimento (PG, MinIO, Mailpit)
    └── ci/                        # pipelines
```

Regra de dependência (Clean Architecture): `domain` ← `application` ← `infrastructure`/`http` dentro de cada módulo; módulos só se comunicam por serviços públicos exportados ou eventos de domínio, nunca acessando tabelas uns dos outros diretamente. `packages/grading-engine` não depende de framework.

## 4. Multi-tenancy (resumo — detalhes em [DATABASE.md](DATABASE.md))

- Banco compartilhado, esquema compartilhado, coluna `institution_id` em toda tabela de domínio.
- **Três camadas**: (1) guard de tenant na API resolve a instituição da sessão (nunca do corpo da requisição); (2) repositórios sempre filtram por tenant; (3) **RLS com `FORCE ROW LEVEL SECURITY`** usando `current_setting('app.tenant_id')`, com a aplicação conectando por um role **sem** `BYPASSRLS` e que não é dono das tabelas.
- Chaves estrangeiras compostas `(institution_id, id)` impedem referências cruzadas entre instituições.

## 5. Fluxos críticos

**Publicação do boletim** (transacional e idempotente): `POST /report-cards/{id}/publish` com header `Idempotency-Key` → transação `SERIALIZABLE` → valida estado `APPROVED` e completude → congela snapshot canônico (JSON, RFC 8785) com a versão das regras → calcula SHA-256 → insere `report_card_versions` (constraint única por boletim+número de versão) → muda estado → grava auditoria → enfileira job de PDF. Repetição com a mesma chave retorna o mesmo resultado.

**Edição concorrente**: cada recurso editável tem `row_version`; atualizações usam `If-Match`; conflito → HTTP 409 com ambas as versões, UI mostra diff e nunca sobrescreve silenciosamente.

**Autosave**: rascunho salvo no servidor com debounce (~1,5 s) e em `blur`; fila de envio **somente em memória**; se offline, a UI bloqueia a navegação com aviso e mantém o texto na tela — nada vai para `localStorage`.

## 6. Escalabilidade

Monólito stateless atrás de balanceador → réplicas horizontais. PostgreSQL com pool (PgBouncer em modo *transaction* é compatível com `SET LOCAL`). Caminho de evolução: réplica de leitura para dashboards; Redis para rate-limit distribuído e cache; extração de módulos para serviços apenas quando houver necessidade medida.
