import type { ReactNode } from 'react';
import { FilePenLine } from 'lucide-react';
import { assessmentStatusLabels, type ReportCardDraft } from '@semear/contracts';
import { safeAttendance, safePeriodResult } from '../lib/grading';
import { cx } from '@semear/ui';
import type { SchoolContext } from '../lib/api';
import { formatDecimal, formatPercent } from '../lib/format';
import { InfoTip } from './InfoTip';
import s from './ReportCardView.module.css';

export interface ReportCardViewProps {
  draft: ReportCardDraft;
  context: SchoolContext;
  header: { institution: string; student: string; registration: string; className: string; period: string; schoolYear: string };
  /** Marca d'água de documento não oficial (rascunho/pré-visualização). */
  watermark?: string;
  footer?: ReactNode;
  /** Campo de edição do parecer (na tela); a impressão continua mostrando o texto. */
  opinionEditor?: ReactNode;
}

/** Representação de leitura do boletim, com hierarquia adequada para tela e impressão A4. */
export function ReportCardView({ draft, context, header, watermark, footer, opinionEditor }: ReportCardViewProps) {
  const { rule } = context;
  const frequency = formatPercent(safeAttendance(rule, draft.attendance.totalClasses, draft.attendance.absences)?.percent);
  return (
    <article className={cx(s.doc, watermark && s.unofficial)} aria-label={`Boletim de ${header.student}`} data-watermark={watermark}>
      {watermark && (
        <p className={s.watermarkNote} role="note">
          <FilePenLine aria-hidden size={16} />
          {watermark}
        </p>
      )}
      <header className={s.head}>
        <div className={s.brand}>
          <p className={s.inst}>{header.institution}</p>
          <h2 className={s.title}>Boletim — {header.period}</h2>
        </div>
        <dl className={s.ident}>
          <div><dt>Aluno(a)</dt><dd>{header.student}</dd></div>
          <div><dt>Matrícula</dt><dd>{header.registration}</dd></div>
          <div><dt>Turma</dt><dd>{header.className}</dd></div>
          <div><dt>Ano letivo</dt><dd>{header.schoolYear}</dd></div>
        </dl>
      </header>

      {draft.kind === 'FUNDAMENTAL' ? (
        <section aria-label="Componentes curriculares">
          <div className={s.tableWrap} role="region" aria-label="Resultados por componente curricular" tabIndex={0}>
            <table className={s.table}>
              <caption className="sr-only">Resultados por componente curricular</caption>
              <thead>
                <tr>
                  <th scope="col">Componente curricular</th>
                  <th scope="col">Avaliações</th>
                  <th scope="col" className={s.num}>Resultado</th>
                </tr>
              </thead>
              <tbody>
                {context.components
                  .filter((c) => draft.components[c.id])
                  .map((c) => {
                    const comp = draft.components[c.id]!;
                    const r = safePeriodResult(rule, comp.assessments);
                    return (
                      <tr key={c.id}>
                        <th scope="row">{c.name}</th>
                        <td className={s.assess}>
                          {comp.assessments
                            .filter((a) => a.kind === 'REGULAR' || a.status === 'GRADED')
                            .map((a) => (
                              <span key={a.id} data-pending={a.status === 'PENDING' || undefined}>
                                {a.label}<span className={s.sep}>:</span> <strong>{a.status === 'GRADED' ? formatDecimal(a.value.replace(',', '.')) : assessmentStatusLabels[a.status]}</strong>
                              </span>
                            ))}
                          {comp.opinion && <em className={s.compOpinion}>{comp.opinion}</em>}
                        </td>
                        <td className={cx(s.num, s.result)} data-label="Resultado">
                          {r.status === 'COMPLETE' ? <strong className={s.grade}>{formatDecimal(r.value)}</strong> : r.status === 'EXEMPT' ? 'Dispensado' : r.status === 'INVALID' ? <span className={s.pending}>Revisar</span> : <span className={s.pending}>Pendente</span>}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section aria-label="Campos de experiências" className={s.fields}>
          {context.experienceFields.map((f) => {
            const rec = draft.fields[f.id];
            const ind = context.indicators.find((i) => i.id === rec?.indicatorId);
            return (
              <div key={f.id} className={s.field}>
                <h3>{f.name}</h3>
                <p className={s.indicator}>{ind ? ind.label : <span className={s.pending}>Registro pendente</span>}</p>
                {rec?.observation && <p>{rec.observation}</p>}
              </div>
            );
          })}
          <p className={s.note}>Acompanhamento qualitativo e individual do desenvolvimento, sem notas, classificação ou comparação entre crianças.</p>
        </section>
      )}

      <section className={s.opinion} aria-label="Parecer pedagógico">
        <div className={cx(s.opinionText, !!opinionEditor && s.printOnly)}>
          <h3>Parecer pedagógico</h3>
          <p>{draft.generalOpinion || <span className={s.pending}>Parecer ainda não registrado.</span>}</p>
        </div>
        {opinionEditor && <div className="no-print">{opinionEditor}</div>}
        <p className={cx(s.meta, 'wide-only')}>Frequência no período (chamada diária): {frequency}</p>
        {draft.kind === 'FUNDAMENTAL' && <p className={cx(s.meta, 'wide-only')}>Regra avaliativa: {rule.label}</p>}
        <p className={cx(s.meta, s.metaShort, 'mobile-only')}>
          Frequência <strong>{frequency}</strong>
          {draft.kind === 'FUNDAMENTAL' && <InfoTip title="Regra avaliativa">{rule.label}</InfoTip>}
        </p>
      </section>
      {footer && <footer className={s.footer}>{footer}</footer>}
    </article>
  );
}
