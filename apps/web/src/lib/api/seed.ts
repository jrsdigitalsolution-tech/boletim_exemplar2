/**
 * Dados EXCLUSIVAMENTE SINTÉTICOS, gerados de forma determinística (mesma semente = mesmos dados).
 * Nomes são combinações aleatórias de listas genéricas; qualquer semelhança com pessoas reais é coincidência.
 */
import {
  addDays,
  countPending,
  isSchoolDay,
  justificationReasons,
  schoolDaysBetween,
  type AssessmentEntry,
  type AttendanceEntries,
  type AttendanceMark,
  type AttendanceSheet,
  type AttendanceSheetStatus,
  type AssessmentPeriod,
  type ChangeLogEntry,
  type ClassGroup,
  type CurriculumComponent,
  type ExperienceField,
  type FundamentalDraft,
  type Guardian,
  type InfantilDraft,
  type QualitativeIndicator,
  type ReportCardDraft,
  type ReportCardState,
  type ReportCardSummary,
  type Stage,
  type StageKind,
  type Student,
  type Teacher,
} from '@semear/contracts';
import { gradingRuleSchema, type GradingRule } from '@semear/grading-engine';

export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min: number, max: number) => Math.floor(next() * (max - min + 1)) + min,
    pick: <T,>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)]!,
  };
}

const FIRST = ['Ana', 'Bruno', 'Caio', 'Clara', 'Davi', 'Elisa', 'Enzo', 'Flora', 'Gael', 'Helena', 'Iara', 'Joaquim', 'Júlia', 'Kauê', 'Lara', 'Léo', 'Lívia', 'Lucas', 'Maitê', 'Marina', 'Miguel', 'Nina', 'Otávio', 'Pietra', 'Rafael', 'Rosa', 'Samuel', 'Sofia', 'Théo', 'Valentina', 'Vicente', 'Yasmin', 'Benício', 'Cecília', 'Heitor', 'Isadora', 'Lorenzo', 'Mariana', 'Noah', 'Olívia'];
const LAST = ['Almeida', 'Barros', 'Campos', 'Cardoso', 'Costa', 'Duarte', 'Farias', 'Freitas', 'Gomes', 'Lima', 'Machado', 'Martins', 'Melo', 'Monteiro', 'Moraes', 'Nogueira', 'Pacheco', 'Pereira', 'Pires', 'Queiroz', 'Ramos', 'Rezende', 'Rocha', 'Santana', 'Souza', 'Teixeira', 'Vasconcelos', 'Viana'];
const ADULT = ['Adriana', 'Beatriz', 'Carlos', 'Daniela', 'Eduardo', 'Fernanda', 'Gustavo', 'Juliana', 'Marcelo', 'Patrícia', 'Renata', 'Roberto', 'Simone', 'Tatiana', 'Vinícius'];

/** Identidade da instituição (nome e logo fornecidos pelo proprietário). Alunos, notas e registros seguem fictícios. */
export const institution = { id: 'inst-demo', name: 'Colégio Prof.(a) Rosana Ponte', shortName: 'Colégio Rosana Ponte' };
export const schoolYears = [{ id: 'sy-2026', year: 2026, label: 'Ano letivo 2026' }];

export const stages: Stage[] = [
  { id: 'st-inf', kind: 'INFANTIL', name: 'Educação Infantil', order: 1 },
  { id: 'st-ini', kind: 'FUNDAMENTAL_INICIAIS', name: 'Ensino Fundamental — Anos Iniciais', order: 2 },
  { id: 'st-fin', kind: 'FUNDAMENTAL_FINAIS', name: 'Ensino Fundamental — Anos Finais', order: 3 },
];

export const periods: AssessmentPeriod[] = [
  { id: 'p1', schoolYearId: 'sy-2026', name: '1º trimestre', order: 1, startsOn: '2026-02-02', endsOn: '2026-05-08', status: 'CLOSED' },
  { id: 'p2', schoolYearId: 'sy-2026', name: '2º trimestre', order: 2, startsOn: '2026-05-11', endsOn: '2026-08-28', status: 'CLOSED' },
  { id: 'p3', schoolYearId: 'sy-2026', name: '3º trimestre', order: 3, startsOn: '2026-08-31', endsOn: '2026-12-18', status: 'CURRENT' },
];
export const currentPeriodId = 'p3';
export const TIME_ZONE = 'America/Sao_Paulo';

