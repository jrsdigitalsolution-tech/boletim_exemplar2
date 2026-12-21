import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis } from 'recharts';
import { useReducedMotion } from 'motion/react';
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { chart } from '@semear/tokens';
import { cashCategoryLabels, cashEntryInputSchema, type CashCategory, type CashEntry, type CashEntryInput, type CashKind } from '@semear/contracts';
import { Button, DataTable, IconButton, LoadingRegion, Modal, Pagination, RadioGroup, SegmentedControl, Select, Skeleton, StatusPill, TextField, cx, useToast, type Column } from '@semear/ui';
import { api, qk, type CashFlow, type CashMonth } from '../../lib/api';
import { QueryError } from '../../components/Page';
import { formatDate, formatMonth, formatShortMonth, money, parseMoney } from './money';
import { ChoiceCards, type Choice } from './ChoiceCards';
import s from './Finance.module.css';

const categoryLabel = (e: Pick<CashEntry, 'kind' | 'category'>) => (cashCategoryLabels[e.kind] as Record<string, string>)[e.category];
type Row = CashMonth & { result: number; balance: number; future: boolean };

const PAGE = 10;
const thousands = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** Valor em milhares de reais, como nos demonstrativos (o valor exato fica nos lançamentos). */
const mil = (cents: number) => thousands.format(cents / 100_000);

/** Mês escolhido no endereço (?mes=), para voltar e compartilhar a tela. */
function useMonthParam(flow: CashFlow, today: string) {
  const [params, setParams] = useSearchParams();
  const months = flow.months.map((m) => m.month);
  const asked = params.get('mes') ?? '';
  const month = months.includes(asked) ? asked : today.slice(0, 7);
  const open = (m: string) => setParams({ aba: 'lancamentos', ...(m !== today.slice(0, 7) && { mes: m }) }, { replace: true, preventScrollReset: true });
  return { month, months, open };
}

