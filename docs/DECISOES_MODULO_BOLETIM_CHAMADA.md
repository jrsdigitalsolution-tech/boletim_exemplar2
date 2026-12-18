# Decisões do proprietário — Módulo Boletim / Chamada (produção)

> Registro das respostas do proprietário às rodadas de perguntas de design (2026-12-15).
> Itens com impacto jurídico ou pedagógico estão marcados **a validar** com a escola, jurista ou pedagogo.

## Escopo da escola

| Tema | Decisão |
|---|---|
| Etapas | Educação Infantil, Fundamental I, Fundamental II |
| Períodos | 4 bimestres (substitui os trimestres do protótipo) |
| Escala | cerca de 300 alunos |
| Perfis internos | Direção/gestão, Coordenação pedagógica, Professores, Secretaria |
| Famílias | Portal das famílias (responsáveis) |

## Notas

- **Soma de pontos** por bimestre: as atividades somam até **10 pontos**; aprovação com **6** (substitui a média ponderada do protótipo).
- Total, média de aprovação, recuperação e frequência mínima ficam **configuráveis por instituição**. Regras finais são **a validar** com a escola e o regimento.
- Educação Infantil: boletim descritivo, sem nota (premissa mantida do protótipo; **a validar**).

## Chamada

- Um professor por turma; ele faz a chamada da turma.
- **Algumas turmas têm dois turnos** (ex.: integral/contraturno): para essas, uma chamada por turno no dia (Manhã e Tarde). As demais turmas têm uma chamada diária.
- Marcações: Presente / Falta / Justificada; sem marcação padrão (mantido).
- Aviso de falta às famílias: **somente no portal** (sem push, WhatsApp ou e-mail para faltas).

## Boletim e entrega

- PDF gerado no servidor (Edge Function), enxuto, com hash de integridade, em bucket privado, entregue por URL assinada de curta duração.
- Entrega: download no portal, aviso de publicação por WhatsApp/e-mail (integração exige autorização e configuração feitas pelo proprietário) e PDF para impressão.

## Arquivos do aluno

| Arquivo | Regras |
|---|---|
| Foto do aluno | Só com consentimento específico do responsável; imagem reduzida, bucket privado (**a validar** termo de consentimento) |
| Boletins em PDF | Versões oficiais publicadas, imutáveis, com hash |
| Documentos da secretaria | Certidões, declarações, laudos. Laudos são **dados sensíveis de saúde** (LGPD art. 11): acesso restrito à secretaria/gestão, registro de acesso (**a validar** base legal e retenção) |

## Visual

- Manter a identidade atual do colégio (ADR-0013), com ajustes finos.
- **Tema escuro** (automático pelo sistema, com opção manual), validado em contraste.
- **Portal das famílias com visual próprio**: mais simples e acolhedor, pensado para o celular.
