import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, useIsPresent } from 'motion/react';
import * as m from 'motion/react-m';
import { motion as tokens } from '@semear/tokens';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useBlocker, useParams, useSearchParams } from 'react-router';
import { Radio, RadioGroup } from 'react-aria-components';
import { CalendarCheck, CheckCircle2, ChevronLeft, ChevronRight, History, Lock, PencilLine, ShieldCheck, Undo2 } from 'lucide-react';
import {
  addDays,
  attendanceIssues,
  attendanceMarks,
  justificationLabels,
  justificationReasons,
  summarizeMarks,
  weekdayOf,
  type AttendanceEntries,
  type AttendanceEntry,
  type AttendanceMark,
  type AttendanceSheet,
  type JustificationReason,
} from '@semear/contracts';
import { Avatar, Button, Card, Drawer, IconButton, LoadingRegion, Modal, SaveIndicator, Skeleton, StatusPill, cx, useToast, type Tone } from '@semear/ui';
import { api, ApiError, ConflictError, qk, type AttendanceDay } from '../../lib/api';
import { AbsenceStreakBadge, markUi, sheetStatusUi } from '../../lib/attendance-ui';
import { formatDateTime, formatLongDay, formatMonthName, formatTime, formatWeekdayShort } from '../../lib/format';
import { useDocumentTitle, useIsMobile, useOnline, useSchoolContext } from '../../lib/hooks';
import { useAutosave } from '../../lib/useAutosave';
import { ClassHeader } from '../../components/ClassHeader';
import { QueryError } from '../../components/Page';
import { MobileHint } from '../../components/MobileHint';
import { useSession } from '../../app/session';
import s from './Attendance.module.css';

const sameEntry = (a: AttendanceEntry | null | undefined, b: AttendanceEntry | null | undefined) =>
  a?.mark === b?.mark && (a?.mark !== 'JUSTIFIED' || a.reason === (b as typeof a).reason);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** Marcação completa (justificada exige o motivo): só então o aluno sai da fila. */
const isDone = (e: AttendanceEntry | null | undefined) => !!e && (e.mark !== 'JUSTIFIED' || !!e.reason);
/** Tempo para a escolha ficar visível antes de a linha seguir para o fim da fila. */
const QUEUE_MOVE_DELAY_MS = 450;
const LIST_NOTE = 'Marque cada aluno. Justificativas registram apenas a categoria — não anote diagnósticos ou detalhes de saúde.';

export function AttendancePage() {
  const { turmaId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const ctx = useSchoolContext();
  const cls = useQuery({ queryKey: qk.class(turmaId), queryFn: () => api.getClass(turmaId) });
  const today = ctx.data?.today;
  const date = params.get('data') ?? today ?? '';
  const day = useQuery({ queryKey: qk.attendanceDay(turmaId, date), queryFn: () => api.getAttendanceDay(turmaId, date), enabled: !!date });
  useDocumentTitle(cls.data ? `Chamada — ${cls.data.group.name}` : 'Chamada');
  const goTo = useCallback((d: string) => setParams(d === today ? {} : { data: d }), [setParams, today]);

  if (cls.isError) return <QueryError error={cls.error} onRetry={() => cls.refetch()} />;
  return (
    <>
      <ClassHeader classId={turmaId} c={cls.data} section="chamada" />
      {day.isError ? (
        <QueryError error={day.error} onRetry={() => day.refetch()} />
      ) : !day.data ? (
        <LoadingRegion label="Carregando chamada">
          <Skeleton width="45%" height={28} />
          <Skeleton height={64} radius={16} />
          <Card>
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} height={44} radius={12} />
            ))}
          </Card>
        </LoadingRegion>
      ) : (
        <Sheet key={day.data.sheet.id} day={day.data} onNavigate={goTo} />
      )}
    </>
  );
}

