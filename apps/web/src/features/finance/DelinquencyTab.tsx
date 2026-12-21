import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Handshake, HandCoins, MessageSquarePlus, PhoneMissed, Search } from 'lucide-react';
import {
  agingBuckets,
  collectionContactSchema,
  contactChannelLabels,
  contactOutcomeLabels,
  invoiceStatusLabels,
  type AgingBucket,
  type CollectionContactInput,
  type InvoiceStatus,
} from '@semear/contracts';
import { Button, DataTable, Drawer, LoadingRegion, Modal, Pagination, Select, Skeleton, StatusPill, TextArea, TextField, cx, useToast, type Column, type Tone } from '@semear/ui';
import { api, qk, type Delinquency, type DelinquentRow, type Invoice } from '../../lib/api';
import { QueryError } from '../../components/Page';
import { useSchoolContext } from '../../lib/hooks';
import { formatDate, formatMonth, formatShortMonth, money } from './money';
import { ChoiceCards, type Choice } from './ChoiceCards';
import s from './Finance.module.css';

type Filter = 'todas' | AgingBucket | 'acordo';
const bucketTone: Record<AgingBucket, Tone> = { ate30: 'info', ate60: 'warning', ate90: 'danger', mais90: 'danger' };
const invoiceTone: Record<InvoiceStatus, Tone> = { paga: 'success', aberta: 'neutral', vencida: 'danger', em_acordo: 'info' };
const PAGE = 10;
const days = (n: number) => (n === 1 ? '1 dia' : `${n} dias`);

