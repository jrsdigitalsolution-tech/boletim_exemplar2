# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/); versionamento semântico a partir da primeira versão executável.



### Alterado — Painel da gestão repaginado no computador (celular sem mudança)

- Totais da escola (alunos, professores, turmas) dentro do quadro azul, que ficou mais baixo; os três cartões soltos saem do computador.
- Chamada de hoje: turmas sem chamada em linhas clicáveis. Financeiro do mês: resultado do mês e extrato em linhas (entradas, saídas, em atraso). Detalhes presos ao pé dos cartões, sem vão no meio.
- Boletins e pendências com a mesma altura; "Mais sobre os boletins" abre professores e atividades lado a lado.
- Em 1024 px, os totais descem para uma linha sob o título.

### Alterado — Painel da gestão: resumo geral da escola (celular e computador)
- Logo após os números gerais, três cartões: **Chamada de hoje** (turmas com chamada feita, presentes e faltas, e atalho para cada turma que falta), **Financeiro do mês** (saldo em caixa, entradas, saídas e valor em atraso; só para quem tem `finance.manage`) e **Agenda e eventos** (próximos 30 dias do calendário da escola e os eventos publicados para as famílias).
- Boletins resumidos: andamento do trimestre ao lado das pendências. Acompanhamento por professor, atividades recentes e, no celular, o gráfico por turma continuam disponíveis em "Mais sobre os boletins", que abre ao toque.
- API simulada: `getDashboard` passa a devolver `attendanceToday` e `familyEvents`. Novo teste `e2e/dashboard.spec.ts`.
### Adicionado — Portal da família: eventos da escola em pilha de cartazes
- Feliz Natal e Colônia de Férias com os cartazes e as frases enviados pela escola (WebP de cerca de 85 KB cada, em `apps/web/src/assets/eventos/`). Datas, horários, local e o que levar da Colônia ainda são provisórios.
- Pilha de cartões em giro sem fim, como na chamada: arrastar o cartão de cima para o lado o manda para o fundo e mostra o seguinte. No teclado, as setas ← → fazem o mesmo. Sem botões na tela, a pedido do proprietário: quem não consegue arrastar não tem como passar os cartões pelo toque (WCAG 2.5.7, a validar). Nada fica salvo no navegador.
- Início: no celular, a pilha fica logo abaixo da saudação; no computador, no alto da coluna dos avisos. Em Avisos, a pilha vem antes dos avisos do sistema, que não mudaram, e segue o filtro por filho.
- Página do evento (`/familia/eventos/:id`): o cartaz inteiro, quando, horário, local, para quem, texto e o que levar.
- Evento sem cartaz: cartaz gerado com a arte do tema (Natal ou Colônia, desenhada no código) e o título.
- Público: toda a escola ou turmas escolhidas; cada família vê só o que vale para os filhos dela.

### Alterado — 2026-12-21 (Financeiro: novo design, só no computador)
- **Topo:** os cinco cartões viraram um extrato marinho: saldo em destaque, curva do saldo no ano (ponto limão no mês atual) e uma linha de razão com entradas, saídas, resultado e inadimplência do mês.
- **Novo lançamento mais claro:** o tipo virou dois cartões (Entrada em azul, Saída em vermelho, com explicação), o valor vem primeiro, a situação diz "Recebido" ou "Pago" conforme o tipo e a descrição traz um exemplo. Sem espaço vazio na grade.
- **Registrar contato no mesmo estilo:** o resultado virou três cartões (Sem retorno, Promessa, Acordo) com explicação curta; canal, data e parcelas ficam numa linha só. Os dois modais usam o novo `ChoiceCards` do Financeiro.
- **Três abas em pasta, no mesmo estilo dos Cadastros:** Visão do ano, Lançamentos e Inadimplência, com contador. Trocar de aba não volta mais ao topo da página.
  - **Visão do ano:** demonstrativo com os 12 meses em colunas, barras alinhadas a cada mês e quatro linhas (entradas, saídas, resultado e saldo, em milhares de reais). O mês atual fica destacado, e clicar num mês abre os lançamentos dele.
  - **Lançamentos:** um mês por vez (setas para o mês anterior e o próximo, mês no endereço) e 10 por página.
  - **Inadimplência:** barra única de distribuição do valor vencido por faixa (mais de 90 dias com hachura), legenda clicável que filtra e lista com 10 alunos por página.
- Saídas em vermelho, entradas em azul (pedido do dono).

### Adicionado — 2026-12-21 (Financeiro, só no computador)
- Nova página **Financeiro** (`/financeiro`), só para a gestão (permissão `finance.manage`), com visual corporativo e item no menu lateral do computador.
- **Indicadores:** saldo em caixa, entradas, saídas e resultado do mês, e taxa de inadimplência.
- **Fluxo de caixa:**
  - gráfico de entradas e saídas dos 12 meses (previsto mais claro), entradas em azul e saídas em vermelho (`chart.series2` = `--color-danger`, testada em `tokens.test.ts`);
  - resumo mensal com saldo acumulado;
  - lançamentos do mês com filtro, para criar, editar e apagar. As mensalidades pagas entram sozinhas como lançamento automático.
- **Inadimplência (controle interno; nada é enviado à família):**
  - faixas de atraso (1–30, 31–60, 61–90, mais de 90 dias), com filtro e busca;
  - conta da família numa gaveta, com as mensalidades, a baixa com a data do pagamento e o histórico de contatos;
  - registro de contato: sem retorno, promessa ou acordo em até 12 parcelas.
  - Multa, juros e regras de cobrança não são calculados (a validar com o jurídico).
- Testes: unitários (só a gestão; validação; acordo e baixa) e e2e no computador, com axe.

### Adicionado — 2026-12-21 (Agenda da equipe, computador e celular)
- Nova página **Agenda** (`/agenda`) para professoras, coordenação e gestão. Cada pessoa tem compromissos e lembretes só dela, e a gestão publica o calendário da escola (feriados, recessos, fim de trimestre, conselho de classe), visto por todos. Permissões novas: `agenda.use` e `agenda.school`.
- **Computador:** semana, painel marinho de números, quadro da semana, feriados e aniversariantes do mês (só nome, dia e turma; "a validar"), resumo do mês, agenda do dia e progresso do ano letivo.
- **Celular (tela própria):**
  - semana em cartão marinho, que desliza para os lados (as setas fazem o mesmo, para quem não usa gesto);
  - resumo em três post-its retos, com fita e ponta dobrada, que abrem a lista completa numa folha que sobe;
  - dia e resto da semana numa folha de caderno com espiral, margem vermelha e pauta;
  - mês sob demanda numa folha inferior;
  - botão "Novo" fixo acima do menu de baixo.
- **Menu de baixo do celular:** a Agenda entra no lugar de **Alunos**, no docente (os alunos continuam a um toque dentro da turma), e no lugar de **Revisão**, na gestão (aberta pelos números do Painel).
- Testes: unitários da API da agenda e e2e no computador e no celular (criar pelo "Novo", escolher o dia pelo mês, sem rolagem lateral, axe).

### Alterado — 2026-12-21 (só no computador; o celular não mudou)
- Saiu a faixa amarela "Protótipo com dados fictícios" do topo. O selo virou o frasco âmbar preso ao avatar da conta, na barra lateral, que abre o painel da conta com o texto completo e o "Visualizar como" (mesmo painel do celular).
- A trilha (ex.: "Cadastros > Nome") subiu para a barra superior, abaixo do nome da escola, em todas as páginas.
- Ficha do aluno: sem o título e o subtítulo repetidos (a carteirinha já mostra o nome) e sem o campo "Nome social" na tela. A coluna continua no banco.
- Painel: sem o gráfico "Preenchimento por turma". "Acompanhamento por professor" ocupa a largura toda, com "Pendências pedagógicas" e "Atividades recentes" lado a lado abaixo.
- Cadastros: sem título e subtítulo visíveis (o cabeçalho vazio não ocupa espaço), com abas de pasta presas à folha, com ícone e contagem.
- Ficha do aluno: identificação numa linha, responsável em duas linhas e endereço em duas linhas, a partir de 1280 px.
- Regressão visual: a imagem de referência da tela de Turmas no computador foi regravada, porque saíram a faixa do topo e os bimestres e entrou o item Cadastros.

