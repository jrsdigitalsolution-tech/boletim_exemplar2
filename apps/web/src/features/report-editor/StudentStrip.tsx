import { useEffect, useRef } from 'react';
import { Avatar, cx } from '@semear/ui';
import type { StudentRow } from '../../lib/api';
import { firstName } from '../../lib/format';
import { stateUi } from '../../lib/report-card-ui';
import s from './StudentStrip.module.css';

/**
 * Celular: faixa horizontal de alunos (avatar + situação do boletim), com o atual centralizado.
 * Complementa o gesto de deslizar entre alunos.
 */
export function StudentStrip({ rows, currentId, onSelect }: { rows: StudentRow[]; currentId: string; onSelect: (id: string, direction: number) => void }) {
  const list = useRef<HTMLOListElement>(null);
  const index = rows.findIndex((r) => r.student.id === currentId);

  useEffect(() => {
    const el = list.current;
    const item = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!el || !item) return;
    el.scrollTo({ left: item.offsetLeft - (el.clientWidth - item.offsetWidth) / 2, behavior: 'smooth' });
  }, [currentId]);

  return (
    <nav aria-label="Alunos da turma" className={s.nav}>
      <p className={s.head}>
        <span>Alunos</span>
        <span>
          {index + 1} de {rows.length} · deslize para trocar
        </span>
      </p>
      <ol ref={list} className={cx('h-scroll', s.strip)}>
        {rows.map((r, i) => {
          const ui = stateUi[r.reportCard.state];
          const current = r.student.id === currentId;
          return (
            <li key={r.student.id}>
              <button
                type="button"
                className={cx(s.item, current && s.current)}
                aria-current={current ? 'page' : undefined}
                onClick={() => !current && onSelect(r.student.id, i > index ? 1 : -1)}
              >
                <span className={s.avatar} aria-hidden>
                  <Avatar name={r.student.name} seed={r.student.id} size={44} />
                  <span className={cx(s.badge, s[`tone-${ui.tone}`])}>
                    <ui.icon size={10} strokeWidth={2.6} />
                  </span>
                </span>
                {/* Nome acessível = texto visível + complemento ("Ana Melo Gomes — Em elaboração"), WCAG 2.5.3. */}
                <span className={s.name}>{firstName(r.student.name)}</span>
                <span className="sr-only">
                  {' '}
                  {r.student.name.split(' ').slice(1).join(' ')} — {ui.label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
