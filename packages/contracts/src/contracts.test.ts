import { describe, expect, it } from 'vitest';
import {
  availableActions,
  can,
  canonicalize,
  countPending,
  hashDocument,
  infantilDraftSchema,
  makeFundamentalDraftSchema,
  nextState,
  sha256Hex,
  toAssessmentInput,
  type TransitionError,
  type Actor,
  type FundamentalDraft,
} from './index';

describe('JSON canônico e hash', () => {
  it('ordena chaves recursivamente e não depende da ordem de inserção', () => {
    expect(canonicalize({ b: 1, a: [{ d: 2, c: 'x' }], e: null })).toBe('{"a":[{"c":"x","d":2}],"b":1,"e":null}');
    expect(canonicalize({ x: 1, y: 2 })).toBe(canonicalize({ y: 2, x: 1 }));
  });

  it('rejeita números não finitos', () => {
    expect(() => canonicalize({ a: Number.NaN })).toThrow(TypeError);
  });

  it('SHA-256 confere com vetor conhecido e muda com qualquer alteração', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    const a = await hashDocument({ nota: '7.0', aluno: 'x' });
    expect(await hashDocument({ aluno: 'x', nota: '7.0' })).toBe(a);
    expect(await hashDocument({ aluno: 'x', nota: '7.1' })).not.toBe(a);
  });
});

describe('máquina de estados do boletim', () => {
  it('fluxo completo até a publicação', () => {
    let s = nextState('DRAFT', 'START', { actor: 'professor' });
    s = nextState(s, 'SUBMIT', { actor: 'professor', complete: true });
    s = nextState(s, 'APPROVE', { actor: 'coordenador' });
    s = nextState(s, 'PUBLISH', { actor: 'gestor', complete: true });
    expect(s).toBe('PUBLISHED');
  });

  it('bloqueia envio incompleto, devolução sem motivo e ações fora do perfil', () => {
    const code = (fn: () => unknown) => {
      try {
        fn();
      } catch (e) {
        return (e as TransitionError).code;
      }
      return null;
    };
    expect(code(() => nextState('IN_PROGRESS', 'SUBMIT', { actor: 'professor', complete: false }))).toBe('INCOMPLETE');
    expect(code(() => nextState('AWAITING_REVIEW', 'RETURN', { actor: 'gestor', comment: '  ' }))).toBe('COMMENT_REQUIRED');
    expect(code(() => nextState('AWAITING_REVIEW', 'APPROVE', { actor: 'professor' }))).toBe('FORBIDDEN');
    expect(code(() => nextState('APPROVED', 'PUBLISH', { actor: 'coordenador', complete: true }))).toBe('FORBIDDEN');
  });

  it('boletim publicado não volta para edição', () => {
    for (const action of ['START', 'SUBMIT', 'RESUME', 'REOPEN', 'APPROVE'] as const) {
      expect(() => nextState('PUBLISHED', action, { actor: 'gestor', complete: true, comment: 'x' })).toThrow(/não é permitido/);
    }
    expect(nextState('PUBLISHED', 'RECTIFY', { actor: 'system' })).toBe('RECTIFIED');
  });

  it('lista ações disponíveis por perfil', () => {
    expect(availableActions('AWAITING_REVIEW', 'professor')).toEqual([]);
    expect(availableActions('AWAITING_REVIEW', 'coordenador')).toEqual(['RETURN', 'APPROVE']);
    expect(availableActions('APPROVED', 'gestor')).toEqual(['REOPEN', 'PUBLISH']);
  });
});

