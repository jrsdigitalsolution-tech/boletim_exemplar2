import {
  ABSENCE_STREAK_ALERT,
  absenceStreak,
  attendanceEntriesSchema,
  attendanceIssues,
  attendanceMarkLabels,
  can,
  countPending,
  hashDocument,
  infantilDraftSchema,
  isEditable,
  isIsoDate,
  isSchoolDay,
  makeFundamentalDraftSchema,
  nextState,
  schoolDaysBetween,
  summarizeMarks,
  toAssessmentInput,
  TransitionError,
  type Activity,
  type Actor,
  type AttendanceEntries,
  type AttendanceEntry,
  type AttendanceSheet,
  type Json,
  type Permission,
  type PublishedVersion,
  type ReportCardDraft,
  type ReportCardState,
  type ReportCardSummary,
} from '@semear/contracts';
import { computeAnnualResult, computeAttendance, computePeriodResult, type PeriodResult } from '@semear/grading-engine';
import {
  attendanceSheetId,
  createDb,
  demoFamily,
  currentPeriodId,
  experienceFields,
  indicators,
  institution,
  periods,
  reportCardId,
  rule,
  schoolYears,
  stageKindOf,
  stages,
  type Db,
} from './seed';
import { createAgenda } from './mock-agenda';
import { createFinance } from './mock-finance';
import { schoolEvents } from './mock-events';
import { createRegistry } from './mock-registry';
import {
  ApiError,
  ConflictError,
  NetworkError,
  type Api,
  type AnnualReport,
  type AttendanceDay,
  type FamilyHome,
  type FamilyNotice,
  type AttendanceTotals,
  type ClassSummary,
  type Dashboard,
  type Evolution,
  type ReviewItem,
  type StudentAttendance,
  type StudentRow,
} from './types';

const clone = <T,>(v: T): T => structuredClone(v);
const fmtNow = () => new Date().toISOString();

export interface MockApiOptions {
  getActor: () => Actor;
  latencyMs?: [number, number];
  seed?: number;
  /** Dia letivo de referência (testes); padrão: hoje no fuso da instituição. */
  today?: string;
}

/**
 * Implementação em memória da API. Simula o comportamento do servidor:
 * autorização com escopo, máquina de estados, controle otimista de concorrência,
 * publicação transacional/idempotente e falhas de rede (navigator.onLine).
 * Nada é persistido no navegador: recarregar a página restaura os dados sintéticos.
 */
