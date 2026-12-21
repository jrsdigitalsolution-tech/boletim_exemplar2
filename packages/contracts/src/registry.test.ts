import { describe, expect, it } from 'vitest';
import { isCpf, missingSections, staffRecordInputSchema, studentRecordInputSchema, type StudentRecordInput } from './registry';

const guardian = { id: 'g1', name: 'Maria Teste Souza', kinship: 'mae' as const, mobile: '(85) 99999-0000', email: '', cpf: '', portalAccess: false, canPickUp: true, primary: true };
const base: StudentRecordInput = {
  id: null,
  rowVersion: 0,
  name: 'Aluna Fictícia Teste',
  socialName: '',
  birthDate: '2019-03-10',
  registration: '2026-99001',
  classId: 'c1',
  photo: null,
  guardians: [guardian],
  pickups: [],
  address: { cep: '', street: '', number: '', complement: '', district: '', city: '', uf: '' },
  documents: [],
  health: [],
  consents: [],
  restrictions: [],
};
const messages = (r: StudentRecordInput) => {
  const p = studentRecordInputSchema.safeParse(r);
  return p.success ? [] : p.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
};

describe('cadastros — validação da ficha', () => {
  it('CPF confere os dígitos verificadores', () => {
    expect(isCpf('529.982.247-25')).toBe(true);
    expect(isCpf('529.982.247-24')).toBe(false);
    expect(isCpf('111.111.111-11')).toBe(false);
  });

  it('ficha mínima é válida e mostra o que falta para ficar completa', () => {
    expect(messages(base)).toEqual([]);
    expect(missingSections(base)).toEqual(['endereco', 'documentos']);
  });

  it('exige um único contato principal e e-mail para o portal', () => {
    expect(messages({ ...base, guardians: [{ ...guardian, primary: false }] })).toContain('guardians: Marque um único contato principal');
    expect(messages({ ...base, guardians: [{ ...guardian, portalAccess: true }] })).toContain('guardians.0.email: O acesso ao portal é por convite no e-mail');
  });

  it('foto só com autorização da família e no limite do bucket', () => {
    const photo = { type: 'image/webp' as const, size: 80_000 };
    expect(messages({ ...base, photo })).toContain('photo: A foto exige a autorização da família');
    expect(messages({ ...base, photo, consents: [{ purpose: 'foto_do_aluno', guardianId: 'g1', version: 'v1-a-validar' }] })).toEqual([]);
    expect(messages({ ...base, photo: { type: 'image/webp', size: 400_000 }, consents: [{ purpose: 'foto_do_aluno', guardianId: 'g1', version: 'v1-a-validar' }] })).toContain('photo.size: Foto acima de 300 KB');
  });

  it('endereço começado precisa de rua, bairro, cidade e estado', () => {
    expect(messages({ ...base, address: { ...base.address, cep: '60000-000' } })).toEqual(expect.arrayContaining(['address.street: Obrigatório quando há endereço', 'address.uf: Obrigatório quando há endereço']));
  });

  it('restrição judicial não convive com a permissão contrária', () => {
    const r = { id: 'r1', type: 'proibido_buscar' as const, guardianId: 'g1', since: '2026-01-01', until: '', description: '' };
    expect(messages({ ...base, restrictions: [r] })).toContain('restrictions.0.guardianId: Maria Teste Souza está marcado(a) como autorizado(a) a buscar');
    expect(messages({ ...base, guardians: [{ ...guardian, canPickUp: false }], restrictions: [r] })).toEqual([]);
  });

  it('ficha da equipe: turma para quem dá aula, e-mail para quem entra no sistema', () => {
    const base = { id: null, rowVersion: 0, name: 'Pessoa Teste', function: 'professor' as const, mobile: '', email: '', cpf: '', hiredOn: '', classIds: [], systemAccess: false };
    const errs = (v: object) => {
      const r = staffRecordInputSchema.safeParse({ ...base, ...v });
      return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
    };
    expect(errs({})).toEqual(['classIds: Escolha ao menos uma turma']);
    expect(errs({ classIds: ['c1'], systemAccess: true })).toEqual(['email: O convite para entrar vai para este e-mail']);
    expect(errs({ function: 'portaria', systemAccess: true, email: 'p@escola.example' })).toEqual(['systemAccess: Essa função não entra no sistema']);
    expect(errs({ function: 'cozinha' })).toEqual([]);
  });
});
