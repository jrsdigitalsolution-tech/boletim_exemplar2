import '@semear/grading-engine/zod-config';
import { z } from 'zod';

/**
 * Cadastros da secretaria (ADR-0016/0017). Os códigos são os mesmos do banco
 * (supabase/migrations 03 e 04); os rótulos são o que a tela mostra.
 */
export const kinshipLabels = {
  mae: 'Mãe',
  pai: 'Pai',
  madrasta: 'Madrasta',
  padrasto: 'Padrasto',
  avo_materna: 'Avó materna',
  avo_paterna: 'Avó paterna',
  avo_materno: 'Avô materno',
  avo_paterno: 'Avô paterno',
  tia: 'Tia',
  tio: 'Tio',
  irma: 'Irmã',
  irmao: 'Irmão',
  madrinha: 'Madrinha',
  padrinho: 'Padrinho',
  tutor_legal: 'Tutor(a) legal',
  outro: 'Outro',
} as const;
export const healthCategoryLabels = {
  alergia: 'Alergia',
  condicao_de_saude: 'Condição de saúde',
  medicacao: 'Medicação',
  restricao_alimentar: 'Restrição alimentar',
  necessidade_educacional: 'Necessidade educacional',
} as const;
export const healthOriginLabels = { informado_pela_familia: 'Informado pela família', laudo_apresentado: 'Laudo apresentado' } as const;
export const documentTypeLabels = {
  certidao_nascimento: 'Certidão de nascimento',
  cpf: 'CPF',
  rg: 'RG',
  nis: 'NIS',
  cartao_sus: 'Cartão do SUS',
} as const;
export const consentPurposeLabels = {
  foto_do_aluno: 'Foto do aluno',
  dados_de_saude: 'Dados de saúde',
  comunicacao_por_whatsapp: 'Comunicação por WhatsApp',
} as const;
export const restrictionTypeLabels = {
  sem_acesso_ao_portal: 'Sem acesso ao portal',
  proibido_buscar: 'Proibido de buscar a criança',
  proibido_contato: 'Proibido contato com a criança',
} as const;
/** Funções da equipe. As três primeiras podem entrar no sistema (papéis de `pessoas.vinculos`); as demais são colaboradores só com ficha. */
export const staffFunctionLabels = {
  professor: 'Professor(a)',
  coordenador: 'Coordenação pedagógica',
  gestor: 'Gestão escolar',
  secretaria: 'Secretaria',
  apoio: 'Apoio pedagógico',
  portaria: 'Portaria',
  cozinha: 'Cozinha',
  limpeza: 'Limpeza',
  outro: 'Outra função',
} as const;
export type StaffFunction = keyof typeof staffFunctionLabels;
export const systemRoles = ['professor', 'coordenador', 'gestor'] as const satisfies readonly StaffFunction[];
export const canUseSystem = (f: StaffFunction) => (systemRoles as readonly string[]).includes(f);
export const ufs = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'] as const;
/** Versão do texto de consentimento apresentado à família (texto definitivo: a validar com o jurídico). */
export const consentTextVersion = 'v1-a-validar';

const keysOf = <T extends Record<string, string>>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
export const digits = (v: string) => v.replace(/\D/g, '');

export function isCpf(value: string) {
  const d = digits(value);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const check = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    return ((sum * 10) % 11) % 10;
  };
  return check(9) === Number(d[9]) && check(10) === Number(d[10]);
}

const text = (max: number) => z.string().trim().max(max, `Use no máximo ${max} caracteres`);
const fullName = text(160).min(3, 'Escreva o nome completo');
const isoDate = /^\d{4}-\d{2}-\d{2}$/;
const date = z.string().regex(isoDate, 'Informe a data');
const optionalDate = z.string().refine((v) => v === '' || isoDate.test(v), 'Data inválida');
const phone = z.string().trim().refine((v) => v === '' || /^\d{10,11}$/.test(digits(v)), 'Telefone com DDD, ex.: (85) 99999-0000');
const email = z.string().trim().max(254).refine((v) => v === '' || z.email().safeParse(v).success, 'E-mail inválido');
const cpf = z.string().trim().refine((v) => v === '' || isCpf(v), 'CPF inválido');

export const guardianInputSchema = z
  .object({
    id: z.string(),
    name: fullName,
    kinship: z.enum(keysOf(kinshipLabels), 'Escolha o parentesco'),
    mobile: phone,
    email,
    cpf,
    portalAccess: z.boolean(),
    canPickUp: z.boolean(),
    primary: z.boolean(),
  })
  .refine((g) => !g.portalAccess || g.email !== '', { path: ['email'], message: 'O acesso ao portal é por convite no e-mail' })
  .refine((g) => !g.primary || g.mobile !== '' || g.email !== '', { path: ['mobile'], message: 'O contato principal precisa de telefone ou e-mail' });

