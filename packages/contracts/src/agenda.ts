import '@semear/grading-engine/zod-config';
import { z } from 'zod';

/* Agenda da equipe: compromissos pessoais de cada pessoa e o calendário da escola, publicado pela gestão. */
export const agendaKindLabels = {
  lembrete: 'Lembrete',
  compromisso: 'Compromisso',
  reuniao: 'Reunião',
  data_escolar: 'Data da escola',
  feriado: 'Feriado',
  recesso: 'Recesso',
} as const;
export type AgendaKind = keyof typeof agendaKindLabels;
/** Tipos que só existem no calendário da escola. */
export const schoolOnlyKinds: readonly AgendaKind[] = ['data_escolar', 'feriado', 'recesso'];
export type AgendaScope = 'pessoal' | 'escola';

const time = z.string().refine((v) => v === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), 'Horário inválido');

export const agendaEventInputSchema = z
  .object({
    id: z.string().nullable(),
    scope: z.enum(['pessoal', 'escola']),
    kind: z.enum(Object.keys(agendaKindLabels) as [AgendaKind, ...AgendaKind[]], 'Escolha o tipo'),
    title: z.string().trim().min(2, 'Escreva o título').max(120, 'Até 120 caracteres'),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Escolha a data'),
    allDay: z.boolean(),
    start: time,
    end: time,
    // Texto livre curto. A tela avisa para não registrar saúde ou dados sensíveis de alunos.
    notes: z.string().trim().max(500, 'Até 500 caracteres'),
  })
  .refine((e) => e.allDay || e.start !== '', { path: ['start'], message: 'Informe o horário de início' })
  .refine((e) => e.allDay || e.end === '' || e.end > e.start, { path: ['end'], message: 'O fim precisa ser depois do início' })
  .refine((e) => e.scope === 'escola' || !schoolOnlyKinds.includes(e.kind), { path: ['kind'], message: 'Esse tipo é só do calendário da escola' });
export type AgendaEventInput = z.infer<typeof agendaEventInputSchema>;

export interface AgendaEvent extends AgendaEventInput {
  id: string;
  /** A própria pessoa (pessoal) ou a gestão (escola) pode alterar. */
  editable: boolean;
  createdByName: string;
}

/** Dois compromissos com horário no mesmo dia se sobrepõem. */
export const overlaps = (a: AgendaEvent, b: AgendaEvent) =>
  a.id !== b.id && a.date === b.date && !a.allDay && !b.allDay && a.start < (b.end || b.start) && b.start < (a.end || a.start);