### Adicionado — 2026-12-21 (fichas de turma e de matéria, só no computador)
- Cadastros ganha as abas **Turmas** e **Matérias**, presas à folha como as outras.
  - **Ficha da turma:** nome, etapa, turno, desenho, professores e coordenação, escolhidos entre as fichas da equipe. A etapa não muda depois que a turma tem alunos. Nome repetido no ano é recusado. A turma nova aparece em Turmas na hora.
  - **Ficha da matéria:** nome e etapas do Fundamental (Anos Iniciais, Anos Finais). Matéria nova ou etapa nova entra nos boletins ainda em edição do trimestre atual. Uma etapa com notas lançadas não pode sair da matéria.
  - As matérias passam a ser dados da sessão de demonstração (`db.components`), e não mais uma lista fixa.
  - Banco: sem arquivo novo; usa as colunas que já existem em `escola.turmas` e `escola.componentes_curriculares`.
- Fichas dos alunos e Equipe: no computador largo (a partir de 1300 px), busca, filtros e botão ficam numa linha só. A contagem, que já aparece na aba, fica só para leitores de tela.
- No tablet, os botões "Editar ficha" mostram só o ícone, com o nome completo para leitores de tela. O e-mail da equipe e os professores da turma aparecem abaixo do nome.
- Testes: 2 da API e 2 em `e2e/registry.spec.ts`.

### Adicionado — 2026-12-21 (ficha da equipe, só no computador)
- A aba **Equipe** de Cadastros troca o convite por uma **ficha básica**: nome, função, celular, e-mail, CPF, data de admissão e turmas (para professor e coordenação). Vale também para colaboradores sem acesso ao sistema (secretaria, apoio, portaria, cozinha, limpeza), que aparecem como "Sem acesso ao sistema".
- "Acesso ao sistema" é um botão na ficha, só para professor, coordenação e gestão. Ligado numa ficha nova, cria o convite de 14 dias. Desligado, encerra a conta ou o convite. Cada linha ganha o botão "Editar ficha".
- A API simulada valida de novo e recusa e-mail ou CPF repetidos e versão antiga da ficha. Banco: arquivo 11 (`pessoas.equipe` e `pessoas.equipe_turmas`), com celular, e-mail e CPF cifrados, fechado por RLS e sem acesso direto.
- Testes: validação, API e `e2e/registry.spec.ts` atualizados.

### Adicionado — 2026-12-21 (Cadastros da secretaria, no computador primeiro)
- Área **Cadastros** (`/cadastros`), só para a gestão (`registry.manage`). Fica no menu lateral do computador e não aparece no menu inferior do celular.
  - **Fichas dos alunos:** busca por nome ou matrícula, filtro por turma, filtros "Incompletas" e "Com avisos". A situação da ficha aparece por extenso (ex.: "Falta: endereço, certidão").
  - **Ficha completa** (`/cadastros/alunos/novo` e `/cadastros/alunos/:id`), com as colunas do banco: identificação e nome social, turma, responsáveis (parentesco, celular, e-mail, CPF, portal, busca, contato principal), quem mais pode buscar, endereço, documentos, saúde e cuidados, autorizações da família e restrições judiciais. Carteirinha com foto 3x4, índice das seções com a situação de cada uma, barra de salvar fixa e aviso ao sair sem salvar.
  - **Foto** só com a autorização da família. É reduzida no aparelho para WebP de 512 px, até 300 KB e sem dados de localização (`lib/photo.ts`).
  - **Equipe:** lista com e-mail mascarado e convite (nome, e-mail, papel, turmas) válido por 14 dias, que pode ser cancelado.
- Validação compartilhada entre a tela e a API em `@semear/contracts/registry`: CPF com dígitos, telefone com DDD, um único contato principal, e-mail obrigatório para o portal, foto só com autorização, endereço completo quando começado e restrição judicial que não convive com a permissão contrária. A API simulada valida de novo e recusa matrícula ou documento repetidos e versão antiga da ficha.
- Testes: 7 de validação, 4 da API e `e2e/registry.spec.ts`, com auditoria axe, no Chromium, no Firefox e no WebKit.

### Adicionado — 2026-12-21 (login, convites, limites e arquivos; ADR-0017)
- Página `/entrar` (celular e computador): Google ou e-mail e senha, limite de 5 tentativas no aparelho com bloqueio de 15 minutos e contagem regressiva, e mensagens claras. Sem as variáveis do Supabase, abre em modo demonstração com os controles desligados.
- Cliente `@supabase/supabase-js` 2.120.1 (só o esquema `api`, PKCE, sessão por aba). Rotas protegidas por `RequireLogin` quando o Supabase está configurado. CSP libera só `*.supabase.co`.
- Banco, arquivos 8 a 10:
  - permissões por papel e turma;
  - buckets privados `fotos-alunos` (300 KB, WebP/JPEG, com consentimento) e `boletins-pdf` (2 MB, vinculado à versão publicada);
  - convites obrigatórios (gancho + gatilho em `auth.users`);
  - bloqueio por tentativas de senha no servidor;
  - limite de uso por pessoa (HTTP 429);
  - `api.quem_sou_eu`.
