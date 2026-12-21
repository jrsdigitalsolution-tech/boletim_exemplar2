import { bucketOf, cashEntryInputSchema, collectionContactSchema, type Actor, type CashCategory, type CashEntry, type CashEntryInput, type CollectionContactInput, type Permission } from '@semear/contracts';
import { stageKindOf, type Db } from './seed';
import { ApiError, type CashFlow, type CollectionContact, type Delinquency, type DelinquentRow, type FamilyAccount, type Invoice } from './types';

type Call = <T>(fn: () => T | Promise<T>) => Promise<T>;
const valid = <T>(r: { success: true; data: T } | { success: false; error: { issues: { message: string }[] } }) => {
  if (!r.success) throw new ApiError(422, r.error.issues[0]?.message ?? 'Dados inválidos');
  return r.data;
};

/** Valores fictícios de demonstração (sem relação com a tabela real da escola). */
const TUITION = { INFANTIL: 590_00, FUNDAMENTAL_INICIAIS: 690_00, FUNDAMENTAL_FINAIS: 790_00 } as const;
const OPENING = 85_000_00;
const MONTHS = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01'];
const DAY = 86_400_000;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const withDay = (month: string, day: number) => `${month}-${String(day).padStart(2, '0')}`;

interface StoredInvoice extends Omit<Invoice, 'status'> {
  studentId: string;
  inAgreement: boolean;
}

