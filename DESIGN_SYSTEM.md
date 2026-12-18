# DESIGN_SYSTEM.md — Design System preliminar

## 1. Direção visual

**Conceito: "Jardim de aprendizagem."** Um ambiente calmo, de luz natural, em que o crescimento de cada criança é mostrado como cultivo (brotos, folhas, camadas que se somam), e não como competição. A referência de qualidade é o cuidado de apps premium do iOS (tipografia generosa, profundidade sutil, movimento físico), sem copiar interfaces, ícones ou padrões proprietários.

Traços distintivos (para não parecer template):
- **Superfícies em camadas de "papel suave"**: cards brancos sobre fundo verde-acinzentado, com sombra difusa de duas camadas e borda de 1 px quase invisível.
- **Papel de parede "Semear"** (`apps/web/src/styles/doodles.svg`): doodles escolares **originais**, inspirados no estilo de fundo de apps de mensagens (lápis, livro, maçã, régua, broto, estrela, avião de papel, ABC/123, globo, mochila, pincel, lupa, sol etc.).
  - Traço verde contínuo, num bloco de cerca de 40 desenhos, exibido em 280 px (240 px no celular), para um padrão bem preenchido.
  - Camada fixa atrás do conteúdo, com `--wallpaper-opacity: 0.085`.
  - Só o fundo recebe a textura; cards e superfícies continuam sólidos.
  - O contraste do texto secundário sobre o traço é ≥ 5:1. Não aparece na impressão.
  - Revelado com fade depois que a primeira tela assenta (`main.tsx`); a imagem só é associada nesse momento.
- **Barras de rolagem invisíveis** em todo o app (`scrollbar-width: none` e `::-webkit-scrollbar`), por decisão do proprietário. A rolagem e o foco por teclado continuam funcionando.
- **Cantos levemente arredondados e consistentes** (cartões 10 px, controles e chips 6 px, selos 4 px). Círculo só em fotos, pontos e botões redondos de ícone; nada de pílulas (decisão do proprietário, 16/12/2026).
- **Ilustrações de "argila digital"** como âncora emocional nas telas de entrada, estados vazios e cards de turma — nunca como enfeite em telas de trabalho denso (editor).
- **Indicadores de progresso em forma de anel/broto**, não barras genéricas; nunca usados para comparar alunos.
- **Densidade adaptável**: modo confortável (padrão) e compacto (editor/tabelas).

Evitar: gradientes chamativos, glassmorphism, neon, sombras duras, dashboards cheios de gráficos sem pergunta clara.

## 2. Cores

> **Atualização (15/12/2026, [ADR-0015](docs/adr/0015-predominancia-do-azul-e-padroes-mobile.md)):** o **azul da logo passa a predominar**:
> - primária `#1738C8` (azul CRP);
> - marinho `#0B1F5C` na barra lateral e nas superfícies de marca;
> - fundo porcelana `#F3F6FB`;
> - verde `#066B1F` e limão `#C8E801` como acentos (sucesso, indicador ativo, anel da logo).
>
> Cartões são brancos e a cor fica no selo do ícone. O que vem abaixo é histórico.

> **Atualização (30/11/2026, ADR-0013):** a paleta foi harmonizada com a logo do Colégio Prof.(a) Rosana Ponte. Primária `#035219` (verde institucional), secundária `#0D3DE1` (azul do monograma), gráficos `#09831E`, decorativos `#0BBB22` e `#C8E801`, e fundos de card tingidos (`--tint-*`). Os valores abaixo da paleta original ficam como histórico; a fonte da verdade é `packages/tokens/src/tokens.css`, com contraste verificado por teste.

### Paleta base (fornecida) e verificação de contraste
Razões calculadas pela fórmula WCAG 2.x (luminância relativa); **serão revalidadas por ferramenta automatizada na Fase 1**.

