import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import { CalendarCheck, Users } from 'lucide-react';
import { Illustration } from '@semear/illustrations';
import { Skeleton, cx } from '@semear/ui';
import type { ClassSummary } from '../lib/api';
import { useSession } from '../app/session';
import { viewTransitions } from '../lib/view-transitions';
import { PageHeader } from './Page';
import s from './ClassHeader.module.css';

/** Cabeçalho comum às seções da turma, com navegação "Alunos | Chamada" (abas por rota). */
export function ClassHeader({ classId, c, section, actions }: { classId: string; c: ClassSummary | undefined; section: 'alunos' | 'chamada'; actions?: ReactNode }) {
  const { can } = useSession();
  const name = c?.group.name ?? '…';
  const pendingToday = c && c.attendanceToday.status !== 'COMPLETED';
  return (
    <>
      <PageHeader
        crumbs={[{ label: 'Turmas', to: '/turmas' }, section === 'alunos' ? { label: name } : { label: name, to: `/turmas/${classId}` }, ...(section === 'chamada' ? [{ label: 'Chamada' }] : [])]}
        leading={
          c && (
            <span className={s.art} style={{ viewTransitionName: `turma-art-${c.group.id}` }}>
              <Illustration name={c.group.illustration} size={72} />
            </span>
          )
        }
        title={c ? <span style={{ viewTransitionName: `turma-nome-${c.group.id}` }}>{c.group.name}</span> : <Skeleton width={220} height={28} />}
        subtitle={c && `${c.stage.name} · ${c.group.shift} · ${c.teachers.map((t) => t.name).join(', ')}`}
        actions={actions}
      />
      {can('attendance.view', { classId }) && (
        <nav aria-label="Seções da turma" className={s.tabs}>
          <NavLink end to={`/turmas/${classId}`} className={({ isActive }) => cx(s.tab, isActive && s.active)} viewTransition={viewTransitions}>
            <Users aria-hidden size={18} /> Alunos
          </NavLink>
          <NavLink to={`/turmas/${classId}/chamada`} className={({ isActive }) => cx(s.tab, isActive && s.active)} viewTransition={viewTransitions}>
            <CalendarCheck aria-hidden size={18} /> Chamada
            {pendingToday && (
              <span className={s.dot}>
                <span className="sr-only">(chamada de hoje pendente)</span>
              </span>
            )}
          </NavLink>
        </nav>
      )}
    </>
  );
}
