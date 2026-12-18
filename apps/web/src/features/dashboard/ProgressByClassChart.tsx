import { Link } from 'react-router';
import { cx } from '@semear/ui';
import type { Dashboard } from '../../lib/api';
import { viewTransitions } from '../../lib/view-transitions';
import { STAGE_SHORT } from '../../components/ClassHeader';
import s from './Dashboard.module.css';

/** Etapas na ordem da escola; cada grupo abre com uma divisória de caderno na cor da etapa. */
const STAGES = Object.entries(STAGE_SHORT) as [keyof typeof STAGE_SHORT, string][];

/** Preenchimento por turma: nome, percentual e um lápis que avança sobre uma régua (0–100 %), agrupados por etapa. */
export default function ProgressByClass({ data }: { data: Dashboard['byClass'] }) {
  return (
    <div className={s.fill}>
      {STAGES.map(([kind, name]) => {
        const rows = data.filter((r) => r.stageKind === kind);
        return (
          rows.length > 0 && (
            <section key={kind} className={cx(s.fillGroup, s[`st-${kind}`])} aria-label={name}>
              <h3 className={s.fillStage}>{name}</h3>
              <ul>
                {rows.map((r) => (
                  <li key={r.classId}>
                    <Link to={`/turmas/${r.classId}`} className={s.fillRow} viewTransition={viewTransitions}>
                      <span className={s.fillName}>
                        {r.name}
                        <small>
                          {r.published} de {r.total} publicados
                        </small>
                      </span>
                      <span className={s.ruler} aria-hidden>
                        {r.filledPercent > 0 && <i className={s.pencil} style={{ width: `${r.filledPercent}%` }} />}
                      </span>
                      <strong className={s.fillPct}>
                        {r.filledPercent}%<span className="sr-only"> preenchido</span>
                      </strong>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )
        );
      })}
    </div>
  );
}
