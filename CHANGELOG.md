# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/); versionamento semântico a partir da primeira versão executável.

## [Não lançado]

### Alterado — 2026-11-30 (identidade visual do Colégio Prof.(a) Rosana Ponte, ADR-0013)
- **Logo redesenhada em vetor**, fiel ao original e nítida em qualquer tamanho:
  - versão completa e emblema;
  - novo favicon;
  - logo na barra lateral, na barra do celular, no painel da conta, no banner do painel e no cabeçalho do boletim.
- **Paleta extraída da logo:** verde institucional como primária, azul do monograma como secundária e informação, e verde vivo nos gráficos. O limão e o verde claro ficam só para detalhes decorativos.
- **Fundos coloridos nos cards:**
  - indicadores e status do painel por categoria;
  - turmas por etapa (Infantil limão, Iniciais verde, Finais azul);
  - cards do perfil e da presença;
  - totais da chamada.
- **Banner do painel** em degradê verde → azul com a logo; destaque em limão no item ativo da navegação; papel de parede no verde institucional.
- Testes de contraste novos (azul, degradê, gráfico e fundos tingidos); dois tons de fundo reprovados foram clareados.
- Nome da instituição nos dados de demonstração atualizado; alunos e registros continuam fictícios.

### Alterado — 2026-11-28 (cor de faltas e atenção)
- **Faltas e alertas de atenção passam a vermelho**, por decisão do proprietário, que substitui a regra anterior de âmbar.
  - Faltas: marcação na chamada, contador, calendário e ícone.
  - Atenção: selo de faltas seguidas, pendências e seus contadores, chamada pendente ou em andamento, "Escolha o motivo".
  - O âmbar fica para avisos de sistema e etapas de processo (selo de protótipo, modo de correção, "aguardando revisão").
  - O vermelho mantém contraste ≥ 4,5:1 sobre o fundo claro (teste de tokens) e vem sempre acompanhado de ícone e texto.

### Alterado — 2026-11-28 (visual de aplicativo no celular)
- **Listas agrupadas no estilo do sistema** (linhas com divisória num bloco único) em Revisão, Turmas, "Chamada de hoje", pendências do painel e acompanhamento por professor (no lugar da tabela, com avatar e barra de progresso).
- **Status como selo de ícone no avatar** (`StatusAvatar`) na revisão e na lista de alunos, no lugar das etiquetas de texto; o rótulo continua para leitores de tela.
- **Revisão:** ações em botões redondos de ícone.
- **Perfil como cartão de contato:** avatar grande centralizado, metadados em ícones (matrícula, turma, idade) e atalhos redondos (Editar, Chamada, Turma, Docs).
- **Títulos de seção** pequenos e em maiúsculas; seta de navegação nas linhas.
- **Pendências do painel** com ícone colorido por tipo, contador à direita e seta, também no desktop.
- **Contadores nas abas e na barra lateral:** número de itens na Revisão (verde da marca, não vermelho de erro) e ponto em Turmas quando há chamada de hoje pendente para o docente.

### Adicionado — 2026-11-28 (papel de parede)
- Fundo com doodles escolares originais em traço verde suave, numa camada fixa atrás do conteúdo, inspirado no estilo de papel de parede de apps de mensagens.
  - Aparece no desktop e no celular, inclusive sob as barras translúcidas.
  - Cards continuam sólidos; não aparece na impressão.
  - A intensidade é controlada pelos tokens `--wallpaper-opacity` e `--wallpaper-size`.
  - O padrão é bem preenchido (~40 doodles por bloco) e aparece com fade logo depois da primeira tela, baixado sob demanda, para não competir com o carregamento inicial.
- Barras de rolagem invisíveis em todo o app. A rolagem continua por toque, mouse, trackpad e teclado, e as áreas roláveis continuam focáveis.

### Alterado — 2026-11-28 (versão exclusiva para celular, ADR-0011 adendo)
- **Cabeçalho nativo:**
  - título grande que encolhe para a barra translúcida ao rolar;
  - botão voltar no lugar da trilha;
  - ações da página como ícones na barra;
  - selo de protótipo como ícone permanente;
  - conta e troca de perfil num painel inferior.
