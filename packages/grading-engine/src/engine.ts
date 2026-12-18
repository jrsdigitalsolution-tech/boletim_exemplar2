import Decimal from 'decimal.js';
import type { AssessmentInput, GradingRule, RoundingMode } from './rules';

const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

const ROUNDING: Record<RoundingMode, Decimal.Rounding> = {
  HALF_UP: Decimal.ROUND_HALF_UP,
  HALF_EVEN: Decimal.ROUND_HALF_EVEN,
  UP: Decimal.ROUND_UP,
  DOWN: Decimal.ROUND_DOWN,
};

export class GradingError extends Error {
  constructor(
    readonly code: 'OUT_OF_SCALE' | 'INVALID_WEIGHTS' | 'MULTIPLE_RECOVERIES' | 'INVALID_PERIOD_WEIGHTS',
    message: string,
  ) {
    super(message);
    this.name = 'GradingError';
  }
}

export type PeriodStatus = 'COMPLETE' | 'INCOMPLETE' | 'EXEMPT';
export type IncompleteReason = 'PENDING' | 'ABSENT';

export interface PeriodResult {
  status: PeriodStatus;
  /** Valor oficial arredondado conforme a regra (string com casas fixas) ou `null`. */
  value: string | null;
  /** Valor sem arredondamento, para auditoria. */
  raw: string | null;
  pendingCount: number;
  incompleteReasons: IncompleteReason[];
  recoveryApplied: boolean;
}

export function roundValue(value: Decimal.Value, rule: GradingRule): string {
  const mode = ROUNDING[rule.rounding.mode];
  let v = new D(value);
  if (rule.rounding.step) {
    const step = new D(rule.rounding.step);
    v = v.div(step).toDecimalPlaces(0, mode).mul(step);
  }
  return v.toDecimalPlaces(rule.decimals, mode).toFixed(rule.decimals);
}

function assertInScale(value: string, rule: GradingRule): Decimal {
  const v = new D(value);
  if (v.lt(rule.scale.min) || v.gt(rule.scale.max)) {
    throw new GradingError('OUT_OF_SCALE', `Valor ${value} fora da escala ${rule.scale.min}–${rule.scale.max}`);
  }
  return v;
}

/** Apura o resultado de um componente curricular em um período avaliativo. */
export function computePeriodResult(rule: GradingRule, assessments: readonly AssessmentInput[]): PeriodResult {
  const regular = assessments.filter((a) => a.kind === 'REGULAR');
  const recoveries = assessments.filter((a) => a.kind === 'RECOVERY');
  if (recoveries.length > 1) throw new GradingError('MULTIPLE_RECOVERIES', 'Apenas uma recuperação por período');

  const reasons = new Set<IncompleteReason>();
  let pendingCount = 0;
  const counted: { value: Decimal; weight: Decimal }[] = [];

  for (const a of regular) {
    const r = a.result;
    if (r.status === 'EXEMPT') continue;
    if (r.status === 'PENDING') {
      pendingCount++;
      reasons.add('PENDING');
      continue;
    }
    if (r.status === 'ABSENT') {
      if (rule.absentPolicy === 'BLOCKS_RESULT') {
        reasons.add('ABSENT');
        continue;
      }
      counted.push({ value: new D(0), weight: new D(a.weight) });
      continue;
    }
    const value = assertInScale(r.value, rule);
    // Soma de pontos: o "peso" é o valor máximo da atividade.
    if (rule.periodFormula === 'SUM' && value.gt(a.weight)) {
      throw new GradingError('OUT_OF_SCALE', `Valor ${r.value} acima do máximo da atividade (${a.weight} pontos)`);
    }
    counted.push({ value, weight: new D(a.weight) });
  }

  const recovery = recoveries[0]?.result;
  if (recovery?.status === 'GRADED') assertInScale(recovery.value, rule);

  if (reasons.size > 0) {
    return { status: 'INCOMPLETE', value: null, raw: null, pendingCount, incompleteReasons: [...reasons], recoveryApplied: false };
  }
  if (counted.length === 0) {
    return { status: 'EXEMPT', value: null, raw: null, pendingCount: 0, incompleteReasons: [], recoveryApplied: false };
  }

  let raw: Decimal;
  switch (rule.periodFormula) {
    case 'SUM':
      raw = counted.reduce((s, c) => s.add(c.value), new D(0));
      break;
    case 'ARITHMETIC_MEAN':
      raw = counted.reduce((s, c) => s.add(c.value), new D(0)).div(counted.length);
      break;
    case 'WEIGHTED_MEAN': {
      const totalWeight = counted.reduce((s, c) => s.add(c.weight), new D(0));
      if (totalWeight.lte(0) || counted.some((c) => c.weight.lt(0))) {
        throw new GradingError('INVALID_WEIGHTS', 'A soma dos pesos deve ser positiva');
      }
      raw = counted.reduce((s, c) => s.add(c.value.mul(c.weight)), new D(0)).div(totalWeight);
      break;
    }
  }

  let recoveryApplied = false;
  if (recovery?.status === 'GRADED' && rule.recoveryPolicy !== 'NONE') {
    const rec = new D(recovery.value);
    const before = raw;
    if (rule.recoveryPolicy === 'REPLACE') raw = rec;
    else if (rule.recoveryPolicy === 'REPLACE_IF_HIGHER') raw = D.max(raw, rec);
    else raw = raw.add(rec).div(2);
    recoveryApplied = !raw.eq(before);
  }

  if (raw.lt(rule.scale.min) || raw.gt(rule.scale.max)) {
    throw new GradingError('OUT_OF_SCALE', 'Resultado fora da escala: revise a fórmula ou os valores configurados');
  }
  return {
    status: 'COMPLETE',
    value: roundValue(raw, rule),
    raw: raw.toString(),
    pendingCount: 0,
    incompleteReasons: [],
    recoveryApplied,
  };
}

