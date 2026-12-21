# ADR-0011 — Responsividade por container queries, áreas seguras e transições

**Status:** Aceito · 2026-11-27

**Contexto:** O produto precisa funcionar de 320 px a telas QHD, em retrato e paisagem, com aparência de app nativo no celular e sem barras que bloqueiem conteúdo.

**Decisões:**
1. **Container queries** (`main` é o container `page`; o formulário do editor é `form`; o indicador `Stat` é auto-adaptável). Os componentes respondem ao espaço real disponível, e não à largura da janela. Media queries ficam só para o chrome global (sidebar, barra de abas).
2. **Áreas seguras** via tokens `--safe-top/right/bottom/left` (= `env(safe-area-inset-*)`), aplicados em banner, sidebar, cabeçalho, conteúdo, barra de abas, barra de ações, modais, drawers e toasts. Por serem variáveis, são **simuláveis em testes** (notch, ilha dinâmica, barra de gestos).
3. **Altura também importa:** com `max-height: 520px` (celular em paisagem), cabeçalho e barras deixam de ser fixos.
4. **Padrões de app no celular:** barra de abas inferior translúcida com indicador animado, lista agrupada, modais como bottom sheet com alça, ações em faixa horizontal e alvos de toque ≥ 44 px (mínimo verificado: 24 px, WCAG 2.5.8).
5. **View Transitions** como melhoria progressiva, **desativadas em motores WebKit** (Safari e navegadores iOS): o processo da página travou em 2 de 4 navegações no WebKit do Playwright, e 0 de 4 sem a API. As microanimações da Motion continuam em todos os navegadores.

**Verificação:** `e2e/responsive.spec.ts` cobre 14 viewports × 7 telas (rolagem horizontal, vazamentos, barras cobrindo conteúdo, alvos de toque), safe areas simuladas em retrato e paisagem, bottom sheet e barra de abas.

## Adendo (28/11/2026) — versão exclusiva para celular (< 768 px)

Pedido do proprietário: o celular deve ter aparência de aplicativo nativo premium, com menos texto e menos rolagem. As decisões foram tomadas com ele. O desktop não muda.

1. **Título grande que encolhe:**
   - Cada página publica título e destino de "voltar" para a barra (`MobileHeaderContext`).
   - Quando o título grande passa sob a barra (`IntersectionObserver`), ele aparece compacto na barra translúcida, e surge a borda inferior.
   - A trilha de navegação vira o botão voltar.
   - As ações da página vão para a barra como ícones (`Button collapseLabel`, `.collapse-link`), mantendo o nome acessível completo.
2. **Selo de protótipo e troca de perfil:**
   - No celular, o selo vira um **ícone âmbar permanente na barra**, aprovado pelo proprietário. *(Revisto em 17/12/2026: ver adendo abaixo.)*
   - Tocar nele, ou no avatar, abre o painel "Conta de demonstração", com o texto completo do selo e a troca de perfil.
   - No desktop, a faixa do selo continua como antes.
3. **Filtros:**
   - Viram `ChipSelect`, chips numa faixa rolável que mostram o valor atual.
   - As opções abrem num painel inferior (lista com seleção única).
   - O chip fica destacado quando o filtro difere do padrão.
4. **Faixas horizontais:** a classe `.h-scroll` tem encaixe, inércia, `overscroll-behavior` e esmaecimento nas bordas. Ela usa `position: relative` e `contain: inline-size` para que o conteúdo rolável, inclusive o texto `.sr-only`, **nunca alargue a página**.
   - Sem isso, o Chrome do Android expandia a área de layout, afastando o zoom e criando rolagem lateral.
   - O teste `mobile.spec.ts` verifica esse caso com emulação `isMobile`.
5. **Editor:**
   - Faixa de alunos com avatar e status, com o aluno atual centralizado.
   - Deslizar o cartão para os lados troca de aluno (Motion `drag` com `dragControls`, só por toque). O gesto não começa sobre campos de texto, listas ou faixas, e a página continua rolando na vertical (`touch-action: pan-y`).
   - Componentes viram chips.
   - No celular não há cartão dentro de cartão.
   - As opções de indicador da Infantil viram um seletor segmentado; a descrição de cada opção continua para leitores de tela.
6. **Abas:** viram chips com pílula animada, o ativo é centralizado automaticamente e, no perfil, ficam fixas sob a barra (`Tabs sticky`).
7. **Textos longos:** `MobileHint` mostra uma linha compacta (ⓘ + título) que abre o texto completo em painel inferior. Exemplos: orientação da Educação Infantil, descrição dos campos de experiências, nota do indicador e privacidade das justificativas.
8. **Metadados:** viram ícones (por exemplo, matrícula e "atualizado há…"), e os subtítulos ocupam uma linha. Os indicadores do painel ficam num único widget.
9. **Avatares:** as iniciais são desenhadas por CSS (`data-initials`), porque são decorativas e não devem entrar no nome acessível de botões e links (WCAG 2.5.3).

## Adendo (17/12/2026) — um ícone só na barra do celular

O proprietário pediu que a barra superior do celular tenha **um único ícone: o do perfil**.

- O selo de protótipo deixa de ser um botão separado e passa a ser um **pequeno frasco âmbar preso ao avatar**. Continua sempre visível, então a exigência de selo permanente (AGENTS.md §4) se mantém.
- O nome acessível do botão do perfil inclui "protótipo com dados fictícios".
- O texto completo do aviso fica no painel da conta.
- O painel da conta é organizado assim:
  - perfil;
  - "Visualizar como";
  - Preferências (modo noturno e notificações, marcados como "Em breve" e sem controle falso);
  - escola e período;
  - aviso de protótipo.
- O portal da família segue o mesmo padrão:
  - um único ícone no cabeçalho, o perfil com o frasco âmbar, também no desktop;
  - o mesmo painel da conta;
  - o dock marinho do app;
  - a troca de filho sai do cabeçalho e vira um item da navegação com o avatar e o primeiro nome, que abre o painel "Escolher filho(a)".

## Adendo (17/12/2026, mais tarde) — logo no canto direito, perfil no menu inferior

Pedido do proprietário para o app da equipe no celular:

- **Cabeçalho:** voltar e título ficam à esquerda; a logo da escola (link para o início) fica no canto direito, depois das ações da página.
- **Perfil:** sai do cabeçalho e vira o último item do menu inferior, com o rótulo "Conta". O frasco âmbar continua preso ao avatar, sempre visível, e o nome acessível ("Conta e perfil de demonstração — protótipo com dados fictícios") começa pelo rótulo visível.
- **Portal da família:** fica como está por enquanto, porque o dock já tem até cinco itens (navegação e troca de filho).
- **Computador:** não muda.

## Adendo (21/12/2026) — app da equipe sem cabeçalho no celular

Pedido do proprietário: no celular não existe mais barra superior no app da equipe.

- O "voltar" e as ações da página ficam no topo do próprio conteúdo, acima do título, e rolam com a página.
- A logo da escola passa a ser o ícone do item "Conta" do menu inferior, com o frasco âmbar preso a ela (selo permanente, AGENTS.md §4).
- Substitui o adendo anterior de 17/12 (logo no canto direito do cabeçalho). O computador e o portal da família não mudam.

**Consequências:** Tipografia e margens fluidas (`clamp`); a classe `.sr-only` e os rótulos acessíveis permanecem quando o texto visual é recolhido (ex.: controle segmentado só com ícones).