export const pickupInputSchema = z.object({
  id: z.string(),
  name: fullName,
  kinship: text(40).min(2, 'Diga quem é (ex.: vizinha, motorista da van)'),
  document: text(30),
  phone,
  validUntil: optionalDate,
});

export const addressInputSchema = z
  .object({
    cep: z.string().trim().refine((v) => v === '' || digits(v).length === 8, 'CEP com 8 números'),
    street: text(160),
    number: text(20),
    complement: text(80),
    district: text(80),
    city: text(80),
    uf: z.union([z.enum(ufs), z.literal('')]),
  })
  .superRefine((a, ctx) => {
    const filled = Object.values(a).some((v) => v !== '');
    if (!filled) return;
    for (const k of ['street', 'district', 'city', 'uf'] as const)
      if (a[k] === '') ctx.addIssue({ code: 'custom', path: [k], message: 'Obrigatório quando há endereço' });
  });

export const documentInputSchema = z
  .object({ type: z.enum(keysOf(documentTypeLabels)), number: text(40).min(4, 'Número incompleto') })
  .refine((d) => d.type !== 'cpf' || isCpf(d.number), { path: ['number'], message: 'CPF inválido' });

export const healthInputSchema = z.object({
  id: z.string(),
  category: z.enum(keysOf(healthCategoryLabels), 'Escolha o tipo'),
  description: text(300).min(3, 'Descreva em poucas palavras'),
  care: text(300),
  origin: z.enum(keysOf(healthOriginLabels)),
});

export const consentInputSchema = z.object({
  purpose: z.enum(keysOf(consentPurposeLabels)),
  guardianId: z.string().min(1, 'Quem autorizou?'),
  version: z.literal(consentTextVersion),
});

export const restrictionInputSchema = z
  .object({
    id: z.string(),
    type: z.enum(keysOf(restrictionTypeLabels), 'Escolha o tipo'),
    guardianId: z.string(),
    since: date,
    until: optionalDate,
    description: text(300),
  })
  .refine((r) => r.until === '' || r.until >= r.since, { path: ['until'], message: 'O fim vem depois do início' });

export const studentRecordInputSchema = z
  .object({
    id: z.string().nullable(),
    rowVersion: z.number().int().nonnegative(),
    name: fullName,
    socialName: z.string().trim().refine((v) => v === '' || (v.length >= 2 && v.length <= 160), 'Nome social de 2 a 160 caracteres'),
    birthDate: date,
    registration: text(30).min(1, 'Informe a matrícula'),
    classId: z.string().min(1, 'Escolha a turma'),
    /** Foto já comprimida no aparelho (WebP, até 300 KB). Só com consentimento. */
    photo: z.object({ type: z.enum(['image/webp', 'image/jpeg']), size: z.number().max(300 * 1024, 'Foto acima de 300 KB') }).nullable(),
    guardians: z.array(guardianInputSchema).min(1, 'Cadastre ao menos um responsável').max(6),
    pickups: z.array(pickupInputSchema).max(10),
    address: addressInputSchema,
    documents: z.array(documentInputSchema).max(5),
    health: z.array(healthInputSchema).max(10),
    consents: z.array(consentInputSchema).max(3),
    restrictions: z.array(restrictionInputSchema).max(10),
  })
  .superRefine((r, ctx) => {
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });
    if (r.birthDate > new Date().toISOString().slice(0, 10)) issue(['birthDate'], 'A data não pode estar no futuro');
    if (r.guardians.filter((g) => g.primary).length !== 1) issue(['guardians'], 'Marque um único contato principal');
    const ids = new Set(r.guardians.map((g) => g.id));
    const seenDocs = new Set<string>();
    r.documents.forEach((d, i) => {
      if (seenDocs.has(d.type)) issue(['documents', i, 'type'], 'Documento repetido');
      seenDocs.add(d.type);
    });
    const seenConsents = new Set<string>();
    r.consents.forEach((c, i) => {
      if (!ids.has(c.guardianId)) issue(['consents', i, 'guardianId'], 'Escolha um responsável da ficha');
      if (seenConsents.has(c.purpose)) issue(['consents', i, 'purpose'], 'Autorização repetida');
      seenConsents.add(c.purpose);
    });
    if (r.photo && !seenConsents.has('foto_do_aluno')) issue(['photo'], 'A foto exige a autorização da família');
    r.restrictions.forEach((x, i) => {
      if (x.guardianId !== '' && !ids.has(x.guardianId)) issue(['restrictions', i, 'guardianId'], 'Responsável não está na ficha');
      const g = r.guardians.find((y) => y.id === x.guardianId);
      if (x.type === 'proibido_buscar' && g?.canPickUp) issue(['restrictions', i, 'guardianId'], `${g.name} está marcado(a) como autorizado(a) a buscar`);
      if (x.type === 'sem_acesso_ao_portal' && g?.portalAccess) issue(['restrictions', i, 'guardianId'], `${g.name} está com acesso ao portal ligado`);
    });
  });
