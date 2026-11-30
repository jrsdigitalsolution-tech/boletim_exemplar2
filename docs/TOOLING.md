# Skills, ferramentas e ambiente

Inspecionado em 27/11/2026, na sessão do Claude Code (extensão VS Code, Windows 11).

## Ambiente local
| Item | Situação |
|---|---|
| Node.js v26.13.1 / npm 11.20.0 | Disponível |
| Git | **Ausente** — bloqueia versionamento, hooks e varredura de segredos |
| Docker | **Ausente** — necessário na Fase 2 |
| Sandbox de comandos do agente | Indisponível no Windows nativo |

## Skills/ferramentas do agente disponíveis e uso previsto
| Recurso | Uso | Observação |
|---|---|---|
| `dataviz` (skill) | Gráficos do dashboard e da evolução | Disponível |
| `run` (skill) | Executar e inspecionar o protótipo | Disponível |
| `code-review`, `security-review`, `simplify` (skills) | Revisão de código e segurança a cada fase | Disponível |
| `update-config` (skill) | Regras de permissão do agente | Usada nesta fase |
| `anthropic-skills:pdf` | Inspecionar PDFs gerados (Fase 4) | Disponível |
| Navegador integrado / Claude in Chrome | Teste visual manual | Requer habilitação pelo usuário |
| Playwright, axe-core, Vitest, Lighthouse CI | Testes | Serão instalados como dependências de desenvolvimento do projeto (Fase 1), após verificação |
| MCP `supabase-crm`, `supabase-erp` | — | **Bloqueados**: pertencem a outros projetos, sem relação com este |
| MCP Claude Docs | — | Não utilizado (documentação vive no repositório) |

## Skills especializadas não encontradas
Não há skills específicas de UI/UX Design, Motion Design, Design System, Accessibility audit, Database architecture ou Visual regression instaladas. **Alternativa adotada:** aplicar manualmente as boas práticas (documentadas em DESIGN_SYSTEM, MOTION_SYSTEM, DATABASE e TESTING) e usar ferramentas de código aberto consolidadas (axe-core, Playwright, Lighthouse). Nenhuma skill de terceiros será instalada sem autorização.
