import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hashDocument, type Actor } from '@semear/contracts';
import { createMockApi } from './mock-api';
import { createDb, currentPeriodId, demoFamily, reportCardId, schoolToday } from './seed';
import { demoActors } from './index';
import { ApiError, ConflictError, NetworkError } from './types';

const gestor: Actor = { userId: 'g1', institutionId: 'inst-demo', role: 'gestor', classIds: [], studentIds: [] };
const professor: Actor = { userId: 't3', institutionId: 'inst-demo', role: 'professor', classIds: ['c3'], studentIds: [] };
const coord: Actor = { userId: 'k1', institutionId: 'inst-demo', role: 'coordenador', classIds: ['c3'], studentIds: [] };

const TODAY = '2026-11-27'; // sexta-feira no 4º bimestre

function setup(seed = 7) {
  let actor = gestor;
  const api = createMockApi({ getActor: () => actor, latencyMs: [0, 0], seed, today: TODAY });
  const db = createDb(seed, TODAY);
  return { api, db, as: (a: Actor) => (actor = a) };
}

const statusOf = async (p: Promise<unknown>) => {
  try {
    await p;
    return 200;
  } catch (e) {
    return e instanceof ApiError ? e.status : -1;
  }
};

describe('API simulada — autorização e isolamento', () => {
  it('dados sintéticos são determinísticos', () => {
    expect(createDb(1).students.map((s) => s.name)).toEqual(createDb(1).students.map((s) => s.name));
  });

  it('professor só acessa turmas atribuídas (IDOR/BOLA)', async () => {
    const { api, db, as } = setup();
    as(professor);
    const outsider = db.students.find((s) => s.classId !== 'c3')!;
    const own = db.students.find((s) => s.classId === 'c3')!;
    expect((await api.listClasses()).map((c) => c.group.id)).toEqual(['c3']);
    expect(await statusOf(api.getClass('c1'))).toBe(403);
    expect(await statusOf(api.listStudents('c1', {}))).toBe(403);
    expect(await statusOf(api.getStudent(outsider.id))).toBe(403);
    expect(await statusOf(api.getReportCard(outsider.id, currentPeriodId))).toBe(403);
    expect(await statusOf(api.getStudent(own.id))).toBe(200);
    expect(await statusOf(api.getDashboard({}))).toBe(403);
  });

  it('simulação de edição simultânea exige permissão de editar o boletim da turma', async () => {
    const { api, db, as } = setup();
    const outsider = db.students.find((s) => s.classId !== 'c3')!;
    const own = db.students.find((s) => s.classId === 'c3')!;
    as(professor);
    const before = (await api.getReportCard(own.id, currentPeriodId)).summary.rowVersion;
    expect(await statusOf(api.simulateConcurrentEdit(reportCardId(outsider.id, currentPeriodId)))).toBe(403);
    expect(await statusOf(api.simulateConcurrentEdit(reportCardId(own.id, currentPeriodId)))).toBe(200);
    expect((await api.getReportCard(own.id, currentPeriodId)).summary.rowVersion).toBe(before + 1);
    as(gestor);
    const untouched = (await api.getReportCard(outsider.id, currentPeriodId)).summary;
    expect(untouched.updatedByName).not.toBe('Coordenação (simulação)');
  });

  it('dados de responsáveis só para quem tem permissão', async () => {
    const { api, db, as } = setup();
    const own = db.students.find((s) => s.classId === 'c3')!;
    expect((await api.getStudent(own.id)).guardians).not.toBeNull();
    as(professor);
    expect((await api.getStudent(own.id)).guardians).toBeNull();
  });

  it('permissão revogada deixa de produzir efeito na requisição seguinte', async () => {
    const { api, as } = setup();
    as(professor);
    expect(await statusOf(api.getClass('c3'))).toBe(200);
    as({ ...professor, classIds: [] });
    expect(await statusOf(api.getClass('c3'))).toBe(403);
  });
});

