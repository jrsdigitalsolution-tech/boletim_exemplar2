import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  absenceStreak,
  addDays,
  attendanceEntriesSchema,
  attendanceIssues,
  attendanceMarks,
  can,
  isIsoDate,
  isSchoolDay,
  schoolDaysBetween,
  summarizeMarks,
  type Actor,
  type AttendanceMark,
} from './index';

const mark = fc.constantFrom<AttendanceMark | null>(...attendanceMarks, null);

describe('chamada — datas letivas', () => {
  it('dia letivo é segunda a sexta (premissa do protótipo)', () => {
    expect(isSchoolDay('2026-11-27')).toBe(true); // sexta
    expect(isSchoolDay('2026-11-28')).toBe(false); // sábado
    expect(isSchoolDay('2026-11-29')).toBe(false); // domingo
    expect(isSchoolDay('2026-11-30')).toBe(true); // segunda
  });

  it('conta dias letivos com virada de mês e de ano', () => {
    expect(schoolDaysBetween('2026-11-23', '2026-11-29')).toEqual(['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27']);
    expect(schoolDaysBetween('2026-12-31', '2027-01-04')).toEqual(['2026-12-31', '2027-01-01', '2027-01-04']);
    expect(schoolDaysBetween('2026-11-28', '2026-11-27')).toEqual([]);
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
  });

  it('valida datas civis estritas', () => {
    expect(isIsoDate('2026-11-27')).toBe(true);
    for (const v of ['2026-02-30', '2026-13-01', '27/11/2026', '2026-11-27T00:00', '']) expect(isIsoDate(v)).toBe(false);
  });

  it('propriedade: nunca inclui fim de semana e respeita os limites', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2000 }), fc.integer({ min: 0, max: 120 }), (offset, len) => {
        const start = addDays('2024-01-01', offset);
        const end = addDays(start, len);
        const days = schoolDaysBetween(start, end);
        return days.every((d) => isSchoolDay(d) && d >= start && d <= end) && days.length <= len + 1 && days.length >= Math.floor((len + 1) / 7) * 5;
      }),
    );
  });
});

describe('chamada — marcações', () => {
  it('justificativa usa categoria fixa (sem texto livre) e marcação desconhecida é rejeitada', () => {
    expect(attendanceEntriesSchema.safeParse({ s1: { mark: 'JUSTIFIED', reason: 'CERTIFICATE' }, s2: null }).success).toBe(true);
    expect(attendanceEntriesSchema.safeParse({ s1: { mark: 'JUSTIFIED', reason: 'febre e tosse' } }).success).toBe(false);
    expect(attendanceEntriesSchema.safeParse({ s1: { mark: 'LATE' } }).success).toBe(false);
  });

  it('conclusão exige todos marcados e motivo nas justificadas', () => {
    const ids = ['s1', 's2', 's3'];
    expect(attendanceIssues({ s1: { mark: 'PRESENT' }, s2: { mark: 'JUSTIFIED', reason: null } }, ids)).toEqual({ unmarked: ['s3'], missingReason: ['s2'], complete: false });
    expect(attendanceIssues({ s1: { mark: 'PRESENT' }, s2: { mark: 'ABSENT' }, s3: { mark: 'JUSTIFIED', reason: 'INFORMED' } }, ids).complete).toBe(true);
  });

  it('resumo soma faltas justificadas e não justificadas', () => {
    expect(summarizeMarks(['PRESENT', 'ABSENT', 'JUSTIFIED', null, 'PRESENT'])).toEqual({ recorded: 4, present: 2, absent: 1, justified: 1, absences: 2 });
  });

  it('faltas seguidas ignoram dias sem registro e param na última presença', () => {
    expect(absenceStreak(['ABSENT', 'PRESENT', 'ABSENT', null, 'JUSTIFIED', 'ABSENT'])).toBe(3);
    expect(absenceStreak(['ABSENT', 'PRESENT'])).toBe(0);
    expect(absenceStreak([])).toBe(0);
  });

  it('propriedade: presença zera a sequência; falta a incrementa; sequência ≤ faltas registradas', () => {
    fc.assert(
      fc.property(fc.array(mark, { maxLength: 60 }), (marks) => {
        const n = absenceStreak(marks);
        return (
          absenceStreak([...marks, 'PRESENT']) === 0 &&
          absenceStreak([...marks, 'ABSENT']) === n + 1 &&
          absenceStreak([...marks, null]) === n &&
          n <= summarizeMarks(marks).absences
        );
      }),
    );
  });
});

describe('chamada — permissões', () => {
  const base = { institutionId: 'i1', studentIds: [] as string[] };
  const prof: Actor = { ...base, userId: 'p', role: 'professor', classIds: ['c1'] };
  const gestor: Actor = { ...base, userId: 'g', role: 'gestor', classIds: [] };
  const coord: Actor = { ...base, userId: 'k', role: 'coordenador', classIds: ['c1'] };
  const scope = (classId: string) => ({ institutionId: 'i1', classId });

  it('docente registra e corrige só nas próprias turmas', () => {
    expect(can(prof, 'attendance.take', scope('c1'))).toBe(true);
    expect(can(prof, 'attendance.correct', scope('c1'))).toBe(true);
    expect(can(prof, 'attendance.view', scope('c2'))).toBe(false);
  });

  it('gestão acompanha e corrige, mas não registra do zero; coordenação só acompanha', () => {
    expect(can(gestor, 'attendance.view', scope('c9'))).toBe(true);
    expect(can(gestor, 'attendance.correct', scope('c9'))).toBe(true);
    expect(can(gestor, 'attendance.take', scope('c9'))).toBe(false);
    expect(can(coord, 'attendance.view', scope('c1'))).toBe(true);
    expect(can(coord, 'attendance.take', scope('c1'))).toBe(false);
    expect(can(coord, 'attendance.correct', scope('c1'))).toBe(false);
  });
});
