import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  computeAnnualResult,
  computeAttendance,
  computePeriodResult,
  gradingRuleSchema,
  roundValue,
  type AssessmentInput,
  type GradingRule,
} from './index';

const base: GradingRule = gradingRuleSchema.parse({
  id: 'r1',
  version: 1,
  label: 'Regra de teste',
  scale: { min: '0', max: '10' },
  decimals: 1,
  rounding: { mode: 'HALF_UP', step: null },
  periodFormula: 'WEIGHTED_MEAN',
  absentPolicy: 'COUNTS_AS_ZERO',
  recoveryPolicy: 'REPLACE_IF_HIGHER',
  annual: { formula: 'ARITHMETIC_MEAN', basis: 'ROUNDED', periodWeights: null },
  passingGrade: null,
  minimumAttendancePercent: null,
});
const rule = (patch: Partial<GradingRule> = {}): GradingRule => ({ ...base, ...patch });

let seq = 0;
const g = (value: string, weight = '1'): AssessmentInput => ({ id: `a${++seq}`, kind: 'REGULAR', weight, result: { status: 'GRADED', value } });
const pending = (weight = '1'): AssessmentInput => ({ id: `a${++seq}`, kind: 'REGULAR', weight, result: { status: 'PENDING' } });
const absent = (weight = '1'): AssessmentInput => ({ id: `a${++seq}`, kind: 'REGULAR', weight, result: { status: 'ABSENT' } });
const exempt = (weight = '1'): AssessmentInput => ({ id: `a${++seq}`, kind: 'REGULAR', weight, result: { status: 'EXEMPT' } });
const rec = (value: string): AssessmentInput => ({ id: `r${++seq}`, kind: 'RECOVERY', weight: '1', result: { status: 'GRADED', value } });

describe('regra avaliativa (schema)', () => {
  it('rejeita escala invertida e passo não positivo', () => {
    expect(gradingRuleSchema.safeParse({ ...base, scale: { min: '10', max: '0' } }).success).toBe(false);
    expect(gradingRuleSchema.safeParse({ ...base, rounding: { mode: 'HALF_UP', step: '0' } }).success).toBe(false);
  });
});

describe('arredondamento', () => {
  it.each([
    ['HALF_UP', null, 1, '6.25', '6.3'],
    ['HALF_EVEN', null, 1, '6.25', '6.2'],
    ['HALF_EVEN', null, 1, '6.35', '6.4'],
    ['DOWN', null, 1, '6.29', '6.2'],
    ['UP', null, 1, '6.21', '6.3'],
    ['HALF_UP', '0.5', 1, '6.24', '6.0'],
    ['HALF_UP', '0.5', 1, '6.25', '6.5'],
    ['UP', '0.5', 1, '6.01', '6.5'],
    ['HALF_UP', null, 0, '6.5', '7'],
    ['HALF_UP', null, 2, '6.555', '6.56'],
  ] as const)('%s passo=%s casas=%i: %s → %s', (mode, step, decimals, input, expected) => {
    expect(roundValue(input, rule({ rounding: { mode, step }, decimals }))).toBe(expected);
  });
});