function Sheet({ day, onNavigate }: { day: AttendanceDay; onNavigate: (date: string) => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const isMobile = useIsMobile();
  const { can } = useSession();
  const { sheet, period } = day;
  const { classId, date } = sheet;
  const open = period.status === 'CURRENT';
  const canTake = open && sheet.status !== 'COMPLETED' && can('attendance.take', { classId });
  const canCorrect = open && sheet.status === 'COMPLETED' && can('attendance.correct', { classId });
  const [correcting, setCorrecting] = useState(false);
  const editing = canTake || correcting;
  const ids = useMemo(() => day.students.map((x) => x.student.id), [day.students]);
  const [entries, setEntries] = useState<AttendanceEntries>(sheet.entries);
  const rowVersion = useRef(sheet.rowVersion);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [completeConflict, setCompleteConflict] = useState<AttendanceSheet | null>(null);

  /** Mantém a chamada em cache igual à do servidor (inclusive o status do dia na faixa da semana). */
  const cacheSheet = useCallback(
    (next: AttendanceSheet) => {
      rowVersion.current = next.rowVersion;
      qc.setQueryData<AttendanceDay>(qk.attendanceDay(classId, date), (d) =>
        d ? { ...d, sheet: next, days: d.days.map((x) => (x.date === date ? { ...x, status: next.status } : x)) } : d,
      );
    },
    [qc, classId, date],
  );
  const refreshRelated = useCallback(() => {
    for (const queryKey of [qk.classes, qk.class(classId), ['students', classId], ['dashboard'], ['studentAttendance'], ['reportCard']]) {
      void qc.invalidateQueries({ queryKey });
    }
  }, [qc, classId]);

  const autosave = useAutosave<AttendanceEntries, AttendanceSheet, AttendanceSheet>({
    initialRowVersion: sheet.rowVersion,
    save: async (value, rv) => {
      const next = await api.saveAttendance(classId, date, value, rv);
      cacheSheet(next);
      return next;
    },
  });

  // Ao sair, a próxima abertura (e as telas relacionadas) refletem o servidor.
  useEffect(
    () => () => {
      void qc.invalidateQueries({ queryKey: qk.attendanceDay(classId, date) });
      refreshRelated();
    },
    [qc, classId, date, refreshRelated],
  );

  const issues = attendanceIssues(entries, ids);
  const totals = summarizeMarks(ids.map((id) => entries[id]?.mark));
  const changed = correcting ? ids.filter((id) => !sameEntry(entries[id], sheet.entries[id])).length : 0;
  const unsaved = autosave.hasUnsaved || changed > 0;

  /* ---------- Fila da chamada: marcado → desliza para o fim; o próximo sobe para o mesmo lugar ---------- */
  const queue = canTake; // só no registro; consulta e correção mantêm a ordem alfabética
  const [doneOrder, setDoneOrder] = useState<string[]>(() => ids.filter((id) => isDone(sheet.entries[id])));
  const [lastMoved, setLastMoved] = useState<string | null>(null);
  const [announce, setAnnounce] = useState('');
  const moveTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const rowRefs = useRef(new Map<string, HTMLLIElement>());
  const focusTarget = useRef<string | 'finish' | null>(null);
  const finishRef = useRef<HTMLButtonElement>(null);
  const latest = useRef({ entries, doneOrder });
  useEffect(() => {
    latest.current = { entries, doneOrder };
  });
  useEffect(() => {
    const timers = moveTimers.current;
    return () => timers.forEach(clearTimeout);
  }, []);
  // Foco acompanha a fila: quem marca pelo teclado segue direto para o próximo aluno.
  useEffect(() => {
    const target = focusTarget.current;
    if (!target) return;
    focusTarget.current = null;
    if (target === 'finish') finishRef.current?.focus();
    else rowRefs.current.get(`p-${target}`)?.querySelector<HTMLInputElement>('input[type="radio"]')?.focus();
  }, [doneOrder]);

  const nameOf = (id: string) => day.students.find((x) => x.student.id === id)?.student.name ?? '';
  const moveToEnd = (id: string) => {
    moveTimers.current.delete(id);
    const { entries: cur, doneOrder: done } = latest.current;
    const entry = cur[id];
    if (!isDone(entry) || done.includes(id)) return;
    const waiting = ids.filter((x) => x !== id && !done.includes(x) && !isDone(cur[x]));
    const next = waiting.find((x) => ids.indexOf(x) > ids.indexOf(id)) ?? waiting[0];
    if (rowRefs.current.get(`p-${id}`)?.contains(document.activeElement)) focusTarget.current = next ?? 'finish';
    setDoneOrder([...done, id]);
    setLastMoved(id);
    const label = entry!.mark === 'JUSTIFIED' && entry!.reason ? `${markUi.JUSTIFIED.label} (${justificationLabels[entry!.reason]})` : markUi[entry!.mark].label;
    setAnnounce(`${nameOf(id)}: ${label}. ${next ? `Próximo: ${nameOf(next)}.` : 'Todos os alunos marcados.'}`);
  };
  const undo = () => {
    const id = lastMoved;
    if (!id) return;
    setLastMoved(null);
    setDoneOrder((o) => o.filter((x) => x !== id));
    focusTarget.current = id;
    update(id, null);
    setAnnounce(`Marcação de ${nameOf(id)} desfeita.`);
    requestAnimationFrame(() => rowRefs.current.get(`p-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
  };

  const update = (id: string, entry: AttendanceEntry | null) => {
    const next = { ...entries, [id]: entry };
    setEntries(next);
    if (!canTake) return;
    autosave.schedule(next);
    clearTimeout(moveTimers.current.get(id));
    moveTimers.current.delete(id);
    // Pequena pausa mostra a escolha antes de mover; mudar de ideia dentro dela reinicia a contagem.
    if (isDone(entry) && !doneOrder.includes(id)) moveTimers.current.set(id, setTimeout(() => moveToEnd(id), QUEUE_MOVE_DELAY_MS));
  };
  const setMark = (id: string, mark: AttendanceMark) => {
    const cur = entries[id];
    update(id, mark === 'JUSTIFIED' ? { mark, reason: cur?.mark === 'JUSTIFIED' ? cur.reason : null } : { mark });
  };
  const setReason = (id: string, reason: JustificationReason) => update(id, { mark: 'JUSTIFIED', reason });

  // Saída já salva (flush concluído) não deve ser bloqueada pelo estado ainda não re-renderizado.
  const leavingSaved = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !leavingSaved.current && unsaved && currentLocation.pathname + currentLocation.search !== nextLocation.pathname + nextLocation.search,
  );
  useEffect(() => {
    if (!unsaved) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [unsaved]);

  const navigate = async (d: string) => {
    // Salva antes de trocar de dia; se não conseguir (ou houver correção não salva), o bloqueador pergunta ao usuário.
    leavingSaved.current = canTake && (await autosave.flush());
    onNavigate(d);
  };

  const complete = useMutation({
    mutationFn: async () => {
      if (canTake && !(await autosave.flush())) throw new ApiError(409, 'As marcações ainda não foram salvas. Verifique a conexão e tente novamente.');
      return api.completeAttendance(classId, date, entries, rowVersion.current);
    },
    onSuccess: (next) => {
      const wasCorrection = correcting;
      cacheSheet(next);
      setEntries(next.entries);
      setCorrecting(false);
      void qc.invalidateQueries({ queryKey: qk.attendanceDay(classId, date) });
      refreshRelated();
      toast.show({
        tone: 'success',
        title: wasCorrection ? 'Correção registrada' : 'Chamada concluída',
        description: `${formatLongDay(date)} · ${plural(totals.present, 'presente', 'presentes')}, ${plural(totals.absences, 'falta', 'faltas')}`,
      });
    },
    onError: (e) => {
      if (e instanceof ConflictError) setCompleteConflict(e.server as AttendanceSheet);
      else toast.show({ tone: 'danger', title: 'Não foi possível concluir a chamada', description: e instanceof Error ? e.message : undefined });
    },
  });

  // Conflito vindo do salvamento automático ou da conclusão: nada é sobrescrito sem decisão do usuário.
  const conflict = autosave.conflict?.server ?? completeConflict;
  const canKeepMine = !!conflict && (conflict.status !== 'COMPLETED' || can('attendance.correct', { classId }));
  const adoptServer = () => {
    const server = conflict!;
    if (autosave.conflict) autosave.resolveConflict('use-server');
    else autosave.rebase(server.rowVersion);
    setCompleteConflict(null);
    setEntries(server.entries);
    setCorrecting(false);
    cacheSheet(server);
    moveTimers.current.forEach(clearTimeout);
    moveTimers.current.clear();
    setDoneOrder(ids.filter((id) => isDone(server.entries[id])));
    setLastMoved(null);
  };
  const keepMine = () => {
    const server = conflict!;
    if (server.status === 'COMPLETED') {
      // Outra pessoa concluiu: minhas marcações seguem como correção explícita da chamada concluída.
      if (autosave.conflict) autosave.resolveConflict('use-server');
      setCompleteConflict(null);
      cacheSheet(server);
      setCorrecting(true);
      return;
    }
    if (autosave.conflict) autosave.resolveConflict('keep-mine');
    else {
      autosave.rebase(server.rowVersion);
      rowVersion.current = server.rowVersion;
      setCompleteConflict(null);
    }
  };

  const studentsById = new Map(day.students.map((x) => [x.student.id, x]));
  const renderRow = (key: string, id: string) => {
    const { student, absenceStreak } = studentsById.get(id)!;
    const e = entries[id] ?? null;
    return (
      <RollRow
        key={key}
        ref={(el) => {
          if (el) rowRefs.current.set(key, el);
          else rowRefs.current.delete(key);
        }}
        name={student.name}
        seed={student.id}
        streak={absenceStreak}
        editing={editing}
      >
        {editing ? <MarkPicker name={student.name} entry={e} onMark={(m) => setMark(id, m)} onReason={(r) => setReason(id, r)} /> : <MarkView entry={e} />}
      </RollRow>
    );
  };

  const marked = ids.length - issues.unmarked.length;
  const info = !online
    ? 'Sem conexão — marcações mantidas nesta tela'
    : issues.unmarked.length > 0
      ? `Faltam ${plural(issues.unmarked.length, 'aluno', 'alunos')}`
      : issues.missingReason.length > 0
        ? `${plural(issues.missingReason.length, 'justificativa', 'justificativas')} sem motivo`
        : correcting
          ? changed > 0
            ? plural(changed, 'alteração', 'alterações')
            : 'Nenhuma alteração'
          : 'Todos os alunos marcados';

  return (
    <>
      <DateBar day={day} onNavigate={navigate} onHistory={() => setHistoryOpen(true)} />

      {sheet.status === 'COMPLETED' && !correcting && (
        <div className={cx(s.note, s.noteDone)} role="note">
          <CheckCircle2 aria-hidden size={18} />
          {isMobile ? (
            <span className={s.noteShort}>
              Concluída às {formatDateTime(sheet.completedAt!).split(', ').at(-1)}
              {sheet.updatedAt !== sheet.completedAt && ' · corrigida'}
              <span className="sr-only">
                {' '}
                por {sheet.completedByName}
              </span>
            </span>
          ) : (
            <span>
              Chamada concluída por {sheet.completedByName} em {formatDateTime(sheet.completedAt!)}
              {sheet.updatedAt !== sheet.completedAt && ` · corrigida por ${sheet.updatedByName} em ${formatDateTime(sheet.updatedAt!)}`}.
            </span>
          )}
          {canCorrect && (
            <Button
              size="sm"
              variant="secondary"
              aria-label="Corrigir chamada"
              icon={<PencilLine aria-hidden size={16} />}
              onPress={() => {
                setEntries(sheet.entries);
                setCorrecting(true);
              }}
            >
              {isMobile ? 'Corrigir' : 'Corrigir chamada'}
            </Button>
          )}
        </div>
      )}
      {correcting && (
        <div className={cx(s.note, s.noteEdit)} role="note">
          <PencilLine aria-hidden size={18} />
          <span>Corrigindo a chamada concluída. Cada alteração fica registrada no histórico.</span>
          <Button
            size="sm"
            variant="secondary"
            onPress={() => {
              setEntries(sheet.entries);
              setCorrecting(false);
            }}
          >
            Cancelar correção
          </Button>
        </div>
      )}
      {!editing && sheet.status !== 'COMPLETED' && (
        <div className={cx(s.note, s.noteInfo)} role="note">
          <Lock aria-hidden size={18} />
          <span>
            {!open
              ? 'Período encerrado: chamada disponível somente para consulta.'
              : sheet.status === 'IN_PROGRESS'
                ? `Chamada em andamento pelo(a) docente (${marked} de ${ids.length} marcados).`
                : 'Chamada ainda não registrada pelo(a) docente.'}
            {open && can('attendance.correct', { classId }) && ' Correções ficam disponíveis após a conclusão.'}
          </span>
        </div>
      )}

      <ul className={s.summary} aria-label="Resumo da chamada">
        <SummaryItem tone="success" mark="PRESENT" label="Presentes" value={totals.present} />
        <SummaryItem tone="danger" mark="ABSENT" label="Faltas" value={totals.absent} />
        <SummaryItem tone="info" mark="JUSTIFIED" label="Justificadas" value={totals.justified} />
        <SummaryItem tone="neutral" label="A marcar" value={issues.unmarked.length} />
      </ul>

      <Card padded={false} className={s.listCard}>
        {editing && (
          <div className={s.listNoteWrap}>
            <MobileHint
              title="Privacidade das justificativas"
              icon={<ShieldCheck aria-hidden size={16} />}
              desktop={
                <p className={s.listNote}>
                  <ShieldCheck aria-hidden size={16} /> {LIST_NOTE}
                </p>
              }
            >
              <p>{LIST_NOTE}</p>
            </MobileHint>
          </div>
        )}
        <p className="sr-only" aria-live="polite">
          {announce}
        </p>
        <ul className={s.list} aria-label="Alunos da turma">
          <AnimatePresence initial={false}>
            {(queue ? ids.filter((id) => !doneOrder.includes(id)) : ids).map((id) => renderRow(`p-${id}`, id))}
            {queue && doneOrder.length === ids.length && (
              <m.li key="all-done" layout="position" className={s.allDone} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <CheckCircle2 aria-hidden size={20} />
                <span>
                  <strong>Todos os alunos marcados.</strong> Revise abaixo, se precisar, e conclua a chamada.
                </span>
              </m.li>
            )}
            {queue && doneOrder.length > 0 && (
              <m.li key="done-head" layout="position" className={s.doneHead}>
                <h3>
                  Marcados <span>{doneOrder.length}</span>
                </h3>
              </m.li>
            )}
            {queue && doneOrder.map((id) => renderRow(`d-${id}`, id))}
          </AnimatePresence>
        </ul>
      </Card>

      {editing && (
        <footer className={s.footerBar}>
          <div className={s.footerStatus}>
            {canTake && autosave.status !== 'idle' && <SaveIndicator status={autosave.status} lastSavedAt={autosave.lastSavedAt ? formatTime(autosave.lastSavedAt) : null} />}
            <span className={s.pendingInfo} id="chamada-pendencias">
              {info}
            </span>
          </div>
          {queue && lastMoved && (
            <Button variant="ghost" size="sm" icon={<Undo2 aria-hidden size={16} />} onPress={undo} aria-label={`Desfazer marcação de ${nameOf(lastMoved)}`} className={s.undo}>
              <span className={s.undoLabel}>Desfazer</span>
            </Button>
          )}
          <Button
            ref={finishRef}
            icon={<CalendarCheck aria-hidden size={18} />}
            isDisabled={!issues.complete || !online || (correcting && changed === 0)}
            isPending={complete.isPending}
            aria-describedby="chamada-pendencias"
            aria-label={correcting ? 'Salvar correção' : 'Concluir chamada'}
            onPress={() => complete.mutate()}
          >
            {correcting ? 'Salvar' : 'Concluir'}
            <span className={s.btnExtra}>{correcting ? ' correção' : ' chamada'}</span>
          </Button>
        </footer>
      )}

      <Drawer isOpen={historyOpen} onOpenChange={setHistoryOpen} title="Histórico da chamada">
        <ol className={s.timeline}>
          {day.changeLog.length === 0 && <li className={s.muted}>Nenhum registro nesta data.</li>}
          {day.changeLog.map((l) => (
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
        isOpen={!!conflict}
        onOpenChange={() => {}}
        isDismissable={false}
        role="alertdialog"
        title="A chamada foi alterada por outra pessoa"
        description={
          conflict &&
          `${conflict.updatedByName ?? 'Outra pessoa'} ${conflict.status === 'COMPLETED' ? 'concluiu' : 'salvou'} esta chamada${conflict.updatedAt ? ` em ${formatDateTime(conflict.updatedAt)}` : ''}. Nada foi sobrescrito.`
        }
        footer={
          <>
            <Button variant="secondary" onPress={adoptServer}>
              Usar a versão salva
            </Button>
            {canKeepMine && <Button onPress={keepMine}>Manter minhas marcações</Button>}
          </>
        }
      >
        {conflict && (
          <div className={s.conflictGrid}>
            <section>
              <h3>Versão salva por outra pessoa</h3>
              <p>{describeMarks(summarizeMarks(ids.map((id) => conflict.entries[id]?.mark)), ids.length)}</p>
            </section>
            <section>
              <h3>Suas marcações (nesta tela)</h3>
              <p>{describeMarks(totals, ids.length)}</p>
            </section>
          </div>
        )}
        <p className={s.muted}>
          {conflict?.status === 'COMPLETED'
            ? '"Manter minhas marcações" abre a correção da chamada concluída; nada é gravado até você salvar.'
            : '"Manter minhas marcações" grava a sua versão como nova revisão; a anterior permanece no histórico.'}
        </p>
      </Modal>

      <Modal
        isOpen={blocker.state === 'blocked'}
        onOpenChange={(o) => !o && blocker.reset?.()}
        title="Marcações ainda não salvas"
        description={correcting ? 'A correção ainda não foi salva.' : 'Aguarde o salvamento ou escolha uma opção.'}
        footer={
          <>
            <Button variant="danger" onPress={() => blocker.proceed?.()}>
              Sair sem salvar
            </Button>
            <Button variant="secondary" onPress={() => blocker.reset?.()}>
              Continuar na chamada
            </Button>
            {canTake && (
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
        <p>Se sair agora, as últimas marcações desta chamada podem ser perdidas.</p>
      </Modal>
    </>
  );
}

const describeMarks = (t: ReturnType<typeof summarizeMarks>, total: number) =>
  `${plural(t.present, 'presente', 'presentes')}, ${plural(t.absent, 'falta', 'faltas')}, ${plural(t.justified, 'justificada', 'justificadas')} · ${plural(total - t.recorded, 'sem marcação', 'sem marcação')}`;

function SummaryItem({ tone, mark, label, value }: { tone: Tone; mark?: AttendanceMark; label: string; value: number }) {
  const Icon = mark ? markUi[mark].icon : null;
  return (
    <li className={cx(s.sumItem, s[`tone-${tone}`])}>
      <strong>{value}</strong>
      <span>
        {Icon && <Icon aria-hidden size={14} />}
        {label}
      </span>
    </li>
  );
}

function MarkPicker({ name, entry, onMark, onReason }: { name: string; entry: AttendanceEntry | null; onMark: (m: AttendanceMark) => void; onReason: (r: JustificationReason) => void }) {
  return (
    <div className={s.picker}>
      <RadioGroup aria-label={`Presença de ${name}`} orientation="horizontal" value={entry?.mark ?? null} onChange={(v) => onMark(v as AttendanceMark)} className={s.marks}>
        {attendanceMarks.map((m) => {
          const ui = markUi[m];
          return (
            <Radio key={m} value={m} className={cx(s.mark, s[`mark-${m}`])}>
              <ui.icon aria-hidden size={16} />
              <span>{ui.short}</span>
            </Radio>
          );
        })}
      </RadioGroup>
      {entry?.mark === 'JUSTIFIED' && (
        <div className={s.reasonRow}>
          <RadioGroup
            aria-label={`Motivo da justificativa de ${name}`}
            orientation="horizontal"
            value={entry.reason}
            onChange={(v) => onReason(v as JustificationReason)}
            className={s.reasons}
          >
            {justificationReasons.map((r) => (
              <Radio key={r} value={r} className={s.reason}>
                {justificationLabels[r]}
              </Radio>
            ))}
          </RadioGroup>
          {!entry.reason && <span className={s.reasonHint}>Escolha o motivo</span>}
        </div>
      )}
    </div>
  );
}

/**
 * Linha da fila. Sai deslizando para o lado; as de baixo sobem por animação de layout (FLIP, só transform).
 * Durante a saída fica inerte e oculta da árvore de acessibilidade (a cópia no fim da lista é a válida).
 */
function RollRow({
  ref,
  name,
  seed,
  streak,
  editing,
  children,
}: {
  ref: (el: HTMLLIElement | null) => void;
  name: string;
  seed: string;
  streak: number;
  editing: boolean;
  children: ReactNode;
}) {
  const isPresent = useIsPresent();
  return (
    <m.li
      ref={ref}
      layout="position"
      className={cx(s.row, editing && s.rowEdit)}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      exit={{ opacity: 0, x: 72, transition: { duration: tokens.duration.base, ease: tokens.ease.exit } }}
      transition={{ layout: tokens.spring.gentle, duration: tokens.duration.base, ease: tokens.ease.enter }}
      inert={!isPresent || undefined}
      aria-hidden={!isPresent || undefined}
    >
      <Avatar name={name} seed={seed} size={40} />
      <span className={s.who}>
        <span className={s.name}>{name}</span>
        <AbsenceStreakBadge count={streak} />
      </span>
      {children}
    </m.li>
  );
}

function MarkView({ entry }: { entry: AttendanceEntry | null }) {
  if (!entry) return <span className={s.noMark}>Sem registro</span>;
  const ui = markUi[entry.mark];
  return (
    <span className={s.markView}>
      <StatusPill tone={ui.tone} icon={ui.icon}>
        {ui.label}
      </StatusPill>
      {entry.mark === 'JUSTIFIED' && entry.reason && <small>{justificationLabels[entry.reason]}</small>}
    </span>
  );
}

function DateBar({ day, onNavigate, onHistory }: { day: AttendanceDay; onNavigate: (d: string) => void; onHistory: () => void }) {
  const { sheet, days, today } = day;
  const date = sheet.date;
  const statusByDate = new Map(days.map((d) => [d.date, d.status]));
  const monday = addDays(date, 1 - weekdayOf(date));
  const week = Array.from({ length: 5 }, (_, i) => addDays(monday, i));
  const prev = days.filter((d) => d.date < monday).at(-1)?.date;
  const next = days.find((d) => d.date > week[4]!)?.date;
  const [weekday, dayMonth] = formatLongDay(date).split(', ');
  return (
    <section className={s.dateBar} aria-label="Data da chamada">
      <div className={s.dateHead}>
        <h2 className={s.dateTitle}>
          <span className={s.weekdayLong}>{weekday}, </span>
          {dayMonth}
        </h2>
        {date === today ? (
          <StatusPill tone="info">Hoje</StatusPill>
        ) : (
          <Button variant="ghost" size="sm" onPress={() => onNavigate(today)}>
            Ir para hoje
          </Button>
        )}
        <Button variant="secondary" size="sm" icon={<History aria-hidden size={16} />} onPress={onHistory} className={s.historyBtn} aria-label="Histórico">
          <span className={s.historyLabel}>Histórico</span>
        </Button>
      </div>
      <div className={s.week}>
        <IconButton label="Semana anterior" variant="secondary" size="sm" icon={<ChevronLeft size={18} />} isDisabled={!prev} onPress={() => prev && onNavigate(prev)} />
        <ol className={s.days}>
          {week.map((d) => {
            const st = statusByDate.get(d);
            const ui = st ? sheetStatusUi[st] : null;
            const current = d === date;
            return (
              <li key={d}>
                <button
                  type="button"
                  className={cx(s.day, current && s.dayCurrent, st && s[`day-${st}`])}
                  disabled={!st}
                  aria-current={current ? 'date' : undefined}
                  onClick={() => !current && onNavigate(d)}
                >
                  {/* Nome acessível = texto visível + contexto ("seg 23 de novembro — chamada concluída"), WCAG 2.5.3. */}
                  <span className={s.dayName}>{formatWeekdayShort(d)} </span>
                  <span className={s.dayNum}>{Number(d.slice(8))}</span>
                  <span className="sr-only">
                    {' '}
                    de {formatMonthName(d)} — {ui ? `chamada ${ui.label.toLowerCase()}` : 'indisponível'}
                  </span>
                  {ui ? <ui.icon aria-hidden size={14} className={s.dayIcon} /> : <span aria-hidden className={s.dayIcon} />}
                </button>
              </li>
            );
          })}
        </ol>
        <IconButton label="Próxima semana" variant="secondary" size="sm" icon={<ChevronRight size={18} />} isDisabled={!next} onPress={() => next && onNavigate(next)} />
      </div>
    </section>
  );
}
