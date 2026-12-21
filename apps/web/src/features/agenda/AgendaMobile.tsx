import { useRef, useState, type ReactNode } from 'react';
import { CalendarDays, CalendarHeart, ChevronLeft, ChevronRight, Gift, GraduationCap, Plus, type LucideIcon } from 'lucide-react';
import { agendaKindLabels, overlaps, type AgendaEvent } from '@semear/contracts';
import { Button, Drawer, IconButton, ProgressRing, cx } from '@semear/ui';
import type { Birthday } from '../../lib/api';
import { addMonths, formatFull, formatMonthYear, formatWeekday, isoWeek, monthGrid, monthOf, weekdayHeaders } from './dates';
import { EventRow, offDays, type schoolYearProgress } from './shared';
import s from './AgendaMobile.module.css';

type Sheet = 'mes' | 'datas' | 'aniversarios' | 'ano' | null;

/** Agenda no celular: semana para deslizar, linha do tempo do dia, resumo em cartões e o mês numa folha que sobe. */
export function AgendaMobile(p: {
  all: AgendaEvent[];
  today: string;
  selected: string;
  week: string[];
  onPick: (iso: string) => void;
  onMoveWeek: (n: number) => void;
  onNew: () => void;
  onOpen: (e: AgendaEvent) => void;
  birthdays: Birthday[];
  birthdayNote: string;
  year: ReturnType<typeof schoolYearProgress>;
}) {
  const { all, today, selected, week, onPick, onMoveWeek, onOpen, year } = p;
  const [sheet, setSheet] = useState<Sheet>(null);
  const [month, setMonth] = useState(monthOf(selected));
  const touchX = useRef<number | null>(null);
  const on = (d: string) => all.filter((e) => e.date === d);
  const day = on(selected);
  const rest = all.filter((e) => e.date >= week[0]! && e.date <= week[6]! && e.date !== selected);
  const monthDates = all.filter((e) => monthOf(e.date) === monthOf(selected) && e.scope === 'escola');
  const close = (o: boolean) => !o && setSheet(null);

  return (
    <div className={s.page}>
      <h1 className="sr-only">Agenda</h1>

      {/* Semana: marinho da marca; desliza para os lados */}
      <section
        className={s.hero}
        aria-labelledby="semana-mobile"
        onTouchStart={(e) => (touchX.current = e.touches[0]!.clientX)}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0]!.clientX - (touchX.current ?? e.changedTouches[0]!.clientX);
          touchX.current = null;
          if (Math.abs(dx) > 48) onMoveWeek(dx < 0 ? 1 : -1);
        }}
      >
        <header className={s.heroHead}>
          <h2 id="semana-mobile">{formatMonthYear(monthOf(selected))}</h2>
          <div className={s.arrows}>
            <IconButton label="Semana anterior" icon={<ChevronLeft size={18} />} size="sm" className={s.arrow} onPress={() => onMoveWeek(-1)} />
            <IconButton label="Próxima semana" icon={<ChevronRight size={18} />} size="sm" className={s.arrow} onPress={() => onMoveWeek(1)} />
          </div>
          <p>
            Semana {isoWeek(selected)}
            {week.includes(today) ? ' · atual' : ''}
          </p>
          <div className={s.pills}>
            {selected !== today && (
              <button type="button" className={s.pill} onClick={() => onPick(today)}>
                Hoje
              </button>
            )}
            <button
              type="button"
              className={s.pill}
              aria-haspopup="dialog"
              onClick={() => {
                setMonth(monthOf(selected));
                setSheet('mes');
              }}
            >
              <CalendarDays size={16} aria-hidden />
              Mês
            </button>
          </div>
        </header>
          <ol className={s.days}>
            {week.map((d) => {
              const n = on(d).length;
              return (
                <li key={d}>
                  <button
                    type="button"
                    className={cx(s.day, d === selected && s.daySelected, d === today && s.dayToday, on(d).some((e) => offDays.has(e.kind)) && s.dayOff)}
                    aria-pressed={d === selected}
                    onClick={() => onPick(d)}
                  >
                    <span className={s.dayName}>{formatWeekday(d)}</span>
                    <span className={s.dayNumber}>{Number(d.slice(8))}</span>
                    <span className={s.dots} aria-hidden>
                      {Array.from({ length: Math.min(n, 3) }, (_, i) => (
                        <i key={i} />
                      ))}
                    </span>
                    <span className="sr-only">{`, ${formatFull(d)}${d === today ? ', hoje' : ''}: ${n === 0 ? 'sem compromissos' : n === 1 ? '1 compromisso' : `${n} compromissos`}`}</span>
                  </button>
                </li>
              );
            })}
          </ol>
      </section>

      {/* Resumo em cartões que deslizam; cada um abre a lista completa */}
      <ul className={cx(s.cards, 'postit-mix')} aria-label="Resumo">
        <SummaryCard icon={CalendarHeart} value={monthDates.length} label="Datas da escola" onPress={() => setSheet('datas')} />
        <SummaryCard icon={Gift} value={p.birthdays.length} label="Aniversários" onPress={() => setSheet('aniversarios')} />
        <SummaryCard icon={GraduationCap} value={`${year.pct(year.done, year.total)}%`} label="Ano letivo" onPress={() => setSheet('ano')} />
      </ul>

      {/* Folha de caderno: espiral no topo, margem vermelha e pauta */}
      <div className={s.notebook}>
      <section aria-labelledby="dia-mobile" className={s.section}>
        <h2 id="dia-mobile" className={s.sectionTitle}>
          {selected === today ? 'Hoje' : formatFull(selected)}
          {selected === today && <small>{formatFull(selected)}</small>}
        </h2>
        {day.length === 0 ? (
          <p className={s.empty}>Nenhum compromisso neste dia. Toque em "Novo" para planejar.</p>
        ) : (
          <ul className={s.list}>
            {day.map((e) => (
              <EventRow key={e.id} e={e} onOpen={onOpen} conflict={day.some((o) => overlaps(e, o))} hideDate />
            ))}
          </ul>
        )}
      </section>

      {rest.length > 0 && (
        <section aria-labelledby="resto-mobile" className={s.section}>
          <h2 id="resto-mobile" className={s.sectionTitle}>
            No resto da semana
          </h2>
          <ul className={s.list}>
            {rest.map((e) => (
              <EventRow key={e.id} e={e} onOpen={onOpen} conflict={rest.some((o) => overlaps(e, o))} />
            ))}
          </ul>
        </section>
      )}
      </div>

      {/* Ação principal, com rótulo visível, acima do menu inferior */}
      <Button icon={<Plus size={20} />} onPress={p.onNew} className={s.fab}>
        Novo
      </Button>

      <Drawer isOpen={sheet === 'mes'} onOpenChange={close} title="Escolher dia" side="bottom">
        <div className={s.monthNav}>
          <IconButton label="Mês anterior" icon={<ChevronLeft size={18} />} variant="secondary" size="sm" onPress={() => setMonth(addMonths(month, -1))} />
          <strong>{formatMonthYear(month)}</strong>
          <IconButton label="Próximo mês" icon={<ChevronRight size={18} />} variant="secondary" size="sm" onPress={() => setMonth(addMonths(month, 1))} />
        </div>
        <div className={s.grid} role="grid" aria-label={`Calendário de ${formatMonthYear(month)}`}>
          <div role="row" className={s.gridRow}>
            {weekdayHeaders.map((h) => (
              <span key={h} role="columnheader" className={s.colHead}>
                <span aria-hidden>{h.slice(0, 1)}</span>
                <span className="sr-only">{h}</span>
              </span>
            ))}
          </div>
          {Array.from({ length: 6 }, (_, w) => (
            <div role="row" key={w} className={s.gridRow}>
              {monthGrid(month)
                .slice(w * 7, w * 7 + 7)
                .map((d) => {
                  const list = on(d);
                  return (
                    <div role="gridcell" key={d}>
                      <button
                        type="button"
                        className={cx(s.cell, monthOf(d) !== month && s.cellOutside, d === selected && s.cellSelected, d === today && s.cellToday, list.some((e) => offDays.has(e.kind)) && s.cellOff)}
                        aria-pressed={d === selected}
                        onClick={() => {
                          onPick(d);
                          setSheet(null);
                        }}
                      >
                        {Number(d.slice(8))}
                        <span className={s.cellDots} aria-hidden>
                          {list.slice(0, 3).map((e) => (
                            <i key={e.id} className={e.scope === 'escola' ? s.dotSchool : undefined} />
                          ))}
                        </span>
                        <span className="sr-only">{`, ${formatFull(d)}: ${list.length === 0 ? 'sem compromissos' : list.map((e) => e.title).join(', ')}`}</span>
                      </button>
                    </div>
                  );
                })}
            </div>
          ))}
        </div>
        <p className={s.legend}>
          <i aria-hidden /> Meus compromissos <i aria-hidden className={s.dotSchool} /> Escola
        </p>
      </Drawer>

      <Drawer isOpen={sheet === 'datas'} onOpenChange={close} title="Feriados e datas da escola" side="bottom">
        <SheetList empty={monthDates.length === 0} note="Referência de demonstração; a validar com o calendário oficial da escola.">
          {monthDates.map((e) => (
            <li key={e.id}>
              <span className={s.sheetDay}>{Number(e.date.slice(8))}</span>
              <span>
                {e.title}
                <small>{agendaKindLabels[e.kind]}</small>
              </span>
            </li>
          ))}
        </SheetList>
      </Drawer>

      <Drawer isOpen={sheet === 'aniversarios'} onOpenChange={close} title="Aniversariantes do mês" side="bottom">
        <SheetList empty={p.birthdays.length === 0} note={p.birthdayNote}>
          {p.birthdays.map((b) => (
            <li key={b.studentId}>
              <span className={s.sheetDay}>{b.day}</span>
              <span>
                {b.name}
                <small>{b.className}</small>
              </span>
            </li>
          ))}
        </SheetList>
      </Drawer>

      <Drawer isOpen={sheet === 'ano'} onOpenChange={close} title={`Ano letivo ${year.start.slice(0, 4)}`} side="bottom">
        <div className={s.rings}>
          <div>
            <ProgressRing value={year.pct(year.done, year.total)} label="Dias letivos decorridos" size={72} />
            <strong>Dias letivos</strong>
            <small>
              {year.done} de {year.total}
            </small>
          </div>
          <div>
            <ProgressRing value={year.pct(year.weeksDone, year.weeks)} label="Semanas do ano letivo decorridas" size={72} />
            <strong>Semanas</strong>
            <small>
              {year.weeksDone} de {year.weeks}
            </small>
          </div>
        </div>
        <p className={s.legend}>Dias de segunda a sexta, sem feriados e recessos (referência, a validar).</p>
      </Drawer>
    </div>
  );
}

function SummaryCard({ icon: Icon, value, label, onPress }: { icon: LucideIcon; value: ReactNode; label: string; onPress: () => void }) {
  return (
    <li>
      <button type="button" className={s.card} onClick={onPress} aria-haspopup="dialog">
        <span className={s.cardIcon} aria-hidden>
          <Icon size={18} />
        </span>
        <strong>{value}</strong>
        <span>{label}</span>
      </button>
    </li>
  );
}

function SheetList({ empty, note, children }: { empty: boolean; note: string; children: ReactNode }) {
  return (
    <>
      {empty ? <p className={s.empty}>Nada neste mês.</p> : <ul className={s.sheetList}>{children}</ul>}
      <p className={s.legend}>{note}</p>
    </>
  );
}
