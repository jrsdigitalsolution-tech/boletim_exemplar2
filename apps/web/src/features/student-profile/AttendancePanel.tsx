import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, CalendarDays, ChevronLeft, ChevronRight, Info } from 'lucide-react';
import { justificationLabels, weekdayOf } from '@semear/contracts';
import { Card, IconButton, Skeleton, Stat } from '@semear/ui';
import { useIsMobile } from '../../lib/hooks';
import { MobileHint } from '../../components/MobileHint';

const CALENDAR_NOTE =
  'Registros da chamada diária (dias letivos de segunda a sexta, premissa do protótipo). A frequência oficial do boletim é confirmada pelo(a) docente no editor.';
import { api, qk, type StudentAttendance } from '../../lib/api';
import { AbsenceStreakBadge, markUi } from '../../lib/attendance-ui';
import { formatLongDay, formatMonth, formatPercent } from '../../lib/format';
import { QueryError } from '../../components/Page';
import s from './AttendancePanel.module.css';

const WEEKDAYS = ['seg', 'ter', 'qua', 'qui', 'sex'];
const WEEKDAY_NAMES = ['segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira'];

type Day = StudentAttendance['days'][number];

/** Agrupa os dias letivos por mês e por semana (colunas de segunda a sexta). */
function monthsOf(days: Day[]) {
  const months = new Map<string, (Day | null)[][]>();
  for (const d of days) {
    const key = d.date.slice(0, 7);
    const weeks = months.get(key) ?? [];
    const col = weekdayOf(d.date) - 1;
    if (weeks.length === 0 || col === 0 || weeks.at(-1)!.slice(col).some(Boolean)) weeks.push(Array<Day | null>(5).fill(null));
    weeks.at(-1)![col] = d;
    months.set(key, weeks);
  }
  return [...months.entries()];
}

export function AttendancePanel({ studentId }: { studentId: string }) {
  const q = useQuery({ queryKey: qk.studentAttendance(studentId), queryFn: () => api.getStudentAttendance(studentId) });
  if (q.isPending) return <Skeleton height={320} radius={16} />;
  if (q.isError) return <QueryError error={q.error} onRetry={() => q.refetch()} />;
  return <AttendanceView a={q.data} />;
}