/** Controle interno: quem está com mensalidade vencida, há quanto tempo e o que já foi combinado. Nada é enviado à família. */
export function DelinquencyTab({ data }: { data: Delinquency }) {
  const [filter, setFilter] = useState<Filter>('todas');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const term = search.trim().toLocaleLowerCase('pt-BR');
  const rows = data.rows.filter(
    (r) =>
      (filter === 'todas' || (filter === 'acordo' ? r.inAgreement : !r.inAgreement && r.bucket === filter)) &&
      (!term || `${r.studentName} ${r.guardianName} ${r.className}`.toLocaleLowerCase('pt-BR').includes(term)),
  );

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE));
  const current = Math.min(page, pageCount);
  const filterBy = (f: Filter) => {
    setFilter(f);
    setPage(1);
  };
  const buckets = agingBuckets.map((b) => {
    const list = data.rows.filter((r) => !r.inAgreement && r.bucket === b.id);
    const total = list.reduce((sum, r) => sum + r.overdueCents, 0);
    return { ...b, count: list.length, total, share: data.overdueCents ? (total / data.overdueCents) * 100 : 0 };
  });

  const columns: Column<DelinquentRow>[] = [
    {
      key: 'aluno',
      header: 'Aluno e responsável',
      render: (r) => (
        <span className={s.desc}>
          {r.studentName}
          <small>{r.guardianName}</small>
        </span>
      ),
    },
    { key: 'turma', header: 'Turma', render: (r) => r.className, hideBelow: 'lg' },
    { key: 'qtd', header: 'Vencidas', align: 'end', render: (r) => <span className={s.num}>{r.overdueCount}</span> },
    { key: 'valor', header: 'Valor vencido', align: 'end', render: (r) => <span className={cx(s.num, s.strong)}>{money(r.overdueCents)}</span> },
    {
      key: 'atraso',
      header: 'Atraso',
      render: (r) => (r.inAgreement ? <StatusPill tone="info">Em acordo</StatusPill> : <StatusPill tone={bucketTone[r.bucket]}>{days(r.daysLate)}</StatusPill>),
    },
    {
      key: 'contato',
      header: 'Último contato',
      hideBelow: 'lg',
      render: (r) => (r.lastContact ? `${formatDate(r.lastContact.date)} · ${contactOutcomeLabels[r.lastContact.outcome]}` : <span className={s.muted}>Nenhum</span>),
    },
    {
      key: 'acoes',
      header: 'Ações',
      align: 'end',
      render: (r) => (
        <Button variant="secondary" size="sm" onPress={() => setOpen(r.studentId)} aria-label={`Abrir conta de ${r.studentName}`}>
          Abrir conta
        </Button>
      ),
    },
  ];

  return (
    <div className={s.stack}>
      <section className={s.panel} aria-labelledby="faixas-titulo">
        <header className={s.panelHead}>
          <div>
            <h2 id="faixas-titulo">Atraso por faixa</h2>
            <p>Conta a mensalidade vencida mais antiga de cada aluno. Escolha uma faixa para filtrar a lista.</p>
          </div>
        </header>
        {/* Distribuição do valor vencido; a legenda abaixo traz os mesmos números em texto */}
        <div className={s.distribution} aria-hidden>
          {buckets.map((b) => (
            <i key={b.id} className={s[`bucket-${b.id}`]} style={{ flexGrow: b.total }} />
          ))}
        </div>
        <ul className={s.buckets}>
          {buckets.map((b) => (
            <li key={b.id}>
              <button type="button" className={cx(s.bucket, s[`bucket-${b.id}`], filter === b.id && s.bucketActive)} aria-pressed={filter === b.id} onClick={() => filterBy(filter === b.id ? 'todas' : b.id)}>
                <span className={s.bucketName}>
                  <i aria-hidden />
                  {b.label}
                </span>
                <strong>{money(b.total)}</strong>
                <small>
                  {b.count === 1 ? '1 aluno' : `${b.count} alunos`}, {Math.round(b.share)}% do vencido
                </small>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className={s.panel} aria-labelledby="lista-titulo">
        <header className={s.panelHead}>
          <div>
            <h2 id="lista-titulo">Mensalidades vencidas</h2>
            <p>{rows.length === data.rows.length ? `${rows.length} alunos` : `${rows.length} de ${data.rows.length} alunos`}</p>
          </div>
          <TextField label="Buscar aluno, responsável ou turma" value={search} onChange={(v) => { setSearch(v); setPage(1); }} className={s.search} autoComplete="off" placeholder="Buscar" />
          <Select<Filter>
            label="Mostrar"
            options={[{ id: 'todas', label: 'Todas as faixas' }, ...agingBuckets.map((b) => ({ id: b.id, label: b.label })), { id: 'acordo', label: 'Em acordo' }]}
            value={filter}
            onChange={filterBy}
            className={s.filter}
          />
        </header>
        {rows.length === 0 ? (
          <p className={s.empty}>
            <Search size={16} aria-hidden /> Nenhum aluno neste filtro.
          </p>
        ) : (
          <>
            <DataTable caption="Alunos com mensalidade vencida" columns={columns} rows={rows.slice((current - 1) * PAGE, current * PAGE)} rowKey={(r) => r.studentId} />
            <Pagination page={current} pageCount={pageCount} onChange={setPage} label="Paginação dos alunos" />
          </>
        )}
        <p className={s.note}>
          Uso interno da gestão: não compartilhe com outras famílias nem com a equipe pedagógica. Multa, juros e regras de cobrança dependem do contrato (a validar com o jurídico).
        </p>
      </section>
      {open && <FamilyAccountDrawer studentId={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function FamilyAccountDrawer({ studentId, onClose }: { studentId: string; onClose: () => void }) {
  const q = useQuery({ queryKey: qk.familyAccount(studentId), queryFn: () => api.getFamilyAccount(studentId) });
  const today = useSchoolContext().data?.today ?? '';
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [contact, setContact] = useState(false);
  const owes = (q.data?.row.overdueCount ?? 0) > 0;

  const columns: Column<Invoice>[] = [
    {
      key: 'competencia',
      header: 'Mês e valor',
      render: (v) => (
        <span className={cx(s.desc, s.num)}>
          {`${formatShortMonth(v.competence)} ${v.competence.slice(0, 4)}`}
          <small>{money(v.amountCents)}</small>
        </span>
      ),
    },
    { key: 'situacao', header: 'Situação', render: (v) => <StatusPill tone={invoiceTone[v.status]}>{v.status === 'paga' ? `Paga em ${formatDate(v.paidOn!).slice(0, 5)}` : invoiceStatusLabels[v.status]}</StatusPill> },
    {
      key: 'acoes',
      header: 'Ações',
      align: 'end',
      render: (v) =>
        v.status === 'paga' ? null : (
          <Button variant="ghost" size="sm" icon={<HandCoins size={16} />} onPress={() => setPaying(v)} aria-label={`Dar baixa na mensalidade de ${formatMonth(v.competence)}`}>
            Dar baixa
          </Button>
        ),
    },
  ];

  return (
    <Drawer isOpen onOpenChange={(o) => !o && onClose()} title={q.data ? q.data.row.studentName : 'Conta da família'}>
      {q.isError ? (
        <QueryError error={q.error} onRetry={() => void q.refetch()} />
      ) : q.isPending ? (
        <LoadingRegion label="Carregando conta">
          <Skeleton height={120} />
          <Skeleton height={280} />
        </LoadingRegion>
      ) : (
        <div className={s.stack}>
          <dl className={s.facts}>
            <div>
              <dt>Responsável</dt>
              <dd>{q.data.row.guardianName}</dd>
            </div>
            <div>
              <dt>Turma</dt>
              <dd>{q.data.row.className}</dd>
            </div>
            <div>
              <dt>Valor vencido</dt>
              <dd className={s.strong}>{money(q.data.row.overdueCents)}</dd>
            </div>
            <div>
              <dt>Atraso</dt>
              <dd>{owes ? days(q.data.row.daysLate) : 'Em dia'}</dd>
            </div>
          </dl>
          {owes && (
            <Button icon={<MessageSquarePlus size={18} />} onPress={() => setContact(true)}>
              Registrar contato
            </Button>
          )}
          <section aria-labelledby="mensalidades-titulo">
            <h3 id="mensalidades-titulo" className={s.subTitle}>
              Mensalidades
            </h3>
            <DataTable caption="Mensalidades do ano" columns={columns} rows={q.data.invoices} rowKey={(v) => v.id} />
          </section>
          <section aria-labelledby="contatos-titulo">
            <h3 id="contatos-titulo" className={s.subTitle}>
              Histórico de contatos
            </h3>
            {q.data.contacts.length === 0 ? (
              <p className={s.muted}>Nenhum contato registrado.</p>
            ) : (
              <ol className={s.history}>
                {q.data.contacts.map((c) => (
                  <li key={c.id}>
                    <strong>
                      {formatDate(c.date)} · {contactOutcomeLabels[c.outcome]}
                    </strong>
                    <span>
                      {contactChannelLabels[c.channel]}
                      {c.promisedOn && ` · combinado para ${formatDate(c.promisedOn)}`}
                      {c.outcome === 'acordo' && ` · ${c.installments === 1 ? 'parcela única' : `${c.installments} parcelas`}`}
                      {` · por ${c.byName}`}
                    </span>
                    {c.note && <small>{c.note}</small>}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
      {paying && <PayModal invoice={paying} today={today} onClose={() => setPaying(null)} />}
      {contact && <ContactModal studentId={studentId} onClose={() => setContact(false)} />}
    </Drawer>
  );
}

function useDone(onClose: () => void) {
  const qc = useQueryClient();
  const toast = useToast();
  return (title: string, description: string) => {
    void qc.invalidateQueries({ queryKey: ['finance'] });
    toast.show({ tone: 'success', title, description });
    onClose();
  };
}

function PayModal({ invoice, today, onClose }: { invoice: Invoice; today: string; onClose: () => void }) {
  const done = useDone(onClose);
  const [date, setDate] = useState(today);
  const [error, setError] = useState('');
  const pay = useMutation({ mutationFn: () => api.payInvoice(invoice.id, date), onSuccess: () => done('Baixa registrada', `${formatMonth(invoice.competence)}: ${money(invoice.amountCents)}`), onError: (e) => setError(e.message) });
  return (
    <Modal
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title="Dar baixa na mensalidade"
      description={`${formatMonth(invoice.competence)} · ${money(invoice.amountCents)}`}
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            Cancelar
          </Button>
          <Button onPress={() => (date ? pay.mutate() : setError('Informe a data do pagamento'))} isPending={pay.isPending}>
            Confirmar baixa
          </Button>
        </>
      }
    >
      <TextField label="Data do pagamento" type="date" isRequired value={date} onChange={setDate} error={error} />
      <p className={s.muted}>O valor entra no fluxo de caixa do mês do pagamento.</p>
    </Modal>
  );
}

const outcomeOptions = [
  { id: 'sem_retorno', label: 'Sem retorno', hint: 'A família não respondeu', Icon: PhoneMissed },
  { id: 'promessa', label: 'Promessa', hint: 'Pagará na data combinada', Icon: CalendarClock },
  { id: 'acordo', label: 'Acordo', hint: 'Vencidas ficam "Em acordo"', Icon: Handshake },
] satisfies Choice<CollectionContactInput['outcome']>[];

function ContactModal({ studentId, onClose }: { studentId: string; onClose: () => void }) {
  const done = useDone(onClose);
  const [form, setForm] = useState<CollectionContactInput>({ studentId, channel: 'telefone', outcome: 'sem_retorno', promisedOn: '', installments: 1, note: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof CollectionContactInput>(k: K, v: CollectionContactInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const save = useMutation({ mutationFn: api.registerCollectionContact, onSuccess: () => done('Contato registrado', contactOutcomeLabels[form.outcome]), onError: (e) => setErrors({ form: e.message }) });
  const submit = () => {
    const parsed = collectionContactSchema.safeParse(form);
    if (!parsed.success) return setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
    setErrors({});
    save.mutate(parsed.data);
  };
  return (
    <Modal
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title="Registrar contato"
      description="Fica só no histórico interno; nada é enviado à família."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            Cancelar
          </Button>
          <Button onPress={submit} isPending={save.isPending}>
            Salvar
          </Button>
        </>
      }
    >
      <ChoiceCards label="Resultado" value={form.outcome} onChange={(v) => set('outcome', v)} options={outcomeOptions} />
      <div className={s.formGrid}>
        <Select label="Como foi o contato" options={Object.entries(contactChannelLabels).map(([id, label]) => ({ id: id as CollectionContactInput['channel'], label }))} value={form.channel} onChange={(v) => set('channel', v)} />
        {form.outcome !== 'sem_retorno' && (
          <TextField label={form.outcome === 'acordo' ? 'Primeiro pagamento' : 'Data combinada'} type="date" isRequired value={form.promisedOn} onChange={(v) => set('promisedOn', v)} error={errors.promisedOn} />
        )}
        {form.outcome === 'acordo' && (
          <Select
            label="Parcelas"
            options={Array.from({ length: 12 }, (_, i) => ({ id: String(i + 1), label: i === 0 ? 'Parcela única' : `${i + 1} parcelas` }))}
            value={String(form.installments)}
            onChange={(v) => set('installments', Number(v))}
          />
        )}
      </div>
      <TextArea label="Observação" value={form.note} onChange={(v) => set('note', v)} error={errors.note} maxLength={300} rows={3} description="Só o combinado. Não registre motivos pessoais, de saúde ou detalhes da renda da família." />
      {errors.form && (
        <p className={s.formError} role="alert">
          {errors.form}
        </p>
      )}
    </Modal>
  );
}
