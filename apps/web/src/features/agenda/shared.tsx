import { agendaKindLabels, type AgendaEvent, type AssessmentPeriod } from '@semear/contracts';
import { cx } from '@semear/ui';
import { addDays, formatFull, formatShortMonth } from './dates';
import s from './Agenda.module.css';

export const offDays = new Set(['feriado', 'recesso']);
export const when = (e: AgendaEvent) => (e.allDay ? 'Dia todo' : e.end ? `${e.start} às ${e.end}` : e.start);

/** Dias letivos de segunda a sexta entre o início do 1º e o fim do último trimestre, sem feriados e recessos. */
export function schoolYearProgress(events: AgendaEvent[], today: string, periods: Pick<AssessmentPeriod, 'startsOn' | 'endsOn'>[]) {
  const start = periods[0]!.startsOn;
  const end = periods.at(-1)!.endsOn;
  const off = new Set(events.filter((e) => offDays.has(e.kind)).map((e) => e.date));
  let total = 0;
  let done = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const wd = new Date(`${d}T12:00:00Z`).getUTCDay();
    if (wd === 0 || wd === 6 || off.has(d)) continue;
    total++;
    if (d <= today) done++;
  }
  const weeks = Math.ceil((Date.parse(end) - Date.parse(start)) / (7 * 86_400_000));
  const weeksDone = Math.min(weeks, Math.max(0, Math.ceil((Date.parse(today) - Date.parse(start)) / (7 * 86_400_000))));
  const pct = (a: number, b: number) => (b === 0 ? 0 : Math.round((a / b) * 100));
  return { start, done, total, weeksDone, weeks, pct };
}

export function EventRow({ e, onOpen, conflict, hideDate }: { e: AgendaEvent; onOpen: (e: AgendaEvent) => void; conflict: boolean; hideDate?: boolean }) {
  const body = (
    <>
      {!hideDate && (
        <span className={s.dateBlock} aria-hidden>
          <strong>{Number(e.date.slice(8))}</strong>
          <small>{formatShortMonth(e.date)}</small>
        </span>
      )}
      <span className={s.rowText}>
        <strong>
          {e.allDay ? '' : `${e.start} · `}
          {e.title}
        </strong>
        <small>
          {hideDate ? when(e) : `${formatFull(e.date)} · ${when(e)}`}
          {e.notes && ` · ${e.notes}`}
        </small>
      </span>
      <span className={s.tags}>
        {conflict && <span className={cx(s.tag, s.tagWarn)}>Conflito de horário</span>}
        <span className={cx(s.tag, e.scope === 'escola' && s.tagSchool)}>{e.scope === 'escola' ? 'Escola' : agendaKindLabels[e.kind]}</span>
      </span>
    </>
  );
  return (
    <li className={cx(s.row, e.scope === 'escola' ? s.rowSchool : s.rowMine)}>
      {e.editable ? (
        <button type="button" className={s.rowButton} onClick={() => onOpen(e)}>
          <span className="sr-only">Editar: </span>
          {body}
        </button>
      ) : (
        <div className={s.rowButton}>{body}</div>
      )}
    </li>
  );
}

