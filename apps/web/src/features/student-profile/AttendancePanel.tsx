import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, CalendarDays, ChevronLeft, ChevronRight, Info, type LucideIcon } from 'lucide-react';
import { justificationLabels, weekdayOf } from '@semear/contracts';
import { Card, IconButton, Modal, Skeleton, StatusPill, cx, type Tone } from '@semear/ui';
import { useIsMobile } from '../../lib/hooks';

const CALENDAR_NOTE =
  'Registros da chamada diária (dias letivos de segunda a sexta, premissa do protótipo). A frequência oficial do boletim é confirmada pelo(a) docente no editor.';
import { api, qk, type StudentAttendance } from '../../lib/api';
import { AbsenceStreakBadge, markUi } from '../../lib/attendance-ui';
import { formatDateTime, formatLongDay, formatMonth, formatPercent } from '../../lib/format';
import { QueryError } from '../../components/Page';
import s from './AttendancePanel.module.css';

const WEEKDAYS = ['seg', 'ter', 'qua', 'qui', 'sex'];
const capitalize = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
const WEEKDAY_NAMES = ['segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira'];

type Day = StudentAttendance['days'][number];
/** Dia do trimestre, data de um dia útil fora dele (só o número, apagado) ou casa vazia. */
type Slot = Day | string | null;
/** Um mês útil (segunda a sexta) nunca passa de 5 semanas: todos os meses têm a mesma grade. */
const WEEKS = 5;

/** Monta o mês inteiro em semanas de segunda a sexta, marcando os dias registrados do trimestre. */
function monthsOf(days: Day[]) {
  const byDate = new Map(days.map((d) => [d.date, d]));
  return [...new Set(days.map((d) => d.date.slice(0, 7)))].map((key) => {
    const [y, m] = key.split('-').map(Number);
    const last = new Date(Date.UTC(y!, m!, 0)).getUTCDate();
    const weeks: Slot[][] = [];
    for (let day = 1; day <= last; day++) {
      const date = `${key}-${String(day).padStart(2, '0')}`;
      const col = weekdayOf(date) - 1;
      if (col < 0 || col > 4) continue;
      if (weeks.length === 0 || col === 0) weeks.push(Array<Slot>(5).fill(null));
      weeks.at(-1)![col] = byDate.get(date) ?? date;
    }
    while (weeks.length < WEEKS) weeks.push(Array<Slot>(5).fill(null));
    return [key, weeks] as const;
  });
}

/** `note` substitui o texto explicativo (ex.: linguagem para as famílias no portal). */
export function AttendancePanel({ studentId, note = CALENDAR_NOTE }: { studentId: string; note?: string }) {
  const q = useQuery({ queryKey: qk.studentAttendance(studentId), queryFn: () => api.getStudentAttendance(studentId) });
  if (q.isPending) return <Skeleton height={320} radius={8} />;
  if (q.isError) return <QueryError error={q.error} onRetry={() => q.refetch()} />;
  return <AttendanceView a={q.data} note={note} />;
}

