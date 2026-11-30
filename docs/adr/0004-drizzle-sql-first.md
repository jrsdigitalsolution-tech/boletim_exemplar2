# ADR-0004 — Drizzle ORM e migrações SQL versionadas

**Status:** Aceito (aprovação da arquitetura, Fase 1) · 2026-11-27

**Contexto:** Precisamos de RLS, triggers de imutabilidade, `numeric` exato e transações explícitas por requisição.

**Decisão:** Drizzle ORM para consultas tipadas; migrações em SQL puro versionadas em `db/migrations` (policies, triggers e grants escritos à mão e revisados).

**Alternativas:** Prisma (interactive transactions e `SET LOCAL` com pooling são menos naturais; policies fora do modelo); Kysely (ótima opção — alternativa direta caso Drizzle apresente limitação); TypeORM (histórico de manutenção irregular).

**Consequências:** SQL explícito e auditável; equipe precisa dominar SQL. Verificar versão estável e licença (Apache-2.0) na instalação.
