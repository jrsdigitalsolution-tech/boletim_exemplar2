import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CalendarCheck, CalendarDays, Landmark, PartyPopper, type LucideIcon } from 'lucide-react';
import { agendaKindLabels } from '@semear/contracts';
import { Skeleton, cx } from '@semear/ui';
import { api, qk, type Dashboard } from '../../lib/api';
import { formatDayMonth } from '../../lib/format';
import { useSession } from '../../app/session';
import { viewTransitions } from '../../lib/view-transitions';
import { money, moneyCompact } from '../finance/money';
import s from './Dashboard.module.css';

const plusDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Resumo geral da escola no Painel: chamada de hoje, financeiro do mês (só com permissão) e agenda e eventos. */
export function SchoolOverview({ d }: { d: Dashboard }) {
  const { can } = useSession();
  const showFinance = can('finance.manage');
  return (
    <section className={cx(s.overview, showFinance && s.overview3)} aria-labelledby="resumo-titulo">
      <h2 id="resumo-titulo" className="sr-only">
        Resumo da escola
      </h2>
      <AttendanceCard a={d.attendanceToday} />
      {showFinance && <FinanceCard today={d.attendanceToday.date} />}
      <AgendaCard today={d.attendanceToday.date} familyEvents={d.familyEvents} />
    </section>
  );
}

function OverviewCard({ icon: Icon, title, to, linkLabel, children }: { icon: LucideIcon; title: string; to: string; linkLabel: string; children: ReactNode }) {
  return (
    <article className={s.ovCard}>
      <header className={s.ovHead}>
        <span className={s.ovIcon} aria-hidden>
          <Icon size={18} />
        </span>
        <h3>{title}</h3>
        <Link to={to} className={s.ovLink} viewTransition={viewTransitions}>
          {linkLabel} <ArrowRight aria-hidden size={16} />
        </Link>
      </header>
      {children}
    </article>
  );
}

function AttendanceCard({ a }: { a: Dashboard['attendanceToday'] }) {
  const pct = a.classes ? Math.round((a.done / a.classes) * 100) : 0;
  return (
    <OverviewCard icon={CalendarCheck} title="Chamada de hoje" to="/turmas" linkLabel="Turmas">
      <p className={s.ovBig}>
        <strong>
          {a.done} de {a.classes}
        </strong>{' '}
        turmas com chamada feita
      </p>
      <span className={s.bar} aria-hidden>
        <span style={{ width: `${pct}%` }} />
      </span>
      <p className={s.ovLine}>
        {a.present} {a.present === 1 ? 'presente' : 'presentes'} · {a.absent} {a.absent === 1 ? 'falta' : 'faltas'}
      </p>
      {a.pending.length === 0 ? (
        <p className={s.ovNote}>Todas as turmas fizeram a chamada.</p>
      ) : (
        <div className={s.ovPending}>
          <span>Falta fazer:</span>
          <ul>
            {a.pending.map((c) => (
              <li key={c.classId}>
                <Link to={`/turmas/${c.classId}/chamada`} viewTransition={viewTransitions}>
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </OverviewCard>
  );
}

function FinanceCard({ today }: { today: string }) {
  const year = today.slice(0, 4);
  const month = today.slice(0, 7);
  const flow = useQuery({ queryKey: qk.cashFlow(year), queryFn: () => api.getCashFlow(year) });
  const debt = useQuery({ queryKey: qk.delinquency, queryFn: api.listDelinquency });
  if (!flow.data || !debt.data) {
    return (
      <OverviewCard icon={Landmark} title="Financeiro do mês" to="/financeiro" linkLabel="Financeiro">
        {flow.isError || debt.isError ? <p className={s.ovNote}>Não foi possível carregar o financeiro.</p> : <Skeleton height={96} radius={8} />}
      </OverviewCard>
    );
  }
  const done = flow.data.months.filter((m) => m.month <= month);
  const balance = done.reduce((sum, m) => sum + m.incomeCents - m.expenseCents, flow.data.openingCents);
  const now = flow.data.months.find((m) => m.month === month);
  const late = debt.data.rows.length;
  const net = (now?.incomeCents ?? 0) - (now?.expenseCents ?? 0);
  return (
    <OverviewCard icon={Landmark} title="Financeiro do mês" to="/financeiro" linkLabel="Financeiro">
      <p className={s.ovBig}>
        <strong>{money(balance)}</strong> em caixa
      </p>
      {/* Computador: o cartão tem altura de sobra; o resultado do mês ocupa o espaço com informação. */}
      <p className={cx(s.ovLine, 'wide-only')}>
        Resultado do mês: <span className={net < 0 ? s.ovOut : s.ovIn}>{net < 0 ? '−' : '+'}{moneyCompact(Math.abs(net))}</span>
      </p>
      <dl className={s.ovFacts}>
        <div>
          <dt>Entradas</dt>
          <dd className={s.ovIn}>{moneyCompact(now?.incomeCents ?? 0)}</dd>
        </div>
        <div>
          <dt>Saídas</dt>
          <dd className={s.ovOut}>{moneyCompact(now?.expenseCents ?? 0)}</dd>
        </div>
        <div>
          <dt>Em atraso</dt>
          <dd>
            {moneyCompact(debt.data.overdueCents)}
            <small>
              {late} {late === 1 ? 'aluno' : 'alunos'}
            </small>
          </dd>
        </div>
      </dl>
    </OverviewCard>
  );
}

function AgendaCard({ today, familyEvents }: { today: string; familyEvents: Dashboard['familyEvents'] }) {
  const to = plusDays(today, 30);
  const agenda = useQuery({ queryKey: qk.agenda(today, to), queryFn: () => api.listAgenda(today, to) });
  const next = (agenda.data ?? []).filter((e) => e.scope === 'escola').slice(0, 4);
  return (
    <OverviewCard icon={CalendarDays} title="Agenda e eventos" to="/agenda" linkLabel="Agenda">
      {agenda.isPending ? (
        <Skeleton height={96} radius={8} />
      ) : next.length === 0 ? (
        <p className={s.ovNote}>Nada no calendário da escola nos próximos 30 dias.</p>
      ) : (
        <ul className={s.ovAgenda}>
          {next.map((e) => (
            <li key={e.id}>
              <time dateTime={e.date}>{formatDayMonth(e.date)}</time>
              <span>
                <strong>{e.title}</strong>
                <small>{agendaKindLabels[e.kind]}</small>
              </span>
            </li>
          ))}
        </ul>
      )}
      {familyEvents.length > 0 && (
        <div className={s.ovFamily}>
          <span>
            <PartyPopper aria-hidden size={16} /> Para as famílias:
          </span>
          <ul>
            {familyEvents.map((e) => (
              <li key={e.id}>
                {e.title} <small>· {formatDayMonth(e.startsOn)}</small>
              </li>
            ))}
          </ul>
        </div>
      )}
    </OverviewCard>
  );
}
