# Semear — Plataforma de Gestão Escolar (codinome provisório)

> **Status: Fase 1 concluída — protótipo navegável com dados sintéticos em memória.** Sem backend, sem autenticação real e sem validade oficial.
> Todo conteúdo de demonstração é **sintético**. Nenhum dado real de alunos deve ser inserido neste repositório.

Plataforma web multi-instituição para gestão escolar. O primeiro módulo é **Boletins e Acompanhamento do Desenvolvimento**, cobrindo da educação infantil (acompanhamento qualitativo, BNCC) ao ensino fundamental (avaliação configurável pelo regimento escolar).

## Documentação

| Documento | Conteúdo |
|---|---|
| [PRODUCT.md](PRODUCT.md) | Visão, escopo, perfis, princípios do produto |
| [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) | Requisitos funcionais e não funcionais |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Arquitetura, stack, estrutura de diretórios |
| [DATABASE.md](DATABASE.md) | Modelo de dados, multi-tenancy, RLS, imutabilidade |
| [PERMISSIONS.md](PERMISSIONS.md) | Matriz de permissões (RBAC + escopo) |
| [SECURITY.md](SECURITY.md) | Estratégia de segurança, ASVS L2 |
| [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md) | Modelagem de ameaças (STRIDE) |
| [PRIVACY.md](PRIVACY.md) | Governança LGPD, papéis, direitos dos titulares |
| [docs/DATA_INVENTORY.md](docs/DATA_INVENTORY.md) | Inventário de dados pessoais |
| [COMPLIANCE.md](COMPLIANCE.md) | Matriz de conformidade |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Identidade visual e tokens |
| [MOTION_SYSTEM.md](MOTION_SYSTEM.md) | Sistema de animações |
| [docs/NAVIGATION.md](docs/NAVIGATION.md) | Mapa de navegação e rotas |
| [TESTING.md](TESTING.md) | Estratégia de testes |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Ambientes e implantação |
| [ROADMAP.md](ROADMAP.md) | Fases e evolução |
| [docs/TOOLING.md](docs/TOOLING.md) | Skills e ferramentas disponíveis |
| [docs/adr/](docs/adr/) | Architecture Decision Records |
| [AGENTS.md](AGENTS.md) | **Regras obrigatórias para agentes de IA** |
| [CHANGELOG.md](CHANGELOG.md) | Registro de mudanças |

## Pré-requisitos (a partir da Fase 1)

| Ferramenta | Situação nesta máquina (27/11/2026) |
|---|---|
| Node.js (linha LTS ativa) | v26.13.1 instalado |
| npm | 11.20.0 instalado |
| Git | **Não instalado** — necessário para versionamento e varredura de segredos |
| Docker Desktop (ou Podman) | **Não instalado** — necessário a partir da Fase 2 (PostgreSQL, MinIO) |

## Instalação e execução

```bash
npm install --ignore-scripts      # dependências fixadas (ver ADR-0010)
npx playwright install chromium firefox webkit   # somente para testes E2E
npm run dev                       # http://localhost:5173
npm run preview                  # gera o build de produção e abre em http://localhost:4173
```

### Verificação

| Comando | O que faz |
|---|---|
| `npm run typecheck` | TypeScript estrito em todo o monorepo |
| `npm run lint` | ESLint (proíbe `dangerouslySetInnerHTML`, `eval` e armazenamento persistente no navegador) |
| `npm test` | Testes unitários e de integração (Vitest) |
| `npm run test:e2e` | E2E em Chromium, Firefox, WebKit e celular (Playwright + axe-core) |
| `npm run test:perf` | Core Web Vitals isolados (CPU 4× mais lenta, 4G lenta) |
| `npm run check` | Todos os anteriores, em sequência |

### Estrutura

`apps/web` (SPA) · `packages/tokens` · `packages/ui` (design system) · `packages/illustrations` · `packages/contracts` (permissões, máquina de estados, schemas, hash) · `packages/grading-engine` (motor de regras avaliativas). Detalhes em [ARCHITECTURE.md](ARCHITECTURE.md).

No protótipo, use o seletor **Visualizar como** (banner superior) para alternar entre os perfis Gestão e Professor(a). Recarregar a página restaura os dados fictícios.

## Segurança

Leia [AGENTS.md](AGENTS.md) e [SECURITY.md](SECURITY.md) antes de contribuir. Segredos nunca entram no repositório; use [.env.example](.env.example) como referência com valores fictícios.
