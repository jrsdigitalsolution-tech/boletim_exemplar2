import { ArrowDown, Check, CheckCircle2, Clock3, PencilLine, type LucideIcon } from 'lucide-react';
import { StatusPill, cx, type Tone } from '@semear/ui';
import type { AnnualReport } from '../lib/api';
import { formatDate, formatDayMonth, formatDecimal, formatPercent } from '../lib/format';
import { InfoTip } from './InfoTip';
import s from './AnnualReportView.module.css';

/** Situação da matéria: a cor dá ênfase (selo e área da média), o texto sempre diz a situação. */
const outcomeUi: Record<AnnualReport['components'][number]['outcome'], { label: string; tone: Tone; icon?: LucideIcon }> = {
  MET: { label: 'Média atingida', tone: 'success', icon: CheckCircle2 },
  NOT_MET: { label: 'Abaixo da média', tone: 'danger', icon: ArrowDown },
  NO_CRITERION: { label: 'Sem critério', tone: 'neutral' },
  INCOMPLETE: { label: 'Em andamento', tone: 'info', icon: Clock3 },
};

/** Nível do indicador da Educação Infantil (para a cor do selo; o texto é sempre exibido). */
const indicatorLevel = (label: string | null) => (label === 'Consolidando' ? 3 : label === 'Em evolução' ? 2 : label ? 1 : 0);
const shortPeriod = (name: string) => name.replace(' trimestre', ' tri.');

export interface AnnualReportViewProps {
  report: AnnualReport;
  institution: string;
  /** Família vê só o publicado e linguagem simples; a equipe vê rascunhos marcados. */
  audience: 'staff' | 'family';
}