describe('apuração do período', () => {
  it('média ponderada exata, sem erro de ponto flutuante', () => {
    // 0.1 e 0.2 são clássicos de erro em float; aqui o resultado precisa ser exato.
    const r = computePeriodResult(rule({ decimals: 2 }), [g('0.1'), g('0.2')]);
    expect(r).toMatchObject({ status: 'COMPLETE', value: '0.15', raw: '0.15' });
  });

  it('respeita os pesos', () => {
    expect(computePeriodResult(rule(), [g('8', '2'), g('5', '1')]).value).toBe('7.0');
  });

  it('média aritmética ignora pesos', () => {
    expect(computePeriodResult(rule({ periodFormula: 'ARITHMETIC_MEAN' }), [g('8', '2'), g('5', '1')]).value).toBe('6.5');
  });

  it('soma (avaliações que compõem a nota) e rejeita soma acima da escala', () => {
    expect(computePeriodResult(rule({ periodFormula: 'SUM' }), [g('3', '5'), g('4.5', '5')]).value).toBe('7.5');
    expect(() => computePeriodResult(rule({ periodFormula: 'SUM' }), [g('6', '6'), g('6', '6')])).toThrow(/fora da escala/);
  });

  it('nota zero é diferente de pendente', () => {
    const zero = computePeriodResult(rule(), [g('0'), g('10')]);
    const pend = computePeriodResult(rule(), [pending(), g('10')]);
    expect(zero).toMatchObject({ status: 'COMPLETE', value: '5.0' });
    expect(pend).toMatchObject({ status: 'INCOMPLETE', value: null, pendingCount: 1, incompleteReasons: ['PENDING'] });
  });

  it('ausência conta como zero apenas quando a regra determina', () => {
    expect(computePeriodResult(rule({ absentPolicy: 'COUNTS_AS_ZERO' }), [absent(), g('10')]).value).toBe('5.0');
    expect(computePeriodResult(rule({ absentPolicy: 'BLOCKS_RESULT' }), [absent(), g('10')])).toMatchObject({
      status: 'INCOMPLETE',
      incompleteReasons: ['ABSENT'],
    });
  });

  it('dispensa sai do numerador e do denominador', () => {
    expect(computePeriodResult(rule(), [exempt('5'), g('9', '1')]).value).toBe('9.0');
    expect(computePeriodResult(rule(), [exempt(), exempt()])).toMatchObject({ status: 'EXEMPT', value: null });
  });

  it.each([
    ['REPLACE_IF_HIGHER', '4', '7', '7.0', true],
    ['REPLACE_IF_HIGHER', '6', '5', '6.0', false],
    ['AVERAGE_WITH_ORIGINAL', '4', '8', '6.0', true],
    ['REPLACE', '6', '5', '5.0', true],
    ['NONE', '4', '9', '4.0', false],
  ] as const)('recuperação %s: média %s, recuperação %s → %s', (recoveryPolicy, avg, recovery, expected, applied) => {
    const r = computePeriodResult(rule({ recoveryPolicy }), [g(avg), rec(recovery)]);
    expect(r.value).toBe(expected);
    expect(r.recoveryApplied).toBe(applied);
  });

  it('recuperação pendente não bloqueia a média regular', () => {
    const r = computePeriodResult(rule(), [g('7'), { id: 'x', kind: 'RECOVERY', weight: '1', result: { status: 'PENDING' } }]);
    expect(r).toMatchObject({ status: 'COMPLETE', value: '7.0', recoveryApplied: false });
  });

  it('rejeita valores fora da escala, pesos inválidos e mais de uma recuperação', () => {
    expect(() => computePeriodResult(rule(), [g('10.5')])).toThrow(/fora da escala/);
    expect(() => computePeriodResult(rule(), [g('-1')])).toThrow(/fora da escala/);
    expect(() => computePeriodResult(rule(), [g('5', '0'), g('6', '0')])).toThrow(/pesos/);
    expect(() => computePeriodResult(rule(), [g('5'), rec('6'), rec('7')])).toThrow(/Apenas uma/);
    expect(() => computePeriodResult(rule(), [g('5'), rec('11')])).toThrow(/fora da escala/);
  });

  it('propriedade: média ponderada sempre dentro da escala e entre o menor e o maior valor', () => {
    const value = fc.integer({ min: 0, max: 100 }).map((n) => (n / 10).toFixed(1));
    const weight = fc.integer({ min: 1, max: 5 }).map(String);
    fc.assert(
      fc.property(fc.array(fc.tuple(value, weight), { minLength: 1, maxLength: 12 }), (items) => {
        const r = computePeriodResult(rule({ decimals: 4 }), items.map(([v, w]) => g(v, w)));
        const vals = items.map(([v]) => Number(v));
        const result = Number(r.value);
        return r.status === 'COMPLETE' && result >= Math.min(...vals) - 1e-9 && result <= Math.max(...vals) + 1e-9;
      }),
    );
  });

  it('propriedade: adicionar uma avaliação dispensada nunca altera o resultado', () => {
    const value = fc.integer({ min: 0, max: 100 }).map((n) => (n / 10).toFixed(1));
    fc.assert(
      fc.property(fc.array(value, { minLength: 1, maxLength: 8 }), (vals) => {
        const a = computePeriodResult(rule(), vals.map((v) => g(v)));
        const b = computePeriodResult(rule(), [...vals.map((v) => g(v)), exempt()]);
        return a.value === b.value;
      }),
    );
  });
});

