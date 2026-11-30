# ADR-0012 — Chamada diária (módulo de presença)

**Status:** Aceito (protótipo, 27/11/2026). As premissas marcadas "a validar" dependem da instituição e de orientação jurídica.

## Contexto

O boletim já registrava a frequência por digitação manual: total de aulas e faltas por componente no Fundamental, e total de dias e faltas na Educação Infantil. O proprietário pediu um módulo de presença dentro da turma, para o(a) docente registrar a chamada dos seus alunos. As decisões abaixo foram tomadas com o proprietário antes da implementação.

## Decisão

| Tema | Decisão |
|---|---|
| Granularidade | **Uma chamada por turma por dia letivo.** A chamada por aula ou componente fica para quando houver grade horária. |
| Situações | Presente, Falta e Falta justificada. A justificativa usa **categoria fixa** ("Atestado apresentado", "Outro motivo informado") e **não aceita texto livre**, para não registrar diagnósticos ou dados de saúde de crianças. |
| Preenchimento | Cada aluno começa **sem marcação**, e a chamada só pode ser concluída com todos marcados. Isso evita presença presumida por engano. |
| Salvamento | O rascunho é salvo automaticamente, apenas no servidor (com fila em memória). Concluir é uma ação explícita. Há controle otimista por `rowVersion`, com conflito exibido e nunca sobrescrito em silêncio. |
| Datas | Qualquer dia letivo **do período aberto**, até hoje. O período encerrado trava a chamada (423). Data futura ou fim de semana são rejeitados (422). |
| Correção | Uma chamada concluída é alterada por meio de "Corrigir chamada". Cada correção gera uma nova `rowVersion` e uma entrada no histórico com o antes e o depois de cada aluno, e preserva a data da conclusão original. |
| Papéis | O(a) docente registra e corrige nas próprias turmas. A gestão acompanha todas as turmas e **corrige chamadas concluídas, mas não registra do zero**. A coordenação apenas consulta. |
| Boletim | A chamada é uma **sugestão**. Na Infantil, o botão "Usar estes valores" preenche dias e faltas. No Fundamental, a chamada aparece só como referência, porque converter dias em faltas por componente depende da grade (a validar). Nada é aplicado sem confirmação, e boletins publicados continuam imutáveis. |
| Alerta | O selo "N faltas seguidas" (limite **fictício** 3) é **apenas informativo**. Ele não gera ação, notificação ou decisão automática. |
| Calendário | **Premissa do protótipo:** dia letivo é qualquer dia de segunda a sexta, sem feriados. O calendário oficial será configurável na Fase 3. |
| Fuso | "Hoje" é a data civil em `America/Sao_Paulo`. Nos fins de semana, o padrão é a sexta-feira anterior. |

## Alternativas consideradas

- **Chamada por aula:** é mais fiel aos Anos Finais, mas exige grade horária, que ainda não existe.
- **Todos presentes por padrão:** é mais rápido, mas presume presença. O proprietário escolheu exigir marcação explícita.
- **Preencher automaticamente a frequência do boletim:** exigiria definir o tratamento de boletins já em revisão ou publicados. A sugestão com confirmação preserva o fluxo atual.
- **Justificativa em texto livre:** foi rejeitada porque o risco de registrar dados sensíveis de saúde (LGPD, dados de crianças) é alto.

## Consequências

- Novas permissões: `attendance.view`, `attendance.take` e `attendance.correct` ([PERMISSIONS.md](../../PERMISSIONS.md)).
- Novas rotas: `/turmas/:turmaId/chamada?data=AAAA-MM-DD` e a aba `?aba=presenca` no perfil do aluno ([NAVIGATION.md](../NAVIGATION.md)).
- Fase 2: tabelas `attendance_sheets` e `attendance_entries` com RLS ([DATABASE.md](../../DATABASE.md)).
- Ficam **a validar** com a instituição e o jurídico: se a falta justificada conta como falta na frequência oficial; o limite e o uso do alerta de faltas seguidas; o calendário letivo; a regra de conversão dia → aulas por componente.