| Token base | Hex | Sobre `#FFFFFF` | Sobre `#F5F8F4` | Uso permitido |
|---|---|---|---|---|
| green-800 (primária) | `#245C45` | ≈ 7,8 : 1 ✅ AAA | ≈ 7,3 : 1 ✅ | Texto de destaque, botão primário, links, foco |
| green-400 (secundária) | `#6DA88A` | ≈ 2,8 : 1 ❌ | ≈ 2,6 : 1 ❌ | **Somente decorativo** (ilustrações, preenchimentos de gráficos com rótulo textual, fundos). Não usar para texto nem para borda de controle |
| green-100 (suave) | `#DCEDE2` | — | — | Fundos de seleção, chips, hover. `#245C45` sobre ele ≈ 6,4 : 1 ✅ |
| bg | `#F5F8F4` | — | — | Fundo da aplicação |
| white | `#FFFFFF` | — | — | Superfícies |
| ink-900 (texto) | `#20332A` | ≈ 13,4 : 1 ✅ AAA | ✅ | Texto principal |

### Ajustes propostos
| Novo token | Hex | Motivo |
|---|---|---|
| green-600 | `#3F7A5E` | Versão acessível da secundária para texto/ícones (≈ 5,0 : 1 sobre branco) |
| green-900 | `#1A4534` | Hover/pressed do botão primário |
| ink-700 | `#4A5E54` | Texto secundário (meta ≥ 4,5 : 1 — validar) |
| ink-500 | `#5E6F66` | Texto sutil e placeholders (≥ 4,5 : 1 sobre fundo — **verificado por teste**) |
| line-200 | `#E3EAE5` | Divisores decorativos |
| line-400 | `#7D8E85` | Borda de inputs (≥ 3 : 1, WCAG 1.4.11 — **verificado por teste**) |
| chart-series | `#1F7A52` | Série única de gráficos (validada: banda de luminosidade, croma e contraste ≥ 3 : 1) |
| status-success | `#2F6B4F` / fundo `#E3F1E8` | Sucesso |
| status-warning | `#7A4F00` / fundo `#FBF0D9` | Avisos de sistema e etapas de processo (selo de protótipo, modo de correção, "aguardando revisão") |
| status-danger | `#A33A2B` / fundo `#FBE7E4` | Erro de sistema/validação, **faltas e alertas de atenção** (faltas seguidas, pendências, chamada pendente) — decisão do proprietário em 28/11/2026, que substitui a regra anterior de âmbar |
| status-info | `#2F5D8A` / fundo `#E5EEF7` | Informação |
| accent-sun / sky / clay | `#F2C46D` / `#9CC7E0` / `#E8A989` | Somente ilustrações e cards de etapa |

Status sempre acompanhado de ícone + texto (não depender só da cor).

### Tokens semânticos (exemplo)
```css
:root {
  --color-bg: #F5F8F4;
  --color-surface: #FFFFFF;
  --color-surface-muted: #EEF4EF;
  --color-text: #20332A;
  --color-text-muted: #4A5E54;
  --color-primary: #245C45;
  --color-primary-hover: #1A4534;
  --color-on-primary: #FFFFFF;
  --color-accent-soft: #DCEDE2;
  --color-border: #8A9A91;
  --color-divider: #E3EAE5;
  --color-focus-ring: #245C45;
}
```
**Tema por instituição:** a escola pode definir cor primária e logotipo; o sistema valida o contraste da cor escolhida e, se reprovar, gera automaticamente variante escurecida para texto. Tema escuro: planejado (tokens já preparados), não prioritário na Fase 1.

## 3. Tipografia

- **Manrope** (títulos e números de destaque) + **Inter** (interface e texto) — ambas sob SIL Open Font License, **auto-hospedadas** (sem Google Fonts em runtime, por privacidade e desempenho), formato WOFF2 variável, subset latino.
- Escala (rem, base 16 px): `display 2.25/1.15 · h1 1.75/1.2 · h2 1.375/1.25 · h3 1.125/1.3 · body 1/1.5 · body-sm 0.875/1.45 · caption 0.75/1.4`.
- Números tabulares (`font-variant-numeric: tabular-nums`) em notas e frequências.
- Pesos limitados: 400, 500, 600, 700.

## 4. Espaçamento, grid, forma, elevação

