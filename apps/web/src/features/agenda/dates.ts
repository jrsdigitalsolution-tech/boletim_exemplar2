/* Datas da agenda em AAAA-MM-DD, sempre ao meio-dia UTC para o fuso não trocar o dia. */
const at = (iso: string) => new Date(`${iso}T12:00:00Z`);
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', ...o });

export const addDays = (iso: string, n: number) => {
  const d = at(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const weekday = (iso: string) => at(iso).getUTCDay();
/** Semana de domingo a sábado, como no calendário escolar impresso. */
export const weekOf = (iso: string) => Array.from({ length: 7 }, (_, i) => addDays(iso, i - weekday(iso)));
export const monthOf = (iso: string) => iso.slice(0, 7);
export const addMonths = (month: string, n: number) => {
  const d = at(`${month}-01`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
};
/** Seis semanas que cobrem o mês inteiro. */
export const monthGrid = (month: string) => {
  const first = weekOf(`${month}-01`)[0]!;
  return Array.from({ length: 42 }, (_, i) => addDays(first, i));
};
/** Número da semana ISO (S-52). */
export const isoWeek = (iso: string) => {
  const d = at(iso);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const jan1 = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - jan1) / 86_400_000 + 1) / 7);
};

const monthYear = fmt({ month: 'long', year: 'numeric' });
const dayMonth = fmt({ day: 'numeric', month: 'short' });
const full = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
const shortWeekday = fmt({ weekday: 'short' });
const shortMonth = fmt({ month: 'short' });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const clean = (s: string) => s.replace('.', '');

export const formatMonthYear = (month: string) => cap(monthYear.format(at(`${month}-01`)));
export const formatDayMonth = (iso: string) => clean(dayMonth.format(at(iso)));
export const formatFull = (iso: string) => cap(full.format(at(iso)));
export const formatWeekday = (iso: string) => cap(clean(shortWeekday.format(at(iso))));
export const formatShortMonth = (iso: string) => clean(shortMonth.format(at(iso)));
export const weekdayHeaders = weekOf('2026-12-20').map(formatWeekday);
