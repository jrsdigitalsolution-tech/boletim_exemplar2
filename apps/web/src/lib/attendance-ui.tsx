import { AlertTriangle, Check, CheckCircle2, CircleDashed, FileCheck2, PenLine, X, type LucideIcon } from 'lucide-react';
import { ABSENCE_STREAK_ALERT, attendanceMarkLabels, type AttendanceMark, type AttendanceSheetStatus } from '@semear/contracts';
import { StatusPill, type Tone } from '@semear/ui';

/** Presença em verde, falta em vermelho (decisão do proprietário), justificada em azul — sempre com ícone e texto. */
export const markUi: Record<AttendanceMark, { tone: Tone; icon: LucideIcon; label: string; short: string }> = {
  PRESENT: { tone: 'success', icon: Check, label: attendanceMarkLabels.PRESENT, short: 'Presente' },
  ABSENT: { tone: 'danger', icon: X, label: attendanceMarkLabels.ABSENT, short: 'Falta' },
  JUSTIFIED: { tone: 'info', icon: FileCheck2, label: attendanceMarkLabels.JUSTIFIED, short: 'Justificada' },
};

export const sheetStatusUi: Record<AttendanceSheetStatus, { tone: Tone; icon: LucideIcon; label: string }> = {
  NOT_STARTED: { tone: 'neutral', icon: CircleDashed, label: 'Pendente' },
  IN_PROGRESS: { tone: 'danger', icon: PenLine, label: 'Em andamento' },
  COMPLETED: { tone: 'success', icon: CheckCircle2, label: 'Concluída' },
};

/** Alerta apenas informativo: não gera nenhuma ação ou decisão automática. */
export function AbsenceStreakBadge({ count }: { count: number }) {
  if (count < ABSENCE_STREAK_ALERT) return null;
  return (
    <StatusPill tone="danger" icon={AlertTriangle}>
      {count} faltas seguidas
    </StatusPill>
  );
}
