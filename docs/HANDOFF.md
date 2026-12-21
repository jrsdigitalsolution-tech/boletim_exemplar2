# Ponto de continuação entre agentes

> Leia antes de começar e atualize ao terminar (regra no [AGENTS.md](../AGENTS.md) §4.3).
> Última atualização: 17/12/2026.

## Estado atual

- **Fase:** protótipo navegável com dados sintéticos e API simulada em memória. Produção (Cloudflare, Supabase, R2) em **stand-by**: o foco é o design, feito localmente.
- **Prioridade do dono:** **celular primeiro**, com cara de app nativo e padrão escolar (post-it, caderno, carimbo, diário de classe).
  - O dono não quer excesso de cartões nem balões.
  - Cantos levemente arredondados, nunca muito redondos.
  - Textos de apoio viram um ícone "i" que abre um painel.
- **Git:** nada foi commitado desde o commit inicial. Há muitas alterações locais. Faça commit só quando o dono pedir.
- **Idioma:** sempre português do Brasil com o dono.

## Feito nesta rodada (17/12/2026)

O detalhe está no [CHANGELOG](../CHANGELOG.md), seção "Não lançado".

- **Painel:**
  - filtros num ícone;
  - bloco de recados (post-its) com arranque em 3D;
  - preenchimento por turma com régua e lápis;
  - o texto "Sobre este indicador" virou um ícone "i".
- **Celular:**
  - barra do topo com um só ícone, o perfil com o frasco do selo de protótipo;
  - barra de navegação flutuante;
  - painel da conta;
  - atalhos da professora: Chamada, Boletins e Alunos.
- **Título compacto:** a opção `compact` do `PageHeader` põe o título na barra do celular e o subtítulo atrás de um "i". Está em uso em Turmas, Revisão e no portal da família.
- **Turma:** os alunos aparecem como carteirinhas, com a barra de busca, filtro e ordenação numa linha só.
- **Portal da família:**
  - cabeçalho com um ícone só;
  - troca de filho na barra de baixo;
  - avisos como agenda escolar;
  - cartões do início padronizados.
- **Perfil do aluno:**
  - placa branca no topo;
  - atalhos em barra: Editar, Chamada, Turma e PDFs;
  - parecer pedagógico editável pela API simulada (`OpinionEditor.tsx`).
- **Boletim:**
  - logo fora do cabeçalho;
  - cor da situação em cada disciplina;
  - média e faltas centralizadas.
