# ADR-0013 — Identidade visual institucional (Colégio Prof.(a) Rosana Ponte)

**Status:** Aceito, em 30/11/2026, a pedido do proprietário.

## Contexto
O proprietário forneceu a logo da escola (`logo_escola.jpeg`) e pediu um tema harmonizado com ela, fundos coloridos nos cards e melhorias na logo, se necessário. O arquivo original é um JPEG de 1024 px, com fundo branco e artefatos de compressão, o que é inadequado para tamanhos pequenos e fundos coloridos.

## Decisão
1. **Logo redesenhada em vetor** (`apps/web/src/brand/SchoolLogo.tsx`), fiel às formas e cores originais:
   - variante `full`, com o texto do anel, para usos maiores que 64 px;
   - variante `mark`, sem o texto do anel, para tamanhos de 24 a 48 px;
   - o favicon (`public/favicon.svg`) é gerado da variante `mark`;
   - o original fica preservado na raiz do repositório.
2. **Paleta extraída da logo**, pela média dos pixels em cada elemento:

   | Cor | Hex | Uso |
   |---|---|---|
   | Verde institucional | `#035219` | Primária: botões, links, foco (9,4:1 sobre branco) |
   | Verde de texto | `#066B1F` | Sucesso, ícones (6,7:1) |
   | Azul do monograma | `#0D3DE1` | Secundária e informação (7,6:1) |
   | Verde vivo | `#09831E` | Série dos gráficos (≥ 3:1) |
   | Verde do livro e limão | `#0BBB22`, `#C8E801` | **Somente decorativos** (reprovam para texto) |

3. **Superfícies de marca:**
   - banner do painel em degradê verde → azul, com texto branco ≥ 4,5:1 em todo o degradê;
   - fundos tingidos de cards (`--tint-green/blue/lime/warm/red`, prop `Card tint`), com texto escuro e sutil ≥ 4,5:1 sobre o tom mais escuro de cada fundo;
   - turmas por etapa: Infantil em limão, Anos Iniciais em verde e Anos Finais em azul;
   - destaque em limão no item ativo da navegação;
   - logo no cabeçalho do boletim e no painel da conta.
4. **Nome da instituição** nos dados de demonstração: "Colégio Prof.(a) Rosana Ponte". Alunos, professores e registros continuam fictícios, e o selo de protótipo permanece.

## Consequências
- Todas as razões de contraste citadas são verificadas por `packages/tokens/src/tokens.test.ts`; um teste novo reprovou dois tons de fundo, que foram clareados antes da entrega.
- Para trocar de instituição basta substituir tokens, logo e nome (base do tema por instituição, `applyInstitutionTheme`).
- Fica **a validar** com a escola a aprovação oficial do redesenho vetorial da logo antes de qualquer uso público.
