import { agendaEventInputSchema, type Actor, type AgendaEvent, type AgendaEventInput, type Permission } from '@semear/contracts';
import { periods, type Db } from './seed';
import { ApiError, type Api, type Birthday } from './types';

type Call = <T>(fn: () => T | Promise<T>) => Promise<T>;

/** Feriados nacionais de 2026 como referência de demonstração (a validar com o calendário oficial da escola). */
const HOLIDAYS: [string, string][] = [
  ['2026-01-01', 'Confraternização Universal'],
  ['2026-02-16', 'Carnaval'],
  ['2026-02-17', 'Carnaval'],
  ['2026-04-03', 'Sexta-feira Santa'],
  ['2026-04-21', 'Tiradentes'],
  ['2026-05-01', 'Dia do Trabalho'],
  ['2026-06-04', 'Corpus Christi'],
  ['2026-09-07', 'Independência do Brasil'],
  ['2026-10-12', 'Nossa Senhora Aparecida'],
  ['2026-11-02', 'Finados'],
  ['2026-11-15', 'Proclamação da República'],
  ['2026-11-20', 'Dia da Consciência Negra'],
  ['2026-12-25', 'Natal'],
];

const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

interface Stored {
  event: Omit<AgendaEvent, 'editable'>;
  /** Dono do compromisso pessoal; nulo no calendário da escola. */
  ownerId: string | null;
}

export function createAgenda(db: Db, { call, guard, actorName }: { call: Call; guard: (p: Permission) => Actor; actorName: (a: Actor) => string }) {
  const school = (date: string, kind: AgendaEventInput['kind'], title: string, extra: Partial<Omit<AgendaEventInput, 'id'>> = {}): Stored => ({
    ownerId: null,
    event: { id: `esc-${date}-${title}`, scope: 'escola', kind, title, date, allDay: true, start: '', end: '', notes: '', createdByName: 'Gestão escolar', ...extra },
  });
  const events: Stored[] = [
    ...HOLIDAYS.map(([d, t]) => school(d, 'feriado', t)),
    ...periods.flatMap((p) => [school(p.startsOn, 'data_escolar', `Início do ${p.name}`), school(p.endsOn, 'data_escolar', `Fim do ${p.name}`)]),
    school(addDays(db.today, 2), 'reuniao', 'Conselho de classe', { allDay: false, start: '14:00', end: '16:00' }),
    school(addDays(db.today, 4), 'recesso', 'Início do recesso escolar'),
  ];
  const seeded = new Set<string>();
  let seq = 0;
  // Compromissos fictícios de quem entra pela primeira vez, para a agenda não começar vazia.
  const seedPersonal = (a: Actor) => {
    if (seeded.has(a.userId)) return;
    seeded.add(a.userId);
    const mine = (date: string, kind: AgendaEventInput['kind'], title: string, start = '', end = ''): Stored => ({
      ownerId: a.userId,
      event: { id: `p${++seq}`, scope: 'pessoal', kind, title, date, allDay: start === '', start, end, notes: '', createdByName: actorName(a) },
    });
    events.push(
      mine(db.today, 'compromisso', 'Planejar as aulas da semana', '08:00', '09:00'),
      mine(addDays(db.today, 1), 'lembrete', 'Conferir boletins pendentes'),
      mine(addDays(db.today, 2), 'compromisso', 'Atendimento a responsável', '14:30', '15:00'),
    );
  };
  const visible = (a: Actor, s: Stored) => s.ownerId === null || s.ownerId === a.userId;
  const canEdit = (a: Actor, s: Stored) => (s.ownerId === null ? a.role === 'gestor' : s.ownerId === a.userId);
  const view = (a: Actor, s: Stored): AgendaEvent => ({ ...s.event, editable: canEdit(a, s) });
  const order = (x: AgendaEvent, y: AgendaEvent) => x.date.localeCompare(y.date) || Number(x.allDay === false) - Number(y.allDay === false) || x.start.localeCompare(y.start);

  const api: Pick<Api, 'listAgenda' | 'saveAgendaEvent' | 'deleteAgendaEvent' | 'listBirthdays'> = {
    listAgenda: (from, to) =>
      call(() => {
        const a = guard('agenda.use');
        seedPersonal(a);
        return events.filter((s) => visible(a, s) && s.event.date >= from && s.event.date <= to).map((s) => view(a, s)).sort(order);
      }),

    saveAgendaEvent: (raw) =>
      call(() => {
        const a = guard('agenda.use');
        const parsed = agendaEventInputSchema.safeParse(raw);
        if (!parsed.success) throw new ApiError(422, parsed.error.issues[0]?.message ?? 'Compromisso inválido');
        const input = parsed.data;
        if (input.scope === 'escola') guard('agenda.school');
        const prev = input.id ? events.find((s) => s.event.id === input.id && visible(a, s)) : undefined;
        if (input.id && !prev) throw new ApiError(404, 'Compromisso não encontrado');
        if (prev && !canEdit(a, prev)) throw new ApiError(403, 'Só quem criou pode alterar');
        if (prev && prev.event.scope !== input.scope) throw new ApiError(422, 'Um compromisso não troca entre pessoal e escola');
        const event = { ...input, start: input.allDay ? '' : input.start, end: input.allDay ? '' : input.end, id: prev?.event.id ?? `p${++seq}`, createdByName: prev?.event.createdByName ?? actorName(a) };
        if (prev) prev.event = event;
        else events.push({ event, ownerId: input.scope === 'pessoal' ? a.userId : null });
        return view(a, prev ?? events.at(-1)!);
      }),

    deleteAgendaEvent: (id) =>
      call(() => {
        const a = guard('agenda.use');
        const i = events.findIndex((s) => s.event.id === id && visible(a, s));
        if (i < 0) throw new ApiError(404, 'Compromisso não encontrado');
        if (!canEdit(a, events[i]!)) throw new ApiError(403, 'Só quem criou pode apagar');
        events.splice(i, 1);
      }),

    // Só nome, dia e turma, e só das turmas da pessoa (dado de criança: a validar com a escola).
    listBirthdays: (month) =>
      call(() => {
        const a = guard('agenda.use');
        const classIds = a.role === 'gestor' ? null : new Set(a.classIds);
        return db.students
          .filter((s) => s.birthDate.slice(5, 7) === month.slice(5, 7) && (!classIds || classIds.has(s.classId)))
          .map((s): Birthday => ({ studentId: s.id, name: s.name, day: Number(s.birthDate.slice(8, 10)), className: db.classes.find((c) => c.id === s.classId)?.name ?? '—' }))
          .sort((x, y) => x.day - y.day || x.name.localeCompare(y.name, 'pt-BR'));
      }),
  };
  return api;
}