/**
 * "Hoje" letivo da demonstração: data civil no fuso da instituição, limitada ao período atual
 * e recuada para o último dia letivo (fins de semana mostram a sexta-feira anterior).
 */
export function schoolToday(now = new Date()): string {
  const civil = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const p = periods.find((x) => x.id === currentPeriodId)!;
  let d = civil < p.startsOn ? p.startsOn : civil > p.endsOn ? p.endsOn : civil;
  while (!isSchoolDay(d) && d > p.startsOn) d = addDays(d, -1);
  return d;
}
export const attendanceSheetId = (classId: string, date: string) => `att-${classId}-${date}`;

/**
 * Regra de DEMONSTRAÇÃO conforme as decisões do proprietário: soma de pontos por trimestre (até 10),
 * aprovação com média anual 6. Recuperação, frequência mínima e fechamento anual: a validar com a escola.
 */
export const rule: GradingRule = gradingRuleSchema.parse({
  id: 'rule-demo',
  version: 2,
  label: 'Soma de pontos por trimestre — demonstração (a validar)',
  scale: { min: '0', max: '10' },
  decimals: 1,
  rounding: { mode: 'HALF_UP', step: null },
  periodFormula: 'SUM',
  absentPolicy: 'COUNTS_AS_ZERO',
  recoveryPolicy: 'REPLACE_IF_HIGHER',
  annual: { formula: 'ARITHMETIC_MEAN', basis: 'ROUNDED', periodWeights: null },
  passingGrade: '6',
  minimumAttendancePercent: null,
});

export const components: CurriculumComponent[] = [
  { id: 'lp', name: 'Língua Portuguesa', stageKinds: ['FUNDAMENTAL_INICIAIS', 'FUNDAMENTAL_FINAIS'] },
  { id: 'mat', name: 'Matemática', stageKinds: ['FUNDAMENTAL_INICIAIS', 'FUNDAMENTAL_FINAIS'] },
  { id: 'cie', name: 'Ciências', stageKinds: ['FUNDAMENTAL_INICIAIS', 'FUNDAMENTAL_FINAIS'] },
  { id: 'his', name: 'História', stageKinds: ['FUNDAMENTAL_INICIAIS', 'FUNDAMENTAL_FINAIS'] },
  { id: 'geo', name: 'Geografia', stageKinds: ['FUNDAMENTAL_INICIAIS', 'FUNDAMENTAL_FINAIS'] },
  { id: 'art', name: 'Arte', stageKinds: ['FUNDAMENTAL_INICIAIS', 'FUNDAMENTAL_FINAIS'] },
  { id: 'edf', name: 'Educação Física', stageKinds: ['FUNDAMENTAL_INICIAIS', 'FUNDAMENTAL_FINAIS'] },
  { id: 'ing', name: 'Língua Inglesa', stageKinds: ['FUNDAMENTAL_FINAIS'] },
];

/** Campos de experiências da BNCC (Educação Infantil). */
export const experienceFields: ExperienceField[] = [
  { id: 'eon', code: 'EO', name: 'O eu, o outro e o nós', description: 'Convivência, identidade, cuidado consigo e com o outro.' },
  { id: 'cgm', code: 'CG', name: 'Corpo, gestos e movimentos', description: 'Expressão corporal, coordenação, brincadeiras.' },
  { id: 'tsc', code: 'TS', name: 'Traços, sons, cores e formas', description: 'Artes visuais, música, expressão criativa.' },
  { id: 'ef', code: 'EF', name: 'Escuta, fala, pensamento e imaginação', description: 'Linguagem oral, narrativas, contato com a escrita.' },
  { id: 'et', code: 'ET', name: 'Espaços, tempos, quantidades, relações e transformações', description: 'Exploração do mundo, noções matemáticas e científicas.' },
];

/** Indicadores qualitativos — exemplo configurável pela instituição. */
export const indicators: QualitativeIndicator[] = [
  { id: 'ini', label: 'Iniciando', description: 'Começa a explorar com apoio' },
  { id: 'des', label: 'Em evolução', description: 'Participa e avança com mediação' },
  { id: 'con', label: 'Consolidando', description: 'Demonstra com autonomia crescente' },
];