- **Chamada:** data, semana e contagem numa folha de diário de classe, com régua quadriculada e carimbos P, F, J e ?.
- **Chamada em cartões (pilha estilo "tinder"):** direita = Presente, esquerda = Falta, cima = Pular, segurar = Justificada. Há botões e setas como alternativa, e a lista "Marcados" fica abaixo (ao lado, no computador). Código em `features/attendance/AttendancePage.tsx` (`Deck`, `RollCard`). O contrato acessível que os testes usam está no CHANGELOG.
- **Alunos da turma no celular (17/12):** carrossel de passaportes (`PassportCarousel` e `Passport` em `ClassStudentsPage.tsx`, com `useIsMobile()`). No computador, as carteirinhas continuam. As regras de linha do celular (`@container page (max-width: 600px)`) agora servem só ao esqueleto de carregamento.
- **Frequência do aluno no celular (17/12):** o resumo virou um post-it de presença com régua e três fichas, e o calendário ganhou cabeçalho de agenda. A legenda saiu no celular: tocar no dia abre a leitura rápida (`DayDetail`), com hora do registro e motivo. O visual fica todo em `@media (max-width: 767px)` no `AttendancePanel.module.css`; o computador não mudou (conferido em 1440 px).
- **Sem cabeçalho no celular (21/12, app da equipe):** a `.topbar` some no celular; `PageHeader` (`components/Page.tsx`) mostra o "voltar" e as ações numa linha acima do título (`.topRow`). Logo da escola no item "Conta" do `tabBar`. `apps/web/src/app/layout/mobile-header.ts` ficou sem uso: pedir autorização para apagar. Portal da família ainda tem cabeçalho próprio.
- **Testes rápidos (decisão do dono, 21/12):** ajuste pequeno de visual roda só `--project=mobile` no Chromium; bateria completa só antes do commit.
- **Commit `16b713a` não enviado:** o push deu 403 (credencial de outra conta). O dono vai rodar `git config credential.username jrsdigitalsolution-tech` e `git push origin main`.
- **(Substituído em 21/12) Cabeçalho do celular (17/12, app da equipe):** logo no canto direito (`mobileBrand`, sempre renderizada no fim da barra) e perfil "Conta" como último item do `tabBar` em `AppLayout.tsx`. O portal da família ainda tem o perfil no cabeçalho; perguntar ao dono antes de mudar (o dock dele já tem até cinco itens).
- **Frequência do boletim (17/12, celular e computador, decisão do dono):** vem só da chamada diária. Sem campos de frequência no editor; uma frequência por boletim (`draft.attendance`, também no Fundamental), recalculada no servidor por `withRollAttendance` (`mock-api.ts`). A regra "frequência diária = frequência oficial" está **a validar com a instituição**. O arquivo `AttendanceSuggestion.tsx` agora exporta `RollAttendance` (renomear o arquivo exige autorização para apagar o antigo).
- **Editor do boletim no celular (17/12):** ficha em post-it, divisórias de fichário, folha de caderno e faixa de retratos 3×4 (`Editor.module.css` e `StudentStrip.module.css`, só em `@media (max-width: 767px)`).
- **Frequência:**
  - resumo em casas iguais;
  - calendário como diário de classe: grade fixa de 5 semanas, fios azul-claros, número no canto e falta como carimbo.

## Pendências (em ordem)

> **Regra do dono (AGENTS.md §4.2.1):** celular e computador são telas separadas. A cada pedido de ajuste, pergunte qual tela é a prioridade. O foco atual é **só o celular**, e o computador fica para uma revisão completa depois (item D abaixo).

0. **Fila de 17/12 (fim do dia):**
   - a) **Firefox:** o e2e `attendance.spec.ts:193` falha de forma reproduzível com "Duplicate view-transition-name value while capturing old state". A falha acontece ao clicar na aba "Boletim atual" do perfil logo depois de abrir o perfil pela turma (`/turmas/c1?status=pending`). Ainda não reproduzido fora do teste. Suspeita: um clique durante a transição anterior. O único nome em jogo é `aluno-avatar-<id>`, de `StudentProfilePage.tsx` e `ClassStudentsPage.tsx`.
   - b) **Resolvido:** a falha intermitente do axe na chamada (`attendance.spec.ts:33`, no celular) vinha do botão Histórico sob a barra fixa com a página rolada. Agora o teste volta ao topo e espera a barra reaparecer por completo antes da auditoria; passou em 6 de 6 execuções.
   - c) **Última bateria completa:** guard, typecheck, lint (0 erros e 1 aviso antigo do react-hook-form), vitest com 115 testes, e2e com 204 aprovados, 3 falhas (as de a e b) e 33 pulados. Essa bateria rodou antes da folha da chamada e do calendário em diário de classe; rode tudo de novo.

   - d) **Chamada em cartões:** os e2e de `attendance.spec.ts` ficaram com outro agente; confirme que foram adaptados à pilha. O que já foi verificado: typecheck, lint, guard e vitest (117) passam, e um script próprio checou arraste, setas, pular, pressão longa, desfazer e axe, sem violações sérias. Pendências:
     - avaliar a pilha num tablet real (toque a 1024 px);
     - no iPhone SE (320 × 568), com o motivo pendente, os botões ficam sob a barra de ações até rolar.
   - e) **Visual do baralho no celular (17/12, fim do dia):** a fileira redonda com Voltar fica sobre o pé do cartão, e o carimbo pontilhado entre a foto e o nome. Isso está só em `@media (max-width: 767px)` e com `useIsMobile()` no `Deck`; no computador, os botões com rótulo e o carimbo no canto continuam iguais. Capturas de referência (v8) feitas no iPhone SE, no iPhone 15 Pro e no Pixel 7. O "Desfazer" do rodapé aparece só no computador. No celular, a barra de baixo só aparece quando a pilha acaba (ou sem conexão), e a lista "Marcados" mostra o selo com um lápis que abre o seletor num painel. Última validação: e2e da chamada, do celular e responsivos em chromium, mobile e firefox, com 79 aprovados e 1 falha (a do Firefox, item a).