describe('soma de pontos (trimestre)', () => {
  const sum = rule({ periodFormula: 'SUM', passingGrade: '6' });
  it('cada atividade respeita o próprio valor máximo', () => {
    expect(computePeriodResult(sum, [g('4', '4'), g('2.5', '3'), g('2', '2'), g('0.5', '1')]).value).toBe('9.0');
    expect(() => computePeriodResult(sum, [g('3.5', '3')])).toThrow(/acima do máximo da atividade \(3 pontos\)/);
  });
  it('falta na atividade conta zero e recuperação substitui se maior', () => {
    expect(computePeriodResult(sum, [g('3', '4'), absent('3'), g('2', '2')]).value).toBe('5.0');
    const r = computePeriodResult(sum, [g('2', '4'), g('1', '3'), g('1', '2'), rec('6.5')]);
    expect(r).toMatchObject({ value: '6.5', recoveryApplied: true });
  });
  it('média anual dos 3 trimestres define a situação', () => {
    const p = (v: string) => computePeriodResult(sum, [g(v, '10')]);
    expect(computeAnnualResult(sum, [p('7'), p('5'), p('6'), p('6.5')])).toEqual({ status: 'COMPLETE', value: '6.1', outcome: 'MET' });
    expect(computeAnnualResult(sum, [p('5'), p('5'), p('6'), p('6')]).outcome).toBe('NOT_MET');
  });
});

describe('resultado anual', () => {
  const p = (value: string) => computePeriodResult(rule(), [g(value)]);

  it('sem critério configurado não produz aprovação/reprovação', () => {
    expect(computeAnnualResult(rule(), [p('6'), p('7')])).toEqual({ status: 'COMPLETE', value: '6.5', outcome: 'NO_CRITERION' });
  });

  it('compara com a média definida pela instituição', () => {
    expect(computeAnnualResult(rule({ passingGrade: '6.0' }), [p('6'), p('6')]).outcome).toBe('MET');
    expect(computeAnnualResult(rule({ passingGrade: '6.0' }), [p('5.8'), p('6')]).outcome).toBe('NOT_MET');
    // A comparação usa o valor oficial já arredondado: 5,95 → 6,0.
    expect(computeAnnualResult(rule({ passingGrade: '6.0' }), [p('5.9'), p('6')])).toMatchObject({ value: '6.0', outcome: 'MET' });
  });

  it('média ponderada por período e base bruta × arredondada', () => {
    const weighted = rule({ annual: { formula: 'WEIGHTED_MEAN', basis: 'ROUNDED', periodWeights: ['1', '1', '2'] } });
    expect(computeAnnualResult(weighted, [p('6'), p('8'), p('9')]).value).toBe('8.0');
    const pr = computePeriodResult(rule(), [g('6.24'), g('6.26')]); // raw 6.25 → arredondado 6.3
    expect(computeAnnualResult(rule({ decimals: 2 }), [pr]).value).toBe('6.30');
    expect(computeAnnualResult(rule({ decimals: 2, annual: { ...base.annual, basis: 'RAW' } }), [pr]).value).toBe('6.25');
    expect(() => computeAnnualResult(weighted, [p('6')])).toThrow(/peso para cada período/);
  });

  it('período incompleto impede o resultado anual', () => {
    const inc = computePeriodResult(rule(), [pending()]);
    expect(computeAnnualResult(rule({ passingGrade: '6' }), [p('9'), inc])).toEqual({ status: 'INCOMPLETE', value: null, outcome: 'INCOMPLETE' });
  });
});

describe('frequência', () => {
  it('calcula percentual e compara com mínimo apenas se configurado', () => {
    expect(computeAttendance(rule(), 80, 4)).toEqual({ percent: '95.00', meetsMinimum: null });
    expect(computeAttendance(rule({ minimumAttendancePercent: '75' }), 3, 1)).toEqual({ percent: '66.67', meetsMinimum: false });
    expect(computeAttendance(rule(), 0, 0)).toEqual({ percent: null, meetsMinimum: null });
  });

  it('rejeita faltas maiores que aulas e valores não inteiros', () => {
    expect(() => computeAttendance(rule(), 10, 11)).toThrow(RangeError);
    expect(() => computeAttendance(rule(), 10.5, 1)).toThrow(RangeError);
  });
});
