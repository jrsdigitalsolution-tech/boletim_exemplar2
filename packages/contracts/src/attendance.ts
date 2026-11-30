import '@semear/grading-engine/zod-config';
import { z } from 'zod';

/* ---------- Chamada diária (uma por turma por dia letivo) ---------- */

export const attendanceMarks = ['PRESENT', 'ABSENT', 'JUSTIFIED'] as const;
export type AttendanceMark = (typeof attendanceMarks)[number];

/** Justificativas por categoria fixa: sem texto livre, para não registrar diagnósticos ou dados de saúde de crianças. */
export const justificationReasons = ['CERTIFICATE', 'INFORMED'] as const;
export type JustificationReason = (typeof justificationReasons)[number];

export const attendanceMarkLabels: Record<AttendanceMark, string> = { PRESENT: 'Presente', ABSENT: 'Falta', JUSTIFIED: 'Falta justificada' };
export const justificationLabels: Record<JustificationReason, string> = { CERTIFICATE: 'Atestado apresentado', INFORMED: 'Outro motivo informado' };

/** Limite FICTÍCIO do alerta informativo de faltas seguidas (a validar com a instituição). Não gera nenhuma decisão automática. */
export const ABSENCE_STREAK_ALERT = 3;

export const attendanceEntrySchema = z.discriminatedUnion('mark', [
  z.object({ mark: z.literal('PRESENT') }),
  z.object({ mark: z.literal('ABSENT') }),
  // No rascunho o motivo pode faltar; a conclusão exige o motivo (ver attendanceIssues).
  z.object({ mark: z.literal('JUSTIFIED'), reason: z.enum(justificationReasons).nullable() }),
]);
export type AttendanceEntry = z.infer<typeof attendanceEntrySchema>;
export const attendanceEntriesSchema = z.record(z.string(), attendanceEntrySchema.nullable());
export type AttendanceEntries = Record<string, AttendanceEntry | null>;

export type AttendanceSheetStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
export const attendanceStatusLabels: Record<AttendanceSheetStatus, string> = {
  NOT_STARTED: 'Chamada pendente',
  IN_PROGRESS: 'Chamada em andamento',
  COMPLETED: 'Chamada concluída',
};

export interface AttendanceSheet {
  id: string;
  classId: string;
  /** Data civil no fuso da instituição (AAAA-MM-DD). */
  date: string;
  periodId: string;
  status: AttendanceSheetStatus;
  entries: AttendanceEntries;
  rowVersion: number;
  updatedAt: string | null;
  updatedByName: string | null;
  completedAt: string | null;
  completedByName: string | null;
}

/** Alunos sem marcação e faltas justificadas sem motivo (impedem a conclusão). */
export function attendanceIssues(entries: AttendanceEntries, studentIds: readonly string[]) {
  const unmarked: string[] = [];
  const missingReason: string[] = [];
  for (const id of studentIds) {
    const e = entries[id];
    if (!e) unmarked.push(id);
    else if (e.mark === 'JUSTIFIED' && !e.reason) missingReason.push(id);
  }
  return { unmarked, missingReason, complete: unmarked.length === 0 && missingReason.length === 0 };
}

export function summarizeMarks(marks: Iterable<AttendanceMark | null | undefined>) {
  let present = 0;
  let absent = 0;
  let justified = 0;
  for (const m of marks) {
    if (m === 'PRESENT') present++;
    else if (m === 'ABSENT') absent++;
    else if (m === 'JUSTIFIED') justified++;
  }
  return { recorded: present + absent + justified, present, absent, justified, absences: absent + justified };
}

/**
 * Faltas consecutivas mais recentes (justificadas ou não), em ordem cronológica.
 * Dias sem registro são ignorados; uma presença encerra a sequência.
 */
export function absenceStreak(marksChronological: readonly (AttendanceMark | null | undefined)[]): number {
  let n = 0;
  for (let i = marksChronological.length - 1; i >= 0; i--) {
    const m = marksChronological[i];
    if (!m) continue;
    if (m === 'PRESENT') break;
    n++;
  }
  return n;
}

/* ---------- Datas civis (AAAA-MM-DD, sem fuso) ---------- */

const DAY_MS = 86_400_000;
const toUtc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
export const isIsoDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(toUtc(v)) && new Date(toUtc(v)).toISOString().startsWith(v);
export const addDays = (iso: string, n: number) => new Date(toUtc(iso) + n * DAY_MS).toISOString().slice(0, 10);
export const weekdayOf = (iso: string) => new Date(toUtc(iso)).getUTCDay();

/**
 * Premissa do protótipo: dia letivo = segunda a sexta. O calendário oficial (feriados, recessos,
 * sábados letivos) é definido pela instituição e será configurável na Fase 3.
 */
export const isSchoolDay = (iso: string) => {
  const d = weekdayOf(iso);
  return d >= 1 && d <= 5;
};

export function schoolDaysBetween(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) if (isSchoolDay(d)) out.push(d);
  return out;
}
