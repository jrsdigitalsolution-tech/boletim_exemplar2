import type { Actor } from '@semear/contracts/permissions';
import type { Api, DashboardFilters, StudentQuery } from './types';

export * from './types';

/** Perfis de demonstração. Na Fase 2 o perfil e o escopo virão da sessão autenticada no servidor. */
export const demoActors = {
  gestor: { userId: 'g1', institutionId: 'inst-demo', role: 'gestor', classIds: [], studentIds: [] },
  professor: { userId: 't8', institutionId: 'inst-demo', role: 'professor', classIds: ['c6', 'c7'], studentIds: [] },
  /** Responsável fictícia com duas filhas: Infantil 5 (s18) e 3º ano B (s61). Conferido em mock-api.test.ts. */
  familia: { userId: 'r1', institutionId: 'inst-demo', role: 'responsavel', classIds: [], studentIds: ['s18', 's61'] },
} as const satisfies Record<string, Actor>;
export type DemoProfile = keyof typeof demoActors;

/** Estado de sessão mantido apenas em memória (nada em localStorage/sessionStorage). */
export const session = { actor: demoActors.gestor as Actor };

/**
 * A API simulada (dados sintéticos + motor de regras + validação) é carregada sob demanda,
 * fora do pacote inicial. Na Fase 2 este módulo passa a exportar um cliente HTTP.
 */
let impl: Promise<Api> | undefined;
const load = () => (impl ??= import('./mock-api').then((m) => m.createMockApi({ getActor: () => session.actor })));
export const api = new Proxy({} as Api, {
  get: (_t, method: keyof Api) =>
    async (...args: unknown[]) => {
      const a = await load();
      return (a[method] as (...x: unknown[]) => Promise<unknown>)(...args);
    },
});

export const qk = {
  context: ['context'] as const,
  dashboard: (f: DashboardFilters) => ['dashboard', f] as const,
  classes: ['classes'] as const,
  class: (id: string) => ['class', id] as const,
  students: (classId: string, q: StudentQuery) => ['students', classId, q] as const,
  student: (id: string) => ['student', id] as const,
  reportCard: (studentId: string, periodId: string) => ['reportCard', studentId, periodId] as const,
  versions: (studentId: string) => ['versions', studentId] as const,
  evolution: (studentId: string) => ['evolution', studentId] as const,
  reviewQueue: ['reviewQueue'] as const,
  attendanceDay: (classId: string, date: string) => ['attendanceDay', classId, date] as const,
  studentAttendance: (studentId: string) => ['studentAttendance', studentId] as const,
  annualReport: (studentId: string) => ['annualReport', studentId] as const,
  familyHome: ['familyHome'] as const,
  studentRecords: ['studentRecords'] as const,
  studentRecord: (id: string) => ['studentRecord', id] as const,
  staff: ['staff'] as const,
  subjects: ['subjects'] as const,
  agenda: (from: string, to: string) => ['agenda', from, to] as const,
  cashFlow: (year: string) => ['finance', 'flow', year] as const,
  cashEntries: (month: string) => ['finance', 'entries', month] as const,
  delinquency: ['finance', 'delinquency'] as const,
  familyAccount: (studentId: string) => ['finance', 'account', studentId] as const,
  birthdays: (month: string) => ['birthdays', month] as const,
};