const OBS = [
  'Participa das rodas de conversa e compartilha descobertas com os colegas.',
  'Explora materiais diversos com curiosidade e concentração.',
  'Demonstra interesse pelas histórias e reconta trechos com as próprias palavras.',
  'Envolve-se nas brincadeiras de movimento e respeita combinados do grupo.',
  'Cria registros com cores e formas, comentando suas escolhas.',
  'Faz contagens em situações do cotidiano e compara quantidades.',
];
const OPINIONS = [
  'Mostrou avanço consistente ao longo do período, com boa participação nas atividades propostas.',
  'Tem se dedicado às atividades e demonstra autonomia crescente na organização dos estudos.',
  'Participa com interesse; recomenda-se continuar estimulando a leitura em casa.',
  'Período de bons progressos, especialmente na colaboração com os colegas.',
];

/** Responsável fictícia do portal de demonstração e suas duas filhas (mesmo sobrenome na semente). */
export const demoFamily = { guardian: { id: 'r1', name: 'Adriana Santana', relationship: 'Mãe' }, studentIds: ['s18', 's61'] } as const;

export interface Db {
  teachers: Teacher[];
  classes: ClassGroup[];
  students: Student[];
  guardians: Map<string, Guardian[]>;
  reportCards: Map<string, ReportCardSummary>;
  drafts: Map<string, ReportCardDraft>;
  changeLogs: Map<string, ChangeLogEntry[]>;
  /** Chamadas registradas (as não iniciadas não são armazenadas). */
  attendance: Map<string, AttendanceSheet>;
  attendanceLogs: Map<string, ChangeLogEntry[]>;
  /** Cuidados do dia a dia (fictícios; quais dados a escola registra é "a validar" com jurídico e escola). */
  care: Map<string, StudentCare>;
  /** Matérias do Fundamental; a secretaria cria e altera em Cadastros. */
  components: CurriculumComponent[];
  today: string;
}

export interface StudentCare {
  /** Dado sensível de saúde (LGPD, art. 11): só aparece no perfil para quem pode ver os responsáveis. */
  health?: string;
  /** Aviso da família: outra pessoa busca a criança hoje. */
  pickupToday?: { name: string; relationship: string };
}

const HEALTH = ['Alergia a amendoim', 'Intolerância à lactose', 'Asma: usa bombinha antes da educação física', 'Alergia a picada de abelha'];
/** Parentesco e nome combinam no gênero ("Avó Renata", "Tio Carlos"). */
const PICKUP_KIN: [string, string[]][] = [
  ['Avó', ['Beatriz', 'Renata', 'Simone']],
  ['Tia', ['Daniela', 'Juliana', 'Tatiana']],
  ['Madrinha', ['Fernanda', 'Patrícia']],
  ['Avô', ['Roberto', 'Carlos']],
  ['Tio', ['Eduardo', 'Gustavo', 'Marcelo']],
];

/** Gerador próprio: não altera os demais dados sintéticos. */
function careOf(seed: number, students: Student[]) {
  const r = rng(seed + 202);
  const care = new Map<string, StudentCare>();
  for (const s of students) {
    const c: StudentCare = {};
    if (r.int(1, 7) === 1) c.health = r.pick(HEALTH);
    if (r.int(1, 8) === 1) {
      const [relationship, names] = r.pick(PICKUP_KIN);
      c.pickupToday = { name: `${r.pick(names)} ${s.name.split(' ').at(-1)}`, relationship };
    }
    if (c.health || c.pickupToday) care.set(s.id, c);
  }
  return care;
}

/** Situação da chamada de HOJE por turma na demonstração (as demais turmas já concluíram). */
const TODAY_STATUS: Record<string, AttendanceSheetStatus> = { c6: 'NOT_STARTED', c7: 'NOT_STARTED', c8: 'IN_PROGRESS' };
/** Turmas com um aluno fictício em sequência de faltas (exibe o alerta informativo). */
const STREAK_CLASSES = new Set(['c1', 'c3', 'c6']);

