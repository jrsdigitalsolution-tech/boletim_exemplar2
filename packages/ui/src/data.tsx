import type { HTMLAttributes, ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { cx } from './cx';
import s from './data.module.css';

export type CardTint = 'green' | 'blue' | 'lime' | 'warm' | 'red';

/** Card com fundo opcional tingido nas cores da marca (texto escuro mantém contraste AA). */
export function Card({ className, padded = true, tint, ...p }: HTMLAttributes<HTMLElement> & { padded?: boolean; tint?: CardTint }) {
  return <section {...p} className={cx(s.card, padded && s.padded, tint && s[`tint-${tint}`], className)} />;
}

const avatarTones = ['#dcede2', '#e5eef7', '#fbf0d9', '#f6e3da', '#ece6f5', '#e3f1e8'];

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter((p) => /^\p{L}/u.test(p));
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '')).toUpperCase();
}

/**
 * Avatar com iniciais. Fotos de alunos só serão exibidas na Fase 2, servidas por URL
 * autorizada e de curta duração; o protótipo não utiliza imagens de pessoas.
 * Decorativo: as iniciais são desenhadas por CSS (atributo), então não entram no texto de
 * botões e links que o contêm — o nome acessível vem do nome completo ao lado (WCAG 2.5.3).
 */
export function Avatar({ name, seed, size = 40 }: { name: string; seed: string; size?: number }) {
  const hash = [...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  return (
    <span
      className={s.avatar}
      data-initials={initials(name)}
      style={{ width: size, height: size, fontSize: size * 0.38, background: avatarTones[hash % avatarTones.length] }}
      aria-hidden
    />
  );
}

export type SortDirection = 'ascending' | 'descending';

export interface Column<T, K extends string = string> {
  key: K;
  header: string;
  render: (row: T) => ReactNode;
  sortable?: boolean;
  align?: 'start' | 'end';
  hideBelow?: 'md' | 'lg';
}

/** Tabela semântica com cabeçalhos ordenáveis (aria-sort) e legenda acessível. */
export function DataTable<T, K extends string>({
  caption,
  columns,
  rows,
  rowKey,
  sort,
  onSortChange,
  hideCaption = true,
}: {
  caption: string;
  columns: readonly Column<T, K>[];
  rows: readonly T[];
  rowKey: (r: T) => string;
  sort?: { key: K; direction: SortDirection };
  onSortChange?: (s: { key: K; direction: SortDirection }) => void;
  hideCaption?: boolean;
}) {
  return (
    <div className={s.tableWrap} role="region" aria-label={caption} tabIndex={0}>
      <table className={s.table}>
        <caption className={hideCaption ? 'sr-only' : s.caption}>{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => {
              const active = sort?.key === c.key;
              return (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={c.sortable ? (active ? sort!.direction : 'none') : undefined}
                  className={cx(c.align === 'end' && s.end, c.hideBelow && s[`hide-${c.hideBelow}`])}
                >
                  {c.sortable && onSortChange ? (
                    <button
                      type="button"
                      className={s.sortButton}
                      onClick={() =>
                        onSortChange({ key: c.key, direction: active && sort!.direction === 'ascending' ? 'descending' : 'ascending' })
                      }
                    >
                      {c.header}
                      {active ? (
                        sort!.direction === 'ascending' ? <ArrowUp size={14} aria-hidden /> : <ArrowDown size={14} aria-hidden />
                      ) : (
                        <ArrowUpDown size={14} aria-hidden />
                      )}
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)}>
              {columns.map((c) => (
                <td key={c.key} className={cx(c.align === 'end' && s.end, c.hideBelow && s[`hide-${c.hideBelow}`])}>
                  {c.render(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Stat({ label, value, hint, icon }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode }) {
  return (
    <div className={s.stat}>
      <div className={s.statHead}>
        {icon && <span className={s.statIcon}>{icon}</span>}
        <span className={s.statLabel}>{label}</span>
      </div>
      <span className={s.statValue}>{value}</span>
      {hint && <span className={s.statHint}>{hint}</span>}
    </div>
  );
}
