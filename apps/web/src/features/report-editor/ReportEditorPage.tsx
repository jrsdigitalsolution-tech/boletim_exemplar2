import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useBlocker, useParams, useSearchParams } from 'react-router';
import { FormProvider, useForm, useWatch, type DefaultValues, type FieldValues } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useDragControls } from 'motion/react';
import * as m from 'motion/react-m';
import { ChevronLeft, ChevronRight, Clock3, Eye, Hash, History, Lock, Send, Users2 } from 'lucide-react';
import {
  availableActions,
  actionLabels,
  countPending,
  infantilDraftSchema,
  isEditable,
  makeFundamentalDraftSchema,
  type ReportCardDraft,
  type ReportCardSummary,
} from '@semear/contracts';
import { Avatar, Button, Card, Drawer, IconButton, LoadingRegion, Modal, SaveIndicator, Select, Skeleton, StatusPill, cx, useToast } from '@semear/ui';
import { api, ApiError, qk, type ReportCardDetail, type SchoolContext, type StudentRow } from '../../lib/api';
import { formatDateTime, formatRelative, formatTime } from '../../lib/format';
import { useDocumentTitle, useIsMobile, useSchoolContext } from '../../lib/hooks';
import { StudentStrip } from './StudentStrip';
import { stateUi } from '../../lib/report-card-ui';
import { PageHeader, QueryError } from '../../components/Page';
import { ReportCardView } from '../../components/ReportCardView';
import { useSession } from '../../app/session';
import { useAutosave } from '../../lib/useAutosave';
import { FundamentalForm } from './FundamentalForm';
import { InfantilForm } from './InfantilForm';
import s from './Editor.module.css';

