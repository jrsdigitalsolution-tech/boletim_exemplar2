# ADR-0001 — Monólito modular

**Status:** Aceito (aprovação da arquitetura, Fase 1) · 2026-11-27

**Contexto:** Produto novo, equipe pequena, domínio com fortes invariantes transacionais (publicação, retificação, auditoria) e necessidade de evoluir para outros módulos.

**Decisão:** Uma API NestJS única organizada em módulos de domínio com fronteiras explícitas (serviços públicos/eventos; sem acesso a tabelas de outro módulo), mais um worker separado para tarefas assíncronas.

**Alternativas:** Microsserviços (complexidade operacional, transações distribuídas prematuras); monólito sem módulos (acoplamento).

**Consequências:** Deploy e transações simples; extração futura de módulos possível graças às fronteiras. Exige disciplina de dependências (verificada por regra de lint de imports).