function AttendanceView({ a, note }: { a: StudentAttendance; note: string }) {
  const isMobile = useIsMobile();
  const months = useMemo(() => monthsOf(a.days), [a.days]);
  const current = Math.max(0, months.findIndex(([k]) => k === a.today.slice(0, 7)));
  const [index, setIndex] = useState(current);
  const track = useRef<HTMLDivElement>(null);
  // Largura e mês à vista conhecidos: se a largura muda (fontes, rotação, transição de página), a posição
  // em pixels ficaria entre dois meses e cortaria colunas; o mês à vista é reposto inteiro.
  const geo = useRef({ width: 0, index: current });
  // Abre no mês atual, sem animação.
  useLayoutEffect(() => {
    const el = track.current;
    if (!isMobile || !el) return;
    geo.current = { width: el.clientWidth, index: current };
    el.scrollLeft = current * el.clientWidth;
    const ro = new ResizeObserver(() => {
      const g = geo.current;
      if (!el.clientWidth || el.clientWidth === g.width) return;
      g.width = el.clientWidth;
      el.scrollLeft = g.index * g.width;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [isMobile, current]);
  const go = (i: number) => {
    const el = track.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  };
  const onScroll = () => {
    const el = track.current;
    const g = geo.current;
    if (!el || el.clientWidth !== g.width) return; // redimensionando: vale o mês que estava à vista
    g.index = Math.round(el.scrollLeft / el.clientWidth);
    setIndex(g.index);
  };
  const pending = a.totals.schoolDays - a.totals.recordedDays;
  const [aboutOpen, setAboutOpen] = useState(false);
  /** Celular: dia tocado no calendário (leitura rápida em painel). */
  const [openDay, setOpenDay] = useState<Day | null>(null);

  return (
    <div className={s.stack}>
      {/* Resumo numa folha só: quatro casas do mesmo molde e altura; a cor fica só no selo do ícone. */}
      <dl className={s.stats}>
        <Tile label="Presença nas chamadas" value={formatPercent(a.percent)} hint={a.period.name} icon={CalendarCheck} tone="success" meter={a.percent == null ? undefined : Number(a.percent)} />
        {/* Celular: o calendário já mostra dias, faltas e justificadas (tocar num dia abre o resumo). */}
        {!isMobile && (
          <>
        <Tile label="Dias registrados" value={a.totals.recordedDays} hint={`de ${a.totals.schoolDays} dias letivos até hoje`} icon={CalendarDays} tone="info" />
        <Tile
          label="Faltas"
          value={a.totals.absent}
          hint={a.totals.absent === 0 ? 'Nenhuma falta no trimestre' : 'registradas na chamada'}
          icon={markUi.ABSENT.icon}
          tone={a.totals.absent === 0 ? 'neutral' : 'danger'}
        />
        <Tile
          label="Faltas justificadas"
          value={a.totals.justified}
          hint={a.totals.justified === 0 ? 'Nenhuma no trimestre' : 'com justificativa registrada'}
          icon={markUi.JUSTIFIED.icon}
          tone={a.totals.justified === 0 ? 'neutral' : 'info'}
        />
          </>
        )}
      </dl>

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

      <Card className={s.calCard}>
        <div className={s.head}>
          <div className={s.titleRow}>
            <h2 className={s.title}>{isMobile ? 'Calendário de presença' : `Calendário de presença — ${a.period.name}`}</h2>
            {isMobile && (
              <IconButton label="Sobre estes registros" icon={<Info aria-hidden size={20} />} aria-haspopup="dialog" onPress={() => setAboutOpen(true)} />
            )}
          </div>
          {/* Celular: sem legenda; cada dia se explica ao ser tocado. */}
          {!isMobile && (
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
          )}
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
                      <td key={`${wi}-${i}`}>
                        {typeof d === 'string' ? (
                          <span className={`${s.cell} ${s.off}`}>
                            <span aria-hidden className={s.num}>
                              {Number(d.slice(8))}
                            </span>
                            <span className="sr-only">{formatLongDay(d)}: fora do trimestre ou sem aula</span>
                          </span>
                        ) : (
                          d && <DayCell d={d} onOpen={isMobile ? setOpenDay : undefined} />
                        )}
                      </td>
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
        <Modal isOpen={!!openDay} onOpenChange={(o) => !o && setOpenDay(null)} title={openDay ? formatLongDay(openDay.date).split(', ')[1]! : ''} description={openDay && capitalize(formatLongDay(openDay.date).split(', ')[0]!)} size="sm">
          {openDay && <DayDetail d={openDay} />}
        </Modal>
        {isMobile ? (
          <Modal isOpen={aboutOpen} onOpenChange={setAboutOpen} title="Sobre estes registros" size="sm">
            <p className={s.about}>{note}</p>
          </Modal>
        ) : (
          <p className={`${s.muted} ${s.footNote}`}>{note}</p>
        )}
      </Card>
    </div>
  );
}

/** `meter`: casa de destaque (no celular, post-it com a régua da presença). */
function Tile({ label, value, hint, icon: Icon, tone, meter }: { label: string; value: ReactNode; hint: string; icon: LucideIcon; tone: Tone; meter?: number }) {
  return (
    <div className={cx(s.tile, s[`tile-${tone}`], meter != null && cx(s.hero, 'mix-1'))}>
      <dt>
        <span className={`${s.badge} ${s[`tone-${tone}`]}`} aria-hidden>
          <Icon size={16} />
        </span>
        {label}
      </dt>
      <dd>
        <strong>{value}</strong>
        <small>{hint}</small>
        {meter != null && (
          <span className={s.meter} aria-hidden>
            <i style={{ width: `${Math.min(100, Math.max(0, meter))}%` }} />
          </span>
        )}
      </dd>
    </div>
  );
}

function DayCell({ d, onOpen }: { d: Day; onOpen?: (d: Day) => void }) {
  const ui = d.mark ? markUi[d.mark] : null;
  const text = d.future ? 'dia letivo futuro' : ui ? `${ui.label}${d.reason ? ` (${justificationLabels[d.reason]})` : ''}` : 'sem registro';
  const className = cx(s.cell, d.future ? s.future : d.mark ? s[`m-${d.mark}`] : s.mNone, onOpen && !d.future && s.cellBtn);
  const content = (
    <>
      <span aria-hidden className={s.num}>
        {Number(d.date.slice(8))}
      </span>
      {ui ? <ui.icon aria-hidden size={12} /> : <span aria-hidden className={s.dash} />}
      <span className="sr-only">
        {formatLongDay(d.date)}: {text}
      </span>
    </>
  );
  // Celular: o dia vira botão e abre a leitura rápida (dia futuro não tem o que mostrar).
  if (onOpen && !d.future)
    return (
      <button type="button" className={className} aria-haspopup="dialog" onClick={() => onOpen(d)}>
        {content}
      </button>
    );
  return (
    <span className={className} title={`${formatLongDay(d.date)}: ${text}`}>
      {content}
    </span>
  );
}

/** Leitura rápida de um dia: situação por extenso, hora do registro e o motivo, se justificada. */
function DayDetail({ d }: { d: Day }) {
  const ui = d.mark ? markUi[d.mark] : null;
  const time = (iso: string) => formatDateTime(iso).split(', ').at(-1); // só hora e minuto
  return (
    <div className={s.dayDetail}>
      {ui ? (
        <StatusPill tone={ui.tone} icon={ui.icon}>
          {ui.label}
        </StatusPill>
      ) : (
        <p className={s.about}>Sem registro: a chamada deste dia ainda não foi concluída.</p>
      )}
      {ui && (
        <dl>
          {d.recordedAt && (
            <div>
              <dt>Registrado às</dt>
              <dd>{time(d.recordedAt)}</dd>
            </div>
          )}
          {d.correctedAt && (
            <div>
              <dt>Corrigido às</dt>
              <dd>{time(d.correctedAt)}</dd>
            </div>
          )}
          {d.reason && (
            <div>
              <dt>Motivo</dt>
              <dd>{justificationLabels[d.reason]}</dd>
            </div>
          )}
        </dl>
      )}
    </div>
  );
}