describe('API simulada — boletins', () => {
  const editable = (db: ReturnType<typeof createDb>) =>
    [...db.reportCards.values()].find((r) => r.periodId === currentPeriodId && r.state === 'IN_PROGRESS' && r.classId === 'c3')!;

  it('controle otimista: versão desatualizada gera conflito e não sobrescreve', async () => {
    const { api, db } = setup();
    const rc = editable(db);
    const detail = await api.getReportCard(rc.studentId, currentPeriodId);
    const saved = await api.saveDraft(rc.id, detail.draft, detail.summary.rowVersion);
    expect(saved.rowVersion).toBe(detail.summary.rowVersion + 1);
    const err = await api.saveDraft(rc.id, { ...detail.draft, generalOpinion: 'sobrescrita' }, detail.summary.rowVersion).catch((e) => e);
    expect(err).toBeInstanceOf(ConflictError);
    expect((err as ConflictError).server.summary.rowVersion).toBe(saved.rowVersion);
    expect((await api.getReportCard(rc.studentId, currentPeriodId)).draft.generalOpinion).not.toBe('sobrescrita');
  });

  it('servidor revalida os dados (nota fora da escala é rejeitada)', async () => {
    const { api, db } = setup();
    const rc = editable(db);
    const d = await api.getReportCard(rc.studentId, currentPeriodId);
    if (d.draft.kind !== 'FUNDAMENTAL') throw new Error('esperado fundamental');
    const bad = structuredClone(d.draft);
    Object.values(bad.components)[0]!.assessments[0] = { ...Object.values(bad.components)[0]!.assessments[0]!, status: 'GRADED', value: '11' };
    expect(await statusOf(api.saveDraft(rc.id, bad, d.summary.rowVersion))).toBe(422);
  });

  it('fluxo completo, publicação idempotente sob cliques concorrentes e imutabilidade', async () => {
    const { api, db, as } = setup();
    const rc = editable(db);
    const d = await api.getReportCard(rc.studentId, currentPeriodId);
    if (d.draft.kind !== 'FUNDAMENTAL') throw new Error('esperado fundamental');
    const full = structuredClone(d.draft);
    // O cliente tenta impor a frequência; o servidor a substitui pelos totais da chamada diária.
    full.attendance = { totalClasses: 40, absences: 40 };
    for (const c of Object.values(full.components)) {
      for (const a of c.assessments) if (a.kind === 'REGULAR') Object.assign(a, { status: 'GRADED', value: a.weight });
    }
    full.generalOpinion = 'Parecer de teste (fictício).';
    as(professor);
    const saved = await api.saveDraft(rc.id, full, d.summary.rowVersion);
    expect(saved.pendingCount).toBe(0);
    const roll = d.attendanceSuggestion!;
    expect((await api.getReportCard(rc.studentId, currentPeriodId)).draft.attendance).toEqual({ totalClasses: roll.recordedDays, absences: roll.absences });
    expect((await api.transition(rc.id, 'SUBMIT')).state).toBe('AWAITING_REVIEW');
    expect(await statusOf(api.transition(rc.id, 'APPROVE'))).toBe(403);
    as(coord);
    expect((await api.transition(rc.id, 'APPROVE')).state).toBe('APPROVED');
    expect(await statusOf(api.publish(rc.id, 'k-coord'))).toBe(403);
    as(gestor);
    const [a, b, c] = await Promise.all([api.publish(rc.id, 'k1'), api.publish(rc.id, 'k1'), api.publish(rc.id, 'k1')]);
    expect(a.id).toBe(b.id);
    expect(b.id).toBe(c.id);
    expect(await statusOf(api.publish(rc.id, 'k2'))).toBe(409);
    const versions = (await api.listVersions(rc.studentId)).filter((v) => v.reportCardId === rc.id);
    expect(versions).toHaveLength(1);
    expect(await hashDocument(versions[0]!.snapshot)).toBe(versions[0]!.sha256);
    const after = await api.getReportCard(rc.studentId, currentPeriodId);
    expect(after.summary.state).toBe('PUBLISHED');
    expect(await statusOf(api.saveDraft(rc.id, full, after.summary.rowVersion))).toBe(423);
  });

  it('envio com pendências é bloqueado pela validação de completude', async () => {
    const { api, db } = setup();
    const rc = [...db.reportCards.values()].find((r) => r.periodId === currentPeriodId && r.state === 'IN_PROGRESS' && r.pendingCount > 0)!;
    expect(await statusOf(api.transition(rc.id, 'SUBMIT'))).toBe(409);
  });

  it('educação infantil não aceita modelo de notas', async () => {
    const { api, db } = setup();
    const inf = [...db.reportCards.values()].find((r) => r.classId === 'c1' && r.periodId === currentPeriodId && r.state === 'IN_PROGRESS')!;
    const fund = [...db.reportCards.values()].find((r) => r.classId === 'c3')!;
    const fundDraft = (await api.getReportCard(fund.studentId, fund.periodId)).draft;
    const detail = await api.getReportCard(inf.studentId, currentPeriodId);
    expect(detail.draft.kind).toBe('INFANTIL');
    expect(await statusOf(api.saveDraft(inf.id, fundDraft, detail.summary.rowVersion))).toBe(422);
  });

  it('versões publicadas carregadas na inicialização têm hash íntegro', async () => {
    const { api, db } = setup();
    const s = db.students[0]!;
    const versions = await api.listVersions(s.id);
    expect(versions.length).toBeGreaterThanOrEqual(2);
    for (const v of versions) expect(await hashDocument(v.snapshot)).toBe(v.sha256);
    expect(db.reportCards.get(reportCardId(s.id, 'p1'))!.state).toBe('PUBLISHED');
  });
});