/** Demonstrativo do ano: meses em colunas, barras alinhadas a cada coluna e quatro linhas de números. */
export function YearView({ flow, today }: { flow: CashFlow; today: string }) {
  const reduced = useReducedMotion();
  const { open } = useMonthParam(flow, today);
  const thisMonth = today.slice(0, 7);
  const rows = flow.months.reduce<Row[]>((acc, m) => {
    const result = m.incomeCents + m.forecastIncomeCents - m.expenseCents - m.forecastExpenseCents;
    return [...acc, { ...m, result, balance: (acc.at(-1)?.balance ?? flow.openingCents) + result, future: m.month > thisMonth }];
  }, []);
  const income = (r: Row) => r.incomeCents + r.forecastIncomeCents;
  const expense = (r: Row) => r.expenseCents + r.forecastExpenseCents;
  const data = rows.map((r) => ({ name: r.month, entradas: income(r) / 100, saidas: expense(r) / 100, future: r.future }));
  const lines: { label: string; value: (r: Row) => number; className?: (r: Row) => string | undefined }[] = [
    { label: 'Entradas', value: income },
    { label: 'Saídas', value: expense },
    { label: 'Resultado', value: (r) => r.result, className: (r) => (r.result < 0 ? s.negative : s.positive) },
    { label: 'Saldo', value: (r) => r.balance, className: () => s.strong },
  ];

  return (
    <section className={s.panel} aria-labelledby="ano-titulo">
      <header className={s.panelHead}>
        <div>
          <h2 id="ano-titulo">{flow.months[0]?.month.slice(0, 4)} mês a mês</h2>
          <p>Valores em milhares de reais. O saldo começa em {money(flow.openingCents)}; meses futuros são previsão.</p>
        </div>
        <p className={s.legend} aria-hidden>
          <i className={s.swatchIn} /> Entradas <i className={s.swatchOut} /> Saídas
        </p>
      </header>
      <div className={s.statementGrid}>
        {/* barras alinhadas às colunas da tabela; os números estão na tabela */}
        <div className={s.bars} aria-hidden>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart accessibilityLayer={false} data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }} barGap={3} barCategoryGap="30%">
              <CartesianGrid stroke={chart.grid} vertical={false} />
              <XAxis dataKey="name" hide />
              <YAxis hide domain={[0, 'dataMax']} />
              <ChartTooltip cursor={{ fill: chart.track, opacity: 0.5 }} labelFormatter={(m) => formatMonth(String(m))} formatter={(v, n) => [money(Number(v) * 100), n === 'entradas' ? 'Entradas' : 'Saídas']} contentStyle={{ borderRadius: 6, border: `1px solid ${chart.grid}`, fontSize: 13 }} />
              {(['entradas', 'saidas'] as const).map((k) => (
                <Bar key={k} dataKey={k} fill={k === 'entradas' ? chart.series : chart.series2} radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={!reduced} animationDuration={400}>
                  {data.map((d) => (
                    <Cell key={d.name} fillOpacity={d.future ? 0.4 : 1} />
                  ))}
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
        <table className={s.matrix}>
          <caption className="sr-only">Fluxo de caixa de {flow.months[0]?.month.slice(0, 4)} em milhares de reais</caption>
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">Linha</span>
              </th>
              {rows.map((r) => (
                <th scope="col" key={r.month} className={cx(r.future && s.future, r.month === thisMonth && s.nowCol)}>
                  <button type="button" className={s.linkButton} onClick={() => open(r.month)}>
                    {formatShortMonth(r.month)}
                    <span className="sr-only">{`, ${formatMonth(r.month)}: ver lançamentos`}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.label}>
                <th scope="row">{l.label}</th>
                {rows.map((r) => (
                  <td key={r.month} className={cx(s.num, r.future && s.future, r.month === thisMonth && s.nowCol, l.className?.(r))}>
                    {mil(l.value(r))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

type Filter = 'todos' | CashKind;

export function MonthEntries({ flow, today }: { flow: CashFlow; today: string }) {
  const { month, months, open: onMonth } = useMonthParam(flow, today);
  const q = useQuery({ queryKey: qk.cashEntries(month), queryFn: () => api.listCashEntries(month) });
  const [filter, setFilter] = useState<Filter>('todos');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<CashEntry | 'novo' | null>(null);
  const shown = (q.data ?? []).filter((e) => filter === 'todos' || e.kind === filter);
  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE));
  const current = Math.min(page, pageCount);
  const at = months.indexOf(month);
  const step = (n: number) => {
    setPage(1);
    onMonth(months[at + n]!);
  };

  const columns: Column<CashEntry>[] = [
    { key: 'data', header: 'Data', render: (e) => <span className={s.num}>{formatDate(e.date)}</span> },
    {
      key: 'descricao',
      header: 'Descrição',
      render: (e) => (
        <span className={s.desc}>
          {e.description}
          {e.automatic && <small>Gerado pelas mensalidades</small>}
        </span>
      ),
    },
    { key: 'categoria', header: 'Categoria', render: categoryLabel, hideBelow: 'lg' },
    { key: 'situacao', header: 'Situação', render: (e) => <StatusPill tone={e.status === 'realizado' ? 'success' : 'info'}>{e.status === 'realizado' ? 'Realizado' : 'Previsto'}</StatusPill> },
    { key: 'valor', header: 'Valor', align: 'end', render: (e) => <span className={cx(s.num, s.strong, e.kind === 'saida' ? s.negative : s.positive)}>{`${e.kind === 'saida' ? '−' : '+'} ${money(e.amountCents)}`}</span> },
    {
      key: 'acoes',
      header: 'Ações',
      align: 'end',
      render: (e) =>
        e.automatic ? (
          <span className={s.muted}>Automático</span>
        ) : (
          <Button variant="ghost" size="sm" icon={<Pencil size={16} />} onPress={() => setEditing(e)} aria-label={`Editar lançamento ${e.description}`}>
            Editar
          </Button>
        ),
    },
  ];

  return (
    <section className={s.panel} aria-labelledby="lancamentos-titulo">
      <header className={s.panelHead}>
        <div className={s.monthStep}>
          <IconButton label="Mês anterior" icon={<ChevronLeft size={18} />} variant="secondary" size="sm" isDisabled={at <= 0} onPress={() => step(-1)} />
          <div>
            <h2 id="lancamentos-titulo">{formatMonth(month)}</h2>
            <p>{q.data ? `${shown.length} de ${q.data.length} lançamentos` : 'Carregando'}</p>
          </div>
          <IconButton label="Próximo mês" icon={<ChevronRight size={18} />} variant="secondary" size="sm" isDisabled={at >= months.length - 1} onPress={() => step(1)} />
        </div>
        <SegmentedControl<Filter>
          label="Mostrar"
          options={[
            { id: 'todos', label: 'Todos' },
            { id: 'entrada', label: 'Entradas' },
            { id: 'saida', label: 'Saídas' },
          ]}
          value={filter}
          onChange={(f) => {
            setFilter(f);
            setPage(1);
          }}
        />
        <Button icon={<Plus size={18} />} onPress={() => setEditing('novo')}>
          Novo lançamento
        </Button>
      </header>
      {q.isError ? (
        <QueryError error={q.error} onRetry={() => void q.refetch()} />
      ) : q.isPending ? (
        <LoadingRegion label="Carregando lançamentos">
          <Skeleton height={240} />
        </LoadingRegion>
      ) : shown.length === 0 ? (
        <p className={s.empty}>Nenhum lançamento neste mês. Use "Novo lançamento" para registrar.</p>
      ) : (
        <>
          <DataTable caption={`Lançamentos de ${formatMonth(month)}`} columns={columns} rows={shown.slice((current - 1) * PAGE, current * PAGE)} rowKey={(e) => e.id} />
          <Pagination page={current} pageCount={pageCount} onChange={setPage} label="Paginação dos lançamentos" />
        </>
      )}
      {editing && <EntryModal entry={editing === 'novo' ? null : editing} month={month} onClose={() => setEditing(null)} />}
    </section>
  );
}

type Form = Omit<CashEntryInput, 'amountCents'> & { amount: string };

const kindOptions = [
  { id: 'entrada', label: 'Entrada', hint: 'Dinheiro que entra no caixa', Icon: ArrowDownLeft },
  { id: 'saida', label: 'Saída', hint: 'Dinheiro que sai do caixa', Icon: ArrowUpRight, danger: true },
] satisfies Choice<CashKind>[];

function EntryModal({ entry, month, onClose }: { entry: CashEntry | null; month: string; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState<Form>(
    entry
      ? { id: entry.id, kind: entry.kind, category: entry.category, description: entry.description, amount: (entry.amountCents / 100).toFixed(2).replace('.', ','), date: entry.date, status: entry.status }
      : { kind: 'saida', category: 'fornecedores', description: '', amount: '', date: `${month}-01`, status: 'previsto' },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const done = (title: string) => {
    void qc.invalidateQueries({ queryKey: ['finance'] });
    toast.show({ tone: 'success', title, description: form.description });
    onClose();
  };
  const save = useMutation({ mutationFn: api.saveCashEntry, onSuccess: () => done(entry ? 'Lançamento salvo' : 'Lançamento registrado'), onError: (e) => setErrors({ form: e.message }) });
  const remove = useMutation({ mutationFn: () => api.deleteCashEntry(entry!.id), onSuccess: () => done('Lançamento apagado'), onError: (e) => setErrors({ form: e.message }) });
  const submit = () => {
    const { amount, ...rest } = form;
    const cents = parseMoney(amount);
    const parsed = cashEntryInputSchema.safeParse({ ...rest, amountCents: cents ?? Number.NaN });
    if (!parsed.success) {
      const e = Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message]));
      return setErrors({ ...e, ...(e.amountCents && { amount: cents === null ? 'Use o formato 1.234,56' : e.amountCents }) });
    }
    setErrors({});
    save.mutate(parsed.data);
  };
  const busy = save.isPending || remove.isPending;
  const categories = (Object.entries(cashCategoryLabels[form.kind]) as [CashCategory, string][]).map(([id, label]) => ({ id, label }));

  return (
    <Modal
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={entry ? 'Editar lançamento' : 'Novo lançamento'}
      size="lg"
      footer={
        <>
          {entry && (
            <Button variant="ghost" icon={<Trash2 size={18} />} onPress={() => remove.mutate()} isDisabled={busy} className={s.deleteButton}>
              Apagar
            </Button>
          )}
          <Button variant="secondary" onPress={onClose}>
            Cancelar
          </Button>
          <Button onPress={submit} isPending={save.isPending} isDisabled={busy}>
            Salvar
          </Button>
        </>
      }
    >
      <ChoiceCards
        label="Tipo"
        value={form.kind}
        onChange={(v) => setForm((f) => ({ ...f, kind: v, category: v === 'entrada' ? 'outras_entradas' : 'fornecedores' }))}
        options={kindOptions}
      />
      <div className={s.formGrid}>
        <TextField label="Valor (R$)" isRequired inputMode="decimal" value={form.amount} onChange={(v) => set('amount', v)} error={errors.amount} placeholder="0,00" autoComplete="off" />
        <TextField label="Data" type="date" isRequired value={form.date} onChange={(v) => set('date', v)} error={errors.date} />
        <RadioGroup
          label="Situação"
          value={form.status}
          onChange={(v) => set('status', v as Form['status'])}
          options={[
            { id: 'realizado', label: form.kind === 'entrada' ? 'Recebido' : 'Pago' },
            { id: 'previsto', label: 'Previsto' },
          ]}
        />
        <TextField label="Descrição" isRequired value={form.description} onChange={(v) => set('description', v)} error={errors.description} maxLength={120} autoComplete="off" placeholder={form.kind === 'entrada' ? 'Ex.: Taxa da excursão do 5º ano' : 'Ex.: Conta de energia de dezembro'} className={s.span2} />
        <Select label="Categoria" isRequired options={categories} value={form.category as CashCategory} onChange={(v) => set('category', v)} error={errors.category} />
      </div>
      {errors.form && (
        <p className={s.formError} role="alert">
          {errors.form}
        </p>
      )}
    </Modal>
  );
}
