import './zod-config';
import { z } from 'zod';

/** Número decimal representado como string para evitar ponto flutuante (ex.: "7.5"). */
export const decimalString = z.string().regex(/^-?\d+(\.\d+)?$/, 'Número decimal inválido');

export const roundingModes = ['HALF_UP', 'HALF_EVEN', 'UP', 'DOWN'] as const;
export type RoundingMode = (typeof roundingModes)[number];

/**
 * Definição declarativa de uma regra avaliativa. Nenhum valor é presumido:
 * escala, arredondamento, fórmulas, recuperação e critérios vêm do regimento da instituição.
 * Uma versão aprovada é imutável; boletins referenciam a versão usada na apuração.
 */
export const gradingRuleSchema = z
  .object({
    id: z.string(),
    version: z.number().int().positive(),
    label: z.string(),
    scale: z.object({ min: decimalString, max: decimalString }),
    decimals: z.number().int().min(0).max(4),
    rounding: z.object({
      mode: z.enum(roundingModes),
      /** Passo opcional (ex.: "0.5" arredonda para múltiplos de meio ponto). */
      step: decimalString.nullable(),
    }),
    periodFormula: z.enum(['WEIGHTED_MEAN', 'ARITHMETIC_MEAN', 'SUM']),
    absentPolicy: z.enum(['COUNTS_AS_ZERO', 'BLOCKS_RESULT']),
    recoveryPolicy: z.enum(['NONE', 'REPLACE_IF_HIGHER', 'AVERAGE_WITH_ORIGINAL', 'REPLACE']),
    annual: z.object({
      formula: z.enum(['WEIGHTED_MEAN', 'ARITHMETIC_MEAN']),
      /** Se o resultado anual parte das médias de período já arredondadas ou dos valores brutos. */
      basis: z.enum(['ROUNDED', 'RAW']),
      periodWeights: z.array(decimalString).nullable(),
    }),
    /** Média de referência definida pela instituição. `null` = sem critério configurado. */
    passingGrade: decimalString.nullable(),
    /** Frequência mínima (%) definida pela instituição. `null` = sem critério configurado. */
    minimumAttendancePercent: decimalString.nullable(),
  })
  .refine((r) => Number(r.scale.min) < Number(r.scale.max), { message: 'Escala inválida', path: ['scale'] })
  .refine((r) => r.rounding.step === null || Number(r.rounding.step) > 0, {
    message: 'Passo de arredondamento deve ser positivo',
    path: ['rounding', 'step'],
  });

export type GradingRule = z.infer<typeof gradingRuleSchema>;

export const assessmentResultSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('PENDING') }),
  z.object({ status: z.literal('GRADED'), value: decimalString }),
  z.object({ status: z.literal('ABSENT') }),
  z.object({ status: z.literal('EXEMPT') }),
]);
export type AssessmentResult = z.infer<typeof assessmentResultSchema>;
export type AssessmentStatus = AssessmentResult['status'];

export const assessmentInputSchema = z.object({
  id: z.string(),
  kind: z.enum(['REGULAR', 'RECOVERY']),
  /** Peso na média; na fórmula SUM (soma de pontos) é o valor máximo da atividade. */
  weight: decimalString,
  result: assessmentResultSchema,
});
export type AssessmentInput = z.infer<typeof assessmentInputSchema>;
