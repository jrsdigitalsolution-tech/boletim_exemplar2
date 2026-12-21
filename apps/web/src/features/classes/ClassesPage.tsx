import { useState, type CSSProperties } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { AlertTriangle, BookOpenText, CheckCircle2, ListFilter, Users } from 'lucide-react';
import { Illustration, Sprout } from '@semear/illustrations';
import { Card, EmptyState, LoadingRegion, Skeleton, buttonClass, cx } from '@semear/ui';
import { api, qk, type ClassSummary } from '../../lib/api';
import { sheetStatusUi } from '../../lib/attendance-ui';
import { formatLongDay, formatMonthName } from '../../lib/format';
import { useDocumentTitle } from '../../lib/hooks';
import { PageHeader, QueryError, Stagger } from '../../components/Page';
import { ShiftIcon } from '../../components/ClassHeader';
import { useSession } from '../../app/session';
import s from './ClassesPage.module.css';
import { viewTransitions } from '../../lib/view-transitions';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** Turma com algo a fazer hoje: chamada não concluída ou aluno com faltas seguidas. */
const hasPending = (c: ClassSummary) => c.attendanceToday.status !== 'COMPLETED' || c.absenceAlerts > 0;

/**
 * Turmas como lista do que falta fazer: cada cartão diz, em frases simples, a situação de hoje
 * e traz o botão da próxima tarefa. Pensado para quem não é da área de tecnologia.
 */
export function ClassesPage() {
  useDocumentTitle('Turmas');
  const { profile } = useSession();
  const q = useQuery({ queryKey: qk.classes, queryFn: api.listClasses });
  const [onlyPending, setOnlyPending] = useState(false);

  const all = q.data ?? [];
  const shown = onlyPending ? all.filter(hasPending) : all;
  const groups = [...new Map(shown.map((c) => [c.stage.id, c.stage])).values()]
    .sort((a, b) => a.order - b.order)
    .map((stage) => ({ stage, classes: shown.filter((c) => c.stage.id === stage.id) }));
  const noRoll = all.filter((c) => c.attendanceToday.status !== 'COMPLETED').length;
  const pendingCount = all.filter(hasPending).length;

  return (
    <>
      <PageHeader
        compact
        title="Turmas"
        subtitle={profile === 'professor' ? 'Turmas sob sua responsabilidade no ano letivo atual.' : 'Todas as turmas do ano letivo, organizadas por etapa de ensino.'}
      />
      {q.isPending && (
        <LoadingRegion label="Carregando turmas">
          <div className={s.grid}>
            {Array.from({ length: 6 }, (_, i) => (
              <Card key={i} className={s.skeletonCard}>
                <Skeleton width={52} height={52} radius={8} />
                <Skeleton width="60%" height={20} />
                <Skeleton width="80%" />
              </Card>
            ))}
          </div>
        </LoadingRegion>
      )}
      {q.isError && <QueryError error={q.error} onRetry={() => q.refetch()} />}
      {q.data?.length === 0 && (
        <EmptyState illustration={<Sprout size={140} />} title="Nenhuma turma atribuída" description="Quando a gestão vincular turmas ao seu perfil, elas aparecerão aqui." />
      )}

      {all.length > 0 && <DaySummary day={all[0]!.attendanceToday.date} total={all.length} noRoll={noRoll} pending={pendingCount} onlyPending={onlyPending} onToggle={() => setOnlyPending(!onlyPending)} />}

      {groups.map(({ stage, classes }) => (
        <section key={stage.id} className={s.section} aria-labelledby={`etapa-${stage.id}`}>
          <h2 id={`etapa-${stage.id}`} className={s.stageTitle}>
            {stage.name}
            <span className={s.count}>{plural(classes.length, 'turma', 'turmas')}</span>
          </h2>
          <Stagger as="ul" className={cx(s.grid, 'postit-mix')}>
            {classes.map((c) => (
              <ClassCard key={c.group.id} c={c} teacher={profile === 'professor'} />
            ))}
          </Stagger>
        </section>
      ))}
    </>
  );
}

/** Resumo do dia: folhinha de calendário, quantas turmas estão sem chamada e o filtro de pendências. */
function DaySummary({ day, total, noRoll, pending, onlyPending, onToggle }: { day: string; total: number; noRoll: number; pending: number; onlyPending: boolean; onToggle: () => void }) {
  const [weekday, date] = formatLongDay(day).split(', ');
  return (
    <div className={s.summary}>
      <span className={s.cal} aria-hidden>
        <small>{formatMonthName(day).slice(0, 3)}</small>
        <strong>{Number(day.slice(8, 10))}</strong>
      </span>
      <p>
        <span className={s.summaryDay}>
          {weekday}
          <span className="sr-only">, {date}</span>
        </span>
        {noRoll === 0 ? (total === 1 ? 'A chamada de hoje já foi feita.' : 'Todas as turmas fizeram a chamada.') : `${plural(noRoll, 'turma', 'turmas')} sem chamada hoje`}
      </p>
      {total > 2 && pending > 0 && (
        <button type="button" className={s.filter} aria-pressed={onlyPending} onClick={onToggle}>
          {/* Celular: só o alerta e a contagem; o texto fica para leitores de tela. */}
          <ListFilter className="wide-only" aria-hidden size={16} />
          <AlertTriangle className="mobile-only" aria-hidden size={18} />
          <span className={s.filterText}>Só pendências</span> <span className={s.filterCount}>{pending}</span>
        </button>
      )}
    </div>
  );
}