/** Boletim do ano: os 3 trimestres lado a lado. Tabela no computador, cartões no celular (mesma marcação). */
export function AnnualReportView({ report, institution, audience }: AnnualReportViewProps) {
  const passing = report.passingGrade ? Number(report.passingGrade) : null;
  const note = (
    <>
      Cada trimestre vale até 10 pontos (soma das atividades).
      {passing !== null && <> Média de referência: {formatDecimal(report.passingGrade)}. Valores abaixo dela aparecem em vermelho com uma seta.</>}
      {audience === 'staff' && <> Regra: {report.ruleLabel}.</>}
      {' '}A média anual é parcial até o fim do 3º trimestre.
    </>
  );
  const below = (v: string | null) => passing !== null && v !== null && Number(v) < passing;
  const visible = report.periods.map((p) => p.visibility !== 'HIDDEN');

  const cell = (v: string | null, i: number) => {
    const p = report.periods[i]!;
    if (!visible[i]) return <span className={s.empty}>—<span className="sr-only">: ainda não publicado</span></span>;
    if (v === null) return <span className={s.empty}>—<span className="sr-only">: sem nota</span></span>;
    return (
      <span className={cx(s.value, below(v) && s.low, p.visibility === 'DRAFT' && s.draft)}>
        {formatDecimal(v)}
        {below(v) && <ArrowDown aria-hidden size={12} strokeWidth={2.6} />}
        {below(v) && <span className="sr-only"> (abaixo da média)</span>}
        {p.visibility === 'DRAFT' && <span className="sr-only"> (em elaboração)</span>}
      </span>
    );
  };

  return (
    <article className={s.doc} aria-label={`Boletim anual de ${report.student.name}`}>
      <header className={s.head}>
        <div className={s.brand}>
          <p className={s.inst}>{institution}</p>
          <h2 className={s.title}>Boletim escolar {report.schoolYear}</h2>
        </div>
        <dl className={s.ident}>
          <div className={s.identName}><dt className="sr-only">Aluno(a)</dt><dd>{report.student.name}</dd></div>
          <div><dt>Turma</dt><dd>{report.className}</dd></div>
          <div><dt>Turno</dt><dd>{report.shift}</dd></div>
          <div><dt>Matrícula</dt><dd>{report.student.registration}</dd></div>
        </dl>
      </header>

      {/* Linha do tempo: texto curto visível (cabe no celular) e frase completa para leitores de tela. */}
      <ol className={s.periods} aria-label="Situação dos trimestres">
        {report.periods.map((p) => {
          const [short, full] =
            p.visibility === 'PUBLISHED'
              ? [p.publishedAt ? formatDayMonth(p.publishedAt) : 'Publicado', p.publishedAt ? `publicado em ${formatDate(p.publishedAt)}` : 'publicado']
              : p.visibility === 'DRAFT'
                ? ['Em edição', 'em elaboração']
                : p.status === 'UPCOMING'
                  ? ['Em breve', 'ainda não começou']
                  : ['Aguardando', 'aguardando publicação'];
          return (
            <li key={p.id} className={s[`period-${p.visibility}`]}>
              <span className={s.step} aria-hidden>
                {p.visibility === 'PUBLISHED' ? <Check size={14} strokeWidth={3} /> : p.visibility === 'DRAFT' ? <PencilLine size={13} /> : <Clock3 size={13} />}
              </span>
              <strong aria-hidden>{shortPeriod(p.name)}</strong>
              <small aria-hidden>{short}</small>
              <span className="sr-only">{`${p.name}: ${full}`}</span>
            </li>
          );
        })}
      </ol>

      {report.stageKind === 'INFANTIL' ? (
        <section aria-label="Campos de experiências">
          <div className={s.wrap}>
            <table className={cx(s.table, s.infantil)}>
              <caption className="sr-only">Desenvolvimento por campo de experiência em cada trimestre</caption>
              <thead>
                <tr>
                  <th scope="col">Campo de experiência</th>
                  {report.periods.map((p) => (
                    <th key={p.id} scope="col">{p.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.fields.map((f) => (
                  <tr key={f.id}>
                    <th scope="row">{f.name}</th>
                    {f.indicators.map((ind, i) => (
                      <td key={report.periods[i]!.id} data-label={shortPeriod(report.periods[i]!.name)}>
                        {ind ? (
                          <span className={cx(s.indicator, s[`level-${indicatorLevel(ind)}`], report.periods[i]!.visibility === 'DRAFT' && s.draft)}>{ind}</span>
                        ) : (
                          <span className={s.empty}>—<span className="sr-only">: {visible[i] ? 'sem registro' : 'ainda não publicado'}</span></span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={s.note}>Acompanhamento qualitativo do desenvolvimento, sem notas, classificação ou comparação entre crianças.</p>
        </section>
      ) : (
        <section aria-label="Componentes curriculares">
          <div className={s.wrap}>
            <table className={s.table}>
              <caption className="sr-only">Pontos por trimestre, média anual e situação por componente curricular</caption>
              <thead>
                <tr>
                  <th scope="col">Componente</th>
                  {report.periods.map((p) => (
                    <th key={p.id} scope="col" className={s.num}>
                      <span aria-hidden>{shortPeriod(p.name)}</span>
                      <span className="sr-only">{p.name}</span>
                    </th>
                  ))}
                  <th scope="col" className={s.num}>Média</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                {report.components.map((c) => {
                  const ui = outcomeUi[c.outcome];
                  return (
                    <tr key={c.id} className={s[`tone-${ui.tone}`]}>
                      <th scope="row">{c.name}</th>
                      {c.values.map((v, i) => (
                        <td key={report.periods[i]!.id} className={cx(s.num, s.periodCell)} data-label={shortPeriod(report.periods[i]!.name)}>
                          {cell(v, i)}
                        </td>
                      ))}
                      <td className={cx(s.num, s.mean)} data-label={c.outcome === 'INCOMPLETE' ? 'Média parcial' : 'Média anual'}>
                        <strong className={cx(below(c.mean) && s.low)}>{formatDecimal(c.mean)}</strong>
                      </td>
                      <td className={s.outcome}>
                        <StatusPill tone={ui.tone} icon={ui.icon}>
                          {ui.label}
                        </StatusPill>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className={cx(s.note, 'wide-only')}>
            {note}
          </p>
        </section>
      )}

      {report.opinions.some(Boolean) && (
        <section className={s.opinions} aria-label="Pareceres pedagógicos">
          <h3>Pareceres pedagógicos</h3>
          {report.opinions.map((o, i) =>
            o ? (
              <details key={report.periods[i]!.id} className={s.opinion} open={i === report.opinions.findLastIndex(Boolean)}>
                <summary>
                  {report.periods[i]!.name}
                  {report.periods[i]!.visibility === 'DRAFT' && <small> · em elaboração</small>}
                </summary>
                <p>{o}</p>
              </details>
            ) : null,
          )}
        </section>
      )}

      <footer className={s.footer}>
        <p className="wide-only">
          Frequência no ano: <strong>{formatPercent(report.attendance.percent)}</strong> · {report.attendance.absences}{' '}
          {report.attendance.absences === 1 ? 'falta' : 'faltas'} em {report.attendance.totalClasses} dias letivos registrados
          {audience === 'family' ? ' (trimestres publicados)' : ''}
        </p>
        <p className="mobile-only">
          Frequência <strong>{formatPercent(report.attendance.percent)}</strong>
          <InfoTip title="Como ler o boletim do ano">
            {note} {report.attendance.absences} {report.attendance.absences === 1 ? 'falta' : 'faltas'} em {report.attendance.totalClasses} dias letivos registrados.
          </InfoTip>
        </p>
        <p className={s.proto}>Dados fictícios — protótipo sem validade oficial.</p>
      </footer>
    </article>
  );
}
