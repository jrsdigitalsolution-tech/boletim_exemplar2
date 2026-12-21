import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import { CalendarCheck, Clock, Sun, Sunset, UserRound, Users } from 'lucide-react';
import { Illustration } from '@semear/illustrations';
import { Skeleton, cx } from '@semear/ui';
import type { ClassSummary, Dashboard } from '../lib/api';
import { useSession } from '../app/session';
import { viewTransitions } from '../lib/view-transitions';
import { PageHeader } from './Page';
import { useIsMobile } from '../lib/hooks';
import s from './ClassHeader.module.css';

/** Nome curto da etapa, como a escola fala (etiquetas e agrupamentos). */
export const STAGE_SHORT: Record<Dashboard['byClass'][number]['stageKind'], string> = {
  INFANTIL: 'Educação Infantil',
  FUNDAMENTAL_INICIAIS: 'Fundamental I',
  FUNDAMENTAL_FINAIS: 'Fundamental II',
};
/** Forma mínima para telas estreitas (o nome completo fica na dica e no leitor de tela). */
const STAGE_TINY: typeof STAGE_SHORT = { INFANTIL: 'Infantil', FUNDAMENTAL_INICIAIS: 'Fund. I', FUNDAMENTAL_FINAIS: 'Fund. II' };

const shortName = (name: string) => {
  const parts = name.split(' ');
  return parts.length > 1 ? `${parts[0]} ${parts.at(-1)![0]}.` : name;
};
export const ShiftIcon = ({ shift }: { shift: string }) => (shift === 'Manhã' ? <Sun aria-hidden size={14} /> : shift === 'Tarde' ? <Sunset aria-hidden size={14} /> : <Clock aria-hidden size={14} />);

/** Cabeçalho comum às seções da turma, com navegação "Alunos | Chamada" (abas por rota). */
export function ClassHeader({ classId, c, section, actions }: { classId: string; c: ClassSummary | undefined; section: 'alunos' | 'chamada'; actions?: ReactNode }) {
  const { can } = useSession();
  const isMobile = useIsMobile();
  const name = c?.group.name ?? '…';
  const pendingToday = c && c.attendanceToday.status !== 'COMPLETED';
  // "Infantil 4 — Girassol": a série fica pequena acima e o nome próprio vira o destaque (como na placa de Turmas).
  const [series, label] = name.includes(' — ') ? (name.split(' — ') as [string, string]) : [null, name];
  // Cartão branco: título, etapa e abas ficam legíveis sobre o fundo desenhado.
  return (
    <div className={s.plate}>
      <PageHeader
        crumbs={[{ label: 'Turmas', to: '/turmas' }, section === 'alunos' ? { label: name } : { label: name, to: `/turmas/${classId}` }, ...(section === 'chamada' ? [{ label: 'Chamada' }] : [])]}
        leading={
          c && (
            <span className={s.art} style={{ viewTransitionName: `turma-art-${c.group.id}` }}>
              <Illustration name={c.group.illustration} size={72} />
            </span>
          )
        }
        title={
          c ? (
            <span style={{ viewTransitionName: `turma-nome-${c.group.id}` }}>
              {series && (
                <span className={s.series}>
                  {series}
                  <span className="sr-only"> — </span>
                </span>
              )}
              {label}
            </span>
          ) : (
            <Skeleton width={220} height={28} />
          )
        }
        subtitle={
          c && (
            <span className={s.meta}>
              <span className={cx(s.stage, s[`st-${c.stage.kind}`])} title={c.stage.name}>
                <span className={s.stageLong}>{STAGE_SHORT[c.stage.kind]}</span>
                <span className={s.stageTiny} aria-hidden>
                  {STAGE_TINY[c.stage.kind]}
                </span>
              </span>
              <span title={c.group.shift}>
                <ShiftIcon shift={c.group.shift} /> <span className={s.shiftText}>{c.group.shift}</span>
              </span>
              {c.teachers.length > 0 && (
                // Uma linha só: "Vinícius M." (e "+1" se houver mais); o nome completo fica no leitor de tela e na dica.
                <span className={s.teacher} title={c.teachers.map((t) => t.name).join(', ')}>
                  <UserRound aria-hidden size={14} />
                  <span aria-hidden>
                    {shortName(c.teachers[0]!.name)}
                    {c.teachers.length > 1 && ` +${c.teachers.length - 1}`}
                  </span>
                  <span className="sr-only">{c.teachers.map((t) => t.name).join(', ')}</span>
                </span>
              )}
            </span>
          )
        }
        actions={actions}
      />
      {/* Celular: Alunos e Chamada já estão no menu de baixo. */}
      {!isMobile && can('attendance.view', { classId }) && (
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
    </div>
  );
}
