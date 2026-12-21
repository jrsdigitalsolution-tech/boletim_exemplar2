import { useFormContext, useWatch } from 'react-hook-form';
import { CalendarCheck } from 'lucide-react';
import type { ReportCardDraft } from '@semear/contracts';
import type { AttendanceTotals, SchoolContext } from '../../lib/api';
import { formatPercent } from '../../lib/format';
import { safeAttendance } from '../../lib/grading';
import s from './Editor.module.css';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Frequência do boletim: vem da chamada diária (o servidor a preenche e ignora o que o cliente enviar).
 * Aqui só é exibida; corrigir uma falta é corrigir a chamada do dia.
 */
export function RollAttendance({ ctx, totals }: { ctx: SchoolContext; totals: AttendanceTotals | null }) {
  const { control } = useFormContext<ReportCardDraft>();
  const att = useWatch({ control, name: 'attendance' });
  const pending = totals ? totals.schoolDays - totals.recordedDays : 0;
  return (
    <section className={s.attendance} aria-labelledby="frequencia-boletim">
      <h3 id="frequencia-boletim">Frequência no trimestre</h3>
      <p className={s.attPercent}>
        <strong>{formatPercent(safeAttendance(ctx.rule, att.totalClasses, att.absences)?.percent)}</strong>
      </p>
      <p className={s.suggestion}>
        <CalendarCheck aria-hidden size={18} />
        <span>
          <strong>Da chamada diária:</strong> {plural(att.absences, 'falta', 'faltas')}
          {totals && totals.justified > 0 && ` (${plural(totals.justified, 'justificada', 'justificadas')})`} em {plural(att.totalClasses, 'dia registrado', 'dias registrados')}.
          {pending > 0 && ` ${plural(pending, 'dia letivo', 'dias letivos')} ainda sem chamada concluída.`}
        </span>
      </p>
    </section>
  );
}