- **Filtros em chips** (painel e lista de alunos) com opções em painel inferior; busca em largura total.
- **Editor:**
  - faixa de alunos rolável, com status;
  - troca de aluno deslizando o dedo (salva antes);
  - componentes em chips;
  - sem cartões aninhados;
  - indicadores da Infantil em seletor segmentado;
  - ações "Enviar" e "Retomar" curtas em telas estreitas.
- **Perfil:** abas em chips fixas sob a barra, com o chip ativo centralizado.
- **Painel:**
  - indicadores num único widget;
  - status dos boletins em blocos compactos;
  - nota explicativa sob demanda.
- **Chamada:** aviso de conclusão numa linha, com "Corrigir"; nota de privacidade sob demanda.
- **Calendário de presença (perfil):** carrossel com um mês por vez.
  - Abre no mês atual.
  - Setas ‹ › com deslize suave, arraste com encaixe e pontos de posição.
  - Acessível por teclado; o nome do mês é anunciado ao trocar.
- **Textos longos** viram ⓘ com painel inferior; metadados viram ícones; subtítulos ficam em uma linha.
- Testes:
  - `e2e/mobile.spec.ts`: barra e título, voltar, chips, faixa de alunos, gesto de deslizar com toque real, abas fixas, painel da conta, e nenhuma tela alargando a página com emulação `isMobile`;
  - as suítes existentes reconhecem a variante do celular.

### Corrigido (versão para celular)
- O texto para leitores de tela dentro de faixas roláveis escapava do recorte e alargava a página no Chrome do Android (zoom afastado e rolagem lateral). Corrigido e coberto por teste com `isMobile`.
- As iniciais dos avatares entravam no texto de botões com nome acessível próprio (WCAG 2.5.3); agora são desenhadas por CSS.
- A margem do observador do título ficava inválida quando a barra deixa de ser fixa (celular deitado).
- O teste de acessibilidade da revisão auditava a lista ainda entrando com animação.

### Adicionado — 2026-11-27 (módulo de chamada diária, ADR-0012)
- **Chamada por turma e dia letivo** em `/turmas/:turmaId/chamada`, com as abas "Alunos | Chamada" na turma:
  - situações Presente, Falta e Falta justificada (justificativa por categoria fixa, sem texto livre);
  - cada aluno começa sem marcação;
  - salvamento automático, conclusão explícita e correção auditada (antes → depois);
  - conflito de edição exibido, sem sobrescrita silenciosa;
  - faixa da semana para navegar pelos dias do período; período encerrado fica somente para consulta.
- **"Chamada de hoje"** em Turmas para docentes; situação da chamada e alerta de faltas seguidas nos cards de turma.
- **Painel:** pendências "Chamadas de hoje ainda não concluídas" e "Alunos com 3 ou mais faltas seguidas" (alerta apenas informativo, limite fictício a validar).
- **Perfil do aluno:** aba "Presença" com indicadores e calendário mensal acessível (tabela, ícone e texto, nunca só cor).
- **Editor de boletins:** sugestão de frequência a partir da chamada.
  - Na Infantil, o botão "Usar estes valores" aplica a sugestão, sempre com confirmação.
  - No Fundamental, a chamada aparece apenas como referência.
- Permissões `attendance.view`, `attendance.take` e `attendance.correct`; API simulada com validação de data, escopo, trava de período e `rowVersion`.
- Testes:
  - unitários de datas letivas, marcações, sequência de faltas (incluindo testes de propriedade) e permissões;
  - integração da API;
  - E2E do fluxo docente e do fluxo da gestão, do perfil e da sugestão no editor;
  - responsividade da chamada (leitura e edição) nos 14 tamanhos de tela.

- **Fila da chamada:** cada aluno marcado desliza para o lado e vai para o fim da lista, na seção "Marcados", e os de baixo sobem suavemente. O próximo aluno ocupa sempre o mesmo lugar na tela, então o docente marca a turma inteira sem rolar.
  - A falta justificada só sai da fila depois que o motivo é escolhido.
  - O foco do teclado segue para o próximo aluno, e o leitor de tela anuncia o progresso.
  - "Desfazer" devolve o último aluno à fila.
  - Ao retomar a chamada, os alunos já marcados aparecem no fim.