export function ReportEditorPage() {
  const { turmaId = '', periodoId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const ctx = useSchoolContext();
  const roster = useQuery({ queryKey: qk.students(turmaId, { page: 1, pageSize: 100 }), queryFn: () => api.listStudents(turmaId, { page: 1, pageSize: 100 }) });
  const studentId = params.get('aluno') ?? roster.data?.items[0]?.student.id ?? '';
  const detail = useQuery({ queryKey: qk.reportCard(studentId, periodoId), queryFn: () => api.getReportCard(studentId, periodoId), enabled: !!studentId });
  useDocumentTitle(detail.data ? `Boletim de ${detail.data.student.name.split(' ')[0]}` : 'Editor de boletins');

  const rows = roster.data?.items ?? [];
  const index = rows.findIndex((r) => r.student.id === studentId);
  const goTo = useCallback((id: string) => setParams({ aluno: id }, { replace: false }), [setParams]);

  if (roster.isError) return <QueryError error={roster.error} onRetry={() => roster.refetch()} />;
  if (detail.isError) return <QueryError error={detail.error} onRetry={() => detail.refetch()} />;

  return (
    <div className={s.layout}>
      <aside className={s.rail} aria-label="Alunos da turma">
        <h2 className={s.railTitle}>
          <Users2 aria-hidden size={18} /> Alunos
        </h2>
        {roster.isPending ? (
          <LoadingRegion label="Carregando alunos">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} height={40} radius={6} />
            ))}
          </LoadingRegion>
        ) : (
          <ul className={s.railList}>
            {rows.map((r) => {
              const ui = stateUi[r.reportCard.state];
              const current = r.student.id === studentId;
              return (
                <li key={r.student.id}>
                  <Link
                    to={`?aluno=${r.student.id}`}
                    className={cx(s.railItem, current && s.railCurrent)}
                    aria-current={current ? 'page' : undefined}
                  >
                    <Avatar name={r.student.name} seed={r.student.id} size={28} />
                    <span className={s.railName}>{r.student.name}</span>
                    <ui.icon aria-label={ui.label} size={16} className={s[`tone-${ui.tone}`]} />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </aside>

      <div className={s.main}>
        {!ctx.data || !detail.data ? (
          <LoadingRegion label="Carregando boletim">
            <Skeleton width="50%" height={28} />
            <Card>
              <Skeleton height={220} radius={6} />
            </Card>
          </LoadingRegion>
        ) : (
          <Editor
            key={detail.data.summary.id}
            ctx={ctx.data}
            detail={detail.data}
            rosterSelect={
              <Select
                label="Aluno"
                hideLabel
                className={s.mobileStudent}
                options={rows.map((r) => ({ id: r.student.id, label: r.student.name }))}
                value={studentId}
                onChange={goTo}
              />
            }
            roster={rows}
            prevId={rows[index - 1]?.student.id}
            nextId={rows[index + 1]?.student.id}
            position={index >= 0 ? `${index + 1} de ${rows.length}` : ''}
            onNavigate={goTo}
          />
        )}
      </div>
    </div>
  );
}

interface EditorProps {
  ctx: SchoolContext;
  detail: ReportCardDetail;
  rosterSelect: React.ReactNode;
  roster: StudentRow[];
  prevId?: string;
  nextId?: string;
  position: string;
  onNavigate: (id: string) => void;
}

/** Direção da última troca de aluno (o próximo editor entra do lado certo). */
let enterDirection = 0;
const SWIPE_DISTANCE = 80;
const SWIPE_VELOCITY = 500;

function Editor({ ctx, detail, rosterSelect, roster, prevId, nextId, position, onNavigate }: EditorProps) {
  const qc = useQueryClient();
  const toast = useToast();
  const { can, actor } = useSession();
  const isMobile = useIsMobile();
  const [enterFrom] = useState(() => enterDirection);
  const swipe = useDragControls();
  const { summary, student, classSummary, period } = detail;
  const canEdit = can('reportCard.edit', { classId: summary.classId }) && isEditable(summary.state);
  const schema = useMemo(() => (detail.draft.kind === 'INFANTIL' ? infantilDraftSchema : makeFundamentalDraftSchema(ctx.rule)), [detail.draft.kind, ctx.rule]);

  const form = useForm<FieldValues>({
    resolver: zodResolver(schema as never),
    defaultValues: detail.draft as DefaultValues<FieldValues>,
    mode: 'onChange',
  });

  const [invalid, setInvalid] = useState(false);
  const [preview, setPreview] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  /** Mantém resumo E rascunho do cache coerentes com o servidor (evita reabrir conteúdo antigo com versão nova). */
  const updateSummary = useCallback(
    (next: ReportCardSummary, draft?: ReportCardDraft) => {
      qc.setQueryData<ReportCardDetail>(qk.reportCard(student.id, period.id), (d) => (d ? { ...d, summary: next, ...(draft ? { draft } : {}) } : d));
      void qc.invalidateQueries({ queryKey: ['students', summary.classId] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
      void qc.invalidateQueries({ queryKey: qk.classes });
    },
    [qc, student.id, period.id, summary.classId],
  );

  const autosave = useAutosave<ReportCardDraft, ReportCardSummary>({
    initialRowVersion: summary.rowVersion,
    save: async (draft, rv) => {
      const next = await api.saveDraft(summary.id, draft, rv);
      updateSummary(next, draft);
      return next;
    },
  });

  // Ao sair do editor, a próxima abertura busca o estado atual no servidor.
  useEffect(() => () => void qc.invalidateQueries({ queryKey: qk.reportCard(student.id, period.id) }), [qc, student.id, period.id]);

  // Observa o formulário: valida no cliente e agenda o salvamento apenas de dados válidos.
  useEffect(() => {
    if (!canEdit) return;
    const sub = form.watch((values, info) => {
      if (info.name === undefined) return; // reset/carga inicial não gera salvamento
      const parsed = schema.safeParse(values);
      setInvalid(!parsed.success);
      if (parsed.success) autosave.schedule(parsed.data as ReportCardDraft);
    });
    return () => sub.unsubscribe();
  }, [form, schema, canEdit, autosave.schedule]); // eslint-disable-line react-hooks/exhaustive-deps

  const unsaved = autosave.hasUnsaved || invalid;

  // Proteção contra saída: bloqueia navegação com alterações não salvas.
  // Uma saída logo após um flush bem-sucedido não é bloqueada pelo estado ainda não re-renderizado.
  const leavingSaved = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !leavingSaved.current && unsaved && currentLocation.search + currentLocation.pathname !== nextLocation.search + nextLocation.pathname,
  );
  useEffect(() => {
    if (!unsaved) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [unsaved]);

  const navigateTo = async (id: string | undefined, direction = 0) => {
    if (!id) return;
    enterDirection = direction;
    leavingSaved.current = !invalid && (await autosave.flush()); // se não salvar, o bloqueador pergunta ao usuário
    onNavigate(id);
  };

  const transition = useMutation({
    mutationFn: async (action: 'SUBMIT' | 'RESUME') => {
      if (!(await autosave.flush())) throw new ApiError(409, 'Salve as alterações antes de continuar');
      return api.transition(summary.id, action);
    },
    onSuccess: (next, action) => {
      updateSummary(next);
      void qc.invalidateQueries({ queryKey: qk.reportCard(student.id, period.id) });
      void qc.invalidateQueries({ queryKey: qk.reviewQueue });
      toast.show({ tone: 'success', title: action === 'SUBMIT' ? 'Enviado para revisão' : 'Elaboração retomada', description: student.name });
    },
    onError: (e) => toast.show({ tone: 'danger', title: 'Não foi possível concluir', description: e instanceof Error ? e.message : undefined }),
  });

  const simulate = useMutation({
    mutationFn: () => api.simulateConcurrentEdit(summary.id),
    onSuccess: () => toast.show({ tone: 'info', title: 'Edição simultânea simulada', description: 'Faça uma alteração para ver o tratamento do conflito.' }),
  });

  const values = useWatch({ control: form.control }) as ReportCardDraft;
  const pending = countPending({ ...detail.draft, ...values } as ReportCardDraft);
  const actions = availableActions(summary.state, actor.role).filter((a) => a === 'SUBMIT' || a === 'RESUME');
  const ui = stateUi[summary.state];
  const saveStatus = invalid && autosave.status !== 'conflict' ? 'dirty' : autosave.status;

  return (
    <>
      {/* Celular: o cabeçalho vira a ficha do aluno (post-it com fita, foto 3×4 e carimbo da situação). */}
      <div className={cx(isMobile && s.studentSheet, isMobile && `mix-${(Number(student.id.replace(/\D/g, '')) % 4) + 1}`)}>
      <PageHeader
        crumbs={[
          { label: 'Turmas', to: '/turmas' },
          { label: classSummary.group.name, to: `/turmas/${classSummary.group.id}` },
          { label: `Boletins — ${period.name}` },
        ]}
        leading={
          isMobile ? (
            <span className={s.sheetPhoto}>
              <Avatar name={student.name} seed={student.id} size={56} />
            </span>
          ) : (
            <Avatar name={student.name} seed={student.id} size={56} />
          )
        }
        title={
          isMobile ? (
            <>
              <span className={s.sheetFirst}>{student.name.split(' ')[0]}</span> <span className={s.sheetRest}>{student.name.split(' ').slice(1).join(' ')}</span>
            </>
          ) : (
            student.name
          )
        }
        subtitle={
          <span className={s.subtitle}>
            {isMobile ? (
              <span className={cx(s.sheetStamp, s[`tone-${ui.tone}`])}>
                <ui.icon aria-hidden size={14} /> {ui.label}
              </span>
            ) : (
              <StatusPill tone={ui.tone} icon={ui.icon}>
                {ui.label}
              </StatusPill>
            )}
            {isMobile ? (
              <span className={s.metaIcons}>
                <span title="Matrícula">
                  <Hash aria-hidden size={13} />
                  <span className="sr-only">Matrícula </span>
                  {student.registration.split('-').at(-1)}
                </span>
                <span title={`Atualizado por ${summary.updatedByName}`}>
                  <Clock3 aria-hidden size={13} />
                  <span className="sr-only">Atualizado </span>
                  {formatRelative(summary.updatedAt)}
                </span>
              </span>
            ) : (
              <span>
                Matrícula {student.registration} · Atualizado {formatRelative(summary.updatedAt)} por {summary.updatedByName}
              </span>
            )}
          </span>
        }
        actions={
          <>
            <Button variant="secondary" collapseLabel icon={<Eye aria-hidden size={18} />} onPress={() => setPreview(true)}>
              Pré-visualizar
            </Button>
            <Button variant="secondary" collapseLabel icon={<History aria-hidden size={18} />} onPress={() => setHistoryOpen(true)}>
              Histórico
            </Button>
          </>
        }
      />
      </div>

      {isMobile ? (
        <StudentStrip rows={roster} currentId={student.id} onSelect={(id, dir) => navigateTo(id, dir)} />
      ) : (
        <div className={s.toolbar}>
          {rosterSelect}
          <div className={s.stepper} role="group" aria-label="Navegação entre alunos">
            <IconButton label="Aluno anterior" variant="secondary" size="sm" icon={<ChevronLeft size={18} />} isDisabled={!prevId} onPress={() => navigateTo(prevId, -1)} />
            <span className={s.position}>{position}</span>
            <IconButton label="Próximo aluno" variant="secondary" size="sm" icon={<ChevronRight size={18} />} isDisabled={!nextId} onPress={() => navigateTo(nextId, 1)} />
          </div>
        </div>
      )}

      {!canEdit && (
        <div className={s.locked} role="note">
          <Lock aria-hidden size={18} />
          {summary.state === 'PUBLISHED'
            ? 'Boletim publicado: versão oficial imutável. Correções exigem retificação formal, que cria nova versão vinculada.'
            : !can('reportCard.edit', { classId: summary.classId })
              ? 'Seu perfil pode visualizar, mas não editar este boletim.'
              : `Edição bloqueada no estado "${ui.label}".`}
        </div>
      )}
      {invalid && canEdit && (
        <div className={s.invalid} role="alert">
          Há campos com valores inválidos. Corrija os itens destacados para que o rascunho seja salvo.
        </div>
      )}

      {/* Celular: deslizar o cartão para os lados troca de aluno (salvando antes). Rolagem vertical segue nativa. */}
      <m.div
        className={s.swipeArea}
        initial={enterFrom ? { opacity: 0, x: enterFrom * 40 } : false}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.24, ease: [0.05, 0.7, 0.1, 1] }}
        drag={isMobile ? 'x' : false}
        dragControls={swipe}
        dragListener={false}
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: nextId ? 0.35 : 0.08, right: prevId ? 0.35 : 0.08 }}
        onPointerDown={(e) => {
          if (!isMobile || e.pointerType !== 'touch') return;
          if ((e.target as Element).closest('input, textarea, [role="tablist"], [role="listbox"], [data-no-swipe]')) return;
          swipe.start(e);
        }}
        onDragEnd={(_, info) => {
          if (info.offset.x < -SWIPE_DISTANCE || info.velocity.x < -SWIPE_VELOCITY) void navigateTo(nextId, 1);
          else if (info.offset.x > SWIPE_DISTANCE || info.velocity.x > SWIPE_VELOCITY) void navigateTo(prevId, -1);
        }}
      >
      <Card className={s.formCard}>
        <FormProvider {...form}>
          <form onSubmit={(e) => e.preventDefault()} noValidate aria-label={`Boletim de ${student.name}`}>
            {detail.draft.kind === 'INFANTIL' ? (
              <InfantilForm ctx={ctx} readOnly={!canEdit} attendance={detail.attendanceSuggestion} />
            ) : (
              <FundamentalForm ctx={ctx} readOnly={!canEdit} attendance={detail.attendanceSuggestion} />
            )}
          </form>
        </FormProvider>
      </Card>
      </m.div>

      <footer className={s.footerBar}>
        <div className={s.footerStatus}>
          {canEdit && saveStatus !== 'idle' && (
            // Celular: salvamento automático só como ícone; o texto continua para o leitor de tela.
            <span className={cx(isMobile && s.saveIcon)}>
              <SaveIndicator status={saveStatus} lastSavedAt={autosave.lastSavedAt ? formatTime(autosave.lastSavedAt) : null} />
            </span>
          )}
          <span className={s.pendingInfo} id="pendencias-info">
            {pending > 0 ? `${pending} ${pending === 1 ? 'item pendente' : 'itens pendentes'}` : 'Todos os registros preenchidos'}
          </span>
        </div>
        {canEdit && (
          <Button variant="ghost" size="sm" className={s.demoTool} onPress={() => simulate.mutate()} isPending={simulate.isPending}>
            Simular edição simultânea (demo)
          </Button>
        )}
        {actions.map((a) => (
          <Button
            key={a}
            icon={<Send aria-hidden size={18} />}
            isDisabled={a === 'SUBMIT' && (pending > 0 || invalid)}
            aria-describedby="pendencias-info"
            aria-label={actionLabels[a]}
            onPress={() => transition.mutate(a as 'SUBMIT' | 'RESUME')}
            isPending={transition.isPending}
          >
            {/* Telas estreitas: só o verbo ("Enviar", "Retomar"); o nome acessível continua completo. */}
            {actionLabels[a].split(' ')[0]}
            <span className={s.actionExtra}> {actionLabels[a].split(' ').slice(1).join(' ')}</span>
          </Button>
        ))}
      </footer>

      <Modal isOpen={preview} onOpenChange={setPreview} title="Pré-visualização" description="Documento não oficial. O PDF oficial será gerado no servidor na publicação (Fase 4)." size="lg">
        <ReportCardView
          draft={{ ...detail.draft, ...values } as ReportCardDraft}
          context={ctx}
          watermark="Pré-visualização — documento não oficial"
          header={{
            institution: ctx.institution.name,
            student: student.name,
            registration: student.registration,
            className: classSummary.group.name,
            period: period.name,
            schoolYear: String(ctx.schoolYears[0]?.year ?? ''),
          }}
        />
      </Modal>

      <Drawer isOpen={historyOpen} onOpenChange={setHistoryOpen} title="Histórico de alterações">
        <ol className={s.timeline}>
          {detail.changeLog.length === 0 && <li className={s.muted}>Nenhuma alteração registrada.</li>}
          {detail.changeLog.map((l) => (
            <li key={l.id}>
              <strong>{l.summary}</strong>
              <span>
                {l.byName} · {formatDateTime(l.at)}
              </span>
            </li>
          ))}
        </ol>
      </Drawer>

      <Modal
        isOpen={!!autosave.conflict}
        onOpenChange={() => {}}
        isDismissable={false}
        role="alertdialog"
        title="Este boletim foi alterado por outra pessoa"
        description={autosave.conflict && `${autosave.conflict.server.summary.updatedByName} salvou uma versão em ${formatDateTime(autosave.conflict.server.summary.updatedAt)}. Nada foi sobrescrito.`}
        footer={
          <>
            <Button
              variant="secondary"
              onPress={() => {
                const server = autosave.conflict!.server;
                autosave.resolveConflict('use-server');
                form.reset(server.draft as DefaultValues<FieldValues>);
                updateSummary(server.summary, server.draft);
              }}
            >
              Usar a versão salva
            </Button>
            <Button onPress={() => autosave.resolveConflict('keep-mine')}>Manter minhas alterações</Button>
          </>
        }
      >
        <div className={s.conflictGrid}>
          <section>
            <h3>Versão salva por outra pessoa</h3>
            <p>{autosave.conflict?.server.draft.generalOpinion || '—'}</p>
          </section>
          <section>
            <h3>Suas alterações (nesta tela)</h3>
            <p>{autosave.conflict?.local.generalOpinion || '—'}</p>
          </section>
        </div>
        <p className={s.muted}>Comparação do parecer geral. "Manter minhas alterações" grava sua versão como nova revisão; a anterior permanece no histórico.</p>
      </Modal>

      <Modal
        isOpen={blocker.state === 'blocked'}
        onOpenChange={(open) => !open && blocker.reset?.()}
        title="Alterações ainda não salvas"
        description={invalid ? 'Há campos inválidos que impedem o salvamento.' : 'Aguarde o salvamento ou escolha uma opção.'}
        footer={
          <>
            <Button variant="danger" onPress={() => blocker.proceed?.()}>
              Sair sem salvar
            </Button>
            <Button variant="secondary" onPress={() => blocker.reset?.()}>
              Continuar editando
            </Button>
            {!invalid && (
              <Button
                onPress={async () => {
                  if (await autosave.flush()) blocker.proceed?.();
                  else toast.show({ tone: 'warning', title: 'Ainda não foi possível salvar', description: 'Verifique a conexão e tente novamente.' });
                }}
              >
                Salvar e sair
              </Button>
            )}
          </>
        }
      >
        <p>Se sair agora, as últimas alterações deste boletim podem ser perdidas.</p>
      </Modal>
    </>
  );
}
