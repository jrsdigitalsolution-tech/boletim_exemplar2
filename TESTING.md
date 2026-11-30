# TESTING.md — Estratégia de testes

Regra: **nenhuma funcionalidade é declarada concluída sem evidência de verificação** (saída de testes no CI ou relatório anexado).

## Camadas

| Tipo | Ferramenta | Escopo |
|---|---|---|
| Unitário | Vitest | Motor de regras, máquina de estados, utilitários, hooks |
| Componente | Vitest + Testing Library + `vitest-axe`/axe-core | Componentes do design system e de domínio, estados e teclado |
| Integração (API) | Vitest + Supertest + PostgreSQL real em container (Testcontainers) | Rotas, guards, RLS, transações |
| E2E | Playwright (Chromium, WebKit, Firefox; viewports mobile/tablet/desktop) | Fluxos principais |
| Acessibilidade | `@axe-core/playwright` + checklist manual (NVDA, VoiceOver) | Todas as páginas |
| Regressão visual | Playwright `toHaveScreenshot` com dados sintéticos fixos e animações desligadas | Componentes e telas-chave |
| Desempenho | Lighthouse CI + Playwright com CPU throttling 4× e rede "Slow 4G" | Metas RNF01 |
| Segurança | SAST (Semgrep/CodeQL), `npm audit`/OSV, gitleaks, ZAP baseline (DAST) em homologação | CI e Fase 5 |
| Concorrência | Testes de integração com requisições paralelas | Publicação, edição |
| Backup | Restauração automatizada em ambiente isolado + checagem de hashes | Trimestral |

## Testes obrigatórios específicos

| # | Comprova que… | Tipo |
|---|---|---|
| T-AUTHZ-01 | Professor não acessa turmas/alunos não atribuídos (todas as rotas, IDs válidos de outra turma) | Integração |
| T-AUTHZ-02 | Responsável não acessa outro aluno, nem aluno com restrição | Integração + E2E |
| T-TENANT-01 | Instituição A não lê/escreve dados da B — via API **e** via SQL direto com `app.tenant_id` de A | Integração |
| T-TENANT-02 | Sem `app.tenant_id` definido, consultas retornam zero linhas | Integração |
| T-IMMUT-01 | `UPDATE`/`DELETE` em versão publicada falha no app e no banco (também como gestor) | Integração |
| T-RECT-01 | Retificação cria nova versão e preserva a anterior consultável | Integração |
| T-PUB-01 | Publicação repetida/concorrente com a mesma chave gera uma única versão | Concorrência |
| T-CALC-* | Todas as fórmulas: médias ponderadas, arredondamentos, recuperações, ausente×zero×dispensa×pendente, casos de borda (pesos zero, nenhuma avaliação) — testes por tabela + *property-based* (fast-check) | Unitário |
| T-DOC-01 | PDF privado não é acessível por URL direta do storage nem sem sessão | Integração |
| T-LOG-01 | Dados marcadores (senha, token, nome de aluno, parecer) não aparecem nos logs | Integração |
| T-REVOKE-01 | Permissão/vínculo revogado deixa de valer na requisição seguinte | Integração |
| T-NET-01 | Queda de conexão durante edição não perde texto e não salva em storage persistente | E2E |
| T-CONC-01 | Edição simultânea gera conflito explícito (409), nunca sobrescrita silenciosa | Integração + E2E |
| T-INF-01 | Turma infantil não aceita avaliação numérica nem resultado de aprovação | Unitário + Integração |
| T-STORAGE-01 | Nenhum dado de aluno em `localStorage`/`sessionStorage`/IndexedDB após uso | E2E |

## Dados de teste

Exclusivamente sintéticos, gerados por *seed* determinístico (nomes fictícios de lista própria, sem pessoas reais). Proibido importar dados reais, inclusive anonimizados, sem autorização e RIPD.

## Evidências — Fase 1 (27/11/2026, protótipo com dados sintéticos)

| Verificação | Resultado |
|---|---|
| `npm run typecheck` | sem erros |
| `npm run lint` | 0 erros (1 aviso informativo do React Compiler sobre `watch()` do React Hook Form) |
| `npm test` — Vitest | **80/80** (motor de regras com testes de propriedade, contratos, contraste dos tokens, API simulada, salvamento automático) |
| `npm run test:e2e` — Playwright | **115 aprovados, 0 falhas, 0 instáveis** em Chromium, Firefox, WebKit e Pixel 7 (2 execuções consecutivas); 21 ignorados por desenho |
| `npm run test:perf` | LCP **2,33 s**, CLS **0,000** (CPU 4×, 4G lenta, Chromium) |
| `npm audit` | 0 vulnerabilidades |