function AttendanceView({ a }: { a: StudentAttendance }) {
  const isMobile = useIsMobile();
  const months = useMemo(() => monthsOf(a.days), [a.days]);
  const current = Math.max(0, months.findIndex(([k]) => k === a.today.slice(0, 7)));
  const [index, setIndex] = useState(current);
  const track = useRef<HTMLDivElement>(null);
  // Abre no mês atual, sem animação.
  useLayoutEffect(() => {
    const el = track.current;
    if (isMobile && el) el.scrollLeft = current * el.clientWidth;
  }, [isMobile, current]);
  const go = (i: number) => {
    const el = track.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  };
  const onScroll = () => {
    const el = track.current;
    if (el) setIndex(Math.round(el.scrollLeft / el.clientWidth));
  };
  const pending = a.totals.schoolDays - a.totals.recordedDays;

  return (
    <div className={s.stack}>
      <div className={s.stats}>
        <Card tint="green">
          <Stat label="Presença nas chamadas" value={formatPercent(a.percent)} icon={<CalendarCheck size={18} aria-hidden />} hint={a.period.name} />
        </Card>
        <Card tint="blue">
          <Stat label="Dias registrados" value={a.totals.recordedDays} icon={<CalendarDays size={18} aria-hidden />} hint={`de ${a.totals.schoolDays} dias letivos até hoje`} />
        </Card>
        <Card tint="red">
          <Stat label="Faltas" value={a.totals.absent} icon={<markUi.ABSENT.icon size={18} aria-hidden />} />
        </Card>
        <Card tint="lime">
          <Stat label="Faltas justificadas" value={a.totals.justified} icon={<markUi.JUSTIFIED.icon size={18} aria-hidden />} />
        </Card>
      </div>

      {(a.absenceStreak > 0 || pending > 0) && (
        <div className={s.notes}>
          <AbsenceStreakBadge count={a.absenceStreak} />
          {pending > 0 && (
            <p className={s.muted}>
              <Info aria-hidden size={14} /> {pending} {pending === 1 ? 'dia letivo ainda sem chamada concluída' : 'dias letivos ainda sem chamada concluída'}.
            </p>
          )}
        </div>
      )}

      <Card>
        <div className={s.head}>
          <h2 className={s.title}>{isMobile ? 'Calendário de presença' : `Calendário de presença — ${a.period.name}`}</h2>
          <ul className={s.legend} aria-label="Legenda">
            {(['PRESENT', 'ABSENT', 'JUSTIFIED'] as const).map((m) => {
              const ui = markUi[m];
              return (
                <li key={m} className={s[`m-${m}`]}>
                  <ui.icon aria-hidden size={14} /> {isMobile ? ui.short : ui.label}
                </li>
              );
            })}
            <li className={s.mNone}>
              <span className={s.dash} aria-hidden /> Sem registro
            </li>
          </ul>
        </div>
        {isMobile && (
          <div className={s.carouselNav}>
            <IconButton label="Mês anterior" variant="secondary" size="sm" icon={<ChevronLeft size={18} />} isDisabled={index <= 0} onPress={() => go(index - 1)} />
            <span className={s.carouselMonth} aria-live="polite">
              {months[index] && formatMonth(`${months[index][0]}-01`)}
            </span>
            <IconButton label="Próximo mês" variant="secondary" size="sm" icon={<ChevronRight size={18} />} isDisabled={index >= months.length - 1} onPress={() => go(index + 1)} />
          </div>
        )}
        {/* Celular: carrossel com um mês por página (encaixe ao deslizar); desktop: meses lado a lado. */}
        <div
          ref={track}
          className={isMobile ? s.carousel : s.months}
          onScroll={isMobile ? onScroll : undefined}
          {...(isMobile ? { role: 'region', 'aria-label': 'Meses do período (deslize ou use as setas)', tabIndex: 0 } : {})}
        >
          {months.map(([key, weeks]) => (
            <table key={key} className={s.month}>
              <caption>{formatMonth(`${key}-01`)}</caption>
              <thead>
                <tr>
                  {WEEKDAYS.map((w, i) => (
                    <th key={w} scope="col" abbr={WEEKDAY_NAMES[i]}>
                      {w}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {weeks.map((week, wi) => (
                  <tr key={wi}>
                    {week.map((d, i) => (
                      <td key={d?.date ?? `${wi}-${i}`}>{d && <DayCell d={d} />}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </div>
        {isMobile && (
          <div className={s.dots} aria-hidden>
            {months.map(([key], i) => (
              <span key={key} className={i === index ? s.dotActive : s.dot} />
            ))}
          </div>
        )}
        <div className={s.footNote}>
          <MobileHint title="Sobre estes registros" desktop={<p className={s.muted}>{CALENDAR_NOTE}</p>}>
            <p>{CALENDAR_NOTE}</p>
          </MobileHint>
        </div>
      </Card>
    </div>
  );
}

function DayCell({ d }: { d: Day }) {
  const ui = d.mark ? markUi[d.mark] : null;
  const text = d.future ? 'dia letivo futuro' : ui ? `${ui.label}${d.reason ? ` (${justificationLabels[d.reason]})` : ''}` : 'sem registro';
  return (
    <span className={`${s.cell} ${d.future ? s.future : d.mark ? s[`m-${d.mark}`] : s.mNone}`} title={`${formatLongDay(d.date)}: ${text}`}>
      <span aria-hidden className={s.num}>
        {Number(d.date.slice(8))}
      </span>
      {ui ? <ui.icon aria-hidden size={12} /> : <span aria-hidden className={s.dash} />}
      <span className="sr-only">
        {formatLongDay(d.date)}: {text}
      </span>
    </span>
  );
}