function attendanceHistory(seed: number, today: string, classes: ClassGroup[], students: Student[], teachers: Teacher[]) {
  const r = rng(seed + 101); // gerador próprio: não altera os demais dados sintéticos
  const attendance = new Map<string, AttendanceSheet>();
  const logs = new Map<string, ChangeLogEntry[]>();
  const period = periods.find((p) => p.id === currentPeriodId)!;
  const days = schoolDaysBetween(period.startsOn, today);
  for (const c of classes) {
    const studs = students.filter((s) => s.classId === c.id);
    const rate = new Map(studs.map((s) => [s.id, r.pick([0.01, 0.02, 0.03, 0.05, 0.08])]));
    const todayStatus = TODAY_STATUS[c.id] ?? 'COMPLETED';
    const streakId = STREAK_CLASSES.has(c.id) ? studs[1]?.id : undefined;
    // Sequência nos 3 dias concluídos mais recentes; presença no dia anterior a ela.
    const lastDone = todayStatus === 'COMPLETED' ? days.length - 1 : days.length - 2;
    const teacher = teachers.find((t) => t.id === c.teacherIds[0])!;
    days.forEach((date, i) => {
      const status: AttendanceSheetStatus = date === today ? todayStatus : 'COMPLETED';
      if (status === 'NOT_STARTED') return;
      const entries: AttendanceEntries = {};
      for (const s of studs) {
        if (status === 'IN_PROGRESS' && r.next() < 0.5) {
          entries[s.id] = null;
          continue;
        }
        let mark: AttendanceMark = r.next() < rate.get(s.id)! ? (r.next() < 0.35 ? 'JUSTIFIED' : 'ABSENT') : 'PRESENT';
        if (s.id === streakId && i > lastDone - 4 && i <= lastDone) mark = i === lastDone - 3 ? 'PRESENT' : 'ABSENT';
        entries[s.id] = mark === 'JUSTIFIED' ? { mark, reason: r.pick(justificationReasons) } : { mark };
      }
      const hour = c.shift === 'Tarde' ? 16 : 11; // 13h/8h no horário de Brasília
      const at = `${date}T${hour}:${String(r.int(5, 40)).padStart(2, '0')}:00.000Z`;
      const id = attendanceSheetId(c.id, date);
      const done = status === 'COMPLETED';
      attendance.set(id, {
        id,
        classId: c.id,
        date,
        periodId: period.id,
        status,
        entries,
        rowVersion: done ? 2 : 1,
        updatedAt: at,
        updatedByName: teacher.name,
        completedAt: done ? at : null,
        completedByName: done ? teacher.name : null,
      });
      logs.set(id, [
        ...(done ? [{ id: `${id}-l2`, at, byName: teacher.name, summary: 'Chamada concluída' }] : []),
        { id: `${id}-l1`, at, byName: teacher.name, summary: 'Chamada iniciada' },
      ]);
    });
  }
  return { attendance, logs };
}

export const stageKindOf = (c: ClassGroup): StageKind => stages.find((s) => s.id === c.stageId)!.kind;
export const reportCardId = (studentId: string, periodId: string) => `rc-${studentId}-${periodId}`;

/** Pontos obtidos numa atividade que vale `max` (múltiplos de meio ponto). */
const grade = (r: ReturnType<typeof rng>, max: string) => {
  const frac = Math.min(1, Math.max(0.35, r.int(50, 100) / 100 - r.next() * 0.1));
  return (Math.round(Number(max) * frac * 2) / 2).toFixed(1);
};

/** Atividades de um componente num trimestre (modelo de demonstração da soma de pontos). */
export const assessmentTemplate = (cid: string, periodOrder: number): Omit<AssessmentEntry, 'status' | 'value'>[] => [
  { id: `${cid}-av1`, label: `Prova do ${periodOrder}º trimestre`, kind: 'REGULAR', weight: '4' },
  { id: `${cid}-trab`, label: 'Trabalho', kind: 'REGULAR', weight: '3' },
  { id: `${cid}-ativ`, label: 'Atividades', kind: 'REGULAR', weight: '2' },
  { id: `${cid}-part`, label: 'Participação', kind: 'REGULAR', weight: '1' },
  { id: `${cid}-rec`, label: 'Recuperação', kind: 'RECOVERY', weight: '10' },
];

