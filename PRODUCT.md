# PRODUCT.md — Visão e escopo do produto

## 1. Interpretação do produto

Um **produto SaaS de gestão escolar**, vendido a instituições de educação básica (inicialmente uma escola, desenhado para muitas), cujo primeiro módulo substitui o boletim em papel/planilha por um fluxo digital completo:

**registro pedagógico → revisão → aprovação → publicação imutável → entrega segura aos responsáveis → histórico verificável.**

Não é um site institucional nem um dashboard de vitrine. O valor central é **confiança documental** (o boletim publicado é íntegro, versionado e rastreável) somada a uma **experiência de preenchimento leve** para o professor e uma **leitura acolhedora** para as famílias.

### Problemas que resolve
| Público | Dor atual (hipótese a validar com a escola) | Resposta do produto |
|---|---|---|
| Professor | Preencher boletins em planilhas/Word, retrabalho, perda de rascunhos | Editor com autosave, navegação aluno↔componente, validação |
| Coordenação | Revisar dezenas de boletins sem visão de pendências | Fila de revisão, devolução com comentários, aprovação |
| Gestão | Sem visão do andamento do período | Dashboard de preenchimento por turma/professor |
| Famílias | Boletim impresso perdido, comunicação difusa | Portal autenticado, PDF oficial, registro de ciência |
| Escola (jurídico) | Documentos alteráveis, sem trilha | Versão oficial imutável, hash, retificação formal, auditoria |

## 2. Escopo do Módulo 1 — Boletins

**Dentro do escopo**
- Estrutura institucional: instituição, anos letivos, etapas, turmas, períodos avaliativos, matrículas.
- Pessoas: professores, alunos, responsáveis e vínculos (com restrições legais de acesso).
- Educação infantil: registros qualitativos por **campos de experiências da BNCC**, objetivos, observações, pareceres descritivos, frequência. **Sem notas, sem aprovação/reprovação, sem comparação entre crianças.**
- Ensino fundamental (anos iniciais e finais): componentes curriculares, avaliações, pesos, recuperações, médias, frequência, pareceres, resultado por período e anual — **todas as regras configuráveis e versionadas pela instituição**.
- Ciclo de vida formal do boletim (máquina de estados), publicação transacional/idempotente, retificação.
- PDF oficial gerado no servidor; portal dos responsáveis; notificações por adaptadores (desligados por padrão).
- Auditoria, perfis e permissões com escopo.

**Fora do escopo do Módulo 1** (candidatos a módulos futuros, ver [ROADMAP.md](ROADMAP.md)): financeiro, matrícula on-line, diário de classe completo, agenda/comunicados gerais, transporte, biblioteca, integração com Educacenso, funcionalidades de IA.

## 3. Perfis

| Perfil | Essência |
|---|---|
| Administrador da plataforma | Opera a infraestrutura. **Sem acesso padrão a dados pedagógicos**; acesso excepcional = justificado, temporário, aprovado pela escola e auditado ("break-glass"). |
| Gestor máximo da escola | Administra sua instituição: cadastros, períodos, regras de avaliação, publicação, permissões internas, auditoria da escola. |
| Coordenador pedagógico | Revisa/aprova boletins das turmas sob sua responsabilidade. |
| Professor | Registra avaliações e pareceres apenas das suas atribuições; envia para revisão. |
| Responsável legal | Consulta boletins **publicados** dos alunos vinculados e autorizados; baixa PDF; registra ciência; solicita correção. |

Detalhes em [PERMISSIONS.md](PERMISSIONS.md).

## 4. Princípios de produto

1. **Melhor interesse da criança** acima de métricas de engajamento.
2. **Sem exposição comparativa**: nenhum ranking de alunos; indicadores gerenciais são de *processo* (preenchimento), não de desempenho individual comparado.
3. **O documento oficial é sagrado**: publicado = imutável; correção = retificação rastreável.
4. **Mínimo necessário**: cada tela mostra só os dados que aquele perfil precisa.
5. **Configurável, não presumido**: médias, fórmulas, arredondamentos, nomenclaturas e etapas vêm do regimento da escola.
6. **Calma e clareza**: interface acolhedora, animações que orientam, nunca que atrasam.
7. **Sem dark patterns, sem publicidade, sem rastreadores, sem venda de dados.**

## 5. Premissas adotadas (reversíveis — a confirmar)

| # | Premissa | Validação necessária |
|---|---|---|
| P1 | Codinome provisório "Semear"; nome comercial a definir | Proprietário |
| P2 | Idioma pt-BR; fuso `America/Sao_Paulo` por instituição | — |
| P3 | A escola é **controladora** dos dados; a empresa da plataforma é **operadora** | Jurídico |
| P4 | Ano letivo pode ter períodos bimestrais/trimestrais/semestrais configuráveis | Escola |
| P5 | Responsáveis acessam via portal web responsivo (sem app nativo no Módulo 1) | Proprietário |
| P6 | Assinatura eletrônica qualificada (ICP-Brasil) **não** é requisito inicial; integridade por hash + trilha de aprovação | Jurídico / Secretaria de Educação |

## 6. Métricas de sucesso (propostas)

- Tempo médio de preenchimento de um boletim por aluno (meta a definir com a escola após piloto).
- % de boletins publicados dentro do prazo do período.
- % de responsáveis com ciência registrada.
- Zero incidentes de acesso indevido entre instituições/alunos.
- Core Web Vitals: LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1 (p75, dispositivos representativos).
