import { toAssessmentInput, type AssessmentEntry } from '@semear/contracts';
import { computeAttendance, computePeriodResult, type AttendanceResult, type GradingRule, type PeriodResult } from '@semear/grading-engine';

export type SafePeriod = PeriodResult | { status: 'INVALID'; message: string };

/** Prévia de cálculo para a interface. O cálculo oficial é refeito no servidor na publicação. */
export function safePeriodResult(rule: GradingRule, entries: readonly AssessmentEntry[]): SafePeriod {
  try {
    return computePeriodResult(rule, entries.map(toAssessmentInput));
  } catch (e) {
    return { status: 'INVALID', message: e instanceof Error ? e.message : 'Valores inválidos' };
  }
}

export function safeAttendance(rule: GradingRule, totalClasses: number, absences: number): AttendanceResult | null {
  try {
    return computeAttendance(rule, totalClasses, absences);
  } catch {
    return null;
  }
}
