# MOTION_SYSTEM.md — Sistema de animações

## 1. Princípios

1. **Movimento explica**: mostra de onde algo veio e para onde foi (card → página de detalhes; item salvo → indicador).
2. **Curto e físico**: durações entre 120 e 360 ms; molas criticamente amortecidas, sem "quique" exagerado.
3. **Nunca bloqueia**: a interação está disponível imediatamente; nenhuma animação atrasa dados já disponíveis; nenhum carregamento artificial.
4. **Só propriedades compostas**: `transform` e `opacity` (e `clip-path`/`filter` com moderação). Nada de animar `width`, `height`, `top`, `left` — usar layout animations do Motion (FLIP).
5. **Respeita o usuário**: `prefers-reduced-motion: reduce` troca deslocamentos/escala por *fade* curto (≤ 120 ms) ou nenhum movimento; animações em loop são desativadas.

## 2. Motion tokens (`packages/tokens/motion.ts` + CSS vars)

| Token | Valor | Uso |
|---|---|---|
| `duration.instant` | 80 ms | Feedback de pressão, troca de ícone |
| `duration.fast` | 140 ms | Hover, foco, tooltip |
| `duration.base` | 220 ms | Abas, expansão, toasts |
| `duration.slow` | 320 ms | Modais, drawers, transição de página |
| `duration.emphasis` | 480 ms | Celebração de conclusão (uso raro) |
| `ease.standard` | `cubic-bezier(0.2, 0, 0, 1)` | Movimento geral |
| `ease.enter` | `cubic-bezier(0.05, 0.7, 0.1, 1)` | Entradas (desacelera) |
| `ease.exit` | `cubic-bezier(0.3, 0, 0.8, 0.15)` | Saídas (acelera, mais curtas) |
| `--ease-soft` (CSS) | `cubic-bezier(0.2, 0.75, 0.22, 1)` | Mudanças de estado e entradas suaves (160–260 ms) |
| `spring.gentle` | `{ type: "spring", stiffness: 260, damping: 30, mass: 1 }` | Layout, cards |
| `spring.snappy` | `{ type: "spring", stiffness: 420, damping: 34 }` | Toggles, segmented control |
| `distance.sm / md` | 4 px / 12 px | Deslocamento de entrada |
| `scale.press` | 0.97 | Botões e cards pressionados |
| `stagger.list` | 30 ms (máx. 8 itens animados; demais aparecem juntos) | Listas |

## 3. Catálogo de padrões

