# Skills, ferramentas e ambiente

Inspecionado em 27/11/2026 e atualizado em 16/12/2026, na sessão do Claude Code (extensão VS Code, Windows 11).

## Ambiente local
| Item | Situação |
|---|---|
| Node.js v26.13.1 / npm 11.20.0 | Disponível |
| Git | Disponível (repositório ativo) |
| Guarda do repositório (`npm run guard`) | Ativa: em `npm run check`, no CI e como hook do Claude Code após cada edição — ver AGENTS.md §3 |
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

## Plugins de terceiros (avaliados antes da instalação)
Avaliação em 15/12/2026: leitura do repositório original, da licença, dos hooks, dos envios de rede e do que cada um grava fora do projeto.

| Plugin | Situação | Avaliação |
|---|---|---|
| `claude-code-setup@claude-plugins-official` (Anthropic, Apache 2.0) | **Instalado** (global, pelo proprietário) | Uma skill somente leitura que recomenda automações. Sem hooks e sem rede. Continua sujeito às regras `deny` de segredos do projeto. |
| `frontend-design@claude-plugins-official` (Anthropic) | **Instalado** (global, pelo proprietário) | Uma skill, sem hooks, sem rede, sem gravar arquivos. Fica subordinada ao DESIGN_SYSTEM e ao ADR-0013 (identidade do colégio). |
| `security-guidance@claude-plugins-official` (Anthropic, Apache 2.0) | **Instalado** (global, pelo proprietário) | Hooks de revisão de segurança: padrões em cada edição; revisão do diff no fim da etapa e em commits, enviada a `api.anthropic.com` (mesmo provedor da sessão). O revisor de commits pode abrir qualquer arquivo, por isso **segredos reais nunca ficam na pasta do projeto** (hoje só há `.env.example`). Regras do projeto em `.claude/claude-security-guidance.md`. Requer Python ≥ 3.10 (há 3.13). |
| `superpowers` (obra, MIT) | Não instalado | Hook local de início de sessão que impõe fluxos (brainstorm, planos em arquivo, TDD); torna tarefas pequenas mais lentas. |
| `caveman` (JuliusBrussee) | **Não recomendado** | Ligado por padrão, impõe respostas telegráficas; `/caveman-compress` reescreve CLAUDE.md e memórias; o instalador completo traz telemetria e proxy. |
| `ponytail` (DietrichGebert, MIT) | Não instalado; aguarda decisão | Hooks locais em `SessionStart`, `SubagentStart` e `UserPromptSubmit`, sem rede. Grava em `~/.claude` e `~/.config/ponytail/`. O comando `band import` lê todo o histórico de conversas. Se for instalado, o `webhookUrl` deve ficar vazio. |
| `gstack` (garrytan, MIT) | **Não recomendado** | Grava hooks no `~/.claude/settings.json` global e exige Bun. A revisão por segundo modelo vem ligada e **envia código ao Codex**, o que viola a regra 1.6 do AGENTS.md. Se for instalado, desligar antes do primeiro uso: `gstack-config set codex_reviews disabled`, `update_check false` e `telemetry off`. |

## Skills especializadas não encontradas
Não há skills específicas de UI/UX Design, Motion Design, Design System, Accessibility audit, Database architecture ou Visual regression instaladas. **Alternativa adotada:** aplicar manualmente as boas práticas (documentadas em DESIGN_SYSTEM, MOTION_SYSTEM, DATABASE e TESTING) e usar ferramentas de código aberto consolidadas (axe-core, Playwright, Lighthouse). Nenhuma skill de terceiros será instalada sem autorização.
