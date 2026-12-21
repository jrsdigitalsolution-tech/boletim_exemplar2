import '@semear/grading-engine/zod-config';
import { z } from 'zod';

/* Financeiro da escola: fluxo de caixa (entradas e saídas) e controle interno de inadimplência.
   Valores em centavos (inteiros) para não haver erro de arredondamento. Multa, juros e regras de
   cobrança dependem do contrato e do CDC: a validar com o jurídico (nada é calculado aqui). */

export const cashCategoryLabels = {
  entrada: { mensalidade: 'Mensalidades', matricula: 'Matrículas', material: 'Material e uniforme', eventos: 'Eventos', outras_entradas: 'Outras entradas' },
  saida: { folha: 'Folha de pagamento', contas: 'Água, luz e internet', fornecedores: 'Fornecedores', manutencao: 'Manutenção', impostos: 'Impostos e taxas', outras_saidas: 'Outras saídas' },
} as const;
export type CashKind = keyof typeof cashCategoryLabels;
export type CashCategory = { [K in CashKind]: keyof (typeof cashCategoryLabels)[K] }[CashKind];

const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida');
const categoryOf = (kind: CashKind, category: string) => category in cashCategoryLabels[kind];

export const cashEntryInputSchema = z
  .object({
    id: z.string().optional(),
    kind: z.enum(['entrada', 'saida']),
    category: z.string(),
    description: z.string().trim().min(2, 'Descreva o lançamento').max(120, 'Use até 120 caracteres'),
    amountCents: z.number().int('Valor inválido').min(1, 'Informe um valor maior que zero').max(100_000_000, 'Valor acima do limite'),
    date: iso,
    status: z.enum(['previsto', 'realizado']),
  })
  .refine((v) => categoryOf(v.kind, v.category), { path: ['category'], message: 'Escolha uma categoria' });
export type CashEntryInput = z.infer<typeof cashEntryInputSchema>;
export interface CashEntry extends Omit<CashEntryInput, 'id' | 'category'> {
  id: string;
  category: CashCategory;
  /** Lançamento gerado pela baixa de mensalidade: não se edita aqui. */
  automatic: boolean;
}

export type InvoiceStatus = 'paga' | 'aberta' | 'vencida' | 'em_acordo';
export const invoiceStatusLabels: Record<InvoiceStatus, string> = { paga: 'Paga', aberta: 'A vencer', vencida: 'Vencida', em_acordo: 'Em acordo' };

export const contactChannelLabels = { telefone: 'Telefone', presencial: 'Atendimento presencial', bilhete: 'Bilhete na agenda', email: 'E-mail' } as const;
export const contactOutcomeLabels = { sem_retorno: 'Sem retorno', promessa: 'Promessa de pagamento', acordo: 'Acordo de pagamento' } as const;

/** Registro interno de contato com a família. Nada é enviado: só fica anotado para a gestão. */
export const collectionContactSchema = z
  .object({
    studentId: z.string().min(1),
    channel: z.enum(['telefone', 'presencial', 'bilhete', 'email']),
    outcome: z.enum(['sem_retorno', 'promessa', 'acordo']),
    promisedOn: iso.or(z.literal('')),
    installments: z.number().int().min(1).max(12),
    note: z.string().trim().max(300, 'Use até 300 caracteres'),
  })
  .refine((v) => v.outcome === 'sem_retorno' || v.promisedOn !== '', { path: ['promisedOn'], message: 'Informe a data combinada' });
export type CollectionContactInput = z.infer<typeof collectionContactSchema>;

/** Faixa de atraso da mensalidade vencida mais antiga. */
export const agingBuckets = [
  { id: 'ate30', label: '1 a 30 dias', max: 30 },
  { id: 'ate60', label: '31 a 60 dias', max: 60 },
  { id: 'ate90', label: '61 a 90 dias', max: 90 },
  { id: 'mais90', label: 'Mais de 90 dias', max: Infinity },
] as const;
export type AgingBucket = (typeof agingBuckets)[number]['id'];
export const bucketOf = (days: number): AgingBucket => agingBuckets.find((b) => days <= b.max)!.id;
