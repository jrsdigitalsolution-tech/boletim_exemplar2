# PERMISSIONS.md — Matriz de permissões

Modelo: **RBAC + escopo + estado do recurso**, avaliado **sempre no backend**.
Decisão = `perfil possui permissão` **E** `recurso está no escopo do usuário` **E** `estado do recurso admite a ação`.
O frontend apenas oculta ações indisponíveis; nunca é a fonte da autorização.

## 1. Escopos

| Perfil | Escopo |
|---|---|
| Admin. plataforma | Infraestrutura e metadados de instituições. Dados pedagógicos: **nenhum**, salvo concessão break-glass ativa |
| Gestor | Toda a sua instituição |
| Coordenador | Turmas/etapas atribuídas a ele |
| Professor | Pares (turma, componente/campo) das suas `teaching_assignments` vigentes |
| Responsável | Alunos com vínculo `student_guardians` ativo, autorizado e sem restrição |

## 2. Matriz

Legenda: ✅ permitido · 🔶 permitido dentro do escopo · ⚙️ se configurado pela instituição · ⛔ negado · 🚨 apenas via acesso excepcional auditado

| Ação | Admin plat. | Gestor | Coord. | Professor | Responsável |
|---|---|---|---|---|---|
| Criar/suspender instituição | ✅ | ⛔ | ⛔ | ⛔ | ⛔ |
| Configurar identidade visual da escola | ⛔ | ✅ | ⛔ | ⛔ | ⛔ |
| Gerenciar usuários e perfis internos | ⛔ | ✅ | ⛔ | ⛔ | ⛔ |
| Cadastrar alunos / turmas / matrículas | 🚨 | ✅ | ⛔ | ⛔ | ⛔ |
| Cadastrar responsáveis e vínculos | ⛔ | ✅ | ⛔ | ⛔ | ⛔ |
| Gerir anos letivos e períodos | ⛔ | ✅ | ⛔ | ⛔ | ⛔ |
| Criar/aprovar versão de regra avaliativa | ⛔ | ✅ | ⚙️ propor | ⛔ | ⛔ |
| Ver dashboard da escola | ⛔ | ✅ | 🔶 | ⛔ | ⛔ |
| Ver lista de alunos | 🚨 | ✅ | 🔶 | 🔶 | 🔶 (só seus) |
| Ver perfil pedagógico do aluno | 🚨 | ✅ | 🔶 | 🔶 | 🔶 (publicado) |
| Ver dados sensíveis (saúde, restrições) | ⛔ | ⚙️ perm. específica | ⚙️ | ⛔ | ⛔ |
| Lançar notas / registros / pareceres | ⛔ | ⚙️ | ⚙️ | 🔶 | ⛔ |
| Editar boletim em `DRAFT`/`IN_PROGRESS`/`RETURNED` | ⛔ | ⚙️ | ⚙️ | 🔶 | ⛔ |
| Enviar para revisão | ⛔ | ✅ | 🔶 | 🔶 | ⛔ |
| Devolver para correção | ⛔ | ✅ | 🔶 | ⛔ | ⛔ |
| Aprovar | ⛔ | ✅ | 🔶 | ⛔ | ⛔ |
| Publicar | ⛔ | ✅ | ⚙️ | ⛔ | ⛔ |
| Alterar boletim publicado | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ |
| Solicitar retificação | ⛔ | ✅ | 🔶 | 🔶 | ✅ (canal institucional) |
| Autorizar retificação | ⛔ | ✅ | ⚙️ | ⛔ | ⛔ |
| Baixar PDF oficial | 🚨 | ✅ | 🔶 | 🔶 | 🔶 |
| Registrar ciência | ⛔ | ⛔ | ⛔ | ⛔ | 🔶 |
| Consultar chamadas e presença (`attendance.view`) | ⛔ | ✅ | 🔶 | 🔶 | 🔶 (só a presença dos seus filhos; nunca a chamada da turma) |
| Portal das famílias (`portal.view`) | ⛔ | ⛔ | ⛔ | ⛔ | 🔶 (só seus filhos e só boletins publicados — ADR-0014) |
| Fichas dos alunos e convites da equipe (`registry.manage`) | ⛔ | ✅ | ⛔ | ⛔ | ⛔ |
| Agenda pessoal e leitura do calendário da escola (`agenda.use`) | ⛔ | ✅ | 🔶 | 🔶 | ⛔ (só os próprios compromissos; aniversariantes só das suas turmas) |
| Publicar o calendário da escola (`agenda.school`) | ⛔ | ✅ | ⛔ | ⛔ | ⛔ |
| Financeiro: fluxo de caixa e inadimplência (`finance.manage`) | ⛔ | ✅ | ⛔ | ⛔ | ⛔ (secretaria entra na Fase 2, a validar) |
| Registrar a chamada do dia (`attendance.take`) | ⛔ | ⛔ | ⛔ | 🔶 | ⛔ |
| Corrigir chamada concluída (`attendance.correct`, auditado) | ⛔ | ✅ | ⛔ | 🔶 | ⛔ |
| Ver auditoria da escola | ⛔ | ✅ | ⛔ | ⛔ | ⛔ |
| Ver auditoria da plataforma | ✅ (sem conteúdo pedagógico) | ⛔ | ⛔ | ⛔ | ⛔ |
| Exportar dados | ⛔ | ✅ (auditado) | ⛔ | ⛔ | ⛔ (portabilidade via solicitação) |

**Segregação de funções:** quem aprova uma retificação não pode ser o mesmo que a solicitou (configurável, padrão ligado). Publicação exige estado `APPROVED`.

**Chamada diária ([ADR-0012](docs/adr/0012-chamada-diaria.md)):** `NOT_STARTED` → `IN_PROGRESS` (primeira marcação salva, docente) → `COMPLETED` (todos marcados e justificativas com motivo). Uma chamada concluída só muda por correção (docente da turma ou gestão), registrada com o antes e o depois. Período encerrado: somente consulta.

## 3. Máquina de estados do boletim

| De → Para | Quem | Condição |
|---|---|---|
| `DRAFT` → `IN_PROGRESS` | Professor (escopo) | Primeiro registro salvo |
| `IN_PROGRESS` → `AWAITING_REVIEW` | Professor | Validação de completude passou |
| `AWAITING_REVIEW` → `RETURNED` | Coord./Gestor | Comentário obrigatório |
| `RETURNED` → `IN_PROGRESS` | Professor | — |
| `AWAITING_REVIEW` → `APPROVED` | Coord./Gestor | Revisor ≠ autor (configurável) |
| `APPROVED` → `IN_PROGRESS` | Coord./Gestor | Reabertura com motivo, antes da publicação |
| `APPROVED` → `PUBLISHED` | Gestor (ou Coord. se ⚙️) | Transacional + idempotente; gera versão imutável |
| `PUBLISHED` → `RECTIFIED` | Sistema | Quando uma retificação autorizada publica nova versão; a anterior permanece consultável e marcada como substituída |
| `PUBLISHED` → `ARCHIVED` | Sistema/Gestor | Encerramento do ano letivo |

A instituição pode desligar a etapa de revisão (`IN_PROGRESS` → `APPROVED` direto pelo gestor) — decisão configurável e auditada.

## 4. Revogação

Revogar perfil, vínculo ou atribuição invalida as sessões afetadas (sessões opacas no servidor) e tem efeito na requisição seguinte. Teste obrigatório: "permissão revogada deixa de produzir efeito" ([TESTING.md](TESTING.md)).