describe('API simulada — chamada diária', () => {
  const profC6: Actor = { userId: 't8', institutionId: 'inst-demo', role: 'professor', classIds: ['c6', 'c7'], studentIds: [] };
  const coordC6: Actor = { ...coord, classIds: ['c6'] };
  const allPresent = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, { mark: 'PRESENT' as const }]));

  it('"hoje" letivo recua do fim de semana para a sexta e respeita o período', () => {
    expect(schoolToday(new Date('2026-11-29T15:00:00Z'))).toBe('2026-11-27'); // domingo
    expect(schoolToday(new Date('2026-11-28T02:30:00Z'))).toBe('2026-11-27'); // sexta 23h30 em Brasília
    expect(schoolToday(new Date('2027-03-10T12:00:00Z'))).toBe('2026-12-18'); // após o período
  });

  it('escopo: docente só na própria turma; coordenação só consulta; gestão não registra do zero', async () => {
    const { api, as } = setup();
    as(profC6);
    const day = await api.getAttendanceDay('c6', TODAY);
    expect(day.sheet.status).toBe('NOT_STARTED');
    expect(await statusOf(api.getAttendanceDay('c1', TODAY))).toBe(403);
    expect(await statusOf(api.saveAttendance('c1', TODAY, {}, 0))).toBe(403);
    as(coordC6);
    expect(await statusOf(api.getAttendanceDay('c6', TODAY))).toBe(200);
    expect(await statusOf(api.saveAttendance('c6', TODAY, {}, 0))).toBe(403);
    as(gestor);
    expect(await statusOf(api.saveAttendance('c6', TODAY, {}, 0))).toBe(403);
    expect(await statusOf(api.completeAttendance('c6', TODAY, allPresent(day.students.map((x) => x.student.id)), 0))).toBe(403);
  });

  it('datas: futuro, fim de semana, inválida e período encerrado', async () => {
    const { api, as } = setup();
    as(profC6);
    expect(await statusOf(api.getAttendanceDay('c6', '2026-11-30'))).toBe(422);
    expect(await statusOf(api.getAttendanceDay('c6', '2026-11-28'))).toBe(422);
    expect(await statusOf(api.getAttendanceDay('c6', '2026-02-30'))).toBe(422);
    expect(await statusOf(api.getAttendanceDay('c6', '2025-12-01'))).toBe(404);
    expect(await statusOf(api.getAttendanceDay('c6', '2026-06-01'))).toBe(200); // consulta do período encerrado
    expect(await statusOf(api.saveAttendance('c6', '2026-06-01', {}, 0))).toBe(423);
  });

  it('rascunho com controle otimista; conclusão exige todos marcados e motivo', async () => {
    const { api, as } = setup();
    as(profC6);
    const { students } = await api.getAttendanceDay('c6', TODAY);
    const ids = students.map((x) => x.student.id);
    const draft = await api.saveAttendance('c6', TODAY, { [ids[0]!]: { mark: 'ABSENT' } }, 0);
    expect(draft).toMatchObject({ status: 'IN_PROGRESS', rowVersion: 1 });
    expect(await api.saveAttendance('c6', TODAY, {}, 0).catch((e) => e)).toBeInstanceOf(ConflictError);
    expect(await statusOf(api.completeAttendance('c6', TODAY, { [ids[0]!]: { mark: 'ABSENT' } }, 1))).toBe(422);
    const noReason = { ...allPresent(ids), [ids[1]!]: { mark: 'JUSTIFIED' as const, reason: null } };
    expect(await statusOf(api.completeAttendance('c6', TODAY, noReason, 1))).toBe(422);
    expect(await statusOf(api.saveAttendance('c6', TODAY, { intruso: { mark: 'PRESENT' } }, 1))).toBe(422);
    expect(await statusOf(api.saveAttendance('c6', TODAY, { [ids[0]!]: { mark: 'LATE' } } as never, 1))).toBe(422);
    const done = await api.completeAttendance('c6', TODAY, { ...noReason, [ids[1]!]: { mark: 'JUSTIFIED', reason: 'CERTIFICATE' } }, 1);
    expect(done).toMatchObject({ status: 'COMPLETED', rowVersion: 2, completedByName: expect.any(String) });
    expect(await statusOf(api.saveAttendance('c6', TODAY, allPresent(ids), 2))).toBe(409); // concluída: só via correção
    expect((await api.getClass('c6')).attendanceToday.status).toBe('COMPLETED');
  });

  it('correção pela gestão fica auditada; sem alteração não cria versão', async () => {
    const { api, db } = setup();
    const sheet = db.attendance.get(`att-c3-${TODAY}`)!;
    expect(sheet.status).toBe('COMPLETED');
    const [first] = Object.keys(sheet.entries);
    expect((await api.completeAttendance('c3', TODAY, sheet.entries, sheet.rowVersion)).rowVersion).toBe(sheet.rowVersion);
    const flipped = { ...sheet.entries, [first!]: { mark: sheet.entries[first!]!.mark === 'PRESENT' ? ('ABSENT' as const) : ('PRESENT' as const) } };
    const corrected = await api.completeAttendance('c3', TODAY, flipped, sheet.rowVersion);
    expect(corrected.rowVersion).toBe(sheet.rowVersion + 1);
    expect(corrected.completedAt).toBe(sheet.completedAt); // conclusão original preservada
    const day = await api.getAttendanceDay('c3', TODAY);
    expect(day.changeLog[0]!.summary).toMatch(/^Correção — .+: (Presente → Falta|Falta → Presente|Falta justificada → Presente)$/);
    expect(day.changeLog[0]!.byName).toBe('Gestão (demonstração)');
  });

  it('faltas seguidas e sugestão de frequência derivam só das chamadas concluídas', async () => {
    const { api, db, as } = setup();
    as(profC6);
    const rows = (await api.listStudents('c6', { pageSize: 100 })).items;
    const flagged = rows.filter((r) => r.absenceStreak >= 3);
    expect(flagged.length).toBeGreaterThanOrEqual(1);
    expect((await api.getClass('c6')).absenceAlerts).toBe(flagged.length);
    const s = flagged[0]!.student;
    const att = await api.getStudentAttendance(s.id);
    expect(att.absenceStreak).toBe(flagged[0]!.absenceStreak);
    const detail = await api.getReportCard(s.id, currentPeriodId);
    expect(detail.attendanceSuggestion).toEqual(att.totals);
    // A frequência do boletim do período atual é a da chamada diária (publicado, fica a da publicação).
    if (!['PUBLISHED', 'RECTIFIED'].includes(detail.summary.state))
      expect(detail.draft.attendance).toEqual({ totalClasses: att.totals.recordedDays, absences: att.totals.absences });
    expect(att.totals.recordedDays).toBe(att.days.filter((d) => d.mark).length);
    expect(att.totals.schoolDays).toBe(att.days.filter((d) => !d.future).length);
    expect(att.days.filter((d) => d.future).every((d) => d.mark === null)).toBe(true);
    // Hoje ainda pendente em c6: não entra no total registrado.
    expect(db.attendance.has(`att-c6-${TODAY}`)).toBe(false);
    expect((await api.getReportCard(s.id, 'p1')).attendanceSuggestion).toBeNull();
  });
});

