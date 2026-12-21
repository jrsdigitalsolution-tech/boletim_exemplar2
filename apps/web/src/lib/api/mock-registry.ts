import {
  digits,
  missingSections,
  canUseSystem,
  classRecordInputSchema,
  countPending,
  isEditable,
  subjectInputSchema,
  staffRecordInputSchema,
  studentRecordInputSchema,
  type Actor,
  type GuardianInput,
  type Permission,
  type StudentRecordInput,
} from '@semear/contracts';
import { assessmentTemplate, currentPeriodId, demoFamily, enrollStudent, periods, stageKindOf, stages, type Db } from './seed';
import { ApiError, type Api, type ClassRecord, type SubjectRecord, type StaffRecord, type StaffRow, type StudentRecord, type StudentRecordRow } from './types';

type Call = <T>(fn: () => T | Promise<T>) => Promise<T>;
type Guard = (permission: Permission) => Actor;

const DAY = 86_400_000;
const kinshipOf = (label: string): GuardianInput['kinship'] => (label === 'Pai' ? 'pai' : 'mae');
const slug = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .join('.');
export const maskEmail = (email: string) => {
  const [user = '', domain = ''] = email.split('@');
  return `${user.slice(0, 2)}•••@${domain}`;
};

/** Fichas fictícias a partir da semente: cerca de 1 em cada 3 ainda incompleta, como numa migração real. */
function seedRecord(db: Db, id: string): StudentRecord {
  const s = db.students.find((x) => x.id === id)!;
  const n = Number(id.slice(1));
  const complete = n % 3 !== 0;
  const care = db.care.get(id);
  const guardians: GuardianInput[] = (db.guardians.get(id) ?? []).map((g, i) => {
    const demo = g.id === demoFamily.guardian.id;
    return {
      id: g.id,
      name: g.name,
      kinship: kinshipOf(g.relationship),
      mobile: complete || demo ? `859${String((n * 7919 + i * 131) % 100_000_000).padStart(8, '0')}` : '',
      email: demo ? 'adriana.santana@familia.example' : '',
      cpf: '',
      portalAccess: demo,
      canPickUp: true,
      primary: i === 0,
    };
  });
  const health = care?.health
    ? [
        {
          id: `${id}-h1`,
          category: /alergia/i.test(care.health) ? ('alergia' as const) : /intoler/i.test(care.health) ? ('restricao_alimentar' as const) : ('condicao_de_saude' as const),
          description: care.health,
          care: '',
          origin: 'informado_pela_familia' as const,
        },
      ]
    : [];
  return {
    id,
    rowVersion: 1,
    name: s.name,
    socialName: '',
    birthDate: s.birthDate,
    registration: s.registration,
    classId: s.classId,
    photo: null,
    photoUrl: null,
    guardians,
    pickups: care?.pickupToday ? [{ id: `${id}-p1`, name: care.pickupToday.name, kinship: care.pickupToday.relationship, document: '', phone: '', validUntil: '' }] : [],
    address: complete
      ? { cep: `60${String(n * 37).padStart(6, '0').slice(-6)}`, street: 'Rua das Acácias', number: String(10 + n), complement: '', district: 'Centro', city: 'Fortaleza', uf: 'CE' }
      : { cep: '', street: '', number: '', complement: '', district: '', city: '', uf: '' },
    documents: complete ? [{ type: 'certidao_nascimento', number: `0000010155${s.birthDate.slice(0, 4)}1000${String(n).padStart(5, '0')}` }] : [],
    health,
    consents: health.length && guardians[0] ? [{ purpose: 'dados_de_saude', guardianId: guardians[0].id, version: 'v1-a-validar' }] : [],
    restrictions: [],
    updatedAt: '2026-02-02T12:00:00.000Z',
    updatedByName: 'Secretaria (importação)',
  };
}