- `.env.example` com os nomes `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (valores fictícios). Guia do banco §8 com os passos do dono no painel. Teste e2e `e2e/login.spec.ts`.

### Alterado — 2026-12-21 (uma escola só e ano em 3 trimestres, decisão do proprietário)
- Banco: arquivos 2 a 7 de `supabase/migrations/` sem `instituicao_id` (o Semear atende uma escola; `escola.instituicao` tem uma linha só, travada) e com no máximo 3 trimestres por ano. O arquivo 1, já aplicado pelo proprietário, não mudou; as descrições dos esquemas são corrigidas no arquivo 2.
- App: 4 bimestres viraram 3 trimestres (1º: 02/02–08/05, 2º: 11/05–28/08, 3º: 31/08–18/12, datas de demonstração a validar). Textos, abreviação "tri.", regra "Soma de pontos por trimestre", boletim do ano em 3 colunas. No celular, o nome da matéria no boletim do ano não é mais cortado pelo selo da situação (que desceu para baixo da média) e, em telas estreitas, o Infantil mostra um trimestre por linha.
- Testes ajustados aos novos dados fictícios (aluno de referência do editor passou a ser s47) e tolerância de arredondamento subpixel na medida de 44 px.

### Adicionado — 2026-12-21 (banco de dados no Supabase, etapa 1: estrutura)
- SQL de construção em `supabase/migrations/` (7 arquivos): esquemas `escola`, `pessoas`, `sensivel`, `frequencia`, `boletim`, `auditoria`, `privado` e `api` (único exposto), com nomes e explicações em português gravados no banco.
- Dados sensíveis (saúde, endereços, documentos, contatos, restrições judiciais, documento e telefone de quem busca) criptografados com AES-256 (`pgcrypto`), chaves no Supabase Vault criadas pelo proprietário; índice cego para CPF e contatos.
- Trancamento: RLS em todas as tabelas, sem permissões para `anon`/`authenticated`; gatilhos de imutabilidade (versões publicadas, PDFs, histórico, correções, auditoria encadeada por hash), de edição só em rascunho, de Infantil sem nota e de registro automático de correção de chamada.
- Guia em linguagem simples [docs/BANCO_DE_DADOS.md](docs/BANCO_DE_DADOS.md), [ADR-0016](docs/adr/0016-supabase-esquema-api-e-criptografia.md) (proposto) e novas linhas no inventário de dados. **Ainda não executado em nenhum banco.**

### Alterado — 2026-12-21 (boletim da Educação Infantil)
- O indicador "Em desenvolvimento" passou a se chamar "Em evolução" (editor, boletim, boletim do ano, PDF, celular e computador), a pedido do proprietário; o nome dos indicadores segue "a validar" com a coordenação pedagógica.
- Celular: a escolha Iniciando / Em evolução / Consolidando ganhou barrinhas que crescem a cada nível (1, 2, 3) e a opção marcada fica azul cheia; nomes numa linha só, também no iPhone SE. Rótulo do grupo no celular: "Evolução no campo". O computador continua com os botões de opção e as descrições.

### Alterado — 2026-12-21 (Turmas, filtro de pendências, só no celular)
- O filtro "Só pendências" virou um botão âmbar com ícone de alerta e a contagem; tocado, fica preenchido e mostra só as turmas com pendências. O nome acessível continua "Só pendências 5". O computador não mudou.

### Alterado — 2026-12-21 (portal da família, atalhos, só no celular)
- Atalhos Boletim, Frequência e Avisos no celular: sem ícones e sem quebras de linha. Cada cartão tem rótulo, valor maior e uma linha curta ("em 06/10", "sem faltas", "de Rosa"), com um fio da cor do tema do filho no topo. O computador não mudou.

### Alterado — 2026-12-21 (perfil do aluno, "Boletim atual", só no celular)
- Perfil do aluno no celular, menos textos: as subpáginas (Boletim do ano, Documentos, Histórico, Presença) não repetem o título e o nome do aluno (continuam para leitores de tela); o Boletim do ano perde "Os quatro bimestres" e a nota sobre itálico. A frequência ficou curta ("Frequência 92,7%"); a regra avaliativa, a explicação dos pontos e o aviso de LGPD do parecer foram para um botão "i" (`components/InfoTip.tsx`). No computador e no PDF impresso os textos continuam por extenso (utilitários globais `.mobile-only` e `.wide-only`). O selo "Dados fictícios" foi mantido.
- Faixa do documento no celular mais baixa: situação, "Família ainda não vê" e baixar numa linha (a frase desce inteira só se não couber); o baixar virou um ícone sem moldura, com nome acessível "Baixar PDF"/"Baixar prévia"; no Boletim do ano a faixa tem só o ícone.
- Documentos no celular: cada boletim é uma folha arquivada com o número do bimestre, título curto com selo da versão, data numérica e um ícone de olho ("Ver e baixar o boletim do …") no lugar do botão.
- Presença no celular: saíram os cartões Dias registrados, Faltas e Faltas justificadas (o calendário já mostra; tocar no dia abre o resumo); fica só a frequência.
- Evolução no celular: saíram o texto de explicação e a troca Gráficos/Tabela; a tabela continua para leitores de tela. Eixos dos gráficos com folga para o "0" e os bimestres não se sobreporem.
- Passaporte da turma no celular: a situação do boletim e as pendências viraram duas casas de formulário retas, como Nome e Matrícula (rótulo pequeno, valor embaixo, separadas por fio), sem carimbo inclinado nem fundo. "Atualizado…" divide a última linha com "Abrir perfil", e cada passaporte tem a própria altura (sem vão vazio).
- Chamada no celular mais compacta: as setas da semana (e, em telas estreitas, o histórico) foram para a linha da data, sem moldura, e os cinco dias ocupam a régua inteira; a contagem mostra só o carimbo (P, F, J, ?) e o número, sem nomes visíveis (continuam para leitores de tela) e sem a barra de distribuição.
- Turma no celular sem abas Alunos/Chamada e, para o docente, sem o botão Boletins (já estão no menu de baixo). A gestão ganhou o atalho Chamada no menu de baixo (Painel, Turmas, Chamada, Revisão, Conta); dentro de uma turma, o atalho abre direto essa turma. A gestão mantém o botão Boletins no topo da turma.
- Passaporte do aluno com os cuidados do dia (dados fictícios, a validar com escola e jurídico): "Hoje quem busca" (aviso da família, em destaque) ou quantos responsáveis estão autorizados, e um aviso "Saúde: atenção, ver no perfil", sem o detalhe. O detalhe de saúde (dado sensível, LGPD art. 11) aparece só no perfil, para quem pode ver os responsáveis (gestão). Dados gerados por gerador próprio, sem alterar os demais. Tudo empilhado no mesmo molde (ícone, rótulo, valor): Busca, Saúde, Boletim e Pendências.
- **Documento mais sério e com menos texto:**
  - a faixa do topo mostra só a situação, uma frase curta ("A família ainda não vê.") e o botão de baixar; o título "Documento oficial do…" fica só para leitores de tela;
  - cabeçalho como papel timbrado: escola e "Boletim — 4º bimestre" centralizados, fio duplo e identificação em quadro com fios;
  - notas de cada componente numa grade 2×2 (rótulo em cima, nota embaixo), resultado numa caixa com borda e "Pendente" discreto, ainda escrito por extenso.
- **Sem título repetido:** o título "Boletim atual" e o nome do aluno acima do documento saíram da tela (continuam para leitores de tela, via `hideTitle` do `PageHeader`); o documento já diz o que é e de quem.
- **Faixa do documento:** situação e botão "Baixar" (com rótulo visível) na mesma linha, e embaixo um ícone de olho com "A família ainda não vê." (ou "já vê"). Um fio picotado liga a faixa à folha.
- **Correção (todas as telas):** a marca d'água da prévia dizia "Em elaboração" mesmo com o boletim já aprovado; agora diz "Prévia — documento não oficial".
- O documento (`ReportCardView`) é o mesmo no portal da família e no histórico de versões, então o novo visual também vale lá no celular. O computador não mudou.

### Alterado — 2026-12-21 (app da equipe sem cabeçalho, só no celular)
- **Sem cabeçalho:** a barra superior do celular saiu (o computador mantém a dele). O conteúdo começa logo abaixo do entalhe, com a faixa translúcida da área segura.
- **Voltar e ações no topo da página:** em páginas internas, o "voltar" e os botões da página (por exemplo, pré-visualizar e histórico) ficam numa linha acima do título e rolam com a página. Na raiz, as ações ficam ao lado do título. O título grande não encolhe mais para uma barra; em páginas compactas, o subtítulo continua atrás do "i".
- **Logo no ícone "Conta":** o item da conta no menu inferior mostra a logo da escola, com o frasco âmbar de "Dados fictícios" preso a ela.
- Removidos o contexto `MobileHeaderContext` em uso (o arquivo `mobile-header.ts` ficou sem uso; apagar exige autorização) e o CSS da barra do celular.
- Testes `mobile.spec` e `responsive.spec` reescritos para o novo topo.

### Alterado — 2026-12-17 (cabeçalho do app da equipe, só no celular)
- **Logo no canto direito:** o voltar e o título ficam à esquerda, e a logo da escola (link "Início") fica no canto direito, depois das ações da página. O título compacto, que aparece ao rolar, agora fica alinhado à esquerda.
- **Perfil no menu inferior:** o ícone de perfil saiu do cabeçalho e virou o último item do menu de baixo, "Conta", com o frasco âmbar de "Dados fictícios" preso ao avatar (ADR-0011, adendo). O nome acessível não mudou.
- O portal da família e o computador não mudaram.

### Alterado — 2026-12-17 (frequência do boletim vem da chamada diária, celular e computador)
- **Decisão do dono:** o preenchimento oficial da frequência vem da chamada diária. O boletim não tem mais campos de frequência para digitar.
  - **Fundamental:** saíram "Frequência no componente", "Aulas dadas" e "Faltas" de cada disciplina. A frequência é uma só no bimestre (`attendance` no nível do boletim, no contrato `makeFundamentalDraftSchema`).
  - **Infantil:** saíram "Dias letivos", "Faltas" e o botão "Usar estes valores".
  - **Editor:** um bloco só de leitura, "Frequência no bimestre", mostra a porcentagem e a origem ("Da chamada diária: N faltas em D dias registrados"), com os dias ainda sem chamada concluída.
  - **Servidor (API simulada):** `withRollAttendance` recalcula a frequência a partir das chamadas concluídas ao abrir, salvar e publicar o boletim do período atual, e ignora o que o cliente enviar. Publicado, fica a frequência da publicação.
  - **Pendências:** a frequência não conta mais como item pendente de quem edita.
  - **Boletim e boletim do ano:** saíram a coluna "Frequência" por disciplina e "Faltas no ano" por disciplina. Ficam a frequência do período (também no Fundamental) e a do ano, no rodapé, em dias letivos registrados.
  - **A validar com a instituição:** usar a frequência diária (em dias) como frequência oficial do boletim, no lugar da contagem de aulas por disciplina.

### Alterado — 2026-12-17 (editor do boletim, só no celular)
- **Padrão escolar no editor:** ficha do aluno em post-it com fita, foto 3×4 e carimbo pontilhado da situação. Disciplinas como divisórias de fichário encostadas na folha das avaliações, que é de caderno (margem rosa, pautas azuis, "Vale N pontos"). Resultado em post-it amarelo e textos em papel pautado.
- **Faixa de alunos:** retratos 3×4 em vez de círculos; o aluno aberto sobe, inclinado, com moldura azul. O selo da situação continua no canto, e "N de M" continua no topo.
- **Salvamento:** só o ícone na barra de baixo; o texto continua para o leitor de tela.
- No computador, o editor não mudou (conferido a 1440 px).

### Alterado — 2026-12-17 (alunos da turma, só no celular)
- **Carrossel de passaportes escolares:** a lista de alunos virou um carrossel que desliza para o lado, com um passaporte por aluno:
  - capa na cor da etapa, com o nome da turma;
  - página de dados no papel do post-it do aluno: foto 3×4, nome, matrícula;
  - situação do boletim como carimbo pontilhado, pendências e faltas seguidas;
  - "Abrir perfil" no pé.
  Acabamento: a foto ocupa toda a moldura 3×4, levemente inclinada e com cantoneiras de álbum. O carimbo tem moldura dupla, com "Boletim" em cima e a situação embaixo. As pendências ganharam um selo próprio em vermelho-claro.
  O carrossel traz a turma inteira (`pageSize: 100`), sem paginação e sem contador: basta deslizar. O passaporte vizinho aparece na borda. Busca, filtro e ordenação continuam. No computador, as carteirinhas e a paginação não mudaram.
- **Teste `mobile.spec.ts` (título que encolhe):** passou a usar uma tela baixa (412 × 640), porque a página da turma agora cabe inteira no Pixel 7.

### Alterado — 2026-12-17 (frequência do aluno, só no celular)
- **Resumo:** a presença virou um post-it com fita, número grande e uma régua com marcas a cada 10%. Dias registrados, faltas e faltas justificadas viraram fichas com uma faixa na cor da situação; a ficha de faltas fica tingida quando há falta.
- **Calendário:** cabeçalho em papel azul com a margem rosada do caderno. O título encolhe em telas estreitas para não quebrar.
- **Sem legenda no celular (decisão do proprietário):** cada dia já mostra a marca. Tocar num dia abre a leitura rápida: data, situação por extenso, hora do registro, hora da correção (se houve) e o motivo, se justificada. Dia futuro não abre. A API simulada passou a enviar `recordedAt` e `correctedAt` em cada dia do `getStudentAttendance`.

### Alterado — 2026-12-17 (chamada em cartões, só no celular)
- **Fileira de ações redonda sobre o pé do cartão:** Voltar, Falta (grande), Justificada, Presente (grande) e Pular, só com ícones (decisão do proprietário). O nome acessível continua com a ação e o aluno. No celular, o "Desfazer" saiu da barra de baixo e virou o botão Voltar da fileira; ele fica desativado quando não há o que desfazer. Em telas de até 360 px, a fileira encolhe e mantém alvos de 44 px.
- **Cartão do aluno:** faixa colorida de carteirinha com fita, foto maior (148 px), nome em duas linhas e a dica "Segure para justificar". O carimbo (Presente, Falta, Pular, Justificada) agora aparece entre a foto e o nome, com borda pontilhada. Os cartões de trás não mostram mais o texto por baixo do da frente.
- **Altura mínima do cartão no celular:** 370 px. Em tela baixa, a página rola em vez de cortar o cartão.
- **Sem barra de concluir durante a chamada no celular:** o salvamento é automático, então o "Salvo às …" virou só um ícone ao lado de "Aluno N de M" (o texto continua para o leitor de tela). A barra com "Concluir" só aparece quando a pilha acaba, sem conexão, ou na consulta e correção.
- **Lista "Marcados" no celular:** mostra só a marcação de cada aluno. O lápis ("Editar marcação de …") abre um painel com o seletor só daquele aluno. Os testes e2e usam o novo auxiliar `expectMark`, que confere o selo no celular e o seletor no computador.

### Corrigido — 2026-12-17
- **Chamada em cartões:** a página voltava ao topo a cada marcação (o cartão em saída ancorava a rolagem). Resolvido com `overflow-x: clip` na pilha.

### Processo — 2026-12-17
- **Nova regra (AGENTS.md §4.2.1):** celular e computador são telas separadas. A cada ajuste, o agente pergunta qual tela é a prioridade. O foco atual é só o celular; a revisão completa do computador foi para a fila do HANDOFF.

### Alterado — 2026-12-17 (Chamada em cartões)
- **Pilha de cartões:** enquanto há aluno sem marcação, a chamada vira uma pilha de cartões brancos, com dois cartões atrás para dar profundidade. Cada cartão traz a foto (iniciais sintéticas), o nome com um ícone de mão levantada e o selo de faltas seguidas. Acima da pilha aparece "Aluno X de N" e o aviso de privacidade. Vale em todas as larguras.
- **Gestos:**
  - arrastar para a direita marca **Presente** e para a esquerda marca **Falta** (100 px ou 500 px/s);
  - arrastar para cima **pula**: o aluno vai para o fim da pilha, sem marcação;
  - segurar por 450 ms sem mover (tolerância de 8 px) marca **Justificada**, com um anel de progresso ao redor da foto.
- **Durante o arraste:** o cartão gira levemente e mostra o carimbo escrito por extenso ("Presente", "Falta", "Pular"), com opacidade proporcional ao deslocamento.
- **Justificada:** o cartão ganha o carimbo "Justificada" e fica no topo. A escolha do motivo usa o mesmo grupo de opções de antes, logo abaixo da pilha, e é trazida à vista. Escolhido o motivo, o cartão sai.
- **Alternativas ao arraste (WCAG 2.5.7):**
  - os botões Falta, Justificada, Pular e Presente ficam abaixo do cartão, com rótulo visível e nome acessível "Presente — Nome";
  - as setas ← → ↑ funcionam no cartão em foco, e o foco segue para o próximo cartão;
  - a região `aria-live` anuncia cada ação.
- **Marcados e estado final:** a lista "Marcados" fica abaixo da pilha (no computador, ao lado dela), para corrigir qualquer aluno a qualquer momento. No fim aparece "Todos os N alunos marcados." e a lista de revisão antes de "Concluir chamada".
- **Desfazer:** devolve o último aluno ao topo da pilha.
- **Sem mudança:** consulta, correção, dias anteriores e o perfil de gestão continuam com a lista. Salvamento automático, conflitos, permissões e selos também não mudaram.

### Corrigido — 2026-12-17 (preview do proprietário)
- **`npm run preview`:** agora gera o build de produção antes de abrir em http://localhost:4173. Antes, mostrava o último build que existisse, muitas vezes antigo.
- **Testes e2e:** passam a usar uma porta própria, a 4180 (script `preview:e2e`). Antes, os testes e o preview do proprietário disputavam a 4173, e os testes chegavam a reaproveitar um preview desatualizado.

### Removido — 2026-12-17
- `StatusAvatar` (componente e CSS): não era mais usado desde as carteirinhas da turma e a nova fila da revisão. Removido com autorização do proprietário.
- **Guarda do repositório (`scripts/guard.mjs`):** agora ignora arquivos apagados que ainda não foram commitados. Antes ela tentava abri-los e falhava, o que quebrava o `npm run check` depois de qualquer exclusão.

### Segurança — 2026-12-17 (API simulada: duas autorizações que faltavam, autorizadas pelo proprietário)
- **`simulateConcurrentEdit`:** agora exige `reportCard.edit` no escopo da turma e do aluno. Antes, qualquer perfil podia alterar o rascunho de qualquer boletim, uma falha do tipo IDOR/BOLA.
- **`getStudent`:** a ficha da equipe passou a ser negada (403) ao perfil responsável. Ela incluía o boletim corrente e a frequência calculada do rascunho, ainda não publicados. A família continua vendo só o que foi publicado, pelos endpoints do portal.
- **Testes:** dois novos em `mock-api.test.ts`. Um confirma o 403 fora do escopo e que nada muda no boletim de outra turma. O outro confirma o 403 para a família, mesmo com as próprias filhas.

### Alterado — 2026-12-17 (Chamada: data, semana e contagem numa folha de diário)
- A data, a semana e a contagem da chamada viraram uma folha só de caderno, com margem rosada. Antes eram dois cartões separados.
- **Semana:** é uma régua quadriculada com as setas nas pontas. O dia aberto fica com a coluna em azul-claro e a faixa do dia da semana preenchida; os dias futuros ficam hachurados.
- **Contagem:** fecha a folha. P, F, J e ? aparecem como carimbos, cada um com o número e o nome escrito por extenso. Na tela mais estreita, as contagens ficam em 2 × 2, para "Justificadas" caber inteiro.
- **Histórico (celular):** fica só o ícone, sem moldura.

### Alterado — 2026-12-17 (Calendário de presença como diário de classe)
- **Folha quadriculada:** fios azul-claros separam os dias, e a faixa dos dias da semana fica sublinhada pela margem rosada do caderno.
- **Cada casa:** o número fica no canto, como numa agenda, e a marca da chamada fica no centro, maior.
- **Falta e justificativa:** aparecem como carimbo, com a casa tingida e contornada na própria cor.
- **Dias fora do bimestre ou futuros:** ficam com hachura leve.
- A situação de cada dia continua escrita por extenso para leitores de tela.
- Ponto de continuação entre agentes: novo [docs/HANDOFF.md](docs/HANDOFF.md) e a regra §4.3 no AGENTS.md.

### Alterado — 2026-12-17 (Perfil do aluno, boletins e frequência)
- **Topo do perfil (celular):** avatar, nome e metadados ficam numa placa branca, sem se misturar ao papel de parede. Os atalhos viraram uma barra no pé da placa, com colunas iguais e fios, no lugar dos botões redondos. "Docs" passou a se chamar "PDFs". Cada atalho tem nome acessível que diz o destino.
- **Boletim atual:** a faixa do documento ficou presa à folha (um só bloco branco). "Baixar prévia" e "Baixar PDF" viraram botões de ícone de download, com nome acessível. O aviso "Em elaboração — documento não oficial" virou um carimbo âmbar com ícone, sem maiúsculas.
- **Parecer pedagógico editável no perfil:** quem pode editar o boletim (`reportCard.edit` na turma, em estado editável) escreve o parecer ali mesmo. O texto é salvo pelo mesmo salvamento automático do editor (`saveDraft` com controle de versão), com estados de salvando, salvo, erro e sem conexão. Em caso de conflito, um diálogo deixa escolher entre a versão salva e a própria; nada é sobrescrito. Ao sair da seção, o texto é salvo na hora, e um aviso aparece se não for possível. Quem não pode editar só lê. A persistência real em banco fica para a fase de servidor.
- **Boletim do ano:** cabeçalho em duas camadas: escola e título, depois, sob um fio, o aluno e seus dados. No celular, a folha continua branca e as matérias são blocos separados por fios, sem cartão dentro de cartão. As notas ficam em colunas divididas por fios finos. Média e faltas aparecem numa faixa com rótulo e número centralizados. A situação aparece sempre por extenso no selo ("Em andamento" inclusive), e a área da média recebe a cor clara da situação.
- **Logo da escola** removida do cabeçalho do boletim do bimestre e do boletim do ano (perfil e portal da família).
- **Boletim do bimestre no celular:** matérias separadas por fios, sem cartão dentro da folha.
- **Frequência:** os quatro números do resumo ficam numa folha branca, em casas do mesmo molde e altura. A cor fica só no selo do ícone, e cada casa traz uma frase por extenso (ex.: "Nenhuma falta no bimestre"). O calendário mostra o mês inteiro, sempre com 5 semanas e células iguais. Os dias fora do bimestre aparecem só como número apagado. No celular, "Sobre estes registros" virou um ícone ⓘ.

### Corrigido — 2026-12-17
- Calendário de presença no celular: depois de uma mudança de largura (rotação, fontes, transição de página), o carrossel ficava entre dois meses e cortava a última coluna. Agora o mês à vista é reposto inteiro.

### Alterado — 2026-12-17 (Portal da família, 2ª rodada: celular mais limpo)
- **Avisos como agenda escolar:**
  - cada aviso é uma linha com uma folhinha de calendário (dia e mês) na cor do tipo; o título diz o tipo por extenso;
  - todos ficam numa única folha branca, separados por fios, sem um cartão por aviso;
  - com mais de um filho, o rodapé diz de quem é o aviso (a data não se repete).
- **Página de avisos:** o quadro grande do topo saiu. No celular, "Avisos" vai para a barra, e a explicação fica atrás de um ícone "i". Os filtros viram abas no alto da folha (Todos, Rosa, Mariana), com a contagem de cada um. Em telas estreitas, as abas cabem sem rolar.
- **Início:**
  - os cartões Boletim, Frequência e Avisos seguem o mesmo molde: rótulo, valor e duas linhas curtas e fixas (ex.: "sem faltas" / "no 4º bim."), sem quebra no meio da frase;
  - a seção "Avisos de Rosa" mostra até 3 avisos; no celular, só a data e o título.
- **Páginas de boletim, frequência e avisos no celular:** a faixa grande do título saiu. O título curto fica na barra (padrão `compact` do app), e a impressão do boletim vira ícone na barra. O h1 continua para leitores de tela. No desktop, a placa branca do título continua.
- e2e do portal: o filtro de avisos confere que nenhum aviso da outra filha aparece.

### Alterado — 2026-12-17 (Celular: título compacto em Turmas e Revisão)
- No celular, **Turmas** e **Revisão e publicação** mostram o título pequeno direto na barra do topo, sem o título grande na página. O `h1` continua lá, só para leitores de tela.
- O texto de apoio dessas páginas virou um ícone de informação na barra ("Sobre esta página"), que abre o texto num painel inferior.
- Isso vale para qualquer página, pela opção `compact` do `PageHeader`. No computador nada muda.

### Alterado — 2026-12-17 (Portal da família: cabeçalho, dock e leitura)
- **Cabeçalho igual ao do app da equipe:**
  - fica a logo e um único ícone, a bolinha do perfil com o frasco âmbar do selo de protótipo;
  - nome acessível: "Conta e perfil de demonstração — protótipo com dados fictícios";
  - saem o botão de selo separado e os avatares de troca de filhos.
- **Troca de filho no menu de navegação:**
  - com mais de um filho, a última aba mostra o avatar e o primeiro nome do filho em foco;
  - ela abre o painel "Escolher filho(a)", com nome completo, turma e turno;
  - no desktop, o mesmo item fica no fim da navegação do topo;
  - a troca continua mantendo a seção aberta, e deslizar o cartão também troca.
- **Dock no padrão do app:** barra marinho em vidro, flutuante, cantos de 12 px, pílula branca na aba ativa e rótulos visíveis. Mesma altura total. Em telas de 320 px, cada aba parte da largura do rótulo, para "Frequência" não ser cortada.
- **Painel da conta igual ao do app:** perfil, "Visualizar como", Preferências (Modo noturno e Notificações, "Em breve", sem controle falso), escola e período, nota de privacidade e aviso completo de protótipo.
- **Início:** os cartões Boletim, Frequência e Avisos perdem o ícone do topo e ficam só com o ícone grande de fundo.
- **Leitura sobre o papel de parede:**
  - o título das páginas de boletim, frequência e avisos fica numa placa branca;
  - os filtros de avisos entram na placa do título;
  - no celular, o boletim fica sobre uma folha branca, e os cartões das matérias ficam só com o fio;
  - avisos e a nota de "tudo tranquilo" usam superfície branca opaca.
- e2e do portal atualizados para a troca de filho pelo menu e o novo nome do botão da conta.

### Alterado — 2026-12-17 (Turma: alunos como carteirinhas e barra de uma linha)
- **Alunos como carteirinhas escolares** (pedido do proprietário):
  - cartão branco com faixa fina no alto, na cor da etapa (limão, azul ou verde);
  - foto 3×4 com as iniciais, nome em Manrope e "Matrícula" como dado de documento;
  - situação do boletim como carimbo reto, o mesmo da Revisão, sempre por extenso;
  - pendências e faltas seguidas na mesma linha; "Atualizado há…" discreto.
- **Celular:** as carteirinhas viram linhas de uma lista agrupada. A faixa vira margem colorida à esquerda, e o carimbo continua.
- **Sem visão em lista:** a alternância Cards/Lista e a tabela saíram (decisão do proprietário). A ordem vem só do botão de ordenar. Links antigos com `dir=desc` continuam valendo.
- **Barra de ferramentas numa linha só, em todos os tamanhos:**
  - a busca ocupa o espaço livre, com lupa de 16 px;
  - filtro de status e ordem viram botões quadrados só com ícone (44 px). Eles abrem as opções em painel;
  - o nome acessível diz o valor atual (ex.: "Filtrar por status: Todos os status");
  - fora do padrão, o botão fica azul-claro e ganha um ponto.
- A lista não anima mais a entrada a cada filtro. O movimento fica só no toque ou no mouse.
- E2E de navegação atualizado: a lista de carteirinhas e o filtro pelo botão de ícone substituem a tabela.

### Alterado — 2026-12-17 (Celular: barra superior, dock de navegação e painel da conta)
- **Atalhos do docente no dock: Chamada, Boletins e Alunos.**
  - Com uma turma, cada atalho abre direto a chamada, os boletins do bimestre ou os alunos.
  - Com várias turmas, abre o painel "Escolha a turma" (etapa curta e turno), que marca "Chamada pendente hoje" quando for o caso.
  - O ponto de chamada pendente passa para a aba Chamada.
  - "Turmas" só fica ativa na própria lista; as subpáginas acendem o atalho correspondente.
- **Barra superior com um ícone só:** a bolinha do perfil. O selo de protótipo virou um pequeno frasco âmbar preso a ela, sempre visível, com alvo de 44 px (ADR-0011, adendo de 17/12).
- **Menu inferior como dock flutuante:**
  - barra marinho em vidro, levemente arredondada e afastada das bordas e da área segura;
  - a aba ativa ganha uma pílula branca que desliza entre as abas;
  - os rótulos continuam visíveis;
  - a altura total é a mesma de antes, então as barras de ação fixas continuam acima dele.
- **Painel da conta reorganizado:**
  - perfil em destaque;
  - "Visualizar como", que quebra a linha em telas estreitas;
  - Preferências (modo noturno e notificações), marcadas "Em breve" e sem controle falso;
  - escola e período;
  - aviso de protótipo.
- **Cabeçalho da turma numa linha:** etapa, turno e professor ("Vinícius M." e "+1" quando houver mais), com o nome completo na dica e no leitor de tela. Em telas estreitas, a etapa usa a forma curta ("Fund. I") e o turno aparece só como ícone.
- **Painel da escola:** o botão de filtros passa a ser quadrado, com o raio padrão.
- **Painel da escola, Atividades recentes:** o nome da turma entre parênteses não quebra mais no meio.
- **Painel da escola, Acompanhamento por professor:** no celular estreito, os nomes passam para a segunda linha em vez de serem cortados.
- **Painel da escola, Pendências pedagógicas:** os aros da espiral não aparecem mais cortados na borda.

### Alterado — 2026-12-17 (Painel mais enxuto: filtros num ícone, leituras sem barras, lápis por turma)
- **Filtros num ícone:** os quatro filtros (período, etapa, turma e ano letivo) saem da faixa de chips e campos e viram um ícone redondo na linha do título "Painel da escola", à direita.
  - Com filtro alterado, o ícone fica azul com a contagem (nome acessível "Filtros, 1 alterado").
  - Ao tocar, abre um painel: meia tela a partir da base no celular, janela no computador.
  - Abaixo do título do painel, uma linha de contexto com ícone mostra o que está aplicado, no padrão de cabeçalho da biblioteca de referência do proprietário.
  - As escolhas valem na hora. "Limpar filtros" volta ao padrão e "Ver painel" fecha.
- **Removidos por decisão do proprietário:**
  - o post-it "Para hoje";
  - a régua do bimestre (barra, datas e "% do prazo"). No celular, o cartão azul fica só com Alunos, Professores e Turmas;
  - a barra colorida empilhada de "Boletins do 4º bimestre", que fica só com as leituras.
- **Preenchimento por turma:**
  - A nota "Sobre este indicador" vira um ícone "i" à direita do título, que abre o texto.
  - As etapas abrem com uma divisória de caderno (marcador na cor da etapa e fio tracejado).
  - Em cada turma, um lápis (borracha, corpo amarelo e ponta de grafite) avança sobre uma régua marcada a cada 10%.

### Alterado — 2026-12-17 (Painel: pendências em bloco de recados)
- **Pendências pedagógicas viram um bloco de post-its** preso por uma espiral de caderno, no lugar do quadro. Só a folha de cima aparece; as de baixo ficam tortas por trás.
- **Arrastar a folha para o lado a arranca** como página de caderno: ela levanta em 3D presa pela espiral, curva para o lado puxado, dá um puxão ao rasgar e flutua para fora, caindo, com a borda picotada. Mostra a próxima. Depois da última, o bloco volta à primeira.
- **Arrancar só muda a visualização:** nada é concluído nem apagado. Tocar na folha de cima abre a lista da pendência; arrastar não abre.
- **Sem botões, por decisão do proprietário.** Alternativas ao arrasto (WCAG 2.5.7): tocar na folha de baixo ou usar as setas ← → no post-it focado. O leitor de tela anuncia "Pendência N de M".
- Papel e fita por pendência com as classes `.mix-1` a `.mix-4` (as mesmas cores de `.postit-mix`).

### Alterado — 2026-12-16 (Chamada e cabeçalho da turma no padrão das outras páginas)
- **Cabeçalho da turma (Alunos e Chamada):**
  - a ilustração virou adesivo colado (como na placa de Turmas);
  - o subtítulo com pontinhos virou uma linha com a etapa em etiqueta, no papel da etapa e com o nome curto (Educação Infantil, Fundamental I, Fundamental II), mais o turno e os professores com ícones.
  - O nome curto da etapa e o ícone do turno ficam num lugar só (`ClassHeader`) e são usados também por Turmas e pelo painel.
- **Semana da chamada:**
  - cada dia é uma folhinha de calendário, com faixa do dia da semana; o dia aberto tem a faixa azul;
  - as setas viraram só o chevron, num círculo suave ao apontar ou tocar; quando não há semana para ir, a seta fica apagada;
  - no celular, o histórico é um círculo azul-claro só com o ícone.
- **Avisos** (concluída, em correção, somente consulta) ganharam contorno de carimbo.
- **Nome da turma sem quebra:** em "Infantil 4 — Girassol", a série fica pequena acima e o nome próprio vira o título, como na placa de Turmas. O título acessível continua completo. Em telas estreitas, a ilustração fica menor e no alto.
- **Legibilidade:** o cabeçalho da turma (com as abas Alunos e Chamada) e a barra de data e semana ficam sobre cartões brancos, sem disputar com o fundo desenhado. Os dias futuros ganharam fundo próprio.
- **Resumo:** em vez de quatro quadrados coloridos, um cartão branco com barra empilhada e, numa única linha, as contagens com letra na cor da marcação: **P** presentes, **F** faltas, **J** justificadas e **?** a marcar. O nome completo de cada contagem vai para leitores de tela e aparece como dica ao apontar.
- **Lista de alunos** em folha de caderno: margem rosada entre a foto e o nome e pauta azul-clara. Ao marcar no celular, a margem sai para não atravessar o seletor.

### Alterado — 2026-12-16 (Painel: indicadores, boletins e preenchimento redesenhados)
- **Régua do bimestre** no lugar do círculo de percentual:
  - trilho com marcas a cada 10%, preenchido até hoje;
  - datas de início e fim nas pontas;
  - selo "Faltam N dias" ("Termina hoje" ou "Encerrado", quando for o caso).
- **Boletins do bimestre:** a tabela com carimbos deu lugar a uma barra empilhada (parte do todo) com as quatro etapas.
  - No celular, as etapas aparecem em lista compacta.
  - No computador, ficam lado a lado com o número grande, alinhado pela base.
  - "Não visíveis às famílias" virou uma nota no rodapé, porque se sobrepunha às outras linhas.
  - As cores das etapas ficam só na barra e na chave, porque o texto já diz a etapa.
- **Preenchimento por turma:** o gráfico de eixo deu lugar a linhas de texto, agrupadas por etapa (aba no papel de Turmas).
  - Cada linha mostra a turma, quantos boletins foram publicados, uma barra fina e o percentual, e abre a turma.
  - No celular, a barra ocupa a linha inteira, embaixo do nome.
  - Saíram a opção "Gráfico / Tabela" e a legenda: o texto já é acessível e mostra tudo o que a tabela mostrava.

### Alterado — 2026-12-16 (Painel no conceito de escola; post-its variados no projeto todo)
- **Topo do painel:**
  - folhinha de calendário com o dia e a data por extenso;
  - um **bilhete "Para hoje"** (post-it com fita) com atalhos para o que pede ação: turmas sem chamada, boletins esperando revisão e boletins prontos para publicar;
  - no celular, o bilhete fica logo abaixo do título.
- **Pendências como quadro de recados:** post-its levemente tortos, com o número grande e a frase por extenso. Ao apontar, o bilhete endireita e sobe. "Faltas seguidas" fica sempre em papel rosado (alerta).
- **Acompanhamento por professor e Atividades recentes** em folha de caderno: pauta azul-clara e margem rosada. Nas atividades, os pontos ficam sobre a margem, como num diário de classe.
- A API simulada passa a informar `stageKind` em `byClass` (agrupamento por etapa).
- **Post-its e fitas variados no projeto todo:**
  - novo papel amarelo-sol (`--sun-100`, contraste testado);
  - fitas nos tons decorativos já existentes (`--tape-lime`, `--tape-sky`, `--tape-sun`, `--tape-clay`);
  - nas listas, papel, tinta e fita alternam pela posição (utilitário `.postit-mix` em `global.css`);
  - em Turmas, o papel continua indicando a etapa e só a fita varia.

### Alterado — 2026-12-16 (Revisão: fila como folha de caderno)
- **Turma como post-it limão com fita,** colado no topo da lista. Mostra o nome da turma e quantos boletins há nela.
- **Lista como folha de caderno:**
  - margem rosada entre a foto e o nome;
  - divisórias em azul-claro, como a pauta do caderno (mesmo desenho do campo do motivo).
- **Situação com contorno de carimbo,** sempre reta e escrita por extenso. Quando o boletim muda de etapa diante do usuário (ao aprovar), o carimbo "bate" uma vez. Ao abrir a lista, nada se mexe.
- **Diálogo de publicação no mesmo estilo:**
  - post-it do boletim no topo;
  - efeitos em linhas de caderno, com ícone em selo azul;
  - corrigido o primeiro efeito, que quebrava em colunas por causa do trecho em negrito;
  - o botão de confirmação passa a se chamar "Publicar" (antes "Confirmar publicação", que cortava no celular), o mesmo nome da ação na lista.
- **Publicar usa o ícone de carimbo,** o mesmo da confirmação de publicação. Assim, no celular, Publicar não se confunde mais com Aprovar (visto).

### Alterado — 2026-12-16 (Revisão: diálogo de devolução no estilo das Turmas)
- **Post-it limão no topo do diálogo** (fita e ponta dobrada), com a foto, o nome do aluno, a turma e o bimestre. Fica claro de qual boletim se trata.
- **Motivos frequentes viraram etiquetas com ícone,** numa fileira só e com larguras iguais, sem quebra nem lacuna. Os rótulos são curtos (Pareceres, Notas, Ortografia), mas no texto entra a frase completa:
  - tocar marca a etiqueta, que fica azul e mostra um visto que "pula";
  - tocar de novo desmarca e tira a linha do texto, sem mexer no que foi escrito à mão.
- **O campo do motivo virou uma folha de caderno,** com pauta azul-clara e margem rosada; as linhas rolam junto com o texto.
- **Regras mantidas:** motivo obrigatório, até 500 caracteres, e o nome dos botões.

### Alterado — 2026-12-16 (Turmas: a plaquinha virou post-it)
- **O topo do cartão é um post-it colado:**
  - papel nas cores da logo: limão no Infantil, azul nos anos iniciais e verde nos anos finais;
  - levemente torto, alternando o lado;
  - fita limão no topo e ponta de baixo dobrada;
  - ao passar o mouse, "descola" e fica reto.
- **Texto colorido inspirado na logo:**
  - o nome da turma na tinta da etapa: verde institucional, azul CRP ou marinho;
  - os ícones de turno e alunos no mesmo tom;
  - o número de boletins prontos em azul.
- **Token novo `--lime-100`** (papel limão), com teste de contraste de todas as tintas de texto sobre os três papéis.
- Saíram o cartão que levantava e as formas de fundo, substituídos pelo efeito de post-it. A fita passou do adesivo para o post-it.
- **Resumo do dia compacto (celular e computador):**
  - numa faixa só, com uma folhinha de calendário (mês e dia), o dia da semana e uma frase curta ("3 turmas sem chamada hoje");
  - o filtro virou o botão "Só pendências", com o número ao lado;
  - em telas muito estreitas, o filtro desce para a própria linha;
  - no celular, a página não mostra o subtítulo, porque os títulos das etapas já mostram a organização.

### Alterado — 2026-12-16 (Turmas com personalidade: a plaquinha da porta da sala)
- **O topo de cada cartão virou a plaquinha da porta da sala:**
  - faixa na cor da etapa: Infantil em verde-claro, anos iniciais em azul-claro, anos finais no marinho da marca. As cores "crescem" com as crianças;
  - a ilustração da turma vira um adesivo com borda branca, levemente inclinado e preso por uma fita limão;
  - círculos e anéis suaves ao fundo.
- **Nome com destaque:** nas turmas do Infantil, o nome próprio aparece grande ("Girassol"), com a série pequena acima ("Infantil 4"). O nome acessível continua completo ("Infantil 4 — Girassol").
- **Turno com símbolo:** sol para manhã, pôr do sol para tarde.
- **Boletins prontos como bolinhas,** uma por aluno, como a turma em fila.
- **Microanimações só em resposta ao gesto** (mouse ou toque):
  - o cartão levanta;
  - o adesivo balança e as formas deslizam;
  - as bolinhas prontas dão um pulinho em onda.
  - Com "reduzir movimento", tudo fica parado.
- **Painel:** em telas de 320 px, a tabela de situação esconde o ícone e aperta o espaçamento, sem rolagem horizontal.
- Imagem de referência da regressão visual de Turmas regravada (mudança intencional).

### Alterado — 2026-12-16 (cantos levemente arredondados em todo o projeto)
- **Nova escala de raios:** `sm 4 · md 6 · lg 8 · xl 10 · 2xl 12` px (antes 8 · 12 · 16 · 20 · 28). Cartões ficam com 10 px; controles, chips e abas com 6 px; selos e contadores com 4 px.
- **Pílulas viraram retângulos levemente arredondados:** etiquetas de situação, chips de filtro, abas, etapas da Revisão, seletor de filho(a) e navegação do portal.
- **Círculos continuam círculos:** fotos, pontinhos, botões redondos de ícone e barras finas de progresso.
- **Raios escritos direto no código passaram para os tokens.** Os esqueletos de carregamento e as dicas dos gráficos acompanham a nova escala.

### Alterado — 2026-12-16 (Painel: situação dos boletins em tabela)
- **Os blocos de situação viraram uma tabela** com as colunas Situação, Boletins e Do total.
  - Cada situação continua sendo link para a tela correspondente, e a linha inteira responde ao toque.
  - No computador, uma barra fina mostra a fatia do total.
  - "Não disponibilizados", que é a soma das situações ainda não publicadas, e o "Total" ficam no rodapé.
- **Tamanhos padronizados:** rótulos e números em 15 px, percentuais em 13 px, ícones de 28 px e linhas da mesma altura. A tabela tem cantos menos arredondados (12 px).
- Removida uma regra antiga que aumentava os números no celular.

### Alterado — 2026-12-16 (perfil do aluno no celular: seções como subpáginas e documento oficial)
- **Celular: o perfil vira um menu de seções.** No lugar da faixa de abas, as seções ficam numa lista agrupada, e cada linha traz um resumo:
  - Boletim: boletim atual, boletim do ano e documentos;
  - Acompanhamento: presença, evolução e histórico;
  - Cadastro: visão geral.
- **Cada seção abre como subpágina exclusiva**, com título próprio e "‹ nome do aluno" para voltar. A seção fica na URL (`?aba=`), então o voltar do aparelho retorna ao menu. O computador continua com as abas.
- **Área do documento oficial no boletim**, acima da folha. Mostra:
  - a situação do documento;
  - o que ele significa para a família;
  - os botões **Baixar PDF** (ou **Baixar prévia** enquanto não foi publicado) e **Abrir no editor**.
- **Boletim do ano** com a mesma faixa e **Baixar PDF**.
- **Documentos:** o botão "Ver e baixar" abre o documento publicado, com **Baixar PDF** no visualizador. Antes, o botão de PDF só exibia um aviso de indisponibilidade.
- **PDF no protótipo:**
  - é gerado pela impressão do navegador (ADR-0014), sai em A4 e o título da aba vira o nome sugerido do arquivo;
  - traz só o documento, sem menus, botões nem papel de parede;
  - sai com o selo "Dados fictícios — protótipo sem validade oficial";
  - durante a impressão, a página mantém o layout da tela, para o visualizador não fechar no meio.
- **O PDF oficial gerado no servidor, com hash do arquivo e armazenamento privado, continua previsto para a fase de produção** (ADR-0007 e ADR-0009, em stand-by). No protótipo, a versão publicada já fica guardada, imutável e com SHA-256, na API simulada em memória.
- **Testes:** no celular, os testes abrem as seções pelo menu. Há um teste novo da subpágina do boletim (área do documento, sem rolagem horizontal, acessibilidade, voltar).

### Alterado — 2026-12-16 (Revisão e publicação repaginada)
- **Faixa azul da marca no topo**, com um carimbo vazado de fundo.
  - O título diz quantos boletins esperam por você.
  - As duas etapas do fluxo aparecem como botões: **1 Revisar** e **2 Publicar**, cada um com a sua contagem.
  - Tocar numa etapa filtra a fila; tocar de novo mostra tudo. Os botões usam `aria-pressed`.
- **Fila agrupada por turma**, em ordem alfabética. Cada linha mostra:
  - o nome do aluno, que é link para o boletim;
  - uma etiqueta da situação escrita por extenso, com ícone;
  - há quanto tempo o boletim foi atualizado.
- **Celular:**
  - Devolver, Aprovar e Publicar viram botões só com ícone, de 44 px, sem quebra de linha (decisão do proprietário, adendo do ADR-0015);
  - o nome acessível continua igual ao texto do computador.
- **Animações em resposta a ações:**
  - a pílula da etapa escolhida desliza;
  - a etiqueta dá um leve "pulo" ao aprovar;
  - a linha recolhe ao publicar ou devolver.
  - Tudo respeita "reduzir movimento".
- **Esqueleto de carregamento** no formato da faixa e das linhas.
- **Diálogos:**
  - Devolver: motivos frequentes que se somam ao texto, que pode ser editado. O campo continua obrigatório, com até 500 caracteres.
  - Publicar: lista com ícones do que acontece (versão imutável, código SHA-256, registro de quem aprovou e quem publicou, aviso no portal). O botão de confirmação traz o carimbo.
- **Comportamento mantido:** chave de idempotência, trava contra duplo clique, atualização imediata da fila, avisos de sucesso e de erro, e ações conforme o papel do usuário.
- **Tokens novos:** `--shadow-lift` e `--ease-soft`. São padrões de sombra e de curva da biblioteca de componentes de referência do proprietário; as cores continuam as do Semear.

### Alterado — 2026-12-16 (papel de parede mais preenchido)
- **Doodles escolares encaixados pelo contorno real** de cada desenho (e não por um círculo em volta), no estilo de papel de parede de app de mensagens:
  - as curvas se aproximam umas das outras, com cerca de 2 px de folga na tela;
  - sobram cerca de 19% de vãos, preenchidos por brilhos e pontinhos.
- **Seis faixas de tamanho**, do muito grande ao muito pequeno. As grandes ficam só para desenhos com detalhe (livro, mochila, globo, nuvem, maçã…), e as inclinações variam.
- **Desenhos:** voltaram os existentes, e entraram novos de autoria própria (nuvem, clipe, folha, gota, triângulo, espiral, brilho).
- **Bloco de 440 unidades, sem emenda:** quem cruza a borda reaparece do lado oposto. É exibido com 340 px no computador e 300 px no celular.
- **Mesma transparência de antes:** o contraste do texto sobre o traço não muda. A imagem continua sendo carregada só depois da primeira tela.

### Alterado — 2026-12-16 (Turmas: o que falta fazer)
- **Cada turma diz o que falta, em frases simples:** "Falta a chamada de hoje", "8 de 25 boletins prontos", "1 aluno com faltas seguidas".
- **Professora:** um botão com o que ele faz ao lado de cada tarefa ("Fazer chamada", "Continuar", "Preencher"). A mais urgente vem em azul cheio.
- **Direção e coordenação:**
  - veem a situação e os professores, sem botões de tarefa;
  - o topo resume o dia ("3 turmas ainda não fizeram a chamada de hoje");
  - há o filtro "Mostrar só turmas com pendências".
- **Visual:**
  - uma marquinha por aluno mostra a turma "enchendo" conforme os boletins ficam prontos;
  - turma em dia aparece com "Tudo em dia por hoje";
  - os anéis de porcentagem e o bloco separado "Chamada de hoje" foram substituídos pelos cartões.
- Imagem de referência da regressão visual de Turmas regravada.

### Adicionado — 2026-12-16 (regras valendo para qualquer agente)
- **Guarda do repositório** (`scripts/guard.mjs`, `npm run guard`), que roda em `npm run check`, no CI e após cada edição do Claude Code. Barra:
  - arquivos de segredo fora do `.gitignore` (pelo nome, sem abri-los);
  - padrões de chave e token;
  - arquivo fora de UTF-8, com BOM ou com acentos corrompidos;
  - `env(safe-area-inset-*)` fora dos tokens;
  - rótulos em maiúsculas sem justificativa.
- **AGENTS.md §4.2 — Regras de design obrigatórias**, com a verificação visual antes de entregar. Skills de design ficam subordinadas a elas.
- Instruções para outras ferramentas: `GEMINI.md` e `.github/copilot-instructions.md`, que apontam para o AGENTS.md.
- Regras `deny` também para o Git Bash (`cat .env`, `printenv`, `env` etc.), antes só para o PowerShell.
- ESLint passa a barrar também `caches` (Cache Storage).

### Alterado — 2026-12-15 (portal da família como app, ADR-0015 adendo)
- **Troca de filho(a) na barra superior:** os avatares ficam lado a lado; o filho ativo se abre com o nome. Um toque troca a página inteira:
  - cores do tema do filho (azul, verde, roxo ou coral), com transição suave;
  - conteúdo desliza no sentido da troca;
  - no boletim e na frequência, a troca mantém a seção aberta.
- **Cartão do filho:** degradê do tema, ícones grandes ao fundo (conforme a etapa), ilustração da turma e pontos indicadores. No celular, deslizar o cartão troca de filho(a), com a dica "Deslize para trocar".
- **Atalhos com valor em destaque:** bimestre publicado, % de presença com as faltas do bimestre e número de avisos, cada um com ícone grande ao fundo.
- **Saudação compacta;** no celular a barra mostra só a marca da escola (o nome segue para leitores de tela).
- A seção "Seus filhos" e a troca dentro das páginas saíram: a barra superior faz as duas coisas.

### Corrigido — 2026-12-15 (portal)
- Tocar de novo durante uma transição de página não gera mais "erro não tratado" no navegador. Só essa interrupção esperada é silenciada.
- O deslize de entrada só acontece numa troca de filho(a), e não ao abrir o portal. Antes ele competia com a transição da página seguinte.

### Alterado — 2026-12-15 (identidade azul e acabamento de app, ADR-0015)
- **Azul da logo como cor principal:** marinho na barra lateral, azul CRP em botões, links e gráficos, e fundo porcelana. Verde e limão viram acentos.
- **Computador:**
  - barra lateral marinho com botão "Recolher menu";
  - topo do painel com o anel da logo;
  - cartões brancos com o ícone na cor do status;
  - chamada em duas colunas em telas largas;
  - cartões de turma sem nomes cortados.
- **Celular:**
  - bloco de indicadores do painel em cartão da marca;
  - situação do boletim escrita por extenso na lista de alunos e na fila de revisão;
  - Aprovar, Devolver, Publicar e Boletins com rótulo visível;
  - subtítulos em até duas linhas;
  - barra de abas compacta com o celular deitado.
- **Boletins:**
  - o boletim do ano ganhou linha do tempo dos bimestres numa linha só e cabeçalho compacto, sem moldura dupla no celular;
  - o boletim do bimestre vira cartões "atividade … nota" em telas estreitas;
  - o parecer de cada matéria fica numa caixa própria, sem estourar a largura;
  - rótulos sem letras maiúsculas.
- **Portal das famílias:**
  - fundo e topo em tons de azul;
  - título e botão de imprimir na mesma linha (só ícone no celular).

### Corrigido — 2026-12-15 (design)
- Folhas inferiores sem rodapé ficavam sob a barra de gestos do iPhone.
- Boletim do bimestre no celular: notas e resultado eram cortados ("Pendent", "7,!") e o parecer da matéria estourava a tela.


### Adicionado — 2026-12-15 (bimestres, soma de pontos e portal das famílias, ADR-0014)
- **Notas por soma de pontos em 4 bimestres:**
  - cada atividade mostra quanto vale ("Vale 3 pontos"), e lançar acima disso é bloqueado com aviso;
  - os bimestres somam até 10 pontos, com média de referência 6 (regra de demonstração, a validar).
- **Boletim do ano:** nova aba no perfil do aluno, com os 4 bimestres lado a lado, média, faltas e situação.
  - No celular, cada disciplina vira um cartão.
  - Notas abaixo da média aparecem em vermelho com uma seta.
- **Portal das famílias** (perfil "Família" na demonstração), com visual próprio, leve e acolhedor:
  - início com saudação, escolha do filho, cartão da criança e atalhos;
  - boletim (só bimestres publicados), frequência e avisos de boletim publicado e de falta;
  - navegação inferior flutuante no celular e barra superior no computador;
  - a família só acessa os próprios filhos e nunca vê boletins em elaboração.

### Alterado — 2026-12-15
- O calendário letivo de demonstração passa de trimestres para bimestres.
- Testes do editor abrem um aluno com boletim em elaboração definido explicitamente.

### Documentado — 2026-12-15
- Regra de **código enxuto** no AGENTS.md (§4.1): escrever só o necessário e reutilizar antes de criar, sem cortar funcionalidade, segurança, LGPD, acessibilidade ou testes.
- Avaliação de plugins do Claude Code registrada em [docs/TOOLING.md](docs/TOOLING.md); o `claude-code-setup` (Anthropic) foi instalado.
- Decisões do proprietário para levar o módulo boletim/chamada à produção: bimestres, soma de pontos (10/6), turmas com dois turnos, perfis, portal das famílias, arquivos do aluno, tema escuro. Registradas em [docs/DECISOES_MODULO_BOLETIM_CHAMADA.md](docs/DECISOES_MODULO_BOLETIM_CHAMADA.md).
- Pauta de pontos a acertar com a direção do colégio (regras pedagógicas, operação, LGPD, termos, publicação): [docs/PAUTA_DIRECAO.md](docs/PAUTA_DIRECAO.md). Publicação, banco e termos ficam em espera até o design ser validado localmente.

### Corrigido — 2026-12-15
- O servidor de desenvolvimento (`npm run dev`, porta 5173) abria em branco: a CSP estrita bloqueava o script inline que o Vite injeta para o React Refresh. Agora o modo dev permite scripts inline; o preview e a produção seguem com `script-src 'self'`.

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