export type AnnualOutcome = 'MET' | 'NOT_MET' | 'NO_CRITERION' | 'INCOMPLETE';

export interface AnnualResult {
  status: PeriodStatus;
  value: string | null;
  outcome: AnnualOutcome;
}

/** Apura o resultado anual de um componente a partir dos resultados de cada período (na ordem dos períodos). */
export function computeAnnualResult(rule: GradingRule, periods: readonly PeriodResult[]): AnnualResult {
  if (periods.some((p) => p.status === 'INCOMPLETE')) return { status: 'INCOMPLETE', value: null, outcome: 'INCOMPLETE' };
  const weights = rule.annual.periodWeights;
  if (rule.annual.formula === 'WEIGHTED_MEAN' && (!weights || weights.length !== periods.length)) {
    throw new GradingError('INVALID_PERIOD_WEIGHTS', 'Informe um peso para cada período');
  }
  const used = periods
    .map((p, i) => ({ p, w: new D(rule.annual.formula === 'WEIGHTED_MEAN' ? weights![i]! : 1) }))
    .filter(({ p }) => p.status === 'COMPLETE');
  if (used.length === 0) return { status: 'EXEMPT', value: null, outcome: 'NO_CRITERION' };

  const totalWeight = used.reduce((s, u) => s.add(u.w), new D(0));
  if (totalWeight.lte(0)) throw new GradingError('INVALID_PERIOD_WEIGHTS', 'A soma dos pesos deve ser positiva');
  const basis = (p: PeriodResult) => new D(rule.annual.basis === 'ROUNDED' ? p.value! : p.raw!);
  const mean = used.reduce((s, u) => s.add(basis(u.p).mul(u.w)), new D(0)).div(totalWeight);
  const value = roundValue(mean, rule);
  const outcome: AnnualOutcome =
    rule.passingGrade === null ? 'NO_CRITERION' : new D(value).gte(rule.passingGrade) ? 'MET' : 'NOT_MET';
  return { status: 'COMPLETE', value, outcome };
}

export interface AttendanceResult {
  percent: string | null;
  meetsMinimum: boolean | null;
}

/** Frequência = (aulas − faltas) / aulas, com duas casas decimais. */
export function computeAttendance(rule: GradingRule, totalClasses: number, absences: number): AttendanceResult {
  if (!Number.isInteger(totalClasses) || !Number.isInteger(absences) || totalClasses < 0 || absences < 0 || absences > totalClasses) {
    throw new RangeError('Frequência inválida');
  }
  if (totalClasses === 0) return { percent: null, meetsMinimum: null };
  const percent = new D(totalClasses - absences).div(totalClasses).mul(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  return {
    percent: percent.toFixed(2),
    meetsMinimum: rule.minimumAttendancePercent === null ? null : percent.gte(rule.minimumAttendancePercent),
  };
}