export type StudentRecordInput = z.infer<typeof studentRecordInputSchema>;
export type GuardianInput = StudentRecordInput['guardians'][number];

export const staffRecordInputSchema = z
  .object({
    id: z.string().nullable(),
    rowVersion: z.number().int().nonnegative(),
    name: fullName,
    function: z.enum(keysOf(staffFunctionLabels), 'Escolha a função'),
    mobile: phone,
    email,
    cpf,
    hiredOn: optionalDate,
    classIds: z.array(z.string()).max(20),
    /** Liga o convite para entrar no sistema (só professores, coordenação e gestão). */
    systemAccess: z.boolean(),
  })
  .refine((s) => !s.systemAccess || canUseSystem(s.function), { path: ['systemAccess'], message: 'Essa função não entra no sistema' })
  .refine((s) => !s.systemAccess || s.email !== '', { path: ['email'], message: 'O convite para entrar vai para este e-mail' })
  .refine((s) => !['professor', 'coordenador'].includes(s.function) || s.classIds.length > 0, { path: ['classIds'], message: 'Escolha ao menos uma turma' })
  .refine((s) => s.hiredOn === '' || s.hiredOn <= new Date().toISOString().slice(0, 10), { path: ['hiredOn'], message: 'A data não pode estar no futuro' });
export type StaffRecordInput = z.infer<typeof staffRecordInputSchema>;

/** Seções que tornam a ficha completa; saúde, busca, autorizações e restrições só existem quando há o que registrar. */
export const essentialSections = { identificacao: 'Identificação', responsaveis: 'Contato', endereco: 'Endereço', documentos: 'Certidão' } as const;
export type EssentialSection = keyof typeof essentialSections;

export function missingSections(r: Pick<StudentRecordInput, 'name' | 'birthDate' | 'guardians' | 'address' | 'documents'>): EssentialSection[] {
  const out: EssentialSection[] = [];
  if (!r.name || !r.birthDate) out.push('identificacao');
  if (!r.guardians.some((g) => g.mobile || g.email)) out.push('responsaveis');
  if (!r.address.street) out.push('endereco');
  if (!r.documents.some((d) => d.type === 'certidao_nascimento')) out.push('documentos');
  return out;
}

/* Ficha da turma: espelha escola.turmas (nome, etapa, turno, desenho) e quem atende a turma. */
export const shiftOptions = ['Manhã', 'Tarde', 'Integral'] as const;
export const illustrationOptions = ['blocks', 'sprout', 'pencil', 'book', 'globe', 'backpack', 'star'] as const;
export const classRecordInputSchema = z.object({
  id: z.string().nullable(),
  rowVersion: z.number().int().nonnegative(),
  name: z.string().trim().min(1, 'Escreva o nome da turma').max(80, 'Até 80 caracteres'),
  stageId: z.string().min(1, 'Escolha a etapa'),
  shift: z.enum(shiftOptions, 'Escolha o turno'),
  illustration: z.enum(illustrationOptions),
  teacherIds: z.array(z.string()).max(20),
  coordinatorIds: z.array(z.string()).max(10),
});
export type ClassRecordInput = z.infer<typeof classRecordInputSchema>;

/* Ficha da matéria: espelha escola.componentes_curriculares (só o Fundamental tem matérias com nota). */
export const subjectStageKinds = ['FUNDAMENTAL_INICIAIS', 'FUNDAMENTAL_FINAIS'] as const;
export const subjectInputSchema = z.object({
  id: z.string().nullable(),
  rowVersion: z.number().int().nonnegative(),
  name: z.string().trim().min(2, 'Escreva o nome da matéria').max(80, 'Até 80 caracteres'),
  stageKinds: z.array(z.enum(subjectStageKinds)).min(1, 'Escolha ao menos uma etapa'),
});
export type SubjectInput = z.infer<typeof subjectInputSchema>;