| Padrão | Comportamento | Redução de movimento |
|---|---|---|
| Transição de página | Saída: fade 120 ms; entrada: fade + translateY 8 px, 240 ms | Fade 100 ms |
| Card → detalhe (turma → alunos; aluno → perfil) | Elemento compartilhado (`layoutId`) para ilustração/título/avatar, `spring.gentle` | Fade cruzado |
| Lista escalonada | Fade + translateY 6 px, stagger 30 ms, apenas na primeira renderização | Sem stagger |
| Botão | Hover: elevação e1→e2; press: `scale.press` 80 ms | Só cor |
| Modal | Overlay fade 200 ms; painel scale 0.96→1 + fade, 260 ms | Fade |
| Drawer/Sheet | translateX/Y 100%→0, `ease.enter` 320 ms; arrastar para fechar no mobile | Fade |
| Abas | Indicador desliza (`layoutId`); conteúdo fade 160 ms | Indicador sem deslizar |
| Expandir/recolher | Altura via layout animation + fade do conteúdo | Instantâneo |
| Skeleton | Brilho (shimmer) suave 1,6 s apenas após 300 ms sem dados | Estático |
| Salvamento | `Salvando…` (spinner 12 px) → `Salvo` com check desenhado (pathLength) 240 ms; desaparece após 2 s | Troca de texto |
| Erro | Campo: borda + mensagem com fade; sem "tremida" | Igual |
| Sucesso de publicação | Selo de integridade com leve escala 0.9→1 e brilho único | Fade |
| Gráficos | Barras/anéis crescem 400 ms na primeira exibição | Sem animação |
| Toast | Entra de baixo 220 ms, sai 160 ms; pausa ao focar/hover | Fade |
| Cartão de turma | Mouse/toque: o post-it "descola" (fica reto e sobe 2 px, sombra maior); adesivo gira de −6° para 4° (`--ease-soft`, 220 ms); bolinhas dos boletins prontos pulam 3 px em onda (22 ms entre elas) | Tudo parado (a inclinação do papel é estática) |
| Bloco de recados (painel) | Arrastar a folha (ou tocar na de baixo, ou setas) | Papel em 3D preso pelo alto: ao puxar, a folha levanta em direção a quem olha, curva para o lado do gesto e ganha sombra e brilho. Ao soltar além do limite, dá um puxão curto para cima (o rasgo) e flutua para o lado, girando e caindo (800 ms). Abaixo do limite, volta com mola macia. Com movimento reduzido, a troca é imediata. |
| Fila da revisão | A etapa escolhida (Revisar/Publicar) desliza a pílula branca (`layoutId`, `spring.snappy`). Ao aprovar, a etiqueta do boletim troca com um leve "pulo" (escala 0,85→1). Ao publicar ou devolver, a linha recolhe a altura com fade (220 ms, `--ease-soft`) e as de baixo sobem | Troca imediata |
| Pilha da chamada (cartões) | Só o cartão de cima arrasta (x e y). Ele gira até 12° conforme o deslocamento e os carimbos ganham opacidade proporcional por variáveis CSS (`--present`, `--absent`, `--skip`). Abaixo do limite (100 px ou 500 px/s), volta por mola (`bounceStiffness` 320, `bounceDamping` 24). Acima do limite, sai na direção da escolha: 560 px para o lado com 24°, ou 640 px para cima, em `duration.slow` com `ease.exit`; Justificada desce e encolhe. Os cartões de trás avançam com `spring.snappy` (escala 1 − 0,05 × profundidade, 14 px abaixo). A pressão longa preenche um anel ao redor da foto em 450 ms (`--hold`). Nada se move ao abrir a tela: só em resposta ao gesto, ao botão ou à tecla | Saída e avanço viram um fade de `duration.fast`; o arraste continua acompanhando o dedo |
| Fila da chamada | A escolha fica visível por 450 ms (mudar de ideia reinicia a contagem). A linha sai para a direita (72 px + fade, 220 ms, `ease.exit`), as de baixo sobem com `spring.gentle` (layout/FLIP) e o aluno reaparece no fim, em "Marcados". O foco do teclado passa ao próximo aluno e uma região `aria-live` anuncia "Nome: situação. Próximo: …". A linha em saída fica `inert`/oculta da árvore de acessibilidade. "Desfazer" devolve o último aluno ao seu lugar | Sem deslocamento; troca imediata de posição |

## 4. Implementação

- `<MotionConfig reducedMotion="user">` no topo da aplicação.
- Tokens importados de `@semear/tokens` (`motion.duration`, `motion.ease`, `motion.spring`); a preferência de movimento reduzido é aplicada globalmente pelo `MotionConfig` e pelas variáveis CSS.
- Microinterações simples em CSS (`transition` com as variáveis `--motion-*`), Motion para layout/presença/elementos compartilhados.
- Rotas carregadas com `lazy`; transição só ocorre quando o chunk chegou — skeleton contextual em vez de tela branca.
- Orçamento: nenhuma animação pode causar *long task* > 50 ms; verificar no Performance panel e com testes Playwright em CPU 4× mais lenta.

## 5. Decisões de implementação (Fase 1)

- **LazyMotion + `m.*`**: o pacote inicial leva só o núcleo, e as funcionalidades de animação (`domMax`, incluindo layout) carregam de forma assíncrona. O JavaScript inicial caiu de cerca de 204 kB para 174 kB comprimidos.
- **Transições entre páginas** usam a View Transitions API (prop `viewTransition` do React Router), com elementos compartilhados entre o card da turma e o cabeçalho da turma e entre o avatar do aluno e o perfil. Elas ficam **desativadas em motores WebKit** (ver ADR-0011); nesses casos a navegação ocorre sem a transição.
- **Animações em CSS** para modais, popovers, tooltips, skeleton e microinterações, com os tokens `--motion-*`, que zeram ou encurtam com `prefers-reduced-motion`.
- **Recharts:** animação desligada quando o movimento reduzido está ativo.
