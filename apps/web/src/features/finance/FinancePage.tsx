import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, ReferenceDot, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { useReducedMotion } from 'motion/react';
import { chart } from '@semear/tokens';
import { useSearchParams } from 'react-router';
import { AlertCircle, ArrowLeftRight, CalendarRange, Landmark, ReceiptText, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';
import { Tab as AriaTab, TabList, TabPanel, Tabs as AriaTabs } from 'react-aria-components';
import { LoadingRegion, Skeleton, cx } from '@semear/ui';
import { api, qk } from '../../lib/api';
import { useDocumentTitle, useSchoolContext } from '../../lib/hooks';
import { PageHeader, QueryError } from '../../components/Page';
import { MonthEntries, YearView } from './CashFlowTab';
import { DelinquencyTab } from './DelinquencyTab';
import { formatMonth, formatShortMonth, money } from './money';
import s from './Finance.module.css';
import r from '../registry/Registry.module.css';

type Tab = 'ano' | 'lancamentos' | 'inadimplencia';
const tabs: Tab[] = ['ano', 'lancamentos', 'inadimplencia'];

/** Financeiro da gestão: fluxo de caixa e controle interno de inadimplência. Valores fictícios. */
export function FinancePage() {
  useDocumentTitle('Financeiro');
  const { data: ctx } = useSchoolContext();
  const today = ctx?.today ?? '';
  const [params, setParams] = useSearchParams();
  const asked = params.get('aba') as Tab;
  const tab: Tab = tabs.includes(asked) ? asked : 'ano';
  const flow = useQuery({ queryKey: qk.cashFlow(today.slice(0, 4)), queryFn: () => api.getCashFlow(today.slice(0, 4)), enabled: !!today });
  const debt = useQuery({ queryKey: qk.delinquency, queryFn: api.listDelinquency });

  const failed = flow.error ?? debt.error;
  if (failed) return <QueryError error={failed} onRetry={() => void Promise.all([flow.refetch(), debt.refetch()])} />;
  if (!flow.data || !debt.data)
    return (
      <LoadingRegion label="Carregando financeiro">
        <Skeleton height={112} />
        <Skeleton height={420} />
      </LoadingRegion>
    );

  const month = today.slice(0, 7);
  const current = flow.data.months.find((m) => m.month === month)!;
  // Saldo ao fim de cada mês: realizado até o mês atual, depois somando o previsto.
  const curve = flow.data.months.reduce<{ name: string; month: string; saldo: number }[]>((acc, m) => {
    const prev = acc.at(-1)?.saldo ?? flow.data.openingCents;
    const delta = m.incomeCents - m.expenseCents + (m.month > month ? m.forecastIncomeCents - m.forecastExpenseCents : 0);
    return [...acc, { name: formatShortMonth(m.month), month: m.month, saldo: prev + delta }];
  }, []);
  const balance = curve.find((c) => c.month === month)!.saldo;
  const result = current.incomeCents - current.expenseCents;
  const rate = debt.data.billedStudents ? (debt.data.rows.length / debt.data.billedStudents) * 100 : 0;
  const forecast = (cents: number) => (cents ? `mais ${money(cents)} previsto` : 'nada previsto até o fim do mês');

  return (
    <>
      <PageHeader title="Financeiro" hideTitle />
      <div className={s.page}>
        {/* Extrato: saldo e a curva do ano em destaque; os números do mês numa linha de razão */}
        <section className={s.statement} aria-labelledby="saldo-titulo">
          <div className={s.balance}>
            <h2 id="saldo-titulo">Saldo em caixa</h2>
            <strong className={s.balanceValue}>{money(balance)}</strong>
            <p>
              Realizado até {formatMonth(month).toLowerCase()}. O ano começou com {money(flow.data.openingCents)}.
            </p>
          </div>
          <BalanceCurve data={curve} month={month} />
          <dl className={s.ledger}>
            <LedgerItem icon={TrendingUp} label="Entradas do mês" value={money(current.incomeCents)} hint={forecast(current.forecastIncomeCents)} />
            <LedgerItem icon={TrendingDown} label="Saídas do mês" value={money(current.expenseCents)} hint={forecast(current.forecastExpenseCents)} />
            <LedgerItem icon={ArrowLeftRight} label="Resultado do mês" value={money(result)} hint={result < 0 ? 'Saídas maiores que entradas' : 'Entradas maiores que saídas'} tone={result < 0 ? 'negative' : 'positive'} />
            <LedgerItem icon={Landmark} label="Inadimplência" value={`${rate.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`} hint={`${money(debt.data.overdueCents)} vencidos de ${debt.data.rows.length} alunos`} tone={rate > 10 ? 'negative' : undefined} />
          </dl>
        </section>

        {/* Abas em pasta, as mesmas dos Cadastros; trocar de aba não volta ao topo */}
        <AriaTabs selectedKey={tab} onSelectionChange={(k) => setParams(k === 'ano' ? {} : { aba: String(k) }, { replace: true, preventScrollReset: true })}>
          <TabList aria-label="Financeiro" className={r.folderTabs}>
            <AriaTab id="ano" className={r.folderTab}>
              <CalendarRange size={18} aria-hidden />
              Visão do ano
            </AriaTab>
            <AriaTab id="lancamentos" className={r.folderTab}>
              <ReceiptText size={18} aria-hidden />
              Lançamentos
            </AriaTab>
            <AriaTab id="inadimplencia" className={r.folderTab}>
              <AlertCircle size={18} aria-hidden />
              Inadimplência
              <span className={r.tabCount}>{debt.data.rows.length}</span>
            </AriaTab>
          </TabList>
          <TabPanel id="ano" className={s.tabPanel}>
            <YearView flow={flow.data} today={today} />
          </TabPanel>
          <TabPanel id="lancamentos" className={s.tabPanel}>
            <MonthEntries flow={flow.data} today={today} />
          </TabPanel>
          <TabPanel id="inadimplencia" className={s.tabPanel}>
            <DelinquencyTab data={debt.data} />
          </TabPanel>
        </AriaTabs>
        <p className={s.note}>Dados fictícios de demonstração. Valores, categorias e regras de cobrança a validar com a escola e o jurídico.</p>
      </div>
    </>
  );
}

function LedgerItem({ icon: Icon, label, value, hint, tone }: { icon: LucideIcon; label: string; value: string; hint: string; tone?: 'positive' | 'negative' }) {
  return (
    <div className={s.ledgerItem}>
      <dt>
        <Icon size={16} aria-hidden />
        {label}
      </dt>
      <dd className={cx(s.ledgerValue, tone && s[`on-${tone}`])}>{value}</dd>
      <dd className={s.ledgerHint}>{hint}</dd>
    </div>
  );
}

/** Curva do saldo no ano. Decorativa para leitores de tela: o resumo mensal traz os mesmos números. */
function BalanceCurve({ data, month }: { data: { name: string; month: string; saldo: number }[]; month: string }) {
  const reduced = useReducedMotion();
  const points = data.map((d) => ({ ...d, real: d.month <= month ? d.saldo / 100 : null, prev: d.month >= month ? d.saldo / 100 : null }));
  const now = points.find((p) => p.month === month)!;
  return (
    <div className={s.curve} aria-hidden>
      <ResponsiveContainer width="100%" height={150}>
        <AreaChart accessibilityLayer={false} data={points} margin={{ top: 12, right: 12, bottom: 0, left: 12 }}>
          <defs>
            <linearGradient id="saldo-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={chart.onNavy} stopOpacity={0.22} />
              <stop offset="100%" stopColor={chart.onNavy} stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis dataKey="name" tick={{ fill: chart.onNavyMuted, fontSize: 12 }} axisLine={false} tickLine={false} interval={0} />
          <YAxis hide domain={['dataMin - 20000', 'dataMax + 20000']} />
          <Area type="monotone" dataKey="real" stroke={chart.onNavy} strokeWidth={2} fill="url(#saldo-area)" isAnimationActive={!reduced} animationDuration={500} connectNulls={false} />
          <Area type="monotone" dataKey="prev" stroke={chart.onNavyMuted} strokeWidth={2} strokeDasharray="4 4" fill="none" isAnimationActive={false} connectNulls={false} />
          <ReferenceDot x={now.name} y={now.real!} r={5} fill={chart.marker} stroke={chart.onNavy} strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
