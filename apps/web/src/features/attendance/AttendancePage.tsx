import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react';
import { AnimatePresence, useIsPresent, useMotionValue, useReducedMotion, useTransform, type MotionStyle } from 'motion/react';
import * as m from 'motion/react-m';
import { motion as tokens } from '@semear/tokens';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useBlocker, useParams, useSearchParams } from 'react-router';
import { Radio, RadioGroup } from 'react-aria-components';
import { ArrowUp, CalendarCheck, CheckCircle2, ChevronLeft, ChevronRight, Hand, History, Lock, PencilLine, ShieldCheck, Undo2, type LucideIcon } from 'lucide-react';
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
          <Skeleton height={64} radius={8} />
          <Card>
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} height={44} radius={6} />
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
  /** Celular: aluno da lista "Marcados" aberto para edição (o lápis abre só ele). */
  const [editId, setEditId] = useState<string | null>(null);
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

  /* ---------- Fila da chamada: pilha de cartões; o marcado sai e vai para "Marcados", o pulado volta no fim ---------- */
  const queue = canTake; // só no registro; consulta e correção mantêm a ordem alfabética
  const [doneOrder, setDoneOrder] = useState<string[]>(() => ids.filter((id) => isDone(sheet.entries[id])));
  const [order, setOrder] = useState(ids); // ordem da pilha (Pular manda o aluno para o fim)
  const [laps, setLaps] = useState<Record<string, number>>({}); // cada volta é um cartão novo (sai por cima e reentra atrás)
  const [exitDir, setExitDir] = useState<Swipe>('right');
  const [lastMoved, setLastMoved] = useState<string | null>(null);
  const [announce, setAnnounce] = useState('');
  const moveTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const rowRefs = useRef(new Map<string, HTMLLIElement>());
  const deckRef = useRef<HTMLElement>(null);
  const focusTarget = useRef<string | 'finish' | 'deck' | null>(null);
  const finishRef = useRef<HTMLButtonElement>(null);
  const latest = useRef({ entries, doneOrder, order });
  useEffect(() => {
    latest.current = { entries, doneOrder, order };
  });
  const pile = queue ? order.filter((id) => !doneOrder.includes(id)) : [];
  const topEntry = pile[0] ? entries[pile[0]] : null;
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
    else if (target === 'deck') deckRef.current?.querySelector<HTMLElement>('[data-top]')?.focus();
    else rowRefs.current.get(`p-${target}`)?.querySelector<HTMLInputElement>('input[type="radio"]')?.focus();
  }, [doneOrder, order]);

  const nameOf = (id: string) => day.students.find((x) => x.student.id === id)?.student.name ?? '';
  /** Quem marcou pelo cartão (teclado) segue no próximo cartão; ao acabar a pilha, o foco vai para "Concluir". */
  const deckFocus = (next: string | undefined) => {
    const active = document.activeElement;
    if (!deckRef.current?.contains(active)) return;
    if (!next) focusTarget.current = 'finish';
    else if (active?.closest('[data-top]')) focusTarget.current = 'deck';
  };
  const moveToEnd = (id: string, cur = latest.current.entries) => {
    moveTimers.current.delete(id);
    const { doneOrder: done, order: ord } = latest.current;
    const entry = cur[id];
    if (!isDone(entry) || done.includes(id)) return;
    const waiting = ord.filter((x) => x !== id && !done.includes(x) && !isDone(cur[x]));
    const next = waiting[0];
    deckFocus(next);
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
    setOrder((o) => [id, ...o.filter((x) => x !== id)]); // volta ao topo da pilha
    focusTarget.current = 'deck';
    update(id, null);
    setAnnounce(`Marcação de ${nameOf(id)} desfeita.`);
    requestAnimationFrame(() => deckRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  };
  const skip = (id: string) => {
    const next = pile.find((x) => x !== id);
    deckFocus(next ?? id);
    setOrder((o) => [...o.filter((x) => x !== id), id]);
    setLaps((l) => ({ ...l, [id]: (l[id] ?? 0) + 1 }));
    setAnnounce(`${nameOf(id)}: pulado, volta no fim da pilha.${next ? ` Próximo: ${nameOf(next)}.` : ''}`);
  };
  /** Gesto ou botão do cartão: direita = Presente, esquerda = Falta, cima = Pular, segurar = Justificada. */
  const swipe = (id: string, dir: Swipe) => {
    setExitDir(dir);
    if (dir === 'up') return skip(id);
    setMark(id, swipeMark[dir], true);
    // Justificada sem motivo: o cartão fica e a escolha do motivo aparece logo abaixo; traz à vista acima da barra.
    if (dir === 'down') requestAnimationFrame(() => deckRef.current?.querySelector(`.${s.reasonRow}`)?.scrollIntoView({ block: 'nearest' }));
  };

  /** `now`: o cartão já saiu pelo gesto, então o aluno passa direto para "Marcados" (sem a pausa da escolha). */
  const update = (id: string, entry: AttendanceEntry | null, now = false) => {
    const next = { ...entries, [id]: entry };
    setEntries(next);
    if (!canTake) return;
    autosave.schedule(next);
    clearTimeout(moveTimers.current.get(id));
    moveTimers.current.delete(id);
    // Pequena pausa mostra a escolha antes de mover; mudar de ideia dentro dela reinicia a contagem.
    if (!isDone(entry) || doneOrder.includes(id)) return;
    if (now) moveToEnd(id, next);
    else moveTimers.current.set(id, setTimeout(() => moveToEnd(id), QUEUE_MOVE_DELAY_MS));
  };
  const setMark = (id: string, mark: AttendanceMark, now = false) => {
    const cur = entries[id];
    update(id, mark === 'JUSTIFIED' ? { mark, reason: cur?.mark === 'JUSTIFIED' ? cur.reason : null } : { mark }, now);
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
    setOrder(ids);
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
    // Celular, na pilha: a lista só mostra a marcação; o lápis abre a edição daquele aluno.
    const compact = editing && isMobile && queue;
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
        editing={editing && !compact}
      >
        {compact ? (
          <span className={s.rowMark}>
            <MarkView entry={e} />
            <IconButton label={`Editar marcação de ${student.name}`} icon={<PencilLine aria-hidden size={18} />} onPress={() => setEditId(id)} />
          </span>
        ) : editing ? <MarkPicker name={student.name} entry={e} onMark={(m) => setMark(id, m)} onReason={(r) => setReason(id, r)} /> : <MarkView entry={e} />}
      </RollRow>
    );
  };

  const privacy = (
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
  );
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
      <DateBar day={day} onNavigate={navigate} onHistory={() => setHistoryOpen(true)}>
        {/* Pé da folha: barra empilhada (parte do todo da turma) e contagens carimbadas. */}
        <div className={s.tally}>
          <div className={s.stack} aria-hidden>
            {[
              ['success', totals.present],
              ['danger', totals.absent],
              ['info', totals.justified],
              ['neutral', issues.unmarked.length],
            ].map(([tone, n]) => (n as number) > 0 && <i key={tone} className={s[`tone-${tone}`]} style={{ flexGrow: n as number }} />)}
          </div>
          <ul className={s.summary} aria-label="Resumo da chamada">
            <SummaryItem tone="success" letter="P" label="Presentes" value={totals.present} />
            <SummaryItem tone="danger" letter="F" label="Faltas" value={totals.absent} />
            <SummaryItem tone="info" letter="J" label="Justificadas" value={totals.justified} />
            <SummaryItem tone="neutral" letter="?" label="A marcar" value={issues.unmarked.length} />
          </ul>
        </div>
      </DateBar>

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

      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
      <div className={s.rollArea}>
        {pile.length > 0 && (
          <Deck
            ref={deckRef}
            cards={pile.slice(0, 3).map((id) => ({ key: `${id}:${laps[id] ?? 0}`, id, ...studentsById.get(id)!, entry: entries[id] ?? null }))}
            position={doneOrder.length + 1}
            total={ids.length}
            exitDir={exitDir}
            onSwipe={swipe}
            onUndo={undo}
            undoName={lastMoved && nameOf(lastMoved)}
            saveStatus={isMobile && canTake && autosave.status !== 'idle' && (
              <span className={s.saveIcon}>
                <SaveIndicator status={autosave.status} lastSavedAt={autosave.lastSavedAt ? formatTime(autosave.lastSavedAt) : null} />
              </span>
            )}
            privacy={privacy}
          >
            {topEntry?.mark === 'JUSTIFIED' && <ReasonPicker name={nameOf(pile[0]!)} entry={topEntry} onReason={(r) => setReason(pile[0]!, r)} />}
          </Deck>
        )}

        {(!queue || doneOrder.length > 0) && (
          <Card padded={false} className={s.listCard}>
            {editing && pile.length === 0 && <div className={s.listNoteWrap}>{privacy}</div>}
            <ul className={s.list} aria-label="Alunos da turma">
              <AnimatePresence initial={false}>
                {!queue && ids.map((id) => renderRow(`p-${id}`, id))}
                {queue && pile.length === 0 && (
                  <m.li key="all-done" layout="position" className={s.allDone} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                    <CheckCircle2 aria-hidden size={20} />
                    <span>
                      <strong>Todos os {ids.length} alunos marcados.</strong> Revise abaixo, se precisar, e conclua a chamada.
                    </span>
                  </m.li>
                )}
                {queue && (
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
        )}
      </div>

      {/* Celular: o salvamento é automático, então a barra só aparece para concluir (ou avisar que está sem conexão). */}
      {editing && (!isMobile || (queue && pile.length === 0) || !queue || !online) && (
        <footer className={s.footerBar}>
          <div className={s.footerStatus}>
            {canTake && autosave.status !== 'idle' && (
              <span className={cx(isMobile && s.saveIcon)}>
                <SaveIndicator status={autosave.status} lastSavedAt={autosave.lastSavedAt ? formatTime(autosave.lastSavedAt) : null} />
              </span>
            )}
            <span className={s.pendingInfo} id="chamada-pendencias">
              {info}
            </span>
          </div>
          {queue && lastMoved && !isMobile && (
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

      <Modal isOpen={!!editId} onOpenChange={(o) => !o && setEditId(null)} title={editId ? `Marcação de ${nameOf(editId)}` : ''} size="sm">
        {editId && <MarkPicker name={nameOf(editId)} entry={entries[editId] ?? null} onMark={(mk) => setMark(editId, mk)} onReason={(rs) => setReason(editId, rs)} />}
      </Modal>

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

/** Contagem compacta: letra na cor da marcação (P, F, J, ?) + número; o nome completo vai para leitor de tela e dica. */
function SummaryItem({ tone, letter, label, value }: { tone: Tone; letter: string; label: string; value: number }) {
  return (
    <li className={cx(s.sumItem, s[`tone-${tone}`])} title={label}>
      <span className={s.letter} aria-hidden>
        {letter}
      </span>
      <strong>{value}</strong>
      <small>{label}</small>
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
      {entry?.mark === 'JUSTIFIED' && <ReasonPicker name={name} entry={entry} onReason={onReason} />}
    </div>
  );
}

function ReasonPicker({ name, entry, onReason }: { name: string; entry: AttendanceEntry & { mark: 'JUSTIFIED' }; onReason: (r: JustificationReason) => void }) {
  return (
    <div className={s.reasonRow}>
      <RadioGroup aria-label={`Motivo da justificativa de ${name}`} orientation="horizontal" value={entry.reason} onChange={(v) => onReason(v as JustificationReason)} className={s.reasons}>
        {justificationReasons.map((r) => (
          <Radio key={r} value={r} className={s.reason}>
            {justificationLabels[r]}
          </Radio>
        ))}
      </RadioGroup>
      {!entry.reason && <span className={s.reasonHint}>Escolha o motivo</span>}
    </div>
  );
}

type Swipe = 'left' | 'right' | 'up' | 'down';
const swipeMark = { left: 'ABSENT', right: 'PRESENT', down: 'JUSTIFIED' } as const;
const SWIPE_PX = 100;
const SWIPE_SPEED = 500;
const HOLD_MS = 450;
const HOLD_SLOP_PX = 8;
const keySwipe: Partial<Record<string, Swipe>> = { ArrowRight: 'right', ArrowLeft: 'left', ArrowUp: 'up' };
/** Botões na ordem dos gestos (esquerda → direita): alternativa ao arraste (WCAG 2.5.7), para teclado e leitor de tela. */
const deckActions: { dir: Swipe; label: string; icon: LucideIcon; tone: string }[] = [
  { dir: 'left', label: markUi.ABSENT.short, icon: markUi.ABSENT.icon, tone: 'danger' },
  { dir: 'down', label: markUi.JUSTIFIED.short, icon: markUi.JUSTIFIED.icon, tone: 'info' },
  { dir: 'up', label: 'Pular', icon: ArrowUp, tone: 'neutral' },
  { dir: 'right', label: markUi.PRESENT.short, icon: markUi.PRESENT.icon, tone: 'success' },
];
/** Celular: fileira redonda pequeno–grande–pequeno–grande–pequeno, com "Voltar" à esquerda (pedido do proprietário). */
const mobileDeckActions = [deckActions[0]!, deckActions[1]!, deckActions[3]!, deckActions[2]!];
type DeckCard = { key: string; id: string; student: { name: string }; absenceStreak: number; entry: AttendanceEntry | null };

/**
 * Pilha de cartões da chamada: o de cima recebe os gestos; os de trás dão profundidade e avançam quando ele sai.
 * O cartão sai na direção da escolha (com movimento reduzido, só some num fade curto).
 */
function Deck({
  ref,
  cards,
  position,
  total,
  exitDir,
  onSwipe,
  onUndo,
  undoName,
  saveStatus,
  privacy,
  children,
}: {
  ref: Ref<HTMLElement>;
  cards: DeckCard[];
  position: number;
  total: number;
  exitDir: Swipe;
  onSwipe: (id: string, dir: Swipe) => void;
  onUndo: () => void;
  undoName: string | null;
  saveStatus: ReactNode;
  privacy: ReactNode;
  children: ReactNode;
}) {
  const isMobile = useIsMobile();
  const top = cards[0]!;
  const name = top.student.name;
  return (
    <section ref={ref} className={s.deck} aria-label="Cartões da chamada">
      <div className={s.deckHead}>
        <p className={s.deckCount}>
          Aluno <strong>{Math.min(position, total)}</strong> de {total}
        </p>
        {saveStatus}
        {privacy}
      </div>
      <p id="deck-hint" className="sr-only">
        Setas: direita marca presente, esquerda marca falta, para cima pula. Segure o cartão para marcar falta justificada. Ou use os botões abaixo do cartão.
      </p>
      <div className={s.deckStack}>
        <AnimatePresence initial={false} custom={exitDir}>
          {cards.map((c, depth) => <RollCard key={c.key} card={c} depth={depth} position={position} total={total} onSwipe={onSwipe} />).reverse()}
        </AnimatePresence>
      </div>
      {children}
      <div className={s.deckActions}>
        {isMobile && (
          <Button
            variant="secondary"
            className={cx(s.deckBtn, s['tone-neutral'])}
            icon={
              <span className={s.deckIcon} aria-hidden>
                <Undo2 size={22} strokeWidth={2.4} />
              </span>
            }
            aria-label={undoName ? `Desfazer marcação de ${undoName}` : 'Voltar: nenhuma marcação para desfazer'}
            isDisabled={!undoName}
            onPress={onUndo}
          >
            <span className={s.deckLabel}>Voltar</span>
          </Button>
        )}
        {(isMobile ? mobileDeckActions : deckActions).map((a) => (
          <Button
            key={a.dir}
            variant="secondary"
            className={cx(s.deckBtn, s[`tone-${a.tone}`])}
            icon={
              <span className={s.deckIcon} aria-hidden>
                <a.icon size={22} strokeWidth={2.4} />
              </span>
            }
            aria-label={`${a.label} — ${name}`}
            onPress={() => onSwipe(top.id, a.dir)}
          >
            <span className={s.deckLabel}>{a.label}</span>
          </Button>
        ))}
      </div>
    </section>
  );
}

function RollCard({ card, depth, position, total, onSwipe }: { card: DeckCard; depth: number; position: number; total: number; onSwipe: (id: string, dir: Swipe) => void }) {
  const isPresent = useIsPresent();
  const top = depth === 0 && isPresent;
  const reduced = useReducedMotion();
  const isMobile = useIsMobile();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-240, 0, 240], [-12, 0, 12]);
  // Carimbo do gesto: opacidade proporcional ao deslocamento, por variável CSS (sem opacity inline parada).
  const ramp = (v: number) => Math.min(Math.max((v - 16) / (SWIPE_PX - 16), 0), 1);
  const present = useTransform(() => ramp(x.get() - Math.max(-y.get() - x.get(), 0)));
  const absent = useTransform(() => ramp(-x.get() - Math.max(-y.get() + x.get(), 0)));
  const skip = useTransform(() => ramp(-y.get() - Math.abs(x.get())));
  const [holding, setHolding] = useState(false);
  const hold = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const cancelHold = () => {
    if (hold.current) clearTimeout(hold.current.timer);
    hold.current = null;
    setHolding(false);
  };
  useEffect(
    () => () => {
      if (hold.current) clearTimeout(hold.current.timer);
    },
    [],
  );
  const { student, entry, id } = card;
  const justified = entry?.mark === 'JUSTIFIED';
  return (
    <m.div
      className={s.cardSlot}
      style={{ x, y, rotate, zIndex: 3 - depth, '--present': present, '--absent': absent, '--skip': skip } as unknown as MotionStyle}
      drag={top}
      dragSnapToOrigin
      dragElastic={0.9}
      dragTransition={{ bounceStiffness: 320, bounceDamping: 24 }}
      onDragStart={cancelHold}
      onDragEnd={(_, { offset, velocity }) => {
        if (-offset.y >= SWIPE_PX && -offset.y > Math.abs(offset.x)) onSwipe(id, 'up');
        else if (Math.abs(offset.x) >= SWIPE_PX || Math.abs(velocity.x) >= SWIPE_SPEED) onSwipe(id, offset.x > 0 || (offset.x === 0 && velocity.x > 0) ? 'right' : 'left');
      }}
      variants={{
        out: (d: Swipe) =>
          reduced
            ? { opacity: 0, transition: { duration: tokens.duration.fast } }
            : {
                x: d === 'right' ? 560 : d === 'left' ? -560 : 0,
                y: d === 'up' ? -640 : d === 'down' ? 120 : 40,
                rotate: d === 'right' ? 24 : d === 'left' ? -24 : 0,
                scale: d === 'down' ? 0.9 : 1,
                opacity: 0,
                zIndex: 10,
                transition: { duration: tokens.duration.slow, ease: tokens.ease.exit },
              },
      }}
      exit="out"
      inert={!isPresent || undefined}
      aria-hidden={!top || undefined}
    >
      <m.div
        className={cx(s.rollCard, `mix-${(Number(id.replace(/\D/g, '')) % 4) + 1}`)}
        initial={{ opacity: 0, scale: 0.86, y: 40 }}
        animate={{ opacity: 1, scale: 1 - depth * 0.05, y: depth * 14 }}
        transition={reduced ? { duration: tokens.duration.fast } : tokens.spring.snappy}
        data-top={top || undefined}
        data-student-id={top ? id : undefined}
        data-holding={holding || undefined}
        data-justified={justified || undefined}
        tabIndex={top ? 0 : -1}
        role="group"
        aria-roledescription="cartão"
        aria-label={`${student.name}, aluno ${Math.min(position, total)} de ${total}`}
        aria-describedby={top ? 'deck-hint' : undefined}
        style={{ '--hold': `${HOLD_MS}ms` } as CSSProperties}
        onKeyDown={(e) => {
          const dir = keySwipe[e.key];
          if (!top || !dir) return;
          e.preventDefault();
          onSwipe(id, dir);
        }}
        onPointerDown={(e) => {
          if (!top || e.button !== 0) return;
          setHolding(true);
          hold.current = {
            x: e.clientX,
            y: e.clientY,
            timer: setTimeout(() => {
              cancelHold();
              onSwipe(id, 'down');
            }, HOLD_MS),
          };
        }}
        onPointerMove={(e) => {
          const h = hold.current;
          if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > HOLD_SLOP_PX) cancelHold();
        }}
        onPointerUp={cancelHold}
        onPointerCancel={cancelHold}
        onContextMenu={(e) => e.preventDefault()} // pressão longa não abre o menu do sistema
      >
        {/* Celular: faixa colorida de carteirinha com fita (cor do post-it por aluno); escondida no computador. */}
        <span aria-hidden className={s.cardBand} />
        <span className={s.cardPhoto}>
          <Avatar name={student.name} seed={id} size={isMobile ? 148 : 112} />
          <svg className={s.holdRing} viewBox="0 0 100 100" aria-hidden>
            <circle cx="50" cy="50" r="47" pathLength="100" />
          </svg>
        </span>
        {/* Celular: carimbos num espaço entre a foto e o nome; no computador o invólucro some (display: contents). */}
        <span className={s.stampSlot}>
          <span aria-hidden className={cx(s.stamp, s.stampPresent)}>
            Presente
          </span>
          <span aria-hidden className={cx(s.stamp, s.stampAbsent)}>
            Falta
          </span>
          <span aria-hidden className={cx(s.stamp, s.stampSkip)}>
            Pular
          </span>
          <span aria-hidden className={cx(s.stamp, s.stampJustified)}>
            Justificada
          </span>
        </span>
        <span className={s.cardName}>
          <Hand aria-hidden size={18} className={s.cardIcon} />
          <span className={s.firstName}>{student.name.split(' ')[0]}</span> <span className={s.lastName}>{student.name.split(' ').slice(1).join(' ')}</span>
        </span>
        {top && !justified && (
          <span aria-hidden className={s.holdHint}>
            <Hand size={14} /> Segure para justificar
          </span>
        )}
        <AbsenceStreakBadge count={card.absenceStreak} />
      </m.div>
    </m.div>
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

function DateBar({ day, onNavigate, onHistory, children }: { day: AttendanceDay; onNavigate: (d: string) => void; onHistory: () => void; children: ReactNode }) {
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
        <IconButton label="Semana anterior" className={s.weekNav} icon={<ChevronLeft size={20} strokeWidth={2.25} />} isDisabled={!prev} onPress={() => prev && onNavigate(prev)} />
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
        <IconButton label="Próxima semana" className={s.weekNav} icon={<ChevronRight size={20} strokeWidth={2.25} />} isDisabled={!next} onPress={() => next && onNavigate(next)} />
      </div>
      {children}
    </section>
  );
}
