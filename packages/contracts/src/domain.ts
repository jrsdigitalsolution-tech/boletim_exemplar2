import '@semear/grading-engine/zod-config';
import { z } from 'zod';
import { assessmentResultSchema, decimalString, type AssessmentInput, type GradingRule } from '@semear/grading-engine';
import type { Json } from './canonical-json';
import type { ReportCardState } from './report-card-machine';

export type StageKind = 'INFANTIL' | 'FUNDAMENTAL_INICIAIS' | 'FUNDAMENTAL_FINAIS';
export type Shift = 'Manhã' | 'Tarde' | 'Integral';
export type IllustrationKey = 'blocks' | 'sprout' | 'pencil' | 'book' | 'globe' | 'backpack' | 'star';

export interface Institution { id: string; name: string; shortName: string }
export interface SchoolYear { id: string; year: number; label: string }
export interface Stage { id: string; kind: StageKind; name: string; order: number }
export interface AssessmentPeriod {
  id: string;
  schoolYearId: string;
  name: string;
  order: number;
  startsOn: string;
  endsOn: string;
  status: 'CLOSED' | 'CURRENT' | 'UPCOMING';
}
export interface Teacher { id: string; name: string }
export interface ClassGroup {
  id: string;
  schoolYearId: string;
  stageId: string;
  name: string;
  shift: Shift;
  teacherIds: string[];
  illustration: IllustrationKey;
}
export interface Student { id: string; classId: string; name: string; registration: string; birthDate: string }
export interface Guardian { id: string; name: string; relationship: string }
export interface CurriculumComponent { id: string; name: string; stageKinds: StageKind[] }
export interface ExperienceField { id: string; code: string; name: string; description: string }
export interface QualitativeIndicator { id: string; label: string; description: string }

export interface ReportCardSummary {
  id: string;
  studentId: string;
  classId: string;
  periodId: string;
  state: ReportCardState;
  updatedAt: string;
  updatedByName: string;
  rowVersion: number;
  pendingCount: number;
}

export interface ChangeLogEntry { id: string; at: string; byName: string; summary: string }
export interface Activity { id: string; at: string; actorName: string; text: string; href?: string }

export interface PublishedVersion {
  id: string;
  reportCardId: string;
  studentId: string;
  periodId: string;
  versionNumber: number;
  publishedAt: string;
  publishedByName: string;
  approvedByName: string;
  ruleLabel: string;
  sha256: string;
  supersedesVersionId: string | null;
  current: boolean;
  snapshot: Json;
}

/* ---------- Formulários de boletim (validação compartilhada front/back) ---------- */

export const OPINION_MAX = 2000;
export const OBSERVATION_MAX = 1200;

export const assessmentStatusLabels = {
  PENDING: 'Pendente',
  GRADED: 'Lançada',
  ABSENT: 'Ausente',
  EXEMPT: 'Dispensada',
} as const;

/** Frequência do período: o servidor a preenche com os totais da chamada diária (não é digitada no boletim). */
const attendance = z
  .object({
    totalClasses: z.number({ error: 'Informe as aulas dadas' }).int('Use número inteiro').min(0, 'Não pode ser negativo').max(400, 'Valor muito alto'),
    absences: z.number({ error: 'Informe as faltas' }).int('Use número inteiro').min(0, 'Não pode ser negativo'),
  })
  .refine((a) => a.absences <= a.totalClasses, { message: 'Faltas não podem superar as aulas dadas', path: ['absences'] });

/** Na soma de pontos (`SUM`) cada atividade vale até o próprio `weight` (pontos máximos). */
export function makeFundamentalDraftSchema({ scale, periodFormula }: Pick<GradingRule, 'scale' | 'periodFormula'>) {
  const entry = z
    .object({
      id: z.string(),
      label: z.string(),
      kind: z.enum(['REGULAR', 'RECOVERY']),
      weight: decimalString,
      status: z.enum(['PENDING', 'GRADED', 'ABSENT', 'EXEMPT']),
      value: z.string(),
    })
    .superRefine((e, ctx) => {
      if (e.status !== 'GRADED') return;
      const n = Number(e.value.replace(',', '.'));
      if (e.value.trim() === '' || Number.isNaN(n)) ctx.addIssue({ code: 'custom', path: ['value'], message: 'Informe a nota' });
      else if (n < Number(scale.min) || n > Number(scale.max))
        ctx.addIssue({ code: 'custom', path: ['value'], message: `Nota entre ${scale.min} e ${scale.max}` });
      else if (periodFormula === 'SUM' && e.kind === 'REGULAR' && n > Number(e.weight))
        ctx.addIssue({ code: 'custom', path: ['value'], message: `Esta atividade vale até ${e.weight.replace('.', ',')} pontos` });
    });
  return z.object({
    kind: z.literal('FUNDAMENTAL'),
    components: z.record(
      z.string(),
      z.object({ assessments: z.array(entry), opinion: z.string().max(OPINION_MAX, `Máximo de ${OPINION_MAX} caracteres`) }),
    ),
    attendance,
    generalOpinion: z.string().max(OPINION_MAX, `Máximo de ${OPINION_MAX} caracteres`),
  });
}

export const infantilDraftSchema = z.object({
  kind: z.literal('INFANTIL'),
  fields: z.record(
    z.string(),
    z.object({
      indicatorId: z.string().nullable(),
      observation: z.string().max(OBSERVATION_MAX, `Máximo de ${OBSERVATION_MAX} caracteres`),
    }),
  ),
  attendance,
  generalOpinion: z.string().max(OPINION_MAX, `Máximo de ${OPINION_MAX} caracteres`),
});

export type FundamentalDraft = z.infer<ReturnType<typeof makeFundamentalDraftSchema>>;
export type AssessmentEntry = FundamentalDraft['components'][string]['assessments'][number];
export type InfantilDraft = z.infer<typeof infantilDraftSchema>;
export type ReportCardDraft = FundamentalDraft | InfantilDraft;

/** Converte a entrada do formulário para o formato do motor de regras. */
export function toAssessmentInput(e: AssessmentEntry): AssessmentInput {
  const result =
    e.status === 'GRADED' ? { status: 'GRADED' as const, value: e.value.replace(',', '.').trim() } : { status: e.status };
  return { id: e.id, kind: e.kind, weight: e.weight, result: assessmentResultSchema.parse(result) };
}

/** Itens ainda não preenchidos por quem edita (a frequência vem da chamada e não conta). Usado na validação de completude antes do envio e da publicação). */
export function countPending(draft: ReportCardDraft): number {
  if (draft.kind === 'INFANTIL') {
    const fields = Object.values(draft.fields);
    return (
      fields.filter((f) => !f.indicatorId || f.observation.trim() === '').length +
      (draft.generalOpinion.trim() === '' ? 1 : 0)
    );
  }
  return (
    Object.values(draft.components).reduce(
      (n, c) =>
        n +
        c.assessments.filter((a) => a.kind === 'REGULAR' && a.status === 'PENDING').length,
      0,
    ) + (draft.generalOpinion.trim() === '' ? 1 : 0)
  );
}
