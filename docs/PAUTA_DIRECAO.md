# Pauta para alinhar com a direção do colégio

> Pontos a acertar com a diretora antes de colocar o sistema em uso real.
> **Status: em espera.** Primeiro fechamos o design e validamos tudo localmente, com dados fictícios. Depois desta reunião vêm a publicação, o banco de dados e os termos.
> Nada aqui é orientação jurídica. Tudo que envolve lei está marcado **a validar** com um advogado.

## 1. Regras pedagógicas

- [ ] **Pontos por bimestre:** confirmar o total de 10 e a aprovação com 6.
- [ ] **Recuperação:** existe? É por bimestre ou no fim do ano? A nota da recuperação substitui a nota, faz média com ela ou tem um teto?
- [ ] **Resultado anual:** como fecha o ano (soma dos 4 bimestres, média, peso maior para algum bimestre)?
- [ ] **Frequência mínima** para aprovação, e como as faltas justificadas contam.
- [ ] **Educação Infantil:** confirmar o boletim descritivo, sem nota. Quais campos ou eixos aparecem?
- [ ] **Datas dos bimestres** e o prazo para os professores lançarem notas e chamada.
- [ ] **Quem aprova e publica o boletim:** coordenação, direção ou as duas?
- [ ] **Correções depois de publicar:** quem pode corrigir, e se a família é avisada.

## 2. Turmas e operação

- [ ] Lista de turmas com etapa, turno e professor responsável.
- [ ] **Quais turmas têm dois turnos** (integral ou contraturno), e se a chamada da tarde é do mesmo professor.
- [ ] Como os alunos e os responsáveis vão ser cadastrados (planilha da secretaria? quem confere?).
- [ ] Quais contatos dos responsáveis usar para o aviso de boletim (WhatsApp, e-mail ou os dois).
- [ ] Quem dá suporte às famílias para o primeiro acesso ao portal.

## 3. LGPD e proteção de dados (a validar com advogado)

- [ ] **Papéis:** o colégio é o **controlador** dos dados, e o fornecedor do sistema é o **operador**. Isso precisa constar no contrato.
- [ ] **Encarregado de dados (DPO)** do colégio: quem é, e o contato divulgado às famílias (LGPD art. 41).
- [ ] **Dados de crianças e adolescentes** (art. 14): sempre no melhor interesse da criança. Confirmar em que situações é preciso o consentimento de um dos pais ou responsável.
- [ ] **Foto do aluno:** termo de consentimento específico, opcional, que o responsável pode revogar.
- [ ] **Laudos e documentos de saúde:** são dados sensíveis (art. 11). Definir quem pode ver, a base legal e se entram no sistema.
- [ ] **Tempo de guarda** de cada tipo de dado (boletins, chamada, documentos, fotos) e o que acontece quando o aluno sai da escola.
- [ ] **Fornecedores de nuvem** (Supabase e Cloudflare): servidores no exterior caracterizam transferência internacional (art. 33). Avaliar as cláusulas e informar as famílias.
- [ ] **Direitos das famílias:** como pedir acesso, correção ou exclusão, e o prazo de resposta.
- [ ] **Incidente de segurança:** quem é avisado, em quanto tempo, e a comunicação à ANPD e às famílias (art. 48).
- [ ] **Registro de acessos:** quem acessou o quê, por quanto tempo é guardado e quem pode consultar.

## 4. Termos e documentos a produzir (fase posterior)

- [ ] Política de privacidade (linguagem simples, para as famílias).
- [ ] Termos de uso do portal.
- [ ] Termo de consentimento para uso de imagem do aluno.
- [ ] Relatório de impacto à proteção de dados (RIPD).
- [ ] Contrato de prestação de serviço com cláusulas de tratamento de dados (acordo controlador–operador).
- [ ] Como as famílias aceitam os termos: no primeiro acesso ao portal, com registro de data e versão.

## 5. Publicação e custos (fase posterior)

- [ ] Nome do domínio (ex.: `colegiorosanaponte.com.br`), registrado no nome do colégio ou do fornecedor.
- [ ] Quem paga cada serviço (domínio, e o Supabase Pro quando for necessário).
- [ ] Data de início do uso real e o período de testes com a equipe.