export function createFinance(db: Db, { call, guard, actorName }: { call: Call; guard: (p: Permission) => Actor; actorName: (a: Actor) => string }) {
  const today = db.today;
  const classOf = (studentId: string) => db.classes.find((c) => c.id === db.students.find((s) => s.id === studentId)!.classId)!;

  // Mensalidades de fevereiro de 2026 a janeiro de 2027, vencimento no dia 10.
  // Alguns alunos (por posição) ficam com 1 a 4 meses recentes em aberto, para a demonstração.
  const invoices: StoredInvoice[] = db.students.flatMap((s, i) => {
    const amountCents = TUITION[stageKindOf(classOf(s.id))];
    const late = i % 9 === 3 ? 1 + (i % 4) : i % 13 === 5 ? 1 : 0;
    const due = MONTHS.slice(1).map((m) => withDay(m, 10));
    const past = due.filter((d) => d < today);
    return due.map((dueDate, k) => {
      const unpaid = dueDate >= today || past.indexOf(dueDate) >= past.length - late;
      return { id: `m-${s.id}-${dueDate.slice(0, 7)}`, studentId: s.id, competence: dueDate.slice(0, 7), dueDate, amountCents, paidOn: unpaid ? null : withDay(dueDate.slice(0, 7), 10 - ((i + k) % 6)), inAgreement: false };
    });
  });
  const statusOf = (v: StoredInvoice): Invoice['status'] => (v.paidOn ? 'paga' : v.inAgreement ? 'em_acordo' : v.dueDate < today ? 'vencida' : 'aberta');

  // Despesas fixas mês a mês e entradas avulsas (matrículas e material no início do ano).
  let seq = 0;
  const entry = (month: string, day: number, kind: CashEntry['kind'], category: CashCategory, description: string, amountCents: number): CashEntry => {
    const date = withDay(month, day);
    return { id: `l${++seq}`, kind, category, description, amountCents, date, status: date <= today ? 'realizado' : 'previsto', automatic: false };
  };
  const entries: CashEntry[] = MONTHS.flatMap((m, i) => [
    entry(m, 5, 'saida', 'folha', 'Salários da equipe', 68_400_00 + (m === '2026-12' ? 64_000_00 : 0)),
    entry(m, 12, 'saida', 'contas', 'Água, luz e internet', 5_200_00 + (i % 3) * 410_00),
    entry(m, 15, 'saida', 'fornecedores', 'Merenda e limpeza', 11_800_00 + (i % 4) * 520_00),
    entry(m, 20, 'saida', 'impostos', 'Impostos do mês', 8_900_00),
    ...(i % 3 === 1 ? [entry(m, 22, 'saida', 'manutencao', 'Manutenção predial', 3_600_00)] : []),
    ...(m === '2026-01' || m === '2027-01' ? [entry(m, 8, 'entrada', 'matricula', 'Matrículas e rematrículas', 21_500_00), entry(m, 18, 'entrada', 'material', 'Material didático', 14_200_00)] : []),
    ...(m === '2026-06' ? [entry(m, 27, 'entrada', 'eventos', 'Festa junina', 6_300_00)] : []),
  ]);

  // Mensalidades entram no caixa como um lançamento automático por mês (recebidas e a receber).
  const tuitionEntries = (month: string): CashEntry[] => {
    const paid = invoices.filter((v) => v.paidOn?.startsWith(month));
    const open = invoices.filter((v) => !v.paidOn && !v.inAgreement && v.dueDate >= today && v.competence === month);
    const sum = (l: StoredInvoice[]) => l.reduce((a, v) => a + v.amountCents, 0);
    return [
      ...(paid.length ? [{ id: `auto-${month}-r`, kind: 'entrada', category: 'mensalidade', description: `Mensalidades recebidas (${paid.length})`, amountCents: sum(paid), date: paid.map((v) => v.paidOn!).sort().at(-1)!, status: 'realizado', automatic: true } as const] : []),
      ...(open.length ? [{ id: `auto-${month}-p`, kind: 'entrada', category: 'mensalidade', description: `Mensalidades a receber (${open.length})`, amountCents: sum(open), date: withDay(month, 10), status: 'previsto', automatic: true } as const] : []),
    ];
  };
  const monthEntries = (month: string) => [...tuitionEntries(month), ...entries.filter((e) => e.date.startsWith(month))].sort((a, b) => a.date.localeCompare(b.date));

  const contacts = new Map<string, CollectionContact[]>();
  const rowOf = (studentId: string): Omit<DelinquentRow, 'lastContact'> => {
    const student = db.students.find((s) => s.id === studentId)!;
    const owed = invoices.filter((v) => v.studentId === studentId && !v.paidOn && v.dueDate < today);
    const oldest = owed.map((v) => v.dueDate).sort()[0];
    const daysLate = oldest ? daysBetween(oldest, today) : 0;
    return {
      studentId,
      studentName: student.name,
      className: classOf(studentId).name,
      guardianName: db.guardians.get(studentId)?.[0]?.name ?? '—',
      overdueCount: owed.length,
      overdueCents: owed.reduce((a, v) => a + v.amountCents, 0),
      daysLate,
      bucket: bucketOf(daysLate),
      inAgreement: owed.length > 0 && owed.every((v) => v.inAgreement),
    };
  };

  return {
    getCashFlow: (year: string) =>
      call((): CashFlow => {
        guard('finance.manage');
        return {
          openingCents: OPENING,
          months: MONTHS.filter((m) => m.startsWith(year)).map((month) => {
            const list = monthEntries(month);
            const sum = (kind: CashEntry['kind'], status: CashEntry['status']) => list.filter((e) => e.kind === kind && e.status === status).reduce((a, e) => a + e.amountCents, 0);
            return { month, incomeCents: sum('entrada', 'realizado'), expenseCents: sum('saida', 'realizado'), forecastIncomeCents: sum('entrada', 'previsto'), forecastExpenseCents: sum('saida', 'previsto') };
          }),
        };
      }),

    listCashEntries: (month: string) =>
      call(() => {
        guard('finance.manage');
        return monthEntries(month);
      }),

    saveCashEntry: (raw: CashEntryInput) =>
      call(() => {
        guard('finance.manage');
        const input = valid(cashEntryInputSchema.safeParse(raw));
        const at = input.id ? entries.findIndex((e) => e.id === input.id) : -1;
        if (input.id && at < 0) throw new ApiError(404, 'Lançamento não encontrado.');
        const saved: CashEntry = { ...input, id: input.id ?? `l${++seq}`, category: input.category as CashCategory, automatic: false };
        if (at >= 0) entries[at] = saved;
        else entries.push(saved);
        return saved;
      }),

    deleteCashEntry: (entryId: string) =>
      call(() => {
        guard('finance.manage');
        const at = entries.findIndex((e) => e.id === entryId);
        if (at < 0) throw new ApiError(404, 'Lançamento não encontrado ou gerado pelas mensalidades.');
        entries.splice(at, 1);
      }),

    listDelinquency: () =>
      call((): Delinquency => {
        guard('finance.manage');
        const ids = [...new Set(invoices.filter((v) => !v.paidOn && v.dueDate < today).map((v) => v.studentId))];
        const billed = invoices.filter((v) => v.dueDate < today);
        return {
          rows: ids.map((id) => ({ ...rowOf(id), lastContact: contacts.get(id)?.[0] ?? null })).sort((a, b) => b.daysLate - a.daysLate),
          billedStudents: new Set(billed.map((v) => v.studentId)).size,
          overdueCents: billed.filter((v) => !v.paidOn).reduce((a, v) => a + v.amountCents, 0),
          billedCents: billed.reduce((a, v) => a + v.amountCents, 0),
        };
      }),

    getFamilyAccount: (studentId: string) =>
      call((): FamilyAccount => {
        guard('finance.manage');
        if (!db.students.some((s) => s.id === studentId)) throw new ApiError(404, 'Aluno não encontrado.');
        return {
          row: rowOf(studentId),
          invoices: invoices.filter((v) => v.studentId === studentId && v.dueDate <= withDay(today.slice(0, 7), 31)).map((v) => ({ id: v.id, competence: v.competence, dueDate: v.dueDate, amountCents: v.amountCents, paidOn: v.paidOn, status: statusOf(v) })).reverse(),
          contacts: contacts.get(studentId) ?? [],
        };
      }),

    payInvoice: (invoiceId: string, paidOn: string) =>
      call(() => {
        guard('finance.manage');
        const v = invoices.find((x) => x.id === invoiceId);
        if (!v) throw new ApiError(404, 'Mensalidade não encontrada.');
        if (v.paidOn) throw new ApiError(409, 'Esta mensalidade já foi paga.');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(paidOn) || paidOn > today) throw new ApiError(422, 'A data do pagamento não pode ser futura.');
        v.paidOn = paidOn;
      }),

    registerCollectionContact: (raw: CollectionContactInput) =>
      call(() => {
        const actor = guard('finance.manage');
        const input = valid(collectionContactSchema.safeParse(raw));
        const owed = invoices.filter((v) => v.studentId === input.studentId && !v.paidOn && v.dueDate < today);
        if (owed.length === 0) throw new ApiError(422, 'Este aluno não tem mensalidade vencida.');
        if (input.outcome === 'acordo') for (const v of owed) v.inAgreement = true;
        const list = contacts.get(input.studentId) ?? [];
        list.unshift({ id: `ct${list.length + 1}-${input.studentId}`, date: today, channel: input.channel, outcome: input.outcome, promisedOn: input.promisedOn, installments: input.outcome === 'acordo' ? input.installments : 1, note: input.note, byName: actorName(actor) });
        contacts.set(input.studentId, list);
      }),
  };
}