- **Cards de turma:** a situação da chamada de hoje e o alerta de faltas seguidas ficam num rodapé de largura total, porque em 3 colunas o conteúdo empilhava.

### Corrigido (módulo de chamada)
- **Editor de boletins:** "Próximo aluno" logo após digitar podia abrir indevidamente o aviso de "alterações não salvas". O salvamento já tinha terminado, mas o bloqueio de saída lia um estado ainda não atualizado. Coberto por teste E2E.
- O hook de salvamento automático foi movido para `lib/`, para uso compartilhado, e o conflito passou a carregar a `rowVersion` do servidor de forma genérica.

### Adicionado — 2026-11-27 (Fase 1 — protótipo com dados sintéticos)
- Monorepo npm workspaces: `apps/web`, `packages/{tokens,ui,illustrations,contracts,grading-engine}`.
- **Motor de regras avaliativas** (precisão decimal, arredondamentos, recuperação, ausente × zero × dispensa × pendente, resultado anual, frequência), sem critérios presumidos.
- **Contratos compartilhados:** permissões com escopo (`can`), máquina de estados do boletim, JSON canônico e SHA-256, schemas de formulário (Zod em modo `jitless`).
- **Design system** sobre React Aria: botões, campos (texto, número pt-BR, seleção, busca, rádio, switch, checkbox), abas, controle segmentado, trilha, paginação, modal/bottom sheet, drawer, tooltip, toasts, skeleton, estados vazio/erro, indicador de salvamento, anel de progresso, tabela, avatar e indicadores.
- **Ilustrações "Argila"** (SVG): blocos, broto, lápis, livro, globo, mochila, estrela e cena de boas-vindas.
- **Telas:** painel do gestor, turmas por etapa, alunos (cards/lista, busca, filtros, ordenação, paginação), perfil (visão geral, boletim atual, evolução, histórico, documentos), editor de boletins (fundamental e infantil) e fila de revisão/publicação.
- **Editor:** salvamento automático com debounce, retomada após queda de conexão, backoff, conflito explícito (409), proteção de saída, pré-visualização "não oficial", histórico e navegação entre alunos.
- **API simulada** com autorização por escopo, máquina de estados, `rowVersion`, publicação transacional e idempotente e verificação de integridade por hash.
- **Experiência móvel de app nativo:** barra de abas, cabeçalho translúcido, listas agrupadas, bottom sheets, áreas seguras e container queries (ADR-0011).
- **Testes:** 80 unitários/integração (Vitest) e 115 E2E em 4 projetos (Playwright + axe-core), mais desempenho isolado.
- ADR-0010 (política de dependências) e ADR-0011 (responsividade e transições).

### Corrigido durante a verificação (Fase 1)
- Rascunho antigo em cache poderia ser reenviado com versão nova (risco de sobrescrita silenciosa): o cache agora recebe o rascunho salvo.
- Botões de revisão podiam agir sobre estado desatualizado após aprovação; duplo clique em "Publicar" gerava duas submissões.
- Salvamento automático: o timer era cancelado a cada re-render e o backoff de erro era anulado.
- Contraste insuficiente em `ink-500` e na borda dos campos; foco por teclado em regiões roláveis; nomes acessíveis; alvos de toque.
- Inicialização lenta no WebKit (hashes calculados de uma vez); travamentos com View Transitions no WebKit.
- Termo de busca (possível nome de criança) removido da URL.

### Adicionado — 2026-11-27 (Fase 0)
- Documentação inicial: README, AGENTS, PRODUCT, ARCHITECTURE, DATABASE, PERMISSIONS, SECURITY, PRIVACY, COMPLIANCE, DESIGN_SYSTEM, MOTION_SYSTEM, TESTING, DEPLOYMENT, ROADMAP.
- `docs/`: requisitos, navegação, modelo de ameaças, inventário de dados, ferramentas, ADRs 0001–0009.
- `.claude/settings.json` com regras de negação para segredos e bloqueio de servidores MCP alheios ao projeto.
- `.gitignore` e `.env.example` (valores fictícios).