function fundamentalDraft(r: ReturnType<typeof rng>, kind: StageKind, fill: number, periodOrder: number, list = components): FundamentalDraft {
  const comps: FundamentalDraft['components'] = {};
  let absences = 0;
  for (const c of list.filter((x) => x.stageKinds.includes(kind))) {
    const base = assessmentTemplate(c.id, periodOrder);
    const assessments = base.map((a): AssessmentEntry => {
      if (a.kind === 'RECOVERY') return { ...a, status: 'PENDING', value: '' };
      if (r.next() > fill) return { ...a, status: 'PENDING', value: '' };
      const roll = r.next();
      if (roll < 0.03) return { ...a, status: 'ABSENT', value: '' };
      if (roll < 0.05 && c.id === 'edf') return { ...a, status: 'EXEMPT', value: '' };
      return { ...a, status: 'GRADED', value: grade(r, a.weight) };
    });
    // Mesma ordem de sorteios de antes, para a semente gerar os mesmos alunos e notas.
    if (fill > 0) absences = Math.max(absences, r.int(0, 4));
    comps[c.id] = {
      assessments,
      opinion: fill >= 1 && r.next() < 0.3 ? r.pick(OPINIONS) : '',
    };
  }
  return { kind: 'FUNDAMENTAL', components: comps, attendance: fill > 0 ? { totalClasses: 50, absences } : { totalClasses: 0, absences: 0 }, generalOpinion: fill >= 1 ? r.pick(OPINIONS) : '' };
}

function infantilDraft(r: ReturnType<typeof rng>, fill: number, periodOrder: number): InfantilDraft {
  const fields: InfantilDraft['fields'] = {};
  for (const f of experienceFields) {
    const filled = r.next() <= fill;
    const level = Math.min(2, Math.max(0, periodOrder - 1 + (r.next() < 0.3 ? -1 : 0)));
    fields[f.id] = { indicatorId: filled ? indicators[level]!.id : null, observation: filled ? r.pick(OBS) : '' };
  }
  return {
    kind: 'INFANTIL',
    fields,
    attendance: fill > 0 ? { totalClasses: 62, absences: r.int(0, 6) } : { totalClasses: 0, absences: 0 },
    generalOpinion: fill >= 1 ? 'Criança acolhida pelo grupo, curiosa e participativa. Segue ampliando suas formas de expressão.' : '',
  };
}

