import { CalendarCheck, CheckCircle2 } from 'lucide-react';
import { Button } from '@semear/ui';
import type { AttendanceTotals } from '../../lib/api';
import s from './Editor.module.css';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Totais da chamada diária como SUGESTÃO para a frequência do boletim.
 * Nada é alterado sem a confirmação de quem edita ("Usar estes valores").
 */
export function AttendanceSuggestion({ totals, mode, applied, onApply }: { totals: AttendanceTotals; mode: 'apply' | 'reference'; applied?: boolean; onApply?: () => void }) {
  const pending = totals.schoolDays - totals.recordedDays;
  return (
    <div className={s.suggestion} role="note">
      <CalendarCheck aria-hidden size={18} />
      <p>
        <strong>Chamada diária:</strong> {plural(totals.absences, 'falta', 'faltas')}
        {totals.justified > 0 && ` (${plural(totals.justified, 'justificada', 'justificadas')})`} em {plural(totals.recordedDays, 'dia registrado', 'dias registrados')}.
        {pending > 0 && ` ${plural(pending, 'dia letivo', 'dias letivos')} ainda sem chamada concluída.`}
        {mode === 'reference' && ' Referência apenas: a conversão em faltas por componente depende da grade de aulas (regra a validar com a instituição).'}
      </p>
      {mode === 'apply' &&
        (applied ? (
          <span className={s.applied}>
            <CheckCircle2 aria-hidden size={16} /> Valores da chamada aplicados
          </span>
        ) : (
          onApply && (
            <Button size="sm" variant="secondary" onPress={onApply}>
              Usar estes valores
            </Button>
          )
        ))}
    </div>
  );
}
