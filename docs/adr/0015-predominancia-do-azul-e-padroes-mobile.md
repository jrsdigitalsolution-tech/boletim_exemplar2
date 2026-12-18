# ADR-0015 — Predominância do azul da logo e padrões de app no celular

**Status:** Aceito em 15/12/2026, a pedido do proprietário. Complementa o [ADR-0013](0013-identidade-visual-institucional.md), que fica valendo para a logo e os fundos.

## Contexto
O proprietário pediu:
- identidade com **predominância do azul da logo**;
- acabamento de SaaS premium (ERP/CRM) no computador;
- no celular, aparência de app nativo, com áreas seguras respeitadas em iPhones e Androids, novos e antigos;
- nenhuma quebra de linha estranha nem espaço vazio excessivo;
- interface autoexplicativa para pessoas com perfis muito diferentes.

O ADR-0013 usava o verde do anel como primária.

## Decisão
1. **Paleta** (fonte da verdade: `packages/tokens/src/tokens.css`, com contraste verificado por teste):

   | Papel | Cor | Uso |
   |---|---|---|
   | Primária | azul CRP `#1738C8` (8,6:1 sobre branco) | Botões, links, foco, gráficos |
   | Marca | marinho `#0B1F5C` | Barra lateral e superfícies de marca |
   | Fundo | porcelana `#F3F6FB` | Fundo da aplicação |
   | Acentos | verde `#066B1F` e limão `#C8E801` | Sucesso, indicador ativo e grafismo do anel |

   - Sobre o marinho, só branco, limão e `#C9D5FA` (≥ 7:1).
2. **Motivo gráfico:** o anel da logo (`--brand-ring`) aparece no topo do painel e nos anéis de progresso, sobre o marinho.
3. **Cartões sem mosaico de pastéis:** superfícies brancas; a cor fica no selo do ícone. Tons de fundo só onde têm significado:
   - faltas em vermelho;
   - publicado em verde.
4. **Computador:**
   - barra lateral marinho, recolhível em trilho pelo botão "Recolher menu";
   - a escolha fica **só em memória**, porque a regra de lint do projeto proíbe qualquer armazenamento no navegador;
   - a chamada aparece em duas colunas em telas largas;
   - cartões de turma em bloco vertical, sem nomes cortados.
5. **Celular:**
   - a situação do boletim aparece **escrita** ("Publicado", "Aguardando revisão"), não só como ícone;
   - ações importantes (Aprovar, Devolver, Publicar, Boletins) mostram rótulo;
   - ícones sozinhos só para ações universais (imprimir, pré-visualizar, histórico), sempre com nome acessível;
   - folhas inferiores sem rodapé reservam a barra de gestos;
   - a barra de abas fica baixa no celular deitado.
6. **Boletins:**
   - o boletim anual tem linha do tempo de 4 passos, com data curta, que cabe numa linha;
   - o boletim do bimestre vira cartões "atividade … nota" em colunas estreitas;
   - sem cartão dentro de cartão no celular;
   - sem rótulos em maiúsculas.

## Consequências
- Todos os textos e controles mantêm contraste AA. A paleta é validada em `tokens.test.ts`.
- A imagem de referência da regressão visual de Turmas foi regravada.
- **A validar com a escola:** se o azul predominante atende à comunicação visual institucional.

## Adendo — 2026-12-15: portal da família com tema por filho
- **Decisão:** cada filho vinculado recebe um tema fixo pela ordem (azul da escola, verde, roxo, coral). Ele colore:
  - o cartão do filho;
  - os atalhos;
  - o título das páginas;
  - a navegação ativa;
  - o fundo.
- **A cor nunca é a única pista:** o nome do filho aparece no seletor e nos títulos. Contraste do texto branco nos degradês ≥ 5,3:1; tinta sobre tom claro ≥ 8:1.
- **Seletor na barra superior** (grupo "Escolher filho(a)", botões com `aria-pressed`). É o caminho acessível e equivalente ao gesto de deslizar o cartão, que é só um atalho.
- **Animação:**
  - as cores mudam por propriedades CSS registradas (`@property`);
  - o conteúdo desliza só em trocas feitas pelo usuário;
  - com "reduzir movimento", o deslize é desligado pelo `MotionConfig`.
- **Nada é gravado no navegador:** o filho escolhido vive só em memória.

## Adendo — 2026-12-16: ações só com ícone na Revisão (celular)

O proprietário decidiu que, na página Revisão e publicação, os botões Devolver, Aprovar e Publicar aparecem no celular só com o ícone. A regra geral pede "ações importantes com rótulo visível"; esta é uma exceção pontual, aceita porque:

- a página é usada só pela gestão, que repete essas ações muitas vezes;
- sem rótulo, as três ações cabem na linha do aluno sem quebrar.

Salvaguardas:

- o nome acessível é igual ao rótulo do computador ("Devolver", "Aprovar", "Publicar"), atendendo ao critério 2.5.3;
- o alvo de toque tem 44 px;
- os ícones são distintos: seta de voltar, visto e documento com visto;
- as cores seguem o peso de cada ação (secundária para Devolver, primária para as demais);
- publicar sempre passa por um diálogo de confirmação com o texto por extenso.

