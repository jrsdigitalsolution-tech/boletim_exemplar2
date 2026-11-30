const tz = 'America/Sao_Paulo';

const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: tz });
const dateTimeFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: tz });
const timeFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: tz });
const rtf = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });

export const formatDate = (iso: string) => dateFmt.format(new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso));

/* Datas civis (AAAA-MM-DD) do calendário letivo. */
const civil = (iso: string) => new Date(`${iso}T12:00:00Z`);
const longDayFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: tz });
const weekdayShortFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: tz });
const monthFmt = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: tz });
/** "sexta-feira, 27 de novembro" */
export const formatLongDay = (iso: string) => longDayFmt.format(civil(iso));
/** "sex" */
export const formatWeekdayShort = (iso: string) => weekdayShortFmt.format(civil(iso)).replace('.', '');
/** "novembro de 2026" */
export const formatMonth = (iso: string) => monthFmt.format(civil(iso));
const monthNameFmt = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: tz });
/** "novembro" */
export const formatMonthName = (iso: string) => monthNameFmt.format(civil(iso));
/** "27/11" */
export const formatDayMonth = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
export const formatDateTime = (iso: string) => dateTimeFmt.format(new Date(iso));
export const formatTime = (d: Date) => timeFmt.format(d);

export function formatRelative(iso: string, now = Date.now()) {
  const diff = (new Date(iso).getTime() - now) / 1000;
  const abs = Math.abs(diff);
  if (abs < 60) return 'agora';
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day');
  return formatDate(iso);
}

/** Exibe valores decimais oficiais (string "7.5") no formato brasileiro ("7,5"). */
export const formatDecimal = (v: string | null | undefined) => (v == null ? '—' : v.replace('.', ','));
export const formatPercent = (v: string | number | null | undefined) =>
  v == null ? '—' : `${String(typeof v === 'number' ? v : Number(v).toFixed(1)).replace('.', ',')}%`;

export const firstName = (name: string) => name.split(' ')[0] ?? name;
export const shortHash = (h: string) => `${h.slice(0, 8)}…${h.slice(-6)}`;
