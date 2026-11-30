# ADR-0002 — Monorepo com npm workspaces

**Status:** Aceito (aprovação da arquitetura, Fase 1) · 2026-11-27

**Contexto:** Frontend, API, worker e pacotes compartilhados (tokens, UI, contratos Zod, motor de regras) precisam evoluir juntos.

**Decisão:** Um repositório com npm workspaces (`apps/*`, `packages/*`). npm já está instalado; não adiciona ferramenta.

**Alternativas:** pnpm (isolamento de dependências mais estrito — reavaliar se houver problemas de dependências fantasmas); Turborepo/Nx (cache de build — adotar só quando o tempo de CI justificar).

**Consequências:** Tipos e schemas compartilhados sem publicação de pacotes; um único lockfile auditável.
