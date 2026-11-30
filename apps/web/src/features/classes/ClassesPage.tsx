import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { AlertTriangle, CalendarCheck, ChevronRight, Clock, Users } from 'lucide-react';
import { Illustration, Sprout } from '@semear/illustrations';
import { Card, EmptyState, LoadingRegion, ProgressRing, Skeleton, StatusPill, cx } from '@semear/ui';
import { api, qk, type ClassSummary } from '../../lib/api';
import { sheetStatusUi } from '../../lib/attendance-ui';
import { formatLongDay } from '../../lib/format';
import { useDocumentTitle } from '../../lib/hooks';
import { PageHeader, QueryError, Stagger } from '../../components/Page';
import { useSession } from '../../app/session';
import s from './ClassesPage.module.css';
import { viewTransitions } from '../../lib/view-transitions';

export function ClassesPage() {
  useDocumentTitle('Turmas');
  const { profile, can } = useSession();
  const q = useQuery({ queryKey: qk.classes, queryFn: api.listClasses });

  const groups = q.data
    ? [...new Map(q.data.map((c) => [c.stage.id, c.stage])).values()]
        .sort((a, b) => a.order - b.order)
        .map((stage) => ({ stage, classes: q.data.filter((c) => c.stage.id === stage.id) }))
    : [];
  // Atalho para quem registra a chamada (docentes): turmas próprias com a situação de hoje.
  const takeable = (q.data ?? []).filter((c) => can('attendance.take', { classId: c.group.id }));

  return (
    <>
      <PageHeader
        title="Turmas"
        subtitle={profile === 'professor' ? 'Turmas sob sua responsabilidade no ano letivo atual.' : 'Todas as turmas do ano letivo, organizadas por etapa de ensino.'}
      />
      {q.isPending && (
        <LoadingRegion label="Carregando turmas">
          <div className={s.grid}>
            {Array.from({ length: 6 }, (_, i) => (
              <Card key={i} className={s.skeletonCard}>
                <Skeleton width={72} height={72} radius={20} />
                <Skeleton width="60%" height={20} />
                <Skeleton width="40%" />
              </Card>
            ))}
          </div>
        </LoadingRegion>
      )}
      {q.isError && <QueryError error={q.error} onRetry={() => q.refetch()} />}
      {q.data?.length === 0 && (
        <EmptyState illustration={<Sprout size={140} />} title="Nenhuma turma atribuída" description="Quando a gestão vincular turmas ao seu perfil, elas aparecerão aqui." />
      )}
      {takeable.length > 0 && (
        <section className={s.section} aria-labelledby="chamada-hoje">
          <h2 id="chamada-hoje" className={s.stageTitle}>
            Chamada de hoje
            <span className={s.count}>{formatLongDay(takeable[0]!.attendanceToday.date)}</span>
          </h2>
          <ul className={s.todayList}>
            {takeable.map((c) => {
              const t = c.attendanceToday;
              const ui = sheetStatusUi[t.status];
              return (
                <li key={c.group.id}>
                  <Link to={`/turmas/${c.group.id}/chamada`} className={s.todayRow} viewTransition={viewTransitions}>
                    <span className={s.todayIcon}>
                      <CalendarCheck aria-hidden size={20} />
                    </span>
                    <span className={s.todayBody}>
                      <strong>{c.group.name}</strong>
                      <small>
                        {t.status === 'COMPLETED' ? `${c.studentCount} alunos registrados` : `${t.marked} de ${c.studentCount} alunos marcados`}
                      </small>
                    </span>
                    <StatusPill tone={ui.tone} icon={ui.icon}>
                      {ui.label}
                    </StatusPill>
                    <ChevronRight aria-hidden size={18} className={s.chevron} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {groups.map(({ stage, classes }) => (
        <section key={stage.id} className={s.section} aria-labelledby={`etapa-${stage.id}`}>
          <h2 id={`etapa-${stage.id}`} className={s.stageTitle}>
            {stage.name}
            <span className={s.count}>{classes.length} {classes.length === 1 ? 'turma' : 'turmas'}</span>
          </h2>
          <Stagger as="ul" className={s.grid}>
            {classes.map((c) => (
              <ClassCard key={c.group.id} c={c} />
            ))}
          </Stagger>
        </section>
      ))}
    </>
  );
}

function ClassCard({ c }: { c: ClassSummary }) {
  const qc = useQueryClient();
  const { can } = useSession();
  const prefetch = () => {
    qc.prefetchQuery({ queryKey: qk.class(c.group.id), queryFn: () => api.getClass(c.group.id) });
    qc.prefetchQuery({ queryKey: qk.students(c.group.id, { page: 1 }), queryFn: () => api.listStudents(c.group.id, { page: 1 }) });
  };
  const att = sheetStatusUi[c.attendanceToday.status];
  return (
    <Link to={`/turmas/${c.group.id}`} className={cx(s.card, s[`stage-${c.stage.kind}`])} viewTransition={viewTransitions} onMouseEnter={prefetch} onFocus={prefetch}>
      <span className={s.art} style={{ viewTransitionName: `turma-art-${c.group.id}` }}>
        <Illustration name={c.group.illustration} size={84} />
      </span>
      <span className={s.body}>
        <span className={s.name} style={{ viewTransitionName: `turma-nome-${c.group.id}` }}>
          {c.group.name}
        </span>
        <span className={s.teachers}>{c.teachers.map((t) => t.name).join(', ')}</span>
        <span className={s.meta}>
          <span>
            <Clock aria-hidden size={14} /> {c.group.shift}
          </span>
          <span>
            <Users aria-hidden size={14} /> {c.studentCount} alunos
          </span>
        </span>
      </span>
      <span className={s.progress}>
        <ProgressRing value={c.filledPercent} label={`Boletins do ${c.currentPeriod.name} preenchidos em ${c.group.name}`} size={56} />
        <span className={s.progressLabel}>{c.currentPeriod.name}</span>
      </span>
      {can('attendance.view', { classId: c.group.id }) && (
        <span className={s.cardFoot}>
          <span className={s[`att-${c.attendanceToday.status}`]}>
            <att.icon aria-hidden size={14} /> Chamada de hoje {att.label.toLowerCase()}
          </span>
          {c.absenceAlerts > 0 && (
            <span className={s.alert}>
              <AlertTriangle aria-hidden size={14} /> {c.absenceAlerts} com faltas seguidas
            </span>
          )}
        </span>
      )}
    </Link>
  );
}
