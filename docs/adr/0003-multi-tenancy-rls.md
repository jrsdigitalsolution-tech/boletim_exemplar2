# ADR-0003 — Multi-tenancy com esquema compartilhado e Row-Level Security

**Status:** Aceito (aprovação da arquitetura; implementação na Fase 2) · 2026-11-27

**Contexto:** Muitas escolas, isolamento exigido inclusive na camada de dados; dados de crianças.

**Decisão:** Banco e esquema compartilhados, `institution_id` em todas as tabelas de domínio, FKs compostas `(institution_id, id)`, RLS com `FORCE` baseada em `current_setting('app.tenant_id')` definida via `SET LOCAL` por transação; role da aplicação sem `BYPASSRLS` e não proprietário das tabelas. Tenant resolvido da sessão no servidor.

**Alternativas:** Banco por tenant (isolamento máximo, custo operacional alto com muitas escolas pequenas — pode ser oferecido a clientes grandes no futuro); esquema por tenant (migrações N vezes, complexidade).

**Consequências:** Defesa em profundidade com custo operacional baixo. Requer pool compatível (transação), testes de vazamento obrigatórios e cuidado com jobs assíncronos (worker também define tenant por job).
