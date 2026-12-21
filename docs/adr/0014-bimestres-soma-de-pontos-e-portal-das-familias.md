# ADR-0014 — Bimestres, soma de pontos e portal das famílias

**Status:** Aceito, em 15/12/2026, a pedido do proprietário. Regras finais **a validar** com a direção da escola ([pauta](../PAUTA_DIRECAO.md)).

## Contexto
O protótipo usava trimestres e média ponderada, e só tinha perfis da equipe. O proprietário decidiu, para o Colégio Prof.(a) Rosana Ponte ([decisões](../DECISOES_MODULO_BOLETIM_CHAMADA.md)):
- 4 bimestres por ano;
- nota por **soma de pontos**: as atividades somam até 10 por bimestre, com média 6;
- um **portal das famílias** com visual próprio (leve, acolhedor, estilo app de escola infantil);
- aviso de falta **somente no portal**.

## Decisão
1. **Motor de regras** (`packages/grading-engine`):
   - na fórmula `SUM`, o campo `weight` de cada atividade passa a ser o **valor máximo** dela em pontos;
   - lançar acima desse valor é erro (`OUT_OF_SCALE`), e o formulário avisa "Esta atividade vale até N pontos" (`makeFundamentalDraftSchema` recebe a regra);
   - a média anual é a média aritmética dos 4 bimestres, e a situação é calculada só com os 4 bimestres disponíveis.
2. **Regra de demonstração v2:** `SUM`, escala 0–10, média 6, falta na atividade conta zero, recuperação substitui a nota se for maior.
   - Recuperação, frequência mínima e fechamento anual ficam **a validar**.
   - A situação é exibida como "Média atingida" ou "Abaixo da média", nunca como aprovação ou reprovação: a decisão é da escola (conselho de classe), não do sistema.
3. **Boletim do ano** (`getAnnualReport` e `AnnualReportView`):
   - os 4 bimestres ficam lado a lado, com média, faltas e situação;
   - é uma tabela no computador e vira cartões no celular por *container query*, com a mesma marcação (a semântica de tabela é preservada para leitores de tela);
   - a equipe vê os bimestres em elaboração em itálico.
4. **Portal das famílias** (`/familia`):
   - perfil `responsavel` com a permissão `portal.view`;
   - layout próprio carregado sob demanda, fora do pacote da equipe.
   - Regras de acesso, aplicadas na API e não só na interface:
     - a família vê só os filhos vinculados (escopo por `studentIds`);
     - bimestre não publicado fica **oculto**: valores nulos, e `getReportCard` responde 404;
     - a família não acessa a evolução por rascunho, as chamadas da turma nem as áreas da equipe;
     - as rotas da equipe redirecionam o responsável para o portal.
   - Avisos: boletins publicados e faltas do bimestre atual.
5. **Família de demonstração:** "Adriana Santana", com as filhas Rosa (Infantil 5) e Mariana (3º ano B), fixadas na semente padrão e conferidas em teste.

## Consequências
- O PDF oficial continua a cargo do servidor (fase de produção). No protótipo, "Imprimir ou salvar PDF" usa a impressão do navegador, com o selo de dados fictícios.
- Termos de uso, política de privacidade e consentimentos do portal serão apresentados no primeiro acesso, depois da validação jurídica.
- Testes: unidade (motor, contratos, isolamento do portal) e ponta a ponta em `e2e/family.spec.ts`, cobrindo navegação, acessibilidade (axe), ausência de persistência no navegador, isolamento e ausência de rolagem horizontal no celular.

**Adendo (21/12/2026):** a escola divide o ano em **3 trimestres**, não em 4 bimestres (decisão do proprietário). A soma de pontos vale por trimestre; ver ADR-0016.