- Espaçamento em escala de 4 px: `4 8 12 16 20 24 32 40 48 64`.
- Grid: 4 colunas (< 640 px), 8 (640–1024), 12 (≥ 1024); gutter 16/24 px; conteúdo máx. 1280 px.
- Breakpoints: `sm 640 · md 768 · lg 1024 · xl 1280`.
- Raios: `sm 4 · md 6 · lg 8 · xl 10 · 2xl 12 · full` (`full` só para círculos).
- Elevação (sombras suaves em duas camadas, cor da tinta com baixa opacidade):
  - `e1: 0 1px 2px rgb(32 51 42 / .06), 0 1px 1px rgb(32 51 42 / .04)`
  - `e2: 0 4px 12px rgb(32 51 42 / .07), 0 1px 3px rgb(32 51 42 / .05)`
  - `e3: 0 12px 32px rgb(32 51 42 / .10), 0 2px 6px rgb(32 51 42 / .05)` (modais, popovers)
  - `--shadow-lift`: ampla + curta + filete de 1 px. É usada em blocos de destaque, como a faixa e as listas da Revisão.
- Foco: anel de 2 px `--color-focus-ring` + offset 2 px, sempre visível em navegação por teclado (`:focus-visible`), área mínima de alvo 24×24 px (WCAG 2.5.8), preferencialmente 44×44 px em toque.

## 5. Iconografia e ilustração

- Lucide, traço 1,75 px, tamanhos 16/20/24. Ícones decorativos com `aria-hidden`; ícones de ação com rótulo acessível.
- **Biblioteca "Argila"** (`packages/illustrations`): livros, lápis, mochila, plantas/brotos, blocos, globo, letras, números, formas, estrelas. Estilo: formas arredondadas, iluminação difusa superior-esquerda, sombra de contato suave, paleta pastel derivada dos tokens.
  - **Fase 1:** ilustrações vetoriais (SVG) com sombreamento suave por gradientes radiais discretos — leves, nítidas, temáveis.
  - **Produção:** renders 3D (Blender) exportados em AVIF + WebP, 1x/2x, com `alt` vazio quando decorativas. Fonte dos assets definitivos **requer decisão** (ver ROADMAP/decisões).
  - Nunca fotos reais de crianças em conteúdo demonstrativo. Se algum asset for gerado por IA, isso será indicado nos créditos.

## 6. Componentes (inventário)

Base (`packages/ui`, sobre React Aria Components): Button (primary, secondary, ghost, danger; tamanhos sm/md/lg; estado loading) · IconButton · TextField · TextArea (com contador) · NumberField (notas, com locale pt-BR) · Select · ComboBox · Checkbox · RadioGroup · Switch · SegmentedControl · Tabs · Card · Table (ordenação, seleção, paginação, sticky header) · Modal · Drawer/Sheet (mobile) · Popover · Tooltip · Toast (região `aria-live`) · Skeleton · Avatar (iniciais como padrão; foto só autorizada) · Badge/StatusPill · ProgressRing · EmptyState · ErrorState · Breadcrumbs · Sidebar · Topbar · Pagination · SearchField (debounce) · DateField · SaveIndicator · ConflictDialog · PrototypeBanner.

Domínio: ClassCard · StudentCard/StudentRow · ReportCardStatus · ExperienceFieldPanel · GradeGrid · OpinionEditor · TimelineItem · VersionBadge · IntegrityBadge.

Cada componente terá: props tipadas, estados (default, hover, focus, active, disabled, loading, error), documentação de acessibilidade e teste com axe.

## 7. Estado da implementação (Fase 1)

- O contraste de todos os pares de cor semânticos é verificado por teste automatizado (`packages/tokens/src/tokens.test.ts`). O tema institucional escurece automaticamente cores sem contraste AA (`accessiblePrimary`).
- **Implementados** em `packages/ui`: Button, IconButton, TextField, TextArea (contador), NumberField (pt-BR), Select, SearchField, RadioGroup, Switch, Checkbox, Tabs, SegmentedControl (com rótulos recolhíveis), Breadcrumbs, Pagination, Modal (bottom sheet no celular), Drawer, Tooltip, Toast, Skeleton, LoadingRegion, EmptyState, ErrorState, SaveIndicator, PrototypeBanner, StatusPill, ProgressRing, Card, Avatar, DataTable e Stat.
- **Componentes de domínio** em `apps/web`: ClassCard, StudentCard/linha de lista, ReportCardView, formulários Fundamental e Infantil, IntegrityBadge e ConflictDialog.
- **Chamada diária** (ADR-0012):
  - ClassHeader com abas por rota ("Alunos | Chamada");
  - faixa da semana com status por dia (ícone + texto);
  - seletor de presença por aluno: grupo de rádio segmentado, com Presente em verde, Falta em vermelho e Justificada em azul. A seleção aparece por borda e fundo, não só por cor. No celular, cada linha é uma célula com o seletor em largura total e alvos de 44 px;
  - chips de motivo da justificativa;
  - AbsenceStreakBadge (alerta informativo);
  - calendário mensal de presença como tabela acessível;
  - AttendanceSuggestion no editor de boletins.
