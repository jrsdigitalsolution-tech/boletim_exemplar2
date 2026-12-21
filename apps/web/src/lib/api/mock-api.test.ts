import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hashDocument, type Actor } from '@semear/contracts';
import { createMockApi } from './mock-api';
import { createDb, currentPeriodId, demoFamily, reportCardId, schoolToday } from './seed';
import { demoActors } from './index';
import { ApiError, ConflictError, NetworkError } from './types';

const gestor: Actor = { userId: 'g1', institutionId: 'inst-demo', role: 'gestor', classIds: [], studentIds: [] };
const professor: Actor = { userId: 't3', institutionId: 'inst-demo', role: 'professor', classIds: ['c3'], studentIds: [] };
const coord: Actor = { userId: 'k1', institutionId: 'inst-demo', role: 'coordenador', classIds: ['c3'], studentIds: [] };

const TODAY = '2026-11-27'; // sexta-feira no 3º trimestre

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

  it('só conteúdo publicado: trimestre em elaboração fica oculto', async () => {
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
    // a equipe vê o mesmo trimestre como rascunho
    const staff = createMockApi({ getActor: () => gestor, latencyMs: [0, 0], seed: 2026, today: TODAY });
    const hidden = (await api.getAnnualReport('s61')).periods.findIndex((p) => p.visibility === 'HIDDEN');
    if (hidden >= 0) expect((await staff.getAnnualReport('s61')).periods[hidden]!.visibility).toBe('DRAFT');
  });

  it('avisos: boletins publicados e faltas do trimestre, do mais recente ao mais antigo', async () => {
    const { api } = family();
    const { notices } = await api.getFamilyHome();
    expect(notices.length).toBeGreaterThan(0);
    expect(notices.map((n) => n.at)).toEqual([...notices.map((n) => n.at)].sort().reverse());
    expect(notices.every((n) => familia.studentIds.includes(n.studentId) && n.href.startsWith(`/familia/${n.studentId}/`))).toBe(true);
    expect(notices.some((n) => n.kind === 'REPORT')).toBe(true);
  });
});

