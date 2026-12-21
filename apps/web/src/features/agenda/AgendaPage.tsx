import { useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CalendarCheck, CalendarDays, CalendarHeart, CalendarRange, ChevronLeft, ChevronRight, Clock, Gift, Plus, Sun, type LucideIcon } from 'lucide-react';
import { agendaKindLabels, overlaps, type AgendaEvent } from '@semear/contracts';
import { Button, IconButton, LoadingRegion, ProgressRing, Select, Skeleton, cx } from '@semear/ui';
import { api, qk } from '../../lib/api';
import { useDocumentTitle, useIsMobile, useSchoolContext } from '../../lib/hooks';
import { useSession } from '../../app/session';
import { PageHeader, QueryError } from '../../components/Page';
import {
  addDays,
  addMonths,
  formatDayMonth,
  formatFull,
  formatMonthYear,
  formatWeekday,
  isoWeek,
  monthGrid,
  monthOf,
  weekOf,
  weekdayHeaders,
} from './dates';
import { AgendaMobile } from './AgendaMobile';
import { EventModal } from './EventModal';
import { EventRow, offDays, schoolYearProgress } from './shared';
import s from './Agenda.module.css';

type Filter = 'todos' | 'pessoal' | 'escola';
const filterLabels: Record<Filter, string> = { todos: 'Toda a agenda', pessoal: 'Só os meus', escola: 'Só a escola' };