export function createRegistry(db: Db, { call, guard, actorName, now }: { call: Call; guard: Guard; actorName: (a: Actor) => string; now: () => string }) {
  const records = new Map<string, StudentRecord>();
  const recordOf = (id: string) => {
    if (!db.students.some((s) => s.id === id)) throw new ApiError(404, 'Aluno não encontrado');
    let r = records.get(id);
    if (!r) records.set(id, (r = seedRecord(db, id)));
    return r;
  };
  const className = (id: string) => db.classes.find((c) => c.id === id)?.name ?? '—';

  type Staff = StaffRecord & { invitedAt: string | null; expiresAt: string | null };
  const member = (x: Pick<Staff, 'id' | 'name' | 'function' | 'email' | 'classIds'>): Staff => {
    const access = canUseSystem(x.function);
    return { rowVersion: 1, mobile: '', cpf: '', hiredOn: '', systemAccess: access, status: access ? 'ativo' : 'sem_acesso', invitedAt: null, expiresAt: null, ...x };
  };
  // Colaboradores fictícios sem acesso ao sistema: a ficha também serve para quem não usa o Semear.
  const staff: Staff[] = [
    member({ id: 'g1', name: 'Gestão (demonstração)', function: 'gestor', classIds: [], email: 'gestao@escola.example' }),
    ...db.teachers.map((t) => member({ id: t.id, name: t.name, function: 'professor', classIds: db.classes.filter((c) => c.teacherIds.includes(t.id)).map((c) => c.id), email: `${slug(t.name)}@escola.example` })),
    member({ id: 'e1', name: 'Lúcia Andrade Prado', function: 'secretaria', classIds: [], email: '' }),
    member({ id: 'e2', name: 'Roberto Lima Souza', function: 'portaria', classIds: [], email: '' }),
    member({ id: 'e3', name: 'Sandra Melo Ribeiro', function: 'cozinha', classIds: [], email: '' }),
  ];
  const statusOf = (x: Staff): StaffRow['status'] => (x.status === 'convite_pendente' && x.expiresAt! < now() ? 'convite_revogado' : x.status);
  const staffRow = (x: Staff): StaffRow => ({
    id: x.id,
    name: x.name,
    function: x.function,
    classNames: x.classIds.map(className),
    status: statusOf(x),
    emailMasked: x.email ? maskEmail(x.email) : '',
    invitedAt: x.invitedAt,
    expiresAt: x.expiresAt,
  });
  /** A ficha da equipe é a fonte de quem atende cada turma; o restante do protótipo lê db.classes.teacherIds. */
  const syncTeachers = () => {
    for (const x of staff.filter((m) => m.function === 'professor')) {
      const t = db.teachers.find((d) => d.id === x.id);
      if (t) t.name = x.name;
      else db.teachers.push({ id: x.id, name: x.name });
    }
    for (const c of db.classes) c.teacherIds = staff.filter((m) => m.function === 'professor' && statusOf(m) !== 'convite_revogado' && m.classIds.includes(c.id)).map((m) => m.id);
  };
  const classVersions = new Map<string, number>();
  const classRecord = (id: string): ClassRecord => {
    const c = db.classes.find((x) => x.id === id);
    if (!c) throw new ApiError(404, 'Turma não encontrada');
    const atende = (f: StaffRow['function']) => staff.filter((m) => m.function === f && m.classIds.includes(id)).map((m) => m.id);
    return {
      id,
      rowVersion: classVersions.get(id) ?? 1,
      name: c.name,
      stageId: c.stageId,
      shift: c.shift,
      illustration: c.illustration,
      teacherIds: atende('professor'),
      coordinatorIds: atende('coordenador'),
      studentCount: db.students.filter((s) => s.classId === id).length,
    };
  };

  const subjectVersions = new Map<string, number>();
  /** Boletins do Fundamental de uma etapa, com o rascunho de cada um. */
  const fundamentalCards = (kind: string) =>
    [...db.reportCards.values()].flatMap((rc) => {
      const d = db.drafts.get(rc.id);
      const c = db.classes.find((x) => x.id === rc.classId);
      return d?.kind === 'FUNDAMENTAL' && c && stageKindOf(c) === kind ? [{ rc, d }] : [];
    });
  const used = (cid: string, kind: string) =>
    fundamentalCards(kind).some(({ d }) => d.components[cid] && (d.components[cid].opinion !== '' || d.components[cid].assessments.some((a) => a.status !== 'PENDING')));
  const subjectRecord = (id: string): SubjectRecord => {
    const c = db.components.find((x) => x.id === id);
    if (!c) throw new ApiError(404, 'Matéria não encontrada');
    return { id, name: c.name, stageKinds: [...c.stageKinds] as SubjectRecord['stageKinds'], rowVersion: subjectVersions.get(id) ?? 1, inUse: c.stageKinds.some((k) => used(id, k)) };
  };

  const staffOf = (id: string) => {
    const x = staff.find((m) => m.id === id);
    if (!x) throw new ApiError(404, 'Ficha não encontrada');
    return x;
  };

  const api: Pick<Api, 'listStudentRecords' | 'getStudentRecord' | 'saveStudentRecord' | 'listStaff' | 'getStaffRecord' | 'saveStaffRecord' | 'revokeInvite' | 'getClassRecord' | 'saveClassRecord' | 'listSubjects' | 'saveSubject'> = {
    listStudentRecords: () =>
      call(() => {
        guard('registry.manage');
        return db.students
          .map((s): StudentRecordRow => {
            const r = recordOf(s.id);
            return {
              id: s.id,
              name: r.name,
              socialName: r.socialName,
              registration: r.registration,
              classId: r.classId,
              className: className(r.classId),
              guardians: r.guardians.length,
              missing: missingSections(r),
              healthAlert: r.health.length > 0,
              restriction: r.restrictions.length > 0,
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      }),

    getStudentRecord: (id) =>
      call(() => {
        guard('registry.manage');
        return recordOf(id);
      }),

    saveStudentRecord: (raw, newPhoto) =>
      call(() => {
        const actor = guard('registry.manage');
        // Fronteira do servidor: a entrada é validada de novo, nunca confiamos na tela.
        const parsed = studentRecordInputSchema.safeParse(raw);
        if (!parsed.success) throw new ApiError(422, parsed.error.issues[0]?.message ?? 'Ficha inválida');
        const input: StudentRecordInput = parsed.data;
        if (newPhoto && (newPhoto.size > 300 * 1024 || !['image/webp', 'image/jpeg'].includes(newPhoto.type))) throw new ApiError(413, 'Foto acima de 300 KB ou em formato não aceito');
        if (!db.classes.some((c) => c.id === input.classId)) throw new ApiError(422, 'Turma não encontrada');
        if (db.students.some((s) => s.registration === input.registration && s.id !== input.id)) throw new ApiError(409, 'Já existe um aluno com essa matrícula');
        for (const d of input.documents) {
          const key = digits(d.number) || d.number;
          for (const s of db.students)
            if (s.id !== input.id && recordOf(s.id).documents.some((o) => o.type === d.type && (digits(o.number) || o.number) === key))
              throw new ApiError(409, 'Esse documento já está na ficha de outro aluno');
        }

        const prev = input.id ? recordOf(input.id) : null;
        if (prev && prev.rowVersion !== input.rowVersion) throw new ApiError(409, 'A ficha foi alterada por outra pessoa. Recarregue antes de salvar.');
        if (prev && prev.classId !== input.classId) throw new ApiError(422, 'Troca de turma ainda não está disponível pela ficha');
        const at = now();
        const id = prev?.id ?? `s${db.students.length + 1}`;
        let photoUrl = input.photo ? (prev?.photoUrl ?? null) : null;
        if (prev?.photoUrl && prev.photoUrl !== photoUrl) URL.revokeObjectURL(prev.photoUrl);
        if (input.photo && newPhoto) {
          if (prev?.photoUrl) URL.revokeObjectURL(prev.photoUrl);
          photoUrl = URL.createObjectURL(newPhoto);
        }
        const record: StudentRecord = { ...input, id, rowVersion: (prev?.rowVersion ?? 0) + 1, photoUrl, updatedAt: at, updatedByName: actorName(actor) };

        // Mantém o restante do protótipo coerente com a ficha (perfil, passaporte, portal).
        const student = { id, classId: input.classId, name: input.name, registration: input.registration, birthDate: input.birthDate };
        if (prev) Object.assign(db.students.find((s) => s.id === id)!, student);
        else enrollStudent(db, student, at);
        db.guardians.set(id, input.guardians.map((g) => ({ id: g.id, name: g.name, relationship: g.kinship === 'pai' ? 'Pai' : g.kinship === 'mae' ? 'Mãe' : 'Responsável' })));
        const care = db.care.get(id) ?? {};
        care.health = input.health.map((h) => h.description).join('; ') || undefined;
        db.care.set(id, care);
        records.set(id, record);
        return record;
      }),

    listStaff: () =>
      call(() => {
        guard('registry.manage');
        return staff.map(staffRow).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      }),

    getStaffRecord: (id) =>
      call(() => {
        guard('registry.manage');
        const { invitedAt: _i, expiresAt: _e, ...record } = staffOf(id);
        return { ...record, status: statusOf(staffOf(id)) };
      }),

    saveStaffRecord: (raw) =>
      call(() => {
        guard('registry.manage');
        const parsed = staffRecordInputSchema.safeParse(raw);
        if (!parsed.success) throw new ApiError(422, parsed.error.issues[0]?.message ?? 'Ficha inválida');
        const input = { ...parsed.data, email: parsed.data.email.toLowerCase() };
        if (input.classIds.some((c) => !db.classes.some((x) => x.id === c))) throw new ApiError(422, 'Turma não encontrada');
        const others = staff.filter((x) => x.id !== input.id && statusOf(x) !== 'convite_revogado');
        if (input.email && others.some((x) => x.email === input.email)) throw new ApiError(409, 'Esse e-mail já está na ficha de outra pessoa');
        if (input.cpf && others.some((x) => digits(x.cpf) === digits(input.cpf))) throw new ApiError(409, 'Esse CPF já está na ficha de outra pessoa');
        const prev = input.id ? staffOf(input.id) : null;
        if (prev && prev.rowVersion !== input.rowVersion) throw new ApiError(409, 'A ficha foi alterada por outra pessoa. Recarregue antes de salvar.');

        const at = now();
        const before = prev ? statusOf(prev) : 'sem_acesso';
        let { invitedAt = null, expiresAt = null } = prev ?? {};
        let status: StaffRow['status'];
        if (!input.systemAccess) status = 'sem_acesso'; // desligar o acesso encerra a conta ou o convite
        else if (before === 'ativo' || before === 'convite_pendente') status = before;
        else {
          status = 'convite_pendente';
          invitedAt = at;
          expiresAt = new Date(Date.parse(at) + 14 * DAY).toISOString();
        }
        const row: Staff = {
          ...input,
          id: prev?.id ?? `e${staff.length + 1}`,
          rowVersion: (prev?.rowVersion ?? 0) + 1,
          classIds: input.function === 'professor' || input.function === 'coordenador' ? input.classIds : [],
          status,
          invitedAt,
          expiresAt,
        };
        if (prev) Object.assign(prev, row);
        else staff.push(row);
        syncTeachers();
        return staffRow(row);
      }),

    revokeInvite: (id) =>
      call(() => {
        guard('registry.manage');
        const row = staff.find((x) => x.id === id);
        if (!row) throw new ApiError(404, 'Convite não encontrado');
        if (row.status !== 'convite_pendente') throw new ApiError(409, 'Só um convite pendente pode ser cancelado');
        row.status = 'convite_revogado';
        row.systemAccess = false;
        syncTeachers();
        return staffRow(row);
      }),

    getClassRecord: (id) =>
      call(() => {
        guard('registry.manage');
        return classRecord(id);
      }),

    saveClassRecord: (raw) =>
      call(() => {
        guard('registry.manage');
        const parsed = classRecordInputSchema.safeParse(raw);
        if (!parsed.success) throw new ApiError(422, parsed.error.issues[0]?.message ?? 'Ficha inválida');
        const input = parsed.data;
        if (!stages.some((s) => s.id === input.stageId)) throw new ApiError(422, 'Etapa não encontrada');
        const fits = (ids: string[], f: StaffRow['function']) => ids.every((id) => staff.some((m) => m.id === id && m.function === f));
        if (!fits(input.teacherIds, 'professor') || !fits(input.coordinatorIds, 'coordenador')) throw new ApiError(422, 'Pessoa da equipe não encontrada para essa função');
        const fold = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        if (db.classes.some((c) => c.id !== input.id && fold(c.name) === fold(input.name))) throw new ApiError(409, 'Já existe uma turma com esse nome neste ano');
        const prev = input.id ? classRecord(input.id) : null;
        if (prev && prev.rowVersion !== input.rowVersion) throw new ApiError(409, 'A turma foi alterada por outra pessoa. Recarregue antes de salvar.');
        // Trocar a etapa mudaria o modelo de boletim dos alunos já matriculados.
        if (prev && prev.studentCount > 0 && prev.stageId !== input.stageId) throw new ApiError(422, 'A etapa não muda depois que a turma tem alunos');

        const id = prev?.id ?? `c${db.classes.length + 1}`;
        const group = { id, schoolYearId: 'sy-2026', stageId: input.stageId, name: input.name, shift: input.shift, illustration: input.illustration, teacherIds: [] as string[] };
        const existing = db.classes.find((c) => c.id === id);
        if (existing) Object.assign(existing, group);
        else db.classes.push(group);
        for (const m of staff) {
          const chosen = (m.function === 'professor' ? input.teacherIds : m.function === 'coordenador' ? input.coordinatorIds : []).includes(m.id);
          const next = chosen ? [...new Set([...m.classIds, id])] : m.classIds.filter((c) => c !== id);
          if (next.length !== m.classIds.length) Object.assign(m, { classIds: next, rowVersion: m.rowVersion + 1 });
        }
        classVersions.set(id, (prev?.rowVersion ?? 0) + 1);
        syncTeachers();
        return classRecord(id);
      }),

    listSubjects: () =>
      call(() => {
        guard('registry.manage');
        return db.components.map((c) => subjectRecord(c.id));
      }),

    saveSubject: (raw) =>
      call(() => {
        guard('registry.manage');
        const parsed = subjectInputSchema.safeParse(raw);
        if (!parsed.success) throw new ApiError(422, parsed.error.issues[0]?.message ?? 'Ficha inválida');
        const input = { ...parsed.data, stageKinds: [...new Set(parsed.data.stageKinds)] };
        const fold = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        if (db.components.some((c) => c.id !== input.id && fold(c.name) === fold(input.name))) throw new ApiError(409, 'Já existe uma matéria com esse nome');
        const prev = input.id ? subjectRecord(input.id) : null;
        if (prev && prev.rowVersion !== input.rowVersion) throw new ApiError(409, 'A matéria foi alterada por outra pessoa. Recarregue antes de salvar.');
        const id = prev?.id ?? `m${db.components.length + 1}`;
        const removed = (prev?.stageKinds ?? []).filter((k) => !input.stageKinds.includes(k));
        const added = input.stageKinds.filter((k) => !prev?.stageKinds.includes(k));
        // Tirar a etapa apagaria notas já lançadas: só é aceito enquanto ninguém lançou nada.
        if (removed.some((k) => used(id, k))) throw new ApiError(422, 'Já há notas lançadas nessa etapa; a etapa não pode sair da matéria');

        for (const k of removed) for (const { rc, d } of fundamentalCards(k)) if (d.components[id]) {
          delete d.components[id];
          rc.pendingCount = countPending(d);
        }
        const order = periods.find((p) => p.id === currentPeriodId)!.order;
        for (const k of added)
          for (const { rc, d } of fundamentalCards(k))
            if (rc.periodId === currentPeriodId && isEditable(rc.state) && !d.components[id]) {
              d.components[id] = { assessments: assessmentTemplate(id, order).map((a) => ({ ...a, status: 'PENDING', value: '' })), opinion: '' };
              rc.pendingCount = countPending(d);
            }
        const existing = db.components.find((c) => c.id === id);
        if (existing) Object.assign(existing, { name: input.name, stageKinds: input.stageKinds });
        else db.components.push({ id, name: input.name, stageKinds: input.stageKinds });
        subjectVersions.set(id, (prev?.rowVersion ?? 0) + 1);
        return subjectRecord(id);
      }),
  };
  return api;
}