describe('API simulada — falha de conexão', () => {
  let spy: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    spy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  });
  afterEach(() => spy.mockRestore());

  it('sem conexão as chamadas falham explicitamente (nunca silenciosamente)', async () => {
    const { api } = setup();
    await expect(api.listClasses()).rejects.toBeInstanceOf(NetworkError);
  });
});

describe('API simulada — portal das famílias', () => {
  const familia: Actor = { ...demoActors.familia, studentIds: [...demoActors.familia.studentIds] };
  const family = () => {
    const t = setup(2026); // a família de demonstração existe na semente padrão
    t.as(familia);
    return t;
  };

  it('ficha da equipe (boletim corrente e frequência do rascunho) é negada à família, mesmo para a própria filha', async () => {
    const { api } = family();
    for (const id of familia.studentIds) expect(await statusOf(api.getStudent(id))).toBe(403);
  });

  it('família de demonstração: duas filhas (Infantil e Fundamental) vinculadas à responsável', () => {
    const db = createDb(2026, TODAY);
    expect(familia.studentIds).toEqual([...demoFamily.studentIds]);
    const stageOf = (id: string) => db.classes.find((c) => c.id === db.students.find((s) => s.id === id)!.classId)!.stageId;
    expect(familia.studentIds.map(stageOf)).toEqual(['st-inf', 'st-ini']);
    for (const id of familia.studentIds) expect(db.guardians.get(id)![0]).toMatchObject({ id: 'r1', name: demoFamily.guardian.name });
  });

  it('só os filhos vinculados; nada da área da equipe (IDOR/BOLA)', async () => {
    const { api, db } = family();
    const home = await api.getFamilyHome();
    expect(home.guardianName).toBe(demoFamily.guardian.name);
    expect(home.children.map((c) => c.student.id)).toEqual(['s18', 's61']);
    const other = db.students.find((s) => !familia.studentIds.includes(s.id))!;
    expect(await statusOf(api.getAnnualReport(other.id))).toBe(403);
    expect(await statusOf(api.getStudentAttendance(other.id))).toBe(403);
    expect(await statusOf(api.getEvolution('s61'))).toBe(403);
    expect(await statusOf(api.getDashboard({}))).toBe(403);
    expect(await statusOf(api.listReviewQueue())).toBe(403);
    expect(await statusOf(api.getAttendanceDay(home.children[1]!.student.classId, TODAY))).toBe(403);
    expect(await api.listClasses()).toEqual([]);
    expect(await statusOf(api.saveDraft(reportCardId('s61', currentPeriodId), {} as never, 1))).toBe(403);
  });

  it('só conteúdo publicado: bimestre em elaboração fica oculto', async () => {
    const { api, db } = family();
    for (const id of familia.studentIds) {
      const annual = await api.getAnnualReport(id);
      for (const [i, p] of annual.periods.entries()) {
        const published = db.reportCards.get(reportCardId(id, p.id))!.state === 'PUBLISHED';
        expect(p.visibility).toBe(published ? 'PUBLISHED' : 'HIDDEN');
        if (published) continue;
        expect(annual.components.every((c) => c.values[i] === null)).toBe(true);
        expect(annual.fields.every((f) => f.indicators[i] === null)).toBe(true);
        expect(annual.opinions[i]).toBeNull();
        expect(await statusOf(api.getReportCard(id, p.id))).toBe(404);
      }
    }
    // a equipe vê o mesmo bimestre como rascunho
    const staff = createMockApi({ getActor: () => gestor, latencyMs: [0, 0], seed: 2026, today: TODAY });
    const hidden = (await api.getAnnualReport('s61')).periods.findIndex((p) => p.visibility === 'HIDDEN');
    if (hidden >= 0) expect((await staff.getAnnualReport('s61')).periods[hidden]!.visibility).toBe('DRAFT');
  });

  it('avisos: boletins publicados e faltas do bimestre, do mais recente ao mais antigo', async () => {
    const { api } = family();
    const { notices } = await api.getFamilyHome();
    expect(notices.length).toBeGreaterThan(0);
    expect(notices.map((n) => n.at)).toEqual([...notices.map((n) => n.at)].sort().reverse());
    expect(notices.every((n) => familia.studentIds.includes(n.studentId) && n.href.startsWith(`/familia/${n.studentId}/`))).toBe(true);
    expect(notices.some((n) => n.kind === 'REPORT')).toBe(true);
  });
});

describe('API simulada — boletim anual (soma de pontos)', () => {
  it('média dos bimestres disponíveis; situação só com os 4 bimestres', async () => {
    const { api, db } = setup();
    const s = db.students.find((x) => x.classId === 'c3')!;
    const annual = await api.getAnnualReport(s.id);
    expect(annual.periods.map((p) => p.name)).toEqual(['1º bimestre', '2º bimestre', '3º bimestre', '4º bimestre']);
    expect(annual.passingGrade).toBe('6');
    for (const c of annual.components) {
      const vals = c.values.filter((v): v is string => v !== null).map(Number);
      for (const v of vals) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(10);
      }
      if (vals.length) expect(Math.abs(Number(c.mean) - vals.reduce((a, b) => a + b, 0) / vals.length)).toBeLessThanOrEqual(0.05);
      if (c.values.some((v) => v === null)) expect(c.outcome).toBe('INCOMPLETE');
      else expect(c.outcome).toBe(Number(c.mean) >= 6 ? 'MET' : 'NOT_MET');
    }
  });
});
