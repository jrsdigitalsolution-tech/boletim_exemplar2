# ADR-0006 — Fila sobre PostgreSQL (pg-boss)

**Status:** Aceito (aprovação da arquitetura, Fase 1) · 2026-11-27

**Contexto:** PDFs e notificações devem ser assíncronos; volume inicial baixo.

**Decisão:** pg-boss, usando o PostgreSQL existente; jobs enfileirados na mesma transação da publicação (garantia transacional, padrão outbox natural).

**Alternativas:** BullMQ + Redis (mais throughput, nova infraestrutura e novo ponto de falha); serviço de fila gerenciado (lock-in).

**Consequências:** Zero infraestrutura extra; migrar para Redis/BullMQ quando métricas indicarem.
