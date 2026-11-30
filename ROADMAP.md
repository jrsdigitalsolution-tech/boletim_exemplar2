# ROADMAP.md — Evolução do produto

| Fase | Entrega | Critério de saída |
|---|---|---|
| **0 — Concepção** ✅ | Requisitos, arquitetura, dados, navegação, permissões, conformidade, ameaças, inventário, design system preliminar | Aprovação do proprietário |
| **1 — Fundação visual e protótipo** ✅ (27/11/2026) | Monorepo, tokens, motion, `packages/ui`, layout (sidebar, navegação responsiva), dashboard, turmas, alunos, perfil, editor demonstrativo, histórico, estados de loading/erro/vazio. **Dados sintéticos em memória**, selo "protótipo" | Navegável, axe sem violações críticas, Lighthouse dentro das metas no protótipo |
| ↳ Módulo de chamada diária ✅ (27/11/2026) | Chamada por turma e dia, correção auditada, aba Presença, sugestão de frequência no boletim, pendências no painel (ADR-0012) | E2E e responsividade passando; premissas de calendário e de frequência a validar |
| **2 — Backend** | PostgreSQL + migrações + RLS, API NestJS + OpenAPI, autenticação/MFA, autorização, auditoria, storage privado | Testes de isolamento, autorização e revogação passando |
| **3 — Pedagógico** | Avaliações, notas, registros infantis, motor de regras, autosave real, concorrência, revisão, aprovação, publicação, retificação | Testes de fórmulas e imutabilidade passando; validação pedagógica com a escola |
| **4 — Documentos e responsáveis** | PDF oficial, verificação de integridade, portal da família, ciência, adaptadores de notificação (desligados) | PDF acessível e consistente; testes de acesso a documentos |
| **5 — Homologação** | Auditoria de segurança (ASVS L2), pentest, acessibilidade manual, avaliação pedagógica, validação jurídica, RIPD, políticas | Pendências críticas zeradas |
| **6 — Produção** | Infra, monitoramento, backups, plano de recuperação | Aprovação expressa |

## Futuro (pós-Módulo 1, sem compromisso)
Diário de classe · comunicados · agenda · histórico escolar consolidado · integrações com sistemas oficiais · app mobile · tema escuro · PWA (sem cache de dados confidenciais sem arquitetura específica) · funcionalidades de IA **somente** após RIPD, autorização institucional e revisão humana.