describe('API simulada — boletim anual (soma de pontos)', () => {
  it('média dos trimestres disponíveis; situação só com os 3 trimestres', async () => {
    const { api, db } = setup();
    const s = db.students.find((x) => x.classId === 'c3')!;
    const annual = await api.getAnnualReport(s.id);
    expect(annual.periods.map((p) => p.name)).toEqual(['1º trimestre', '2º trimestre', '3º trimestre']);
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

describe('API simulada — cadastros da secretaria', () => {
  const ficha = (classId: string, registration: string) => ({
    id: null,
    rowVersion: 0,
    name: 'Aluno Novo Fictício',
    socialName: '',
    birthDate: '2018-05-20',
    registration,
    classId,
    photo: null,
    guardians: [{ id: 'gx', name: 'Responsável Fictícia', kinship: 'mae' as const, mobile: '85999990000', email: '', cpf: '', portalAccess: false, canPickUp: true, primary: true }],
    pickups: [],
    address: { cep: '', street: '', number: '', complement: '', district: '', city: '', uf: '' as const },
    documents: [{ type: 'certidao_nascimento' as const, number: '12345678901234567890' }],
    health: [],
    consents: [],
    restrictions: [],
  });

  it('só a gestão abre fichas e convites', async () => {
    const { api, as } = setup();
    as(professor);
    expect(await statusOf(api.listStudentRecords())).toBe(403);
    expect(await statusOf(api.listStaff())).toBe(403);
    as(coord);
    expect(await statusOf(api.getStudentRecord('s1'))).toBe(403);
  });

  it('nova ficha matricula o aluno na turma, com boletins em branco', async () => {
    const { api } = setup();
    const before = (await api.listStudents('c3', { page: 1, pageSize: 100 })).total;
    const r = await api.saveStudentRecord(ficha('c3', '2026-90001'));
    expect(r.rowVersion).toBe(1);
    expect((await api.listStudents('c3', { page: 1, pageSize: 100 })).total).toBe(before + 1);
    expect((await api.getReportCard(r.id, currentPeriodId)).summary.state).toBe('DRAFT');
    expect((await api.listStudentRecords()).find((x) => x.id === r.id)?.missing).toEqual(['endereco']);
  });

  it('recusa matrícula repetida, versão antiga e entrada inválida', async () => {
    const { api, db } = setup();
    expect(await statusOf(api.saveStudentRecord(ficha('c3', db.students[0]!.registration)))).toBe(409);
    const r = await api.saveStudentRecord(ficha('c3', '2026-90002'));
    await api.saveStudentRecord({ ...r, name: 'Nome Alterado Fictício' });
    expect(await statusOf(api.saveStudentRecord({ ...r, name: 'Outra Mudança' }))).toBe(409);
    expect(await statusOf(api.saveStudentRecord({ ...ficha('c3', '2026-90003'), guardians: [] }))).toBe(422);
  });

  it('ficha da equipe: convite para quem entra no sistema, só ficha para os demais', async () => {
    const { api } = setup();
    const base = { id: null, rowVersion: 0, mobile: '', cpf: '', hiredOn: '', classIds: [] as string[] };
    const prof = await api.saveStaffRecord({ ...base, name: 'Professora Convidada', function: 'professor', email: 'Nova.Prof@escola.example', classIds: ['c3'], systemAccess: true });
    expect(prof).toMatchObject({ status: 'convite_pendente', emailMasked: 'no•••@escola.example', classNames: ['1º ano A'] });
    expect(await statusOf(api.saveStaffRecord({ ...base, name: 'Outra Pessoa', function: 'gestor', email: 'nova.prof@escola.example', systemAccess: true }))).toBe(409);
    const porteiro = await api.saveStaffRecord({ ...base, name: 'Porteiro Fictício', function: 'portaria', email: '', systemAccess: false });
    expect(porteiro).toMatchObject({ status: 'sem_acesso', emailMasked: '' });
    expect(await statusOf(api.saveStaffRecord({ ...base, name: 'Cozinheira Fictícia', function: 'cozinha', email: 'c@escola.example', systemAccess: true }))).toBe(422);
    const ficha = await api.getStaffRecord(prof.id);
    expect(await statusOf(api.saveStaffRecord({ ...ficha, rowVersion: 0 }))).toBe(409);
    expect((await api.saveStaffRecord({ ...ficha, systemAccess: false })).status).toBe('sem_acesso');
  });

  it('ficha da turma: cria, liga professores pela equipe e protege a etapa', async () => {
    const { api } = setup();
    const nova = { id: null, rowVersion: 0, name: '2º ano C', stageId: 'st-ini', shift: 'Tarde' as const, illustration: 'star' as const, teacherIds: ['t3'], coordinatorIds: [] };
    const c = await api.saveClassRecord(nova);
    expect(c).toMatchObject({ name: '2º ano C', studentCount: 0, teacherIds: ['t3'] });
    expect((await api.getClass(c.id)).teachers.map((t) => t.id)).toEqual(['t3']);
    expect((await api.getStaffRecord('t3')).classIds).toContain(c.id);
    expect(await statusOf(api.saveClassRecord({ ...nova, name: '2º Ano c' }))).toBe(409);
    expect(await statusOf(api.saveClassRecord({ ...nova, teacherIds: ['e1'] }))).toBe(422);
    const com = await api.getClassRecord('c3');
    expect(await statusOf(api.saveClassRecord({ ...com, stageId: 'st-fin' }))).toBe(422);
    expect(await statusOf(api.saveClassRecord({ ...com, rowVersion: 0 }))).toBe(409);
    const sem = await api.saveClassRecord({ ...com, teacherIds: [] });
    expect((await api.getClass(sem.id)).teachers).toEqual([]);
  });

  it('matéria: entra nos boletins em edição e não perde notas lançadas', async () => {
    const { api, db } = setup();
    const m = await api.saveSubject({ id: null, rowVersion: 0, name: 'Ensino Religioso', stageKinds: ['FUNDAMENTAL_FINAIS'] });
    expect(m).toMatchObject({ inUse: false, stageKinds: ['FUNDAMENTAL_FINAIS'] });
    // Um boletim ainda em edição do 6º ano A (Anos Finais), no trimestre atual (a semente é a mesma da API).
    const aluno = db.students.find((s) => s.classId === 'c6' && ['DRAFT', 'IN_PROGRESS', 'RETURNED'].includes(db.reportCards.get(reportCardId(s.id, currentPeriodId))!.state))!;
    const temMateria = async (id: string) => {
      const d = (await api.getReportCard(aluno.id, currentPeriodId)).draft;
      return d.kind === 'FUNDAMENTAL' && id in d.components;
    };
    expect(await temMateria(m.id)).toBe(true);
    expect(await statusOf(api.saveSubject({ id: null, rowVersion: 0, name: 'ensino religioso', stageKinds: ['FUNDAMENTAL_INICIAIS'] }))).toBe(409);
    const mat = (await api.listSubjects()).find((x) => x.id === 'mat')!;
    expect(mat.inUse).toBe(true);
    expect(await statusOf(api.saveSubject({ ...mat, stageKinds: ['FUNDAMENTAL_FINAIS'] }))).toBe(422);
    const tirada = await api.saveSubject({ ...m, stageKinds: ['FUNDAMENTAL_INICIAIS'] });
    expect(await temMateria(tirada.id)).toBe(false);
  });
});

describe('API simulada — agenda da equipe', () => {
  const novo = { id: null, scope: 'pessoal' as const, kind: 'compromisso' as const, title: 'Reunião com a coordenação', date: TODAY, allDay: false, start: '09:00', end: '10:00', notes: '' };

  it('compromisso pessoal só aparece para quem criou; o calendário da escola aparece para todos', async () => {
    const { api, as } = setup();
    as(professor);
    const meu = await api.saveAgendaEvent(novo);
    expect(meu).toMatchObject({ editable: true, scope: 'pessoal' });
    as(coord);
    const doCoord = await api.listAgenda('2026-11-01', '2026-11-30');
    expect(doCoord.some((e) => e.id === meu.id)).toBe(false);
    expect(doCoord.find((e) => e.title === 'Dia da Consciência Negra')).toMatchObject({ scope: 'escola', editable: false });
    expect(await statusOf(api.deleteAgendaEvent(meu.id))).toBe(404);
  });

  it('só a gestão publica e altera o calendário da escola', async () => {
    const { api, as } = setup();
    as(professor);
    expect(await statusOf(api.saveAgendaEvent({ ...novo, scope: 'escola', kind: 'reuniao' }))).toBe(403);
    const feriado = (await api.listAgenda('2026-11-20', '2026-11-20'))[0]!;
    expect(await statusOf(api.saveAgendaEvent({ ...feriado, title: 'Outro' }))).toBe(403);
    expect(await statusOf(api.saveAgendaEvent({ ...novo, kind: 'feriado' }))).toBe(422);
    as(gestor);
    expect(await api.saveAgendaEvent({ ...novo, scope: 'escola', kind: 'reuniao', title: 'Reunião pedagógica' })).toMatchObject({ editable: true, createdByName: expect.any(String) });
  });

  it('valida horário e mostra aniversariantes só das turmas da pessoa', async () => {
    const { api, as, db } = setup();
    as(professor);
    expect(await statusOf(api.saveAgendaEvent({ ...novo, end: '08:00' }))).toBe(422);
    expect(await statusOf(api.saveAgendaEvent({ ...novo, allDay: false, start: '' }))).toBe(422);
    const mes = db.students.find((s) => s.classId === 'c3')!.birthDate.slice(0, 7).replace(/^\d{4}/, '2026');
    const lista = await api.listBirthdays(mes);
    expect(lista.length).toBeGreaterThan(0);
    expect(lista.every((b) => b.className === '1º ano A')).toBe(true);
    as(gestor);
    expect((await api.listBirthdays(mes)).length).toBeGreaterThanOrEqual(lista.length);
  });
});

describe('API simulada — financeiro', () => {
  it('só a gestão vê o financeiro', async () => {
    const { api, as } = setup();
    for (const a of [professor, coord]) {
      as(a);
      expect(await statusOf(api.listDelinquency())).toBe(403);
      expect(await statusOf(api.getCashFlow('2026'))).toBe(403);
    }
  });

  it('valida o lançamento e o reflete no resumo do mês; o automático não se apaga', async () => {
    const { api } = setup();
    const month = TODAY.slice(0, 7);
    expect(await statusOf(api.saveCashEntry({ kind: 'saida', category: 'mensalidade', description: 'Errado', amountCents: 100, date: TODAY, status: 'realizado' }))).toBe(422);
    expect(await statusOf(api.saveCashEntry({ kind: 'saida', category: 'manutencao', description: 'Pintura', amountCents: 0, date: TODAY, status: 'realizado' }))).toBe(422);
    const before = (await api.getCashFlow(month.slice(0, 4))).months.find((m) => m.month === month)!;
    const saved = await api.saveCashEntry({ kind: 'saida', category: 'manutencao', description: 'Pintura da sala', amountCents: 1_500_00, date: TODAY, status: 'realizado' });
    const after = (await api.getCashFlow(month.slice(0, 4))).months.find((m) => m.month === month)!;
    expect(after.expenseCents - before.expenseCents).toBe(1_500_00);
    const auto = (await api.listCashEntries(month)).find((e) => e.automatic)!;
    expect(await statusOf(api.deleteCashEntry(auto.id))).toBe(404);
    await api.deleteCashEntry(saved.id);
  });

  it('acordo muda a situação das vencidas e a baixa tira o aluno da lista', async () => {
    const { api } = setup();
    const row = (await api.listDelinquency()).rows[0]!;
    expect(row.overdueCount).toBeGreaterThan(0);
    expect(await statusOf(api.registerCollectionContact({ studentId: row.studentId, channel: 'telefone', outcome: 'acordo', promisedOn: '', installments: 2, note: '' }))).toBe(422);
    await api.registerCollectionContact({ studentId: row.studentId, channel: 'telefone', outcome: 'acordo', promisedOn: TODAY, installments: 2, note: 'Duas parcelas' });
    const account = await api.getFamilyAccount(row.studentId);
    expect(account.invoices.filter((v) => v.status === 'em_acordo')).toHaveLength(row.overdueCount);
    expect(account.contacts[0]).toMatchObject({ outcome: 'acordo', installments: 2 });
    const open = account.invoices.filter((v) => v.status !== 'paga');
    expect(await statusOf(api.payInvoice(open[0]!.id, '2099-01-01'))).toBe(422);
    for (const v of open) await api.payInvoice(v.id, TODAY);
    expect(await statusOf(api.payInvoice(open[0]!.id, TODAY))).toBe(409);
    expect((await api.listDelinquency()).rows.some((r) => r.studentId === row.studentId)).toBe(false);
  });
});