/** `teacher`: a professora vê os botões das próprias tarefas; a gestão vê a situação e os professores. */
function ClassCard({ c, teacher }: { c: ClassSummary; teacher: boolean }) {
  const qc = useQueryClient();
  const { can } = useSession();
  const id = c.group.id;
  const nameId = `turma-${id}`;
  const prefetch = () => {
    qc.prefetchQuery({ queryKey: qk.class(id), queryFn: () => api.getClass(id) });
    qc.prefetchQuery({ queryKey: qk.students(id, { page: 1 }), queryFn: () => api.listStudents(id, { page: 1 }) });
  };

  // "Infantil 4 — Girassol": o nome próprio da turma vira o destaque; a série fica pequena acima.
  const [tag, label] = c.group.name.includes(' — ') ? (c.group.name.split(' — ') as [string, string]) : [null, c.group.name];
  const roll = c.attendanceToday;
  const rollUi = sheetStatusUi[roll.status];
  const seesRoll = can('attendance.view', { classId: id });
  const rollTodo = teacher && can('attendance.take', { classId: id }) && roll.status !== 'COMPLETED';
  // Com menos de 100 alunos, arredondar o percentual devolve a contagem exata de boletins prontos.
  const ready = Math.round((c.filledPercent * c.studentCount) / 100);
  const reportsTodo = teacher && can('reportCard.edit', { classId: id }) && ready < c.studentCount;
  const allGood = (!seesRoll || roll.status === 'COMPLETED') && c.absenceAlerts === 0 && ready === c.studentCount;
  // A primeira tarefa pendente ganha o botão cheio; as demais ficam discretas.
  const actionClass = (first: boolean) => buttonClass(first ? 'primary' : 'secondary', 'sm', s.action);

  return (
    <article className={cx(s.card, s[`stage-${c.stage.kind}`])} aria-labelledby={nameId}>
      {/* Plaquinha da porta da sala: cor da etapa, adesivo da turma e o nome em destaque. */}
      <Link to={`/turmas/${id}`} className={s.head} viewTransition={viewTransitions} onMouseEnter={prefetch} onFocus={prefetch}>
        <span className={s.title}>
          <strong id={nameId} style={{ viewTransitionName: `turma-nome-${id}` }}>
            {tag && (
              <span className={s.tag}>
                {tag}
                <span className="sr-only"> — </span>
              </span>
            )}
            {label}
          </strong>
          <span className={s.meta}>
            <span>
              <ShiftIcon shift={c.group.shift} /> {c.group.shift}
            </span>
            <span>
              <Users aria-hidden size={14} /> {c.studentCount} alunos
            </span>
          </span>
          {!teacher && <span className={s.teachers}>{c.teachers.map((t) => t.name).join(', ')}</span>}
        </span>
        <span className={s.art} style={{ viewTransitionName: `turma-art-${id}` }} aria-hidden>
          <Illustration name={c.group.illustration} size={46} />
        </span>
      </Link>

      {allGood ? (
        <p className={s.allGood}>
          <CheckCircle2 aria-hidden size={18} /> Tudo em dia por hoje
        </p>
      ) : (
        <ul className={s.tasks}>
          {seesRoll && (
            <li className={cx(s.task, s[`roll-${roll.status}`])}>
              <rollUi.icon aria-hidden size={18} className={s.taskIcon} />
              <span className={s.taskText}>
                {roll.status === 'COMPLETED'
                  ? 'Chamada de hoje feita'
                  : roll.status === 'IN_PROGRESS'
                    ? `Chamada: ${roll.marked} de ${c.studentCount} marcados`
                    : 'Falta a chamada de hoje'}
              </span>
              {rollTodo && (
                <Link to={`/turmas/${id}/chamada`} className={actionClass(true)} aria-describedby={nameId} viewTransition={viewTransitions}>
                  {roll.status === 'IN_PROGRESS' ? 'Continuar' : 'Fazer chamada'}
                </Link>
              )}
            </li>
          )}
          <li className={cx(s.task, ready === c.studentCount && s.taskDone)}>
            <BookOpenText aria-hidden size={18} className={s.taskIcon} />
            <span className={s.taskText}>
              <span>
                <strong className={s.num}>{ready}</strong> de {c.studentCount} boletins prontos
              </span>
              <span className={s.meter} aria-hidden>
                {Array.from({ length: c.studentCount }, (_, i) => (
                  <i key={i} data-on={i < ready || undefined} style={{ '--i': i } as CSSProperties} />
                ))}
              </span>
            </span>
            {reportsTodo && (
              <Link
                to={`/turmas/${id}/boletins/${c.currentPeriod.id}`}
                className={actionClass(!rollTodo)}
                aria-describedby={nameId}
                viewTransition={viewTransitions}
              >
                Preencher
              </Link>
            )}
          </li>
          {c.absenceAlerts > 0 && (
            <li className={cx(s.task, s.warn)}>
              <AlertTriangle aria-hidden size={18} className={s.taskIcon} />
              <span className={s.taskText}>{plural(c.absenceAlerts, 'aluno com faltas seguidas', 'alunos com faltas seguidas')}</span>
            </li>
          )}
        </ul>
      )}
    </article>
  );
}