1. **Validar tudo junto:**
   - rodar `npm run guard`, `npm run typecheck`, `npm run lint`, `npx vitest run` e `npx playwright test`, com a porta 4180 livre;
   - corrigir as falhas;
   - fazer a verificação visual nos 6 aparelhos (AGENTS.md §4.2).

   A última bateria completa sem falhas aconteceu antes das mudanças de 17/12.
2. **Calendário no celular:** o carrossel às vezes abre no primeiro mês em vez do mês atual. Investigar o `AttendancePanel.tsx`, nas partes de rolagem inicial e de ajuste ao mudar a largura.
3. **Segurança da API simulada: resolvido em 17/12/2026 com autorização do dono** (ver CHANGELOG, "Segurança").
   - `StatusAvatar.tsx` e o `.module.css` dele foram apagados em 17/12/2026, com autorização do dono (não eram mais usados).
4. **Adiado pelo dono:** "voltar a ajustar a build". O dono confundiu `npm run dev build` com `npm run build`.
5. **Conhecidos, fora do escopo até agora:**
   - botões de perfil da faixa do computador com 36 px;
   - logo da barra do celular com 34 px;
   - fantasma do cabeçalho ao rolar no iPhone 15;
   - abas do perfil a 1024 px rolam: cabem 5 de 7;
   - no iPhone SE, os cartões do início do portal ficam em 2 + 1.
6. **Imagens de referência da regressão visual:** regravar se algum teste cobrir as telas alteradas. Hoje só existe `turmas`.

## D. Revisão completa do computador (depois do celular — aguardar o dono)

O dono avisou que muitas páginas do computador estão com o layout quebrado, com muito espaço vazio e com elementos sem sentido. Isso aconteceu porque as mudanças foram feitas pensando no celular.

Quando ele liberar:
1. Capturar todas as rotas a 1440 e 1024 px: Painel, Turmas, Turma (alunos e chamada), perfil do aluno (todas as abas), editor, Revisão e portal da família.
2. Listar os defeitos e mostrar a lista ao dono.
3. Desenhar a versão própria do computador para cada página, sem alterar o celular.

Decisões que o dono ainda precisa revisar:
- A **chamada em cartões** aparece também no computador, com a lista "Marcados" ao lado; foi decisão do agente, não do dono.
- O **título compacto** (`compact`) só vale no celular.

## Como trabalhar sem quebrar nada

- **Servidores:**
  - o servidor de desenvolvimento do dono pode estar na porta 5173 e não é seu: não pare;
  - use outra porta (ex.: `npx vite --port 5180 --strictPort` em `apps/web`);
  - os testes e2e usam a porta 4180 (build + `preview:e2e`): não rode duas baterias ao mesmo tempo. A 4173 é do preview do dono (`npm run preview`, que gera o build antes de abrir).
- **Capturas:** abra `/`, depois navegue com `history.pushState` seguido de `dispatchEvent(new PopStateEvent('popstate'))`.
  - Para trocar de perfil no celular: botão "Conta e perfil…" → painel → opção do perfil.
  - Capturas de página inteira distorcem o carrossel do calendário. Para ele, capture só a área visível.
- **Agentes em paralelo:** separe os arquivos de cada um. `components/ReportCardView`, `features/student-profile/AttendancePanel` e `features/family` são usados em mais de uma tela.
- **Referência visual:** a biblioteca de modais do dono fica em `C:\Users\Jeferson\Downloads\modais\modais` e serve só como referência, apenas para leitura. As cores do Semear prevalecem.