Cobertura por requisito: T-AUTHZ-01/02, T-TENANT-01 (no nível da API simulada; o RLS será testado na Fase 2), T-IMMUT-01 (camada de aplicação), T-PUB-01 (cliques concorrentes), T-CALC-*, T-REVOKE-01, T-NET-01, T-CONC-01, T-INF-01, T-STORAGE-01; responsividade (14 viewports × 7 telas), áreas seguras simuladas e alvos de toque.

### Módulo de chamada diária (27/11/2026, ADR-0012)

`npm run check` encerrou com código de saída 0:

| Verificação | Resultado |
|---|---|
| `typecheck` / `lint` | sem erros (o mesmo aviso informativo de antes) |
| Vitest | **97/97**: datas letivas, marcações, sequência de faltas (testes de propriedade), permissões e regras da API (escopo, datas, trava de período, `rowVersion`, conclusão, correção auditada, sugestão de frequência) |
| Playwright | **154 aprovados, 0 falhas**, 22 ignorados por desenho. Cobertura: fluxo docente (registro, conclusão, correção, histórico), fila com animação (próximo aluno no topo, justificada só sai com o motivo, "Desfazer", foco do teclado), fluxo da gestão, aba Presença, sugestão no editor e responsividade da chamada em 14 viewports |
| Estabilidade | o teste da fila foi repetido 8× nos 4 projetos (64/64) |
| Desempenho | LCP **1,60 s**, CLS **0,000** |

### Versão exclusiva para celular (28/11/2026, ADR-0011 adendo)

`npm run check` encerrou com código de saída 0:

| Verificação | Resultado |
|---|---|
| Lint | 0 erros |
| Vitest | 97/97 |
| Playwright | **174 aprovados, 0 falhas**, 30 ignorados por desenho (inclui o carrossel do calendário) |
| Desempenho | LCP 1,91 s, CLS 0,000 |

Cobertura nova:
- **`e2e/mobile.spec.ts`:**
  - nenhuma tela alarga a página com emulação `isMobile` (Chrome Android);
  - título que encolhe e botão voltar;
  - ações em ícones;
  - filtros em chips com painel inferior;
  - faixa de alunos;
  - gesto de deslizar com toque real via CDP;
  - abas fixas;
  - painel da conta com selo.
- **Suítes existentes:** reconhecem as variantes do celular nos helpers `switchProfile`, `nextStudent`, `firstStudentLink` e `isMobileViewport`.

### Papel de parede e correção da leitura de LCP (28/11/2026)

| Verificação | Resultado |
|---|---|
| Vitest | 97/97 |
| Playwright | **174 aprovados, 0 falhas** |
| `test:perf` | **reprovado: LCP 2,8 s** (meta de 2,5 s, com CPU 4× mais lenta e 4G lenta) |

**Correção de leitura:** os LCPs de 1,6 a 1,9 s registrados antes mediam um elemento da tela de carregamento, não o conteúdo real.
- A medição alternada (com e sem o papel de parede) mostrou que o conteúdo real (cartões) aparece no mesmo instante nas duas versões, entre 4,0 e 5,6 s com essa limitação. O papel de parede, revelado depois da primeira tela, **não atrasa nada**.
- Com o papel de parede, o LCP passou a apontar o subtítulo real da página.
- A meta de 2,5 s, portanto, não era atendida de verdade nessa condição extrema.

**Próximo passo proposto:** otimizar o caminho crítico. Hoje os dados e o Zod (~90 kB) só começam a baixar depois que o app monta, em cascata. Ainda não foi feito porque, com a máquina sob carga, as medições ficaram instáveis demais (2,5 a 5,0 s) para comprovar o ganho.

**Limitações conhecidas:**
- **axe-core no Firefox:** desativado, porque a injeção do axe seguida da abertura de popovers derruba o processo da página no Firefox 159 do Playwright (reproduzido isoladamente). A auditoria roda em Chromium e WebKit; os testes funcionais rodam nos quatro projetos.
- **Firefox:** o teste de responsividade não roda nele (o layout é verificado nos motores de Android e iOS).
- **Ainda não executados:** teste manual com NVDA/VoiceOver, SAST/DAST e gitleaks (o Git não está instalado).