export function createMockApi({ getActor, latencyMs = [120, 280], seed, today }: MockApiOptions): Api {
  const db: Db = createDb(seed, today);
  const currentPeriod = periods.find((p) => p.id === currentPeriodId)!;
  const versions = new Map<string, PublishedVersion[]>(); // por aluno
  const idempotency = new Map<string, Promise<PublishedVersion>>();
  const publishing = new Set<string>();
  const activities: Activity[] = [];

  const wait = () => new Promise((r) => setTimeout(r, latencyMs[0] + Math.random() * (latencyMs[1] - latencyMs[0])));

  async function call<T>(fn: () => T | Promise<T>): Promise<T> {
    await ready;
    await wait();
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new NetworkError();
    return clone(await fn());
  }

  const actorName = (a: Actor) =>
    a.role === 'gestor'
      ? 'Gestão (demonstração)'
      : a.role === 'responsavel'
        ? a.userId === demoFamily.guardian.id
          ? demoFamily.guardian.name
          : 'Responsável'
        : (db.teachers.find((t) => t.id === a.userId)?.name ?? 'Usuário');

  function guard(permission: Permission, scope?: { classId?: string; studentId?: string }) {
    const actor = getActor();
    if (!can(actor, permission, scope ? { institutionId: institution.id, ...scope } : undefined)) {
      throw new ApiError(403, 'Você não tem permissão para acessar este recurso');
    }
    return actor;
  }

  const getStudentOr404 = (id: string) => {
    const s = db.students.find((x) => x.id === id);
    if (!s) throw new ApiError(404, 'Aluno não encontrado');
    return s;
  };
  const getRcOr404 = (id: string) => {
    const rc = db.reportCards.get(id);
    if (!rc) throw new ApiError(404, 'Boletim não encontrado');
    return rc;
  };

  function classSummary(classId: string): ClassSummary {
    const group = db.classes.find((c) => c.id === classId);
    if (!group) throw new ApiError(404, 'Turma não encontrada');
    const studs = db.students.filter((s) => s.classId === classId);
    const cards = studs.map((s) => db.reportCards.get(reportCardId(s.id, currentPeriodId))!);
    const today = sheetFor(classId, db.today);
    return {
      group,
      stage: stages.find((s) => s.id === group.stageId)!,
      teachers: db.teachers.filter((t) => group.teacherIds.includes(t.id)),
      studentCount: studs.length,
      currentPeriod,
      filledPercent: filledPercent(cards),
      attendanceToday: { date: db.today, status: today.status, marked: Object.values(today.entries).filter(Boolean).length },
      absenceAlerts: studs.filter((s) => streakOf(s.id, classId) >= ABSENCE_STREAK_ALERT).length,
    };
  }

  /* ---------- Chamada ---------- */

  const studentsOf = (classId: string) => db.students.filter((s) => s.classId === classId).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const periodOf = (date: string) => periods.find((p) => p.startsOn <= date && date <= p.endsOn);

  /** Chamada armazenada ou, se ainda não iniciada, uma folha vazia (não persistida). */
  function sheetFor(classId: string, date: string): AttendanceSheet {
    const id = attendanceSheetId(classId, date);
    return (
      db.attendance.get(id) ?? {
        id,
        classId,
        date,
        periodId: periodOf(date)?.id ?? currentPeriodId,
        status: 'NOT_STARTED',
        entries: {},
        rowVersion: 0,
        updatedAt: null,
        updatedByName: null,
        completedAt: null,
        completedByName: null,
      }
    );
  }

  function checkAttendanceDate(date: string) {
    if (!isIsoDate(date)) throw new ApiError(422, 'Data inválida');
    const period = periodOf(date);
    if (!period) throw new ApiError(404, 'Data fora do ano letivo');
    if (!isSchoolDay(date)) throw new ApiError(422, 'A data informada não é dia letivo');
    if (date > db.today) throw new ApiError(422, 'Não é possível registrar chamada de data futura');
    return period;
  }

  /** Marcações do aluno nas chamadas CONCLUÍDAS do período atual até `upTo`, em ordem cronológica. */
  const marksOf = (studentId: string, classId: string, upTo = db.today) =>
    schoolDaysBetween(currentPeriod.startsOn, upTo).map((d) => {
      const sh = db.attendance.get(attendanceSheetId(classId, d));
      return sh?.status === 'COMPLETED' ? (sh.entries[studentId] ?? null) : null;
    });
  const streakOf = (studentId: string, classId: string, upTo = db.today) => absenceStreak(marksOf(studentId, classId, upTo).map((e) => e?.mark));
  function totalsOf(studentId: string, classId: string): AttendanceTotals {
    const marks = marksOf(studentId, classId);
    const t = summarizeMarks(marks.map((e) => e?.mark));
    return { schoolDays: marks.length, recordedDays: t.recorded, present: t.present, absent: t.absent, justified: t.justified, absences: t.absences };
  }

  /**
   * A frequência do boletim vem da chamada diária: enquanto o boletim do período atual não é publicado,
   * o servidor a recalcula e ignora o que o cliente enviar.
   */
  function withRollAttendance<T extends ReportCardDraft>(rcId: string, draft: T): T {
    const rc = db.reportCards.get(rcId)!;
    if (rc.periodId !== currentPeriodId || isPublished(rc.state)) return draft;
    const t = totalsOf(rc.studentId, rc.classId);
    return { ...draft, attendance: { totalClasses: t.recordedDays, absences: t.absences } };
  }

  function validateEntries(classId: string, entries: AttendanceEntries): AttendanceEntries {
    const parsed = attendanceEntriesSchema.safeParse(entries);
    if (!parsed.success) throw new ApiError(422, 'Dados inválidos: ' + parsed.error.issues[0]?.message);
    const ids = new Set(studentsOf(classId).map((s) => s.id));
    if (Object.keys(parsed.data).some((id) => !ids.has(id))) throw new ApiError(422, 'Há registros de alunos que não pertencem à turma');
    return parsed.data;
  }

  /** Mesma verificação de escopo e de data para registrar ou corrigir; o período encerrado trava a chamada. */
  function prepareAttendanceWrite(classId: string, date: string, permission: (sheet: AttendanceSheet) => Permission, expected: number) {
    guard('attendance.view', { classId });
    const period = checkAttendanceDate(date);
    const sheet = sheetFor(classId, date);
    const actor = guard(permission(sheet), { classId });
    if (period.status !== 'CURRENT') throw new ApiError(423, 'Período encerrado: a chamada não pode mais ser alterada');
    if (sheet.rowVersion !== expected) throw new ConflictError(clone(sheet), sheet.rowVersion, 'A chamada foi alterada por outra pessoa');
    return { sheet, actor, at: fmtNow() };
  }

  const pushAttendanceLog = (sheetId: string, at: string, byName: string, summary: string) =>
    db.attendanceLogs.set(sheetId, [{ id: `${sheetId}-l${(db.attendanceLogs.get(sheetId)?.length ?? 0) + 1}`, at, byName, summary }, ...(db.attendanceLogs.get(sheetId) ?? [])]);

  const entryLabel = (e: AttendanceEntry | null | undefined) => (e ? attendanceMarkLabels[e.mark] : 'Sem marcação');
  const sameEntry = (a: AttendanceEntry | null | undefined, b: AttendanceEntry | null | undefined) =>
    a?.mark === b?.mark && (a?.mark !== 'JUSTIFIED' || a.reason === (b as typeof a).reason);
  const shortDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

  /** Preenchimento = boletins sem pendências (ou já encaminhados) sobre o total. */
  const filledPercent = (cards: ReportCardSummary[]) =>
    cards.length === 0 ? 0 : Math.round((cards.filter((c) => c.pendingCount === 0 || !isEditable(c.state)).length / cards.length) * 100);

  const visibleClassIds = (actor: Actor) => (actor.role === 'gestor' ? db.classes.map((c) => c.id) : [...actor.classIds]);

  function computeSnapshot(rcId: string, draft: ReportCardDraft): Json {
    const rc = db.reportCards.get(rcId)!;
    const s = db.students.find((x) => x.id === rc.studentId)!;
    const c = db.classes.find((x) => x.id === rc.classId)!;
    const p = periods.find((x) => x.id === rc.periodId)!;
    const results =
      draft.kind === 'FUNDAMENTAL'
        ? Object.fromEntries(
            Object.entries(draft.components).map(([cid, comp]) => {
              const r = computePeriodResult(rule, comp.assessments.map(toAssessmentInput));
              return [cid, { status: r.status, value: r.value }];
            }),
          )
        : {};
    return {
      institution: { id: institution.id, name: institution.name },
      student: { id: s.id, name: s.name, registration: s.registration },
      class: { id: c.id, name: c.name },
      period: { id: p.id, name: p.name, schoolYear: 2026 },
      rule: { id: rule.id, version: rule.version, label: rule.label },
      content: draft as unknown as Json,
      results,
    };
  }

  /**
   * Cria a versão publicada. O hash é calculado na hora (publicação real) ou adiado (versões
   * históricas da semente), pois crypto.subtle.digest é lento em alguns motores (WebKit ≈ 15 ms/chamada).
   */
  async function createVersion(rcId: string, publishedByName: string, approvedByName: string, at: string, deferHash = false): Promise<PublishedVersion> {
    const rc = db.reportCards.get(rcId)!;
    const list = versions.get(rc.studentId) ?? [];
    const prev = list.filter((v) => v.reportCardId === rcId);
    const draft = withRollAttendance(rcId, db.drafts.get(rcId)!);
    db.drafts.set(rcId, draft);
    const snapshot = computeSnapshot(rcId, draft);
    const v: PublishedVersion = {
      id: `v-${rcId}-${prev.length + 1}`,
      reportCardId: rcId,
      studentId: rc.studentId,
      periodId: rc.periodId,
      versionNumber: prev.length + 1,
      publishedAt: at,
      publishedByName,
      approvedByName,
      ruleLabel: rule.label,
      sha256: deferHash ? '' : await hashDocument({ ...(snapshot as object), publishedAt: at, versionNumber: prev.length + 1 } as Json),
      supersedesVersionId: prev.at(-1)?.id ?? null,
      current: true,
      snapshot: { ...(snapshot as object), publishedAt: at, versionNumber: prev.length + 1 } as Json,
    };
    prev.forEach((x) => (x.current = false));
    versions.set(rc.studentId, [...list, v]);
    return v;
  }

  const ready = (async () => {
    for (const rc of db.reportCards.values()) {
      if (rc.state === 'PUBLISHED') await createVersion(rc.id, 'Gestão escolar', 'Coordenação pedagógica', rc.updatedAt, true);
    }
  })();

  /** Calcula (uma vez) os hashes adiados das versões de um aluno. */
  async function ensureHashed(studentId: string) {
    await Promise.all(
      (versions.get(studentId) ?? []).filter((v) => !v.sha256).map(async (v) => (v.sha256 = await hashDocument(v.snapshot))),
    );
  }

  function logActivity(text: string, href?: string) {
    activities.unshift({ id: `act-${activities.length + 1}`, at: fmtNow(), actorName: actorName(getActor()), text, ...(href ? { href } : {}) });
  }

  function validateDraft(rcId: string, draft: ReportCardDraft) {
    const rc = getRcOr404(rcId);
    const kind = stageKindOf(db.classes.find((c) => c.id === rc.classId)!);
    if ((kind === 'INFANTIL') !== (draft.kind === 'INFANTIL')) throw new ApiError(422, 'Modelo de registro incompatível com a etapa');
    const parsed = draft.kind === 'INFANTIL' ? infantilDraftSchema.safeParse(draft) : makeFundamentalDraftSchema(rule).safeParse(draft);
    if (!parsed.success) throw new ApiError(422, 'Dados inválidos: ' + parsed.error.issues[0]?.message);
  }

  const isPublished = (state: ReportCardState) => state === 'PUBLISHED' || state === 'RECTIFIED';
  const tryPeriod = (assessments: Parameters<typeof toAssessmentInput>[0][]): PeriodResult | null => {
    try {
      return computePeriodResult(rule, assessments.map(toAssessmentInput));
    } catch {
      return null; // valores inválidos não entram no boletim
    }
  };
  const publishedAt = (studentId: string, rcId: string) =>
    (versions.get(studentId) ?? []).find((v) => v.reportCardId === rcId && v.current)?.publishedAt ?? null;

  function annualReport(studentId: string, actor: Actor): AnnualReport {
    const s = getStudentOr404(studentId);
    const c = db.classes.find((x) => x.id === s.classId)!;
    const stage = stages.find((x) => x.id === c.stageId)!;
    const cards = periods.map((p) => db.reportCards.get(reportCardId(studentId, p.id))!);
    const visibility = cards.map((rc): AnnualReport['periods'][number]['visibility'] =>
      isPublished(rc.state) ? 'PUBLISHED' : actor.role === 'responsavel' ? 'HIDDEN' : 'DRAFT',
    );
    const drafts = cards.map((rc, i) => (visibility[i] === 'HIDDEN' ? null : db.drafts.get(rc.id)!));
    const fund = drafts.map((d) => (d?.kind === 'FUNDAMENTAL' ? d : null));
    let totalClasses = 0;
    let absences = 0;
    for (const d of drafts) {
      if (!d) continue;
      totalClasses += d.attendance.totalClasses;
      absences += d.attendance.absences;
    }
    return {
      student: s,
      className: c.name,
      stageName: stage.name,
      stageKind: stage.kind,
      shift: c.shift,
      schoolYear: String(schoolYears[0]!.year),
      ruleLabel: rule.label,
      passingGrade: rule.passingGrade,
      periods: periods.map((p, i) => ({
        id: p.id,
        name: p.name,
        status: p.status,
        visibility: visibility[i]!,
        publishedAt: visibility[i] === 'PUBLISHED' ? publishedAt(studentId, cards[i]!.id) : null,
      })),
      components:
        stage.kind === 'INFANTIL'
          ? []
          : db.components.filter((c) => c.stageKinds.includes(stage.kind)).map((comp) => {
              const results = fund.map((d) => (d?.components[comp.id] ? tryPeriod(d.components[comp.id]!.assessments) : null));
              const complete = results.filter((r): r is PeriodResult => r?.status === 'COMPLETE');
              const all = results.every((r) => r?.status === 'COMPLETE');
              return {
                id: comp.id,
                name: comp.name,
                values: results.map((r) => (r?.status === 'COMPLETE' ? r.value : null)),
                mean: complete.length > 0 ? computeAnnualResult(rule, complete).value : null,
                outcome: all ? computeAnnualResult(rule, complete).outcome : 'INCOMPLETE',
              };
            }),
      fields:
        stage.kind === 'INFANTIL'
          ? experienceFields.map((f) => ({
              id: f.id,
              name: f.name,
              indicators: drafts.map((d) => {
                const id = d?.kind === 'INFANTIL' ? d.fields[f.id]?.indicatorId : null;
                return indicators.find((x) => x.id === id)?.label ?? null;
              }),
            }))
          : [],
      opinions: drafts.map((d) => d?.generalOpinion.trim() || null),
      attendance: { totalClasses, absences, percent: computeAttendance(rule, totalClasses, absences).percent },
    };
  }

  const registry = createRegistry(db, { call, guard: (p) => guard(p), actorName, now: fmtNow });
  const agenda = createAgenda(db, { call, guard: (p) => guard(p), actorName });
  const finance = createFinance(db, { call, guard: (p) => guard(p), actorName });
  const api: Api = {
    ...registry,
    ...agenda,
    ...finance,
    getContext: () =>
      call(() => ({
        today: db.today,
        institution,
        schoolYears,
        stages,
        periods,
        currentPeriodId,
        rule,
        components: db.components,
        experienceFields,
        indicators,
      })),

    getDashboard: (f) =>
      call((): Dashboard => {
        guard('dashboard.view');
        const actor = getActor();
        const periodId = f.periodId ?? currentPeriodId;
        const period = periods.find((p) => p.id === periodId)!;
        const classes = db.classes.filter(
          (c) => visibleClassIds(actor).includes(c.id) && (!f.stageId || c.stageId === f.stageId) && (!f.classId || c.id === f.classId),
        );
        const classIds = new Set(classes.map((c) => c.id));
        const studs = db.students.filter((s) => classIds.has(s.classId));
        const cards = studs.map((s) => db.reportCards.get(reportCardId(s.id, periodId))!);
        const byState = Object.fromEntries(
          (['DRAFT', 'IN_PROGRESS', 'AWAITING_REVIEW', 'RETURNED', 'APPROVED', 'PUBLISHED', 'RECTIFIED', 'ARCHIVED'] as ReportCardState[]).map((s) => [
            s,
            cards.filter((c) => c.state === s).length,
          ]),
        ) as Record<ReportCardState, number>;
        const start = Date.parse(period.startsOn);
        const end = Date.parse(period.endsOn);
        const elapsed = Math.round(Math.min(1, Math.max(0, (Date.now() - start) / (end - start))) * 100);
        const teacherIds = [...new Set(classes.flatMap((c) => c.teacherIds))];
        const sheets = classes.map((c) => ({ c, sheet: sheetFor(c.id, db.today) }));
        const marks = sheets.filter(({ sheet }) => sheet.status === 'COMPLETED').flatMap(({ sheet }) => Object.values(sheet.entries).filter(Boolean));
        const attendanceToday = {
          date: db.today,
          classes: classes.length,
          done: sheets.filter(({ sheet }) => sheet.status === 'COMPLETED').length,
          present: marks.filter((e) => e!.mark === 'PRESENT').length,
          absent: marks.filter((e) => e!.mark !== 'PRESENT').length,
          pending: sheets.filter(({ sheet }) => sheet.status !== 'COMPLETED').map(({ c }) => ({ classId: c.id, name: c.name })),
        };
        const familyEvents = schoolEvents
          .filter((e) => (e.endsOn ?? e.startsOn) >= db.today)
          .map(({ id, title, startsOn, endsOn, classIds }) => ({
            id,
            title,
            startsOn,
            endsOn,
            audience: classIds ? db.classes.filter((c) => classIds.includes(c.id)).map((c) => c.name).join(', ') : 'Toda a escola',
          }));
        return {
          attendanceToday,
          familyEvents,
          totals: { students: studs.length, teachers: teacherIds.length, classes: classes.length },
          byState,
          reportCardTotal: cards.length,
          period,
          periodElapsedPercent: period.status === 'CLOSED' ? 100 : elapsed,
          byClass: classes.map((c) => {
            const cc = cards.filter((x) => x.classId === c.id);
            const stage = stages.find((s) => s.id === c.stageId)!;
            return {
              classId: c.id,
              name: c.name,
              stageName: stage.name,
              stageKind: stage.kind,
              filledPercent: filledPercent(cc),
              total: cc.length,
              published: cc.filter((x) => x.state === 'PUBLISHED').length,
            };
          }),
          byTeacher: teacherIds.map((tid) => {
            const tc = classes.filter((c) => c.teacherIds.includes(tid));
            const cc = cards.filter((x) => tc.some((c) => c.id === x.classId));
            return {
              teacherId: tid,
              name: db.teachers.find((t) => t.id === tid)!.name,
              classNames: tc.map((c) => c.name),
              filledPercent: filledPercent(cc),
              pending: cc.filter((x) => isEditable(x.state) && x.pendingCount > 0).length,
            };
          }),
          activities: [
            ...activities.slice(0, 4),
            ...cards
              .filter((c) => c.state !== 'DRAFT')
              .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
              .slice(0, 6 - Math.min(4, activities.length))
              .map((c) => {
                const s = db.students.find((x) => x.id === c.studentId)!;
                return {
                  id: `a-${c.id}`,
                  at: c.updatedAt,
                  actorName: c.updatedByName,
                  text: `Atualizou o boletim de ${s.name.split(' ')[0]} (${db.classes.find((x) => x.id === c.classId)!.name})`,
                  href: `/turmas/${c.classId}/boletins/${c.periodId}?aluno=${c.studentId}`,
                };
              }),
          ],
          pendencies: [
            { id: 'review', text: 'Boletins aguardando revisão', count: byState.AWAITING_REVIEW, href: '/revisao' },
            { id: 'approved', text: 'Boletins aprovados aguardando publicação', count: byState.APPROVED, href: '/revisao' },
            { id: 'returned', text: 'Boletins devolvidos para correção', count: byState.RETURNED, href: '/turmas' },
            { id: 'draft', text: 'Boletins ainda não iniciados', count: byState.DRAFT, href: '/turmas' },
            ...(periodId === currentPeriodId
              ? [
                  {
                    id: 'attendance',
                    text: 'Chamadas de hoje ainda não concluídas',
                    count: classes.filter((c) => sheetFor(c.id, db.today).status !== 'COMPLETED').length,
                    href: '/turmas',
                  },
                  {
                    id: 'streak',
                    text: `Alunos com ${ABSENCE_STREAK_ALERT} ou mais faltas seguidas`,
                    count: studs.filter((s) => streakOf(s.id, s.classId) >= ABSENCE_STREAK_ALERT).length,
                    href: '/turmas',
                  },
                ]
              : []),
          ].filter((p) => p.count > 0),
        };
      }),

    listClasses: () =>
      call(() => {
        const actor = getActor();
        return visibleClassIds(actor)
          .filter((id) => can(actor, 'class.view', { institutionId: institution.id, classId: id }))
          .map(classSummary);
      }),

    getClass: (classId) =>
      call(() => {
        guard('class.view', { classId });
        return classSummary(classId);
      }),

    listStudents: (classId, q) =>
      call(() => {
        guard('student.view', { classId });
        const order: ReportCardState[] = ['RETURNED', 'DRAFT', 'IN_PROGRESS', 'AWAITING_REVIEW', 'APPROVED', 'PUBLISHED', 'RECTIFIED', 'ARCHIVED'];
        const norm = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
        let rows: StudentRow[] = db.students
          .filter((s) => s.classId === classId)
          .map((student) => ({
            student,
            reportCard: db.reportCards.get(reportCardId(student.id, currentPeriodId))!,
            absenceStreak: streakOf(student.id, classId),
            care: {
              healthAlert: !!db.care.get(student.id)?.health,
              pickupToday: db.care.get(student.id)?.pickupToday ?? null,
              authorizedPickups: db.guardians.get(student.id)?.length ?? 0,
            },
          }));
        if (q.q?.trim()) rows = rows.filter((r) => norm(r.student.name).includes(norm(q.q!)) || r.student.registration.includes(q.q!.trim()));
        if (q.status === 'pending') rows = rows.filter((r) => isEditable(r.reportCard.state));
        if (q.status === 'review') rows = rows.filter((r) => r.reportCard.state === 'AWAITING_REVIEW' || r.reportCard.state === 'APPROVED');
        if (q.status === 'published') rows = rows.filter((r) => r.reportCard.state === 'PUBLISHED');
        const dir = q.direction === 'descending' ? -1 : 1;
        rows.sort((a, b) => {
          if (q.sort === 'updated') return dir * a.reportCard.updatedAt.localeCompare(b.reportCard.updatedAt);
          if (q.sort === 'status') return dir * (order.indexOf(a.reportCard.state) - order.indexOf(b.reportCard.state));
          return dir * a.student.name.localeCompare(b.student.name, 'pt-BR');
        });
        const pageSize = q.pageSize ?? 12;
        const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
        const page = Math.min(Math.max(1, q.page ?? 1), pageCount);
        return { items: rows.slice((page - 1) * pageSize, page * pageSize), total: rows.length, page, pageCount };
      }),

    getStudent: (studentId) =>
      call(() => {
        const s = getStudentOr404(studentId);
        const actor = guard('student.view', { classId: s.classId, studentId });
        // Ficha da equipe: traz o boletim corrente e a frequência do rascunho, ainda não publicados.
        // A família usa só os endpoints do portal, que entregam apenas o que já foi publicado.
        if (actor.role === 'responsavel') throw new ApiError(403, 'Você não tem permissão para acessar este recurso');
        const current = db.reportCards.get(reportCardId(s.id, currentPeriodId))!;
        const draft = db.drafts.get(current.id)!;
        const att = withRollAttendance(current.id, draft).attendance;
        const birth = new Date(s.birthDate);
        const now = new Date();
        const age = now.getFullYear() - birth.getFullYear() - (now < new Date(now.getFullYear(), birth.getMonth(), birth.getDate()) ? 1 : 0);
        return {
          student: s,
          summary: classSummary(s.classId),
          ageYears: age,
          guardians: can(actor, 'guardians.view', { institutionId: institution.id, classId: s.classId }) ? (db.guardians.get(s.id) ?? []) : null,
          health: can(actor, 'guardians.view', { institutionId: institution.id, classId: s.classId }) ? (db.care.get(s.id)?.health ?? null) : null,
          currentReport: current,
          attendancePercent: computeAttendance(rule, att.totalClasses, att.absences).percent,
        };
      }),

    getReportCard: (studentId, periodId) =>
      call(() => {
        const s = getStudentOr404(studentId);
        const actor = guard('reportCard.view', { classId: s.classId, studentId });
        const id = reportCardId(studentId, periodId);
        const summary = getRcOr404(id);
        if (actor.role === 'responsavel' && !isPublished(summary.state)) throw new ApiError(404, 'Boletim ainda não publicado');
        const draft = withRollAttendance(id, db.drafts.get(id)!);
        db.drafts.set(id, draft);
        return {
          summary,
          draft,
          changeLog: db.changeLogs.get(id) ?? [],
          student: s,
          classSummary: classSummary(s.classId),
          period: periods.find((p) => p.id === periodId)!,
          attendanceSuggestion: periodId === currentPeriodId ? totalsOf(studentId, s.classId) : null,
        };
      }),

    saveDraft: (rcId, draft, expected) =>
      call(() => {
        const rc = getRcOr404(rcId);
        const actor = guard('reportCard.edit', { classId: rc.classId, studentId: rc.studentId });
        if (!isEditable(rc.state)) throw new ApiError(423, 'Boletim bloqueado para edição neste estado');
        if (rc.rowVersion !== expected) throw new ConflictError({ summary: clone(rc), draft: clone(db.drafts.get(rcId)!) }, rc.rowVersion);
        validateDraft(rcId, draft);
        draft = withRollAttendance(rcId, draft);
        const at = fmtNow();
        const next: ReportCardSummary = {
          ...rc,
          state: rc.state === 'DRAFT' ? nextState('DRAFT', 'START', { actor: actor.role }) : rc.state,
          rowVersion: rc.rowVersion + 1,
          updatedAt: at,
          updatedByName: actorName(actor),
          pendingCount: countPending(draft),
        };
        db.reportCards.set(rcId, next);
        db.drafts.set(rcId, clone(draft));
        db.changeLogs.set(rcId, [{ id: `${rcId}-l${next.rowVersion}`, at, byName: next.updatedByName, summary: 'Rascunho salvo automaticamente' }, ...(db.changeLogs.get(rcId) ?? [])]);
        return next;
      }),

    transition: (rcId, action, comment) =>
      call(() => {
        const rc = getRcOr404(rcId);
        const perm: Permission = action === 'APPROVE' || action === 'RETURN' || action === 'REOPEN' ? 'reportCard.review' : 'reportCard.edit';
        const actor = guard(perm, { classId: rc.classId, studentId: rc.studentId });
        try {
          const state = nextState(rc.state, action, { actor: actor.role, comment, complete: rc.pendingCount === 0 });
          const at = fmtNow();
          const next = { ...rc, state, rowVersion: rc.rowVersion + 1, updatedAt: at, updatedByName: actorName(actor) };
          db.reportCards.set(rcId, next);
          const label = { SUBMIT: 'Enviado para revisão', APPROVE: 'Aprovado', RETURN: 'Devolvido para correção', RESUME: 'Elaboração retomada', REOPEN: 'Reaberto', START: 'Iniciado', RECTIFY: 'Retificado', ARCHIVE: 'Arquivado' }[action];
          db.changeLogs.set(rcId, [{ id: `${rcId}-t${next.rowVersion}`, at, byName: next.updatedByName, summary: comment ? `${label}: ${comment}` : label }, ...(db.changeLogs.get(rcId) ?? [])]);
          const s = db.students.find((x) => x.id === rc.studentId)!;
          logActivity(`${label} — boletim de ${s.name.split(' ')[0]}`, `/alunos/${s.id}?aba=boletim`);
          return next;
        } catch (e) {
          if (e instanceof TransitionError) throw new ApiError(e.code === 'FORBIDDEN' ? 403 : 409, e.message);
          throw e;
        }
      }),

    publish: (rcId, key) =>
      call(() => {
        // Idempotência: a mesma chave devolve sempre o mesmo resultado, inclusive durante a execução.
        const existing = idempotency.get(key);
        if (existing) return existing;
        const rc = getRcOr404(rcId);
        const actor = guard('reportCard.publish', { classId: rc.classId, studentId: rc.studentId });
        if (publishing.has(rcId)) throw new ApiError(409, 'Publicação já em andamento para este boletim');
        let state: ReportCardState;
        try {
          state = nextState(rc.state, 'PUBLISH', { actor: actor.role, complete: rc.pendingCount === 0 });
        } catch (e) {
          if (e instanceof TransitionError) throw new ApiError(e.code === 'FORBIDDEN' ? 403 : 409, e.message);
          throw e;
        }
        publishing.add(rcId);
        const run = (async () => {
          // "Transação": versão imutável, hash e mudança de estado são confirmados juntos.
          const at = fmtNow();
          const reviewer = db.changeLogs.get(rcId)?.find((l) => l.summary.startsWith('Aprovado'))?.byName ?? 'Coordenação pedagógica';
          const v = await createVersion(rcId, actorName(actor), reviewer, at);
          db.reportCards.set(rcId, { ...rc, state, rowVersion: rc.rowVersion + 1, updatedAt: at, updatedByName: actorName(actor) });
          db.changeLogs.set(rcId, [{ id: `${rcId}-pub${v.versionNumber}`, at, byName: actorName(actor), summary: `Publicado (versão ${v.versionNumber})` }, ...(db.changeLogs.get(rcId) ?? [])]);
          const s = db.students.find((x) => x.id === rc.studentId)!;
          logActivity(`Publicou o boletim de ${s.name.split(' ')[0]}`, `/alunos/${s.id}?aba=historico`);
          return v;
        })().finally(() => publishing.delete(rcId));
        idempotency.set(key, run);
        run.catch(() => idempotency.delete(key));
        return run;
      }),

    listVersions: (studentId) =>
      call(async () => {
        const s = getStudentOr404(studentId);
        guard('reportCard.view', { classId: s.classId, studentId });
        await ensureHashed(studentId);
        return [...(versions.get(studentId) ?? [])].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
      }),

    getEvolution: (studentId) =>
      call((): Evolution => {
        const s = getStudentOr404(studentId);
        const actor = guard('student.view', { classId: s.classId, studentId });
        // Evolução usa rascunhos em elaboração: restrita à equipe (famílias usam o boletim anual publicado).
        if (actor.role === 'responsavel') throw new ApiError(403, 'Você não tem permissão para acessar este recurso');
        const kind = stageKindOf(db.classes.find((c) => c.id === s.classId)!);
        const drafts = periods.map((p) => db.drafts.get(reportCardId(studentId, p.id))!);
        if (kind === 'INFANTIL') {
          return {
            kind: 'INFANTIL',
            periods,
            fields: experienceFields.map((f) => ({
              id: f.id,
              name: f.name,
              indicators: drafts.map((d) => {
                const id = d.kind === 'INFANTIL' ? d.fields[f.id]?.indicatorId : null;
                return indicators.find((i) => i.id === id)?.label ?? null;
              }),
            })),
          };
        }
        return {
          kind: 'FUNDAMENTAL',
          periods,
          components: db.components.filter((c) => c.stageKinds.includes(kind)).map((c) => ({
            id: c.id,
            name: c.name,
            values: drafts.map((d) => {
              if (d.kind !== 'FUNDAMENTAL' || !d.components[c.id]) return null;
              return computePeriodResult(rule, d.components[c.id]!.assessments.map(toAssessmentInput)).value;
            }),
          })),
        };
      }),

    listReviewQueue: () =>
      call((): ReviewItem[] => {
        const actor = guard('reviewQueue.view');
        return [...db.reportCards.values()]
          .filter((rc) => (rc.state === 'AWAITING_REVIEW' || rc.state === 'APPROVED') && visibleClassIds(actor).includes(rc.classId))
          .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))
          .map((summary) => ({
            summary,
            studentName: db.students.find((s) => s.id === summary.studentId)!.name,
            className: db.classes.find((c) => c.id === summary.classId)!.name,
            periodName: periods.find((p) => p.id === summary.periodId)!.name,
          }));
      }),

    simulateConcurrentEdit: (rcId) =>
      call(() => {
        const rc = getRcOr404(rcId);
        guard('reportCard.edit', { classId: rc.classId, studentId: rc.studentId });
        if (!isEditable(rc.state)) return;
        const draft = clone(db.drafts.get(rcId)!);
        draft.generalOpinion = `${draft.generalOpinion} [Ajuste simultâneo feito pela coordenação]`.trim();
        const at = fmtNow();
        db.drafts.set(rcId, draft);
        db.reportCards.set(rcId, { ...rc, rowVersion: rc.rowVersion + 1, updatedAt: at, updatedByName: 'Coordenação (simulação)', pendingCount: countPending(draft) });
        db.changeLogs.set(rcId, [{ id: `${rcId}-sim${rc.rowVersion + 1}`, at, byName: 'Coordenação (simulação)', summary: 'Edição simultânea (simulação)' }, ...(db.changeLogs.get(rcId) ?? [])]);
      }),

    getAttendanceDay: (classId, date) =>
      call((): AttendanceDay => {
        guard('attendance.view', { classId });
        if (!db.classes.some((c) => c.id === classId)) throw new ApiError(404, 'Turma não encontrada');
        const period = checkAttendanceDate(date);
        const sheet = sheetFor(classId, date);
        return {
          sheet,
          today: db.today,
          period,
          students: studentsOf(classId).map((student) => ({ student, absenceStreak: streakOf(student.id, classId, date) })),
          days: schoolDaysBetween(period.startsOn, period.status === 'CURRENT' ? db.today : period.endsOn).map((d) => ({ date: d, status: sheetFor(classId, d).status })),
          changeLog: db.attendanceLogs.get(sheet.id) ?? [],
        };
      }),

    saveAttendance: (classId, date, entries, expected) =>
      call(() => {
        const { sheet, actor, at } = prepareAttendanceWrite(classId, date, () => 'attendance.take', expected);
        if (sheet.status === 'COMPLETED') throw new ApiError(409, 'Chamada já concluída. Use "Corrigir chamada" para alterá-la.');
        const clean = validateEntries(classId, entries);
        const next: AttendanceSheet = { ...sheet, status: 'IN_PROGRESS', entries: clean, rowVersion: sheet.rowVersion + 1, updatedAt: at, updatedByName: actorName(actor) };
        db.attendance.set(sheet.id, next);
        if (sheet.status === 'NOT_STARTED') pushAttendanceLog(sheet.id, at, next.updatedByName!, 'Chamada iniciada');
        return next;
      }),

    completeAttendance: (classId, date, entries, expected) =>
      call(() => {
        const { sheet, actor, at } = prepareAttendanceWrite(classId, date, (sh) => (sh.status === 'COMPLETED' ? 'attendance.correct' : 'attendance.take'), expected);
        const clean = validateEntries(classId, entries);
        const studs = studentsOf(classId);
        const issues = attendanceIssues(clean, studs.map((s) => s.id));
        if (issues.unmarked.length > 0) throw new ApiError(422, `${issues.unmarked.length} ${issues.unmarked.length === 1 ? 'aluno sem marcação' : 'alunos sem marcação'}`);
        if (issues.missingReason.length > 0) throw new ApiError(422, 'Informe o motivo de todas as faltas justificadas');
        const by = actorName(actor);
        const className = db.classes.find((c) => c.id === classId)!.name;
        const href = `/turmas/${classId}/chamada?data=${date}`;
        if (sheet.status === 'COMPLETED') {
          const changes = studs
            .filter((s) => !sameEntry(sheet.entries[s.id], clean[s.id]))
            .map((s) => `${s.name.split(' ')[0]}: ${entryLabel(sheet.entries[s.id])} → ${entryLabel(clean[s.id])}`);
          if (changes.length === 0) return sheet; // nada mudou: nenhuma nova versão
          const next: AttendanceSheet = { ...sheet, entries: clean, rowVersion: sheet.rowVersion + 1, updatedAt: at, updatedByName: by };
          db.attendance.set(sheet.id, next);
          pushAttendanceLog(sheet.id, at, by, `Correção — ${changes.join('; ')}`);
          logActivity(`Corrigiu a chamada de ${className} (${shortDate(date)})`, href);
          return next;
        }
        const next: AttendanceSheet = { ...sheet, status: 'COMPLETED', entries: clean, rowVersion: sheet.rowVersion + 1, updatedAt: at, updatedByName: by, completedAt: at, completedByName: by };
        db.attendance.set(sheet.id, next);
        pushAttendanceLog(sheet.id, at, by, 'Chamada concluída');
        logActivity(`Concluiu a chamada de ${className} (${shortDate(date)})`, href);
        return next;
      }),

    getAnnualReport: (studentId) =>
      call(() => {
        const s = getStudentOr404(studentId);
        const actor = guard('reportCard.view', { classId: s.classId, studentId });
        return annualReport(studentId, actor);
      }),

    getFamilyHome: () =>
      call((): FamilyHome => {
        const actor = guard('portal.view');
        const notices: FamilyNotice[] = [];
        const children = actor.studentIds.map((id) => {
          const s = getStudentOr404(id);
          guard('student.view', { classId: s.classId, studentId: id });
          const c = db.classes.find((x) => x.id === s.classId)!;
          const stage = stages.find((x) => x.id === c.stageId)!;
          const first = s.name.split(' ')[0]!;
          const totals = totalsOf(id, c.id);
          const published = periods
            .map((p) => ({ p, rc: db.reportCards.get(reportCardId(id, p.id))! }))
            .filter(({ rc }) => isPublished(rc.state))
            .map(({ p, rc }) => ({ periodId: p.id, periodName: p.name, publishedAt: publishedAt(id, rc.id) ?? rc.updatedAt }));
          for (const r of published) {
            notices.push({
              id: `n-rc-${id}-${r.periodId}`,
              at: r.publishedAt,
              kind: 'REPORT',
              studentId: id,
              title: `Boletim do ${r.periodName} disponível`,
              text: `O boletim de ${first} já pode ser consultado e baixado.`,
              href: `/familia/${id}/boletim`,
            });
          }
          // Aviso de falta somente no portal (decisão do proprietário): uma entrada por falta do trimestre atual.
          for (const date of schoolDaysBetween(currentPeriod.startsOn, db.today)) {
            const sh = db.attendance.get(attendanceSheetId(c.id, date));
            const e = sh?.status === 'COMPLETED' ? sh.entries[id] : null;
            if (!e || e.mark === 'PRESENT') continue;
            const justified = e.mark === 'JUSTIFIED';
            notices.push({
              id: `n-att-${id}-${date}`,
              at: sh!.completedAt ?? `${date}T12:00:00.000Z`,
              kind: justified ? 'JUSTIFIED' : 'ABSENCE',
              studentId: id,
              title: justified ? 'Falta justificada' : 'Falta registrada',
              text: `${first} não esteve presente em ${shortDate(date)}.`,
              href: `/familia/${id}/frequencia`,
            });
          }
          return {
            student: s,
            className: c.name,
            stageName: stage.name,
            stageKind: stage.kind,
            shift: c.shift,
            illustration: c.illustration,
            teachers: db.teachers.filter((t) => c.teacherIds.includes(t.id)).map((t) => t.name),
            currentPeriodName: currentPeriod.name,
            attendancePercent: totals.recordedDays > 0 ? computeAttendance(rule, totals.recordedDays, totals.absences).percent : null,
            absencesInPeriod: totals.absences,
            latestReport: published.at(-1) ?? null,
          };
        });
        // Eventos especiais: só os que valem para os filhos da família e ainda não terminaram.
        const events = schoolEvents
          .filter((e) => (e.endsOn ?? e.startsOn) >= db.today)
          .map(({ classIds, ...e }) => ({
            ...e,
            audience: classIds ? db.classes.filter((c) => classIds.includes(c.id)).map((c) => c.name).join(', ') : 'Toda a escola',
            studentIds: children.filter((c) => !classIds || classIds.includes(c.student.classId)).map((c) => c.student.id),
          }))
          .filter((e) => e.studentIds.length > 0)
          .sort((a, b) => a.startsOn.localeCompare(b.startsOn));
        return { guardianName: actorName(actor), children, notices: notices.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 30), events };
      }),

    getStudentAttendance: (studentId) =>
      call((): StudentAttendance => {
        const s = getStudentOr404(studentId);
        guard('attendance.view', { classId: s.classId, studentId });
        const totals = totalsOf(s.id, s.classId);
        return {
          period: currentPeriod,
          today: db.today,
          totals,
          percent: totals.recordedDays > 0 ? computeAttendance(rule, totals.recordedDays, totals.absences).percent : null,
          absenceStreak: streakOf(s.id, s.classId),
          days: schoolDaysBetween(currentPeriod.startsOn, currentPeriod.endsOn).map((date) => {
            const sh = date > db.today ? undefined : db.attendance.get(attendanceSheetId(s.classId, date));
            const e = sh?.status === 'COMPLETED' ? (sh.entries[s.id] ?? null) : null;
            const recordedAt = e ? sh!.completedAt : null;
            const correctedAt = e && sh!.updatedAt && sh!.updatedAt !== sh!.completedAt ? sh!.updatedAt : null;
            return { date, mark: e?.mark ?? null, reason: e?.mark === 'JUSTIFIED' ? e.reason : null, future: date > db.today, recordedAt, correctedAt };
          }),
        };
      }),
  };
  return api;
}
