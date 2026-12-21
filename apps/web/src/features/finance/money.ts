const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const shortMonth = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' });
const dayMonth = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
const at = (iso: string) => new Date(`${iso.length === 7 ? `${iso}-01` : iso}T12:00:00Z`);

export const money = (cents: number) => brl.format(cents / 100);
export const moneyCompact = (cents: number) => `R$ ${compact.format(cents / 100)}`;
export const formatMonth = (m: string) => monthName.format(at(m)).replace(/^./, (c) => c.toUpperCase());
export const formatShortMonth = (m: string) => shortMonth.format(at(m)).replace('.', '').replace(/^./, (c) => c.toUpperCase());
export const formatDate = (iso: string) => dayMonth.format(at(iso));

/** "1.234,56", "1234,5" ou "1234" em centavos; null se não for um valor. */
export function parseMoney(text: string): number | null {
  const clean = text.replace(/[R$\s.]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}