- **Pendentes** (Fase 2+): DateField e ComboBox (telas de configuração).
- **Celular** (ADR-0011 e adendo):
  - estrutura geral: barra de abas inferior, listas agrupadas, bottom sheets, áreas seguras, tipografia fluida e container queries;
  - versão exclusiva:
    - **título grande que encolhe** para a barra translúcida;
    - **botão voltar**;
    - **ações em ícones**, por `Button collapseLabel` ou `.collapse-link`;
    - **`ChipSelect`** (filtro em chip com painel inferior);
    - **`.h-scroll`** (faixa rolável com encaixe);
    - **`Tabs` em chips**, com `sticky` opcional;
    - **`MobileHint`** (ⓘ + painel inferior);
    - **faixa de alunos** com gesto de deslizar;
    - grupo de rádio como **seletor segmentado**;
    - **listas agrupadas** (bloco único com divisórias) e **títulos de seção em maiúsculas**;
    - **cabeçalho de cartão de contato** (`PageHeader centered` numa placa branca, com a barra de atalhos no pé: colunas iguais separadas por fios, ícone sobre rótulo, sem botões redondos);
    - **contadores nas abas**.

## Folha do documento e resumos em casas

- **Folha do documento** (perfil do aluno: boletim atual e boletim do ano): um só bloco branco. No topo, uma faixa com o que é o documento, a situação e as ações (baixar como `IconButton` com nome acessível; "Abrir no editor" com rótulo), presa à folha por um fio. Não há cartão separado em cima nem moldura dupla; a faixa não sai na impressão (`.no-print`).
- **Documento não oficial**: selo em forma de carimbo âmbar (`--color-warning` sobre `--color-warning-soft`, contorno `currentColor`), com ícone e texto por extenso. Não usa maiúsculas.
- **Matérias no celular**: blocos separados por fios, sem cartão dentro da folha. No boletim do ano, os quatro bimestres ficam em colunas divididas por fios finos. Abaixo, uma faixa com "Média anual/parcial", com rótulo e número centralizados. A frequência é uma só no ano (vem da chamada diária) e fica no rodapé. A área da média recebe a cor clara da situação (`*-soft`), e o selo ao lado do nome diz a situação por extenso.
- **Resumo em casas** (frequência): uma folha branca com quatro casas do mesmo molde. Ficam em 4 colunas no computador e em 2 × 2 no celular, separadas por fios. A cor de status fica só no selo do ícone. A subgrade alinha os números entre as casas.
- **Calendário de presença**: o mês inteiro, de segunda a sexta, sempre com 5 semanas e células de 44 px. Os dias úteis fora do bimestre aparecem só como número apagado, e o leitor de tela anuncia a situação de cada dia. No celular, a nota explicativa fica atrás de um ⓘ.

## Post-its (papel, tinta e fita)

- Papéis: `--lime-100`, `--blue-100`, `--green-100`, `--sun-100`. Tintas aprovadas: `ink-900`, `ink-700`, `green-800`, `blue-700`, `navy-900`, todas com contraste ≥ 4,5:1, testado em `tokens.test.ts`.
- Fitas: `--tape-lime`, `--tape-sky`, `--tape-sun`, `--tape-clay`. São translúcidas, só enfeite e nunca levam texto.
- Em listas, aplique `.postit-mix` no contêiner para alternar papel, tinta e fita pela posição. Cada post-it lê `var(--paper)`, `var(--ink)` e `var(--tape)`, com limão como padrão. Fora de listas (ex.: o bloco de recados do painel, que muda de ordem), use `.mix-1` a `.mix-4` direto no post-it.
- Papel com significado (etapa da turma, faltas seguidas) define o próprio `--paper`; nesse caso, só a fita varia.
- Inclinação de até ±1,5°. O post-it endireita ao apontar e fica parado com movimento reduzido.