export function createDb(seed = 2026, today = schoolToday()): Db {
  const r = rng(seed);
  const teachers: Teacher[] = Array.from({ length: 12 }, (_, i) => ({
    id: `t${i + 1}`,
    name: `${ADULT[(i * 7) % ADULT.length]} ${LAST[(i * 5 + 3) % LAST.length]}`,
  }));
  const spec: [string, string, ClassGroup['shift'], ClassGroup['illustration'], string[]][] = [
    ['Infantil 4 — Girassol', 'st-inf', 'Manhã', 'blocks', ['t1', 't2']],
    ['Infantil 5 — Ipê', 'st-inf', 'Tarde', 'sprout', ['t2']],
    ['1º ano A', 'st-ini', 'Manhã', 'pencil', ['t3']],
    ['3º ano B', 'st-ini', 'Tarde', 'book', ['t4']],
    ['5º ano A', 'st-ini', 'Manhã', 'star', ['t5', 't6']],
    ['6º ano A', 'st-fin', 'Manhã', 'globe', ['t7', 't8', 't9']],
    ['8º ano B', 'st-fin', 'Tarde', 'backpack', ['t8', 't10']],
    ['9º ano A', 'st-fin', 'Manhã', 'book', ['t11', 't12', 't7']],
  ];
  const classes: ClassGroup[] = spec.map(([name, stageId, shift, illustration, teacherIds], i) => ({
    id: `c${i + 1}`,
    schoolYearId: 'sy-2026',
    stageId,
    name,
    shift,
    teacherIds,
    illustration,
  }));

  const students: Student[] = [];
  const guardians = new Map<string, Guardian[]>();
  let reg = 26001;
  classes.forEach((c, ci) => {
    const kind = stageKindOf(c);
    const n = kind === 'INFANTIL' ? r.int(14, 18) : r.int(20, 28);
    const birthYear = 2026 - [4, 5, 6, 8, 10, 11, 13, 14][ci]!;
    for (let i = 0; i < n; i++) {
      const last = r.pick(LAST);
      const id = `s${students.length + 1}`;
      students.push({
        id,
        classId: c.id,
        name: `${r.pick(FIRST)} ${r.pick(LAST)} ${last}`,
        registration: `2026-${reg++}`,
        birthDate: `${birthYear}-${String(r.int(1, 12)).padStart(2, '0')}-${String(r.int(1, 28)).padStart(2, '0')}`,
      });
      guardians.set(
        id,
        Array.from({ length: r.int(1, 2) }, (_, gi) => ({ id: `${id}-g${gi}`, name: `${r.pick(ADULT)} ${last}`, relationship: gi === 0 ? 'Mãe' : 'Pai' })),
      );
    }
  });

  for (const id of demoFamily.studentIds) guardians.set(id, [{ ...demoFamily.guardian }, ...(guardians.get(id) ?? []).slice(1)]);

  const reportCards = new Map<string, ReportCardSummary>();
  const drafts = new Map<string, ReportCardDraft>();
  const changeLogs = new Map<string, ChangeLogEntry[]>();
  const currentStates: [ReportCardState, number, number][] = [
    // estado, peso, preenchimento
    ['DRAFT', 0.12, 0],
    ['IN_PROGRESS', 0.38, 0.6],
    ['RETURNED', 0.05, 0.95],
    ['AWAITING_REVIEW', 0.2, 1],
    ['APPROVED', 0.1, 1],
    ['PUBLISHED', 0.15, 1],
  ];

  for (const s of students) {
    const c = classes.find((x) => x.id === s.classId)!;
    const kind = stageKindOf(c);
    for (const p of periods) {
      let state: ReportCardState = 'PUBLISHED';
      let fill = 1;
      if (p.status === 'CURRENT') {
        let roll = r.next();
        for (const [st, w, f] of currentStates) {
          if ((roll -= w) <= 0) {
            state = st;
            fill = f;
            break;
          }
        }
        if (roll > 0) [state, fill] = ['IN_PROGRESS', 0.6];
      }
      const draft = kind === 'INFANTIL' ? infantilDraft(r, fill, p.order) : fundamentalDraft(r, kind, fill, p.order);
      if (fill === 1 && draft.kind === 'FUNDAMENTAL') {
        for (const comp of Object.values(draft.components)) {
          for (const a of comp.assessments) if (a.kind === 'REGULAR' && a.status === 'PENDING') Object.assign(a, { status: 'GRADED', value: grade(r, a.weight) });
        }
      }
      const id = reportCardId(s.id, p.id);
      const teacher = teachers.find((t) => t.id === c.teacherIds[0])!;
      // Trimestres encerrados: publicados alguns dias após o fim; atual: atualizado em novembro.
      const at = (
        p.status === 'CURRENT'
          ? new Date(Date.UTC(2026, 10, r.int(10, 26), r.int(11, 21), r.int(0, 59)))
          : new Date(Date.parse(`${p.endsOn}T00:00:00Z`) + (4 * 24 + r.int(11, 21)) * 3_600_000 + r.int(0, 59) * 60_000)
      ).toISOString();
      reportCards.set(id, {
        id,
        studentId: s.id,
        classId: c.id,
        periodId: p.id,
        state,
        updatedAt: at,
        updatedByName: teacher.name,
        rowVersion: state === 'DRAFT' ? 1 : r.int(3, 12),
        pendingCount: countPending(draft),
      });
      drafts.set(id, draft);
      changeLogs.set(
        id,
        state === 'DRAFT' ? [] : [{ id: `${id}-l1`, at, byName: teacher.name, summary: 'Registros atualizados' }],
      );
    }
  }
  const { attendance, logs: attendanceLogs } = attendanceHistory(seed, today, classes, students, teachers);
  return { teachers, classes, students, guardians, reportCards, drafts, changeLogs, attendance, attendanceLogs, care: careOf(seed, students), components: components.map((c) => ({ ...c, stageKinds: [...c.stageKinds] })), today };
}

/** Aluno matriculado pela secretaria: um boletim em branco por trimestre, como o banco cria na matrícula. */
export function enrollStudent(db: Db, s: Student, at: string) {
  const c = db.classes.find((x) => x.id === s.classId)!;
  const kind = stageKindOf(c);
  const r = rng(1);
  db.students.push(s);
  for (const p of periods) {
    const id = reportCardId(s.id, p.id);
    const draft = kind === 'INFANTIL' ? infantilDraft(r, 0, p.order) : fundamentalDraft(r, kind, 0, p.order, db.components);
    db.drafts.set(id, draft);
    db.changeLogs.set(id, []);
    db.reportCards.set(id, { id, studentId: s.id, classId: c.id, periodId: p.id, state: 'DRAFT', updatedAt: at, updatedByName: '—', rowVersion: 1, pendingCount: countPending(draft) });
  }
}