/** Agenda da equipe (professoras, coordenação e gestão): compromissos pessoais e o calendário da escola. */
export function AgendaPage() {
  useDocumentTitle('Agenda');
  const { data: ctx } = useSchoolContext();
  const { actor, can } = useSession();
  const today = ctx?.today ?? '';
  const [picked, setPicked] = useState<string | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('todos');
  const [editing, setEditing] = useState<AgendaEvent | 'novo' | null>(null);
  // Enquanto o contexto carrega, a data é só um marcador; as consultas esperam o dia real.
  const selected = picked ?? (today || '2026-01-01');
  const shownMonth = month ?? monthOf(selected);
  const week = weekOf(selected);
  const grid = monthGrid(shownMonth);
  const year = shownMonth.slice(0, 4);

  // Uma consulta cobre o ano letivo inteiro, a semana e o mês na tela.
  const from = [`${year}-01-01`, grid[0]!, week[0]!].sort()[0]!;
  const to = [`${year}-12-31`, grid[41]!, week[6]!].sort().at(-1)!;
  const q = useQuery({ queryKey: qk.agenda(from, to), queryFn: () => api.listAgenda(from, to), enabled: !!today });
  const birthdays = useQuery({ queryKey: qk.birthdays(shownMonth), queryFn: () => api.listBirthdays(shownMonth), enabled: !!today });
  const all = useMemo(() => q.data ?? [], [q.data]);
  const shown = all.filter((e) => filter === 'todos' || e.scope === filter);
  const byDay = useMemo(() => {
    const m = new Map<string, AgendaEvent[]>();
    for (const e of shown) m.set(e.date, [...(m.get(e.date) ?? []), e]);
    return m;
  }, [shown]);
  const weekEvents = all.filter((e) => e.date >= week[0]! && e.date <= week[6]!);
  const conflicts = weekEvents.filter((e) => weekEvents.some((o) => overlaps(e, o))).length;
  const monthDates = all.filter((e) => monthOf(e.date) === shownMonth && e.scope === 'escola');
  const canPublish = can('agenda.school');
  const isMobile = useIsMobile();

  const pick = (iso: string) => {
    setPicked(iso);
    setMonth(monthOf(iso));
  };
  const moveWeek = (n: number) => pick(addDays(selected, 7 * n));

  if (q.isError) return <QueryError error={q.error} onRetry={() => void q.refetch()} />;
  if (!today || q.isPending)
    return (
      <LoadingRegion label="Carregando agenda">
        <Skeleton height={220} />
        <Skeleton height={420} />
      </LoadingRegion>
    );

  const birthdayNote = actor.role === 'gestor' ? 'Todas as turmas. Só nome, dia e turma (a validar com a escola).' : 'Só das suas turmas. Só nome, dia e turma (a validar com a escola).';
  const modal = editing && <EventModal event={editing === 'novo' ? null : editing} date={selected} canPublish={canPublish} onClose={() => setEditing(null)} />;

  if (isMobile)
    return (
      <>
        <AgendaMobile
          all={all}
          today={today}
          selected={selected}
          week={week}
          onPick={pick}
          onMoveWeek={moveWeek}
          onNew={() => setEditing('novo')}
          onOpen={setEditing}
          birthdays={birthdays.data ?? []}
          birthdayNote={birthdayNote}
          year={schoolYearProgress(all, today, ctx!.periods)}
        />
        {modal}
      </>
    );

  return (
    <>
      <PageHeader title="Agenda" hideTitle />
      <div className={s.layout}>
        <div className={s.split}>
        <div className={s.column}>
        {/* Semana */}
        <section className={cx(s.card, s.ribbon, s.weekCard)} aria-labelledby="semana-titulo">
          <header className={s.weekHead}>
            <span className={s.badgeIcon} aria-hidden>
              <CalendarDays size={20} />
            </span>
            <div className={s.weekTitle}>
              <h2 id="semana-titulo">
                {formatMonthYear(monthOf(selected))} <span className={s.weekChip}>Semana {isoWeek(selected)}</span>
              </h2>
              <p>
                {formatDayMonth(week[0]!)} a {formatDayMonth(week[6]!)}
                {week.includes(today) ? ' · semana atual' : ''}
              </p>
            </div>
            <div className={s.navGroup}>
              <Button variant="secondary" size="sm" icon={<Sun size={16} />} onPress={() => pick(today)} isDisabled={selected === today}>
                Hoje
              </Button>
              <IconButton label="Semana anterior" icon={<ChevronLeft size={18} />} variant="secondary" size="sm" onPress={() => moveWeek(-1)} />
              <IconButton label="Próxima semana" icon={<ChevronRight size={18} />} variant="secondary" size="sm" onPress={() => moveWeek(1)} />
            </div>
          </header>
          <ol className={s.days}>
            {week.map((d) => {
              const n = all.filter((e) => e.date === d).length;
              const off = all.some((e) => e.date === d && offDays.has(e.kind));
              return (
                <li key={d}>
                  <button
                    type="button"
                    className={cx(s.day, d === selected && s.daySelected, d === today && s.dayToday, off && s.dayOff)}
                    aria-pressed={d === selected}
                    onClick={() => pick(d)}
                  >
                    <span className={s.dayName}>{formatWeekday(d)}</span>
                    <span className={s.dayNumber}>{Number(d.slice(8))}</span>
                    <span className="sr-only">
                      {`, ${formatFull(d)}${d === today ? ', hoje' : ''}: ${n === 0 ? 'sem compromissos' : n === 1 ? '1 compromisso' : `${n} compromissos`}`}
                    </span>
                    <span className={s.dots} aria-hidden>
                      {Array.from({ length: Math.min(n, 3) }, (_, i) => (
                        <i key={i} />
                      ))}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Compromissos da semana */}
        <section className={cx(s.card, s.ribbon, s.board)} aria-labelledby="quadro-titulo">
          <header className={s.cardHead}>
            <span className={s.badgeIcon} aria-hidden>
              <CalendarRange size={20} />
            </span>
            <h2 id="quadro-titulo">Quadro da semana</h2>
            <span className={s.countChip}>{weekEvents.length === 1 ? '1 item' : `${weekEvents.length} itens`}</span>
          </header>
          {weekEvents.length === 0 ? (
            <p className={s.empty}>Semana livre. Use "Novo compromisso" para planejar.</p>
          ) : (
            <ul className={s.timeline}>
              {weekEvents.map((e) => (
                <EventRow key={e.id} e={e} onOpen={setEditing} conflict={weekEvents.some((o) => overlaps(e, o))} />
              ))}
            </ul>
          )}
        </section>

        </div>
        <div className={s.column}>
        {/* Números da semana */}
        <section className={s.stats} aria-label="Resumo da semana">
          <Stat icon={CalendarCheck} value={weekEvents.filter((e) => e.scope === 'pessoal').length} label="Meus compromissos" hint="na semana" />
          <Stat icon={CalendarRange} value={weekEvents.filter((e) => e.scope === 'escola').length} label="Datas da escola" hint="na semana" />
          <Stat icon={CalendarHeart} value={monthDates.filter((e) => offDays.has(e.kind)).length} label="Feriados e recessos" hint="no mês" />
          <Stat icon={AlertTriangle} value={conflicts} label="Conflitos" hint="horários sobrepostos" warn={conflicts > 0} />
        </section>

        {/* Painéis laterais */}
        <div className={s.side}>
          <SidePanel icon={CalendarHeart} title="Feriados e datas da escola" count={monthDates.length} note="Referência de demonstração; a validar com o calendário oficial da escola.">
            {monthDates.map((e) => (
              <li key={e.id}>
                <span className={s.sideDay}>{Number(e.date.slice(8))}</span>
                <span>
                  {e.title}
                  <small>{agendaKindLabels[e.kind]}</small>
                </span>
              </li>
            ))}
          </SidePanel>
          <SidePanel
            icon={Gift}
            title="Aniversariantes do mês"
            count={birthdays.data?.length ?? 0}
            note={birthdayNote}
          >
            {(birthdays.data ?? []).map((b) => (
              <li key={b.studentId}>
                <span className={s.sideDay}>{b.day}</span>
                <span>
                  {b.name}
                  <small>{b.className}</small>
                </span>
              </li>
            ))}
          </SidePanel>
        </div>

        </div>
        </div>

        {/* Mês */}
        <section className={cx(s.card, s.month)} aria-labelledby="mes-titulo">
          <header className={s.monthHead}>
            <span className={s.badgeIconDark} aria-hidden>
              <CalendarDays size={20} />
            </span>
            <div>
              <h2 id="mes-titulo">Resumo do mês</h2>
              <p>
                {filterLabels[filter]} · {formatMonthYear(shownMonth)}
              </p>
            </div>
            <div className={s.navGroup}>
              <Select label="Mostrar" hideLabel options={(Object.keys(filterLabels) as Filter[]).map((id) => ({ id, label: filterLabels[id] }))} value={filter} onChange={setFilter} className={s.filter} />
              <span className={s.monthCount}>{shown.filter((e) => monthOf(e.date) === shownMonth).length} no mês</span>
              <IconButton label="Mês anterior" icon={<ChevronLeft size={18} />} variant="secondary" size="sm" onPress={() => setMonth(addMonths(shownMonth, -1))} />
              <IconButton label="Próximo mês" icon={<ChevronRight size={18} />} variant="secondary" size="sm" onPress={() => setMonth(addMonths(shownMonth, 1))} />
            </div>
          </header>
          <div className={s.monthGrid} role="grid" aria-label={`Calendário de ${formatMonthYear(shownMonth)}`}>
            <div role="row" className={s.monthRow}>
              {weekdayHeaders.map((h) => (
                <span key={h} role="columnheader" className={s.colHead}>
                  {h}
                </span>
              ))}
            </div>
            {Array.from({ length: 6 }, (_, w) => (
              <div role="row" key={w} className={s.monthRow}>
                {grid.slice(w * 7, w * 7 + 7).map((d) => {
                  const list = byDay.get(d) ?? [];
                  const outside = monthOf(d) !== shownMonth;
                  return (
                    <div role="gridcell" key={d} className={cx(s.cell, outside && s.cellOutside, d === selected && s.cellSelected, list.some((e) => offDays.has(e.kind)) && s.cellOff)}>
                      <button
                        type="button"
                        className={s.cellButton}
                        aria-pressed={d === selected}
                        onClick={() => pick(d)}
                      >
                        <span className={cx(s.cellNumber, d === today && s.cellToday)}>{Number(d.slice(8))}</span>
                        <span className="sr-only">{`, ${formatFull(d)}${list.length === 0 ? ', sem compromissos' : ':'}`}</span>
                        {list.slice(0, 2).map((e) => (
                          <span key={e.id} className={cx(s.chip, e.scope === 'escola' ? s.chipSchool : s.chipMine, offDays.has(e.kind) && s.chipOff)}>
                            {e.allDay ? '' : `${e.start} `}
                            {e.title}
                          </span>
                        ))}
                        {list.length > 2 && <span className={s.more}>mais {list.length - 2}</span>}
                      </button>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </section>

        <div className={s.split}>
        {/* Dia selecionado */}
        <section className={cx(s.card, s.ribbon)} aria-labelledby="dia-titulo">
          <header className={s.cardHead}>
            <span className={s.badgeIcon} aria-hidden>
              <Clock size={20} />
            </span>
            <div>
              <h2 id="dia-titulo">Agenda do dia</h2>
              <p className={s.sub}>{formatFull(selected)}</p>
            </div>
            <Button size="sm" icon={<Plus size={16} />} onPress={() => setEditing('novo')}>
              Novo compromisso
            </Button>
          </header>
          {(byDay.get(selected) ?? []).length === 0 ? (
            <p className={s.empty}>Nenhum compromisso neste dia.</p>
          ) : (
            <ul className={s.timeline}>
              {byDay.get(selected)!.map((e) => (
                <EventRow key={e.id} e={e} onOpen={setEditing} conflict={(byDay.get(selected) ?? []).some((o) => overlaps(e, o))} hideDate />
              ))}
            </ul>
          )}
        </section>

        <YearProgress events={all} today={today} periods={ctx!.periods} />
        </div>
      </div>
      {modal}
    </>
  );
}

function Stat({ icon: Icon, value, label, hint, warn }: { icon: LucideIcon; value: number; label: string; hint: string; warn?: boolean }) {
  return (
    <div className={cx(s.stat, warn && s.statWarn)}>
      <Icon size={18} aria-hidden />
      <strong>{value}</strong>
      <span>{label}</span>
      <small>{hint}</small>
    </div>
  );
}

function SidePanel({ icon: Icon, title, count, note, children }: { icon: LucideIcon; title: string; count: number; note: string; children: ReactNode }) {
  return (
    <details className={cx(s.card, s.sidePanel)}>
      <summary>
        <span className={s.sideIcon} aria-hidden>
          <Icon size={20} />
        </span>
        <span className={s.sideTitle}>{title}</span>
        <span className={s.sideCount}>{count}</span>
      </summary>
      {count === 0 ? <p className={s.empty}>Nada neste mês.</p> : <ul className={s.sideList}>{children}</ul>}
      <p className={s.sideNote}>{note}</p>
    </details>
  );
}

function YearProgress({ events, today, periods }: { events: AgendaEvent[]; today: string; periods: { startsOn: string; endsOn: string }[] }) {
  const { start, done, total, weeksDone, weeks, pct } = schoolYearProgress(events, today, periods);
  return (
    <section className={cx(s.card, s.ribbon)} aria-labelledby="ano-titulo">
      <header className={s.cardHead}>
        <span className={s.badgeIcon} aria-hidden>
          <CalendarCheck size={20} />
        </span>
        <h2 id="ano-titulo">Ano letivo {start.slice(0, 4)}</h2>
      </header>
      <div className={s.rings}>
        <div className={s.ringCard}>
          <ProgressRing value={pct(done, total)} label="Dias letivos decorridos" size={56} />
          <span>
            <strong>Dias letivos</strong>
            <small>
              {done} de {total}
            </small>
          </span>
        </div>
        <div className={s.ringCard}>
          <ProgressRing value={pct(weeksDone, weeks)} label="Semanas do ano letivo decorridas" size={56} />
          <span>
            <strong>Semanas</strong>
            <small>
              {weeksDone} de {weeks}
            </small>
          </span>
        </div>
      </div>
      <p className={s.ringNote}>Dias de segunda a sexta, sem feriados e recessos (referência, a validar).</p>
    </section>
  );
}