describe('autorização com escopo', () => {
  const base = { userId: 'u', institutionId: 'i1', classIds: ['c1'], studentIds: ['s1'] };
  const prof: Actor = { ...base, role: 'professor' };
  const gestor: Actor = { ...base, role: 'gestor', classIds: [] };
  const resp: Actor = { ...base, role: 'responsavel', classIds: [] };

  it('professor só acessa turmas atribuídas e não revisa nem publica', () => {
    expect(can(prof, 'reportCard.edit', { institutionId: 'i1', classId: 'c1' })).toBe(true);
    expect(can(prof, 'reportCard.edit', { institutionId: 'i1', classId: 'c2' })).toBe(false);
    expect(can(prof, 'reportCard.review')).toBe(false);
    expect(can(prof, 'dashboard.view')).toBe(false);
  });

  it('nenhum perfil acessa outra instituição', () => {
    for (const a of [prof, gestor, resp]) expect(can(a, 'student.view', { institutionId: 'i2', classId: 'c1', studentId: 's1' })).toBe(false);
  });

  it('responsável só vê alunos vinculados', () => {
    expect(can(resp, 'student.view', { institutionId: 'i1', studentId: 's1' })).toBe(true);
    expect(can(resp, 'student.view', { institutionId: 'i1', studentId: 's2' })).toBe(false);
    expect(can(resp, 'reportCard.edit', { institutionId: 'i1', studentId: 's1' })).toBe(false);
    expect(can(resp, 'attendance.view', { institutionId: 'i1', studentId: 's1' })).toBe(true);
    expect(can(resp, 'attendance.view', { institutionId: 'i1', classId: 'c1' })).toBe(false);
    expect(can(resp, 'portal.view')).toBe(true);
    for (const a of [prof, gestor]) expect(can(a, 'portal.view')).toBe(false);
  });

  it('permissão revogada deixa de produzir efeito', () => {
    const revoked: Actor = { ...prof, classIds: [] };
    expect(can(revoked, 'class.view', { institutionId: 'i1', classId: 'c1' })).toBe(false);
  });
});

describe('formulários de boletim', () => {
  const schema = makeFundamentalDraftSchema({ scale: { min: '0', max: '10' }, periodFormula: 'WEIGHTED_MEAN' });
  const draft = (status: 'PENDING' | 'GRADED' | 'ABSENT' | 'EXEMPT', value: string, absences = 2): FundamentalDraft => ({
    kind: 'FUNDAMENTAL',
    generalOpinion: 'ok',
    attendance: { totalClasses: 40, absences },
    components: {
      mat: {
        opinion: '',
        assessments: [{ id: 'a1', label: 'Prova', kind: 'REGULAR', weight: '1', status, value }],
      },
    },
  });

  it('valida nota obrigatória, faixa e vírgula decimal', () => {
    expect(schema.safeParse(draft('GRADED', '')).success).toBe(false);
    expect(schema.safeParse(draft('GRADED', '10,5')).success).toBe(false);
    expect(schema.safeParse(draft('GRADED', '7,5')).success).toBe(true);
    expect(schema.safeParse(draft('ABSENT', '')).success).toBe(true);
  });

  it('soma de pontos: a nota não passa do valor da atividade', () => {
    const sum = makeFundamentalDraftSchema({ scale: { min: '0', max: '10' }, periodFormula: 'SUM' });
    const d = draft('GRADED', '3,5');
    d.components.mat!.assessments[0]!.weight = '3';
    const r = sum.safeParse(d);
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe('Esta atividade vale até 3 pontos');
    d.components.mat!.assessments[0]!.value = '3';
    expect(sum.safeParse(d).success).toBe(true);
  });

  it('faltas não podem superar aulas', () => {
    expect(schema.safeParse(draft('GRADED', '7', 41)).success).toBe(false);
  });

  it('converte para o motor e conta pendências', () => {
    expect(toAssessmentInput(draft('GRADED', ' 7,5 ').components.mat!.assessments[0]!).result).toEqual({ status: 'GRADED', value: '7.5' });
    expect(countPending(draft('PENDING', ''))).toBe(1);
    expect(countPending(draft('GRADED', '7'))).toBe(0);
    // A frequência vem da chamada diária: sem chamada registrada não vira pendência de quem edita.
    expect(countPending({ ...draft('GRADED', '7'), attendance: { totalClasses: 0, absences: 0 } })).toBe(0);
  });

  it('educação infantil não tem campo de nota e exige registros qualitativos', () => {
    const inf = {
      kind: 'INFANTIL' as const,
      generalOpinion: '',
      attendance: { totalClasses: 50, absences: 0 },
      fields: { eu: { indicatorId: null, observation: '' } },
    };
    expect(infantilDraftSchema.safeParse({ ...inf, fields: { eu: { ...inf.fields.eu, nota: '9' } } }).data?.fields.eu).not.toHaveProperty('nota');
    expect(countPending(inf)).toBe(2);
    expect(countPending({ ...inf, attendance: { totalClasses: 0, absences: 0 } })).toBe(2);
  });
});
