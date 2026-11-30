import { lazy, Suspense, useState, type ReactNode } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  CalendarCheck,
  ChevronRight,
  RotateCcw,
  CalendarDays,
  CalendarRange,
  CircleDashed,
  Clock3,
  FileCheck2,
  FilePen,
  GraduationCap,
  Layers,
  School,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Avatar, Card, ChipSelect, DataTable, LoadingRegion, ProgressRing, SegmentedControl, Select, Skeleton, Stat, cx } from '@semear/ui';
import { api, qk, type DashboardFilters } from '../../lib/api';
import { formatDate, formatRelative } from '../../lib/format';
import { useDocumentTitle, useIsMobile, useSchoolContext } from '../../lib/hooks';
import { PageHeader, QueryError } from '../../components/Page';
import { MobileHint } from '../../components/MobileHint';
import { SchoolLogo } from '../../brand/SchoolLogo';
import s from './Dashboard.module.css';
import { viewTransitions } from '../../lib/view-transitions';

const ProgressByClassChart = lazy(() => import('./ProgressByClassChart'));

const ALL = 'all';
/** Ícone por tipo de pendência (leitura rápida, cor da categoria). */
const PENDENCY_ICON: Record<string, LucideIcon> = {
  review: Clock3,
  approved: BookOpenCheck,
  returned: RotateCcw,
  draft: CircleDashed,
  attendance: CalendarCheck,
  streak: AlertTriangle,
};
const CHART_NOTE = 'Percentual de boletins sem pendências ou já encaminhados. Indicador de processo — não compara desempenho de alunos.';

export function DashboardPage() {
  useDocumentTitle('Painel');
  const ctx = useSchoolContext();
  const isMobile = useIsMobile();
  const [filters, setFilters] = useState<{ year: string; stage: string; cls: string; period: string }>({ year: 'sy-2026', stage: ALL, cls: ALL, period: '' });
  const [chartView, setChartView] = useState<'chart' | 'table'>('chart');
  const periodId = filters.period || ctx.data?.currentPeriodId || '';
  const f: DashboardFilters = {
    ...(filters.stage !== ALL ? { stageId: filters.stage } : {}),
    ...(filters.cls !== ALL ? { classId: filters.cls } : {}),
    ...(periodId ? { periodId } : {}),
  };
  const classes = useQuery({ queryKey: qk.classes, queryFn: api.listClasses });
  const q = useQuery({ queryKey: qk.dashboard(f), queryFn: () => api.getDashboard(f), enabled: !!periodId, placeholderData: keepPreviousData });

  if (q.isError) return <QueryError error={q.error} onRetry={() => q.refetch()} />;
  const d = q.data;
  const inProgress = d ? d.byState.DRAFT + d.byState.IN_PROGRESS + d.byState.RETURNED : 0;
  const classOptions = (classes.data ?? []).filter((c) => filters.stage === ALL || c.stage.id === filters.stage).map((c) => ({ id: c.group.id, label: c.group.name }));
  const filterDefs: { label: string; options: { id: string; label: string }[]; value: string | null; onChange: (v: string) => void; icon: ReactNode; active: boolean }[] = [
    {
      label: 'Período avaliativo',
      options: (ctx.data?.periods ?? []).map((p) => ({ id: p.id, label: p.name })),
      value: periodId || null,
      onChange: (v) => setFilters((x) => ({ ...x, period: v })),
      icon: <CalendarRange aria-hidden size={15} />,
      active: !!filters.period && filters.period !== ctx.data?.currentPeriodId,
    },
    {
      label: 'Etapa de ensino',
      options: [{ id: ALL, label: 'Todas as etapas' }, ...(ctx.data?.stages ?? []).map((st) => ({ id: st.id, label: st.name }))],
      value: filters.stage,
      onChange: (v) => setFilters((x) => ({ ...x, stage: v, cls: ALL })),
      icon: <Layers aria-hidden size={15} />,
      active: filters.stage !== ALL,
    },
    {
      label: 'Turma',
      options: [{ id: ALL, label: 'Todas as turmas' }, ...classOptions],
      value: filters.cls,
      onChange: (v) => setFilters((x) => ({ ...x, cls: v })),
      icon: <School aria-hidden size={15} />,
      active: filters.cls !== ALL,
    },
    {
      label: 'Ano letivo',
      options: (ctx.data?.schoolYears ?? []).map((y) => ({ id: y.id, label: y.label })),
      value: filters.year,
      onChange: (v) => setFilters((x) => ({ ...x, year: v })),
      icon: <CalendarDays aria-hidden size={15} />,
      active: false,
    },
  ];
  // Desktop mantém a ordem original dos campos.
  if (!isMobile) filterDefs.unshift(filterDefs.pop()!);

  return (
    <>
      <section className={s.hero} aria-labelledby="painel-titulo">
        <div className={s.heroText}>
          <PageHeader titleId="painel-titulo" title="Painel da escola" subtitle={ctx.data ? `${ctx.data.institution.name} · visão geral do ano letivo` : undefined} />
        </div>
        <span className={s.heroArt}>
          <SchoolLogo size={132} title={ctx.data ? `Logo do ${ctx.data.institution.name}` : undefined} />
        </span>
      </section>

      {/* Celular: filtros em chips numa faixa rolável; as opções abrem em painel inferior. */}
      <div className={cx(s.filters, isMobile && cx('h-scroll', s.filterChips))} role="group" aria-label="Filtros do painel">
        {filterDefs.map((f) =>
          isMobile ? (
            <ChipSelect key={f.label} label={f.label} options={f.options} value={f.value} onChange={f.onChange} icon={f.icon} active={f.active} />
          ) : (
            <Select key={f.label} label={f.label} options={f.options} value={f.value} onChange={f.onChange} />
          ),
        )}
      </div>

      {!d ? (
        <LoadingRegion label="Carregando indicadores">
          <div className={s.kpis}>
            {Array.from({ length: 4 }, (_, i) => (
              <Card key={i}>
                <Skeleton width="50%" />
                <Skeleton width="30%" height={28} />
              </Card>
            ))}
          </div>
        </LoadingRegion>
      ) : (
        <div className={s.content} data-stale={q.isPlaceholderData || undefined}>
          <div className={s.kpis}>
            <Card tint="green"><Stat label={isMobile ? 'Alunos' : 'Alunos matriculados'} value={d.totals.students} icon={<GraduationCap size={18} aria-hidden />} /></Card>
            <Card tint="blue"><Stat label={isMobile ? 'Professores' : 'Professores ativos'} value={d.totals.teachers} icon={<Users size={18} aria-hidden />} /></Card>
            <Card tint="lime"><Stat label="Turmas" value={d.totals.classes} icon={<School size={18} aria-hidden />} /></Card>
            <Card tint="green" className={s.periodCard}>
              <ProgressRing value={d.periodElapsedPercent} label={`Percentual decorrido do ${d.period.name}`} size={64} />
              <div>
                <span className={s.kpiLabel}>Conclusão do {d.period.name}</span>
                <span className={s.kpiHint}>
                  {formatDate(d.period.startsOn)} – {formatDate(d.period.endsOn)}
                </span>
              </div>
            </Card>
          </div>

          <section aria-labelledby="boletins-titulo">
            <h2 id="boletins-titulo" className={s.sectionTitle}>
              Boletins do {d.period.name}
            </h2>
            <div className={s.states}>
              <StateTile to="/turmas" tone="blue" icon={FilePen} label="Em elaboração" value={inProgress} hint="Rascunhos, em andamento e devolvidos" />
              <StateTile to="/revisao" tone="warm" icon={Clock3} label="Aguardando revisão" value={d.byState.AWAITING_REVIEW} />
              <StateTile to="/revisao" tone="lime" icon={BookOpenCheck} label="Aprovados" value={d.byState.APPROVED} hint="Prontos para publicação" />
              <StateTile to="/turmas" tone="green" icon={FileCheck2} label="Publicados" value={d.byState.PUBLISHED} />
              <StateTile to="/turmas" tone="neutral" icon={CircleDashed} label="Não disponibilizados" value={d.reportCardTotal - d.byState.PUBLISHED} hint="Ainda não visíveis às famílias" />
            </div>
          </section>

          <div className={s.columns}>
            <Card className={s.chartCard}>
              <div className={s.cardHead}>
                <h2 className={s.sectionTitle}>Preenchimento por turma</h2>
                <SegmentedControl
                  label="Formato"
                  value={chartView}
                  onChange={setChartView}
                  options={[
                    { id: 'chart', label: 'Gráfico' },
                    { id: 'table', label: 'Tabela' },
                  ]}
                />
              </div>
              <MobileHint title="Sobre este indicador" desktop={<p className={s.note}>{CHART_NOTE}</p>}>
                <p>{CHART_NOTE}</p>
              </MobileHint>
              {chartView === 'chart' ? (
                <Suspense fallback={<Skeleton height={260} radius={12} />}>
                  <ProgressByClassChart data={d.byClass} />
                </Suspense>
              ) : (
                <DataTable
                  caption="Preenchimento por turma"
                  rows={d.byClass}
                  rowKey={(r) => r.classId}
                  columns={[
                    { key: 'name', header: 'Turma', render: (r) => <Link to={`/turmas/${r.classId}`}>{r.name}</Link> },
                    { key: 'stage', header: 'Etapa', render: (r) => r.stageName, hideBelow: 'md' },
                    { key: 'filled', header: 'Preenchido', align: 'end', render: (r) => `${r.filledPercent}%` },
                    { key: 'pub', header: 'Publicados', align: 'end', render: (r) => `${r.published}/${r.total}` },
                  ]}
                />
              )}
            </Card>

            <Card>
              <h2 className={s.sectionTitle}>Pendências pedagógicas</h2>
              {d.pendencies.length === 0 ? (
                <p className={s.note}>Nenhuma pendência no período selecionado.</p>
              ) : (
                <ul className={s.pendList}>
                  {d.pendencies.map((p) => {
                    const Icon = PENDENCY_ICON[p.id] ?? ArrowRight;
                    return (
                      <li key={p.id}>
                        <Link to={p.href} className={s.pendLink} viewTransition={viewTransitions}>
                          <span className={cx(s.pendIcon, s[`pend-${p.id}`])} aria-hidden>
                            <Icon size={16} />
                          </span>
                          <span className={s.pendText}>{p.text}</span>
                          <span className={s.pendCount}>{p.count}</span>
                          <ChevronRight aria-hidden size={16} className={s.pendChevron} />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>

          <div className={s.columns}>
            <Card padded={false}>
              <h2 className={s.sectionTitle} style={{ padding: 'var(--space-5) var(--space-5) 0' }}>
                Acompanhamento por professor
              </h2>
              {isMobile ? (
                <ul className={s.teacherList}>
                  {d.byTeacher.map((t) => (
                    <li key={t.teacherId} className={s.teacherRow}>
                      <Avatar name={t.name} seed={t.teacherId} size={36} />
                      <span className={s.teacherBody}>
                        <strong>{t.name}</strong>
                        <span className={s.bar} aria-hidden>
                          <span style={{ width: `${t.filledPercent}%` }} />
                        </span>
                        <span className="sr-only">{t.filledPercent}% preenchido</span>
                      </span>
                      <span className={s.teacherPct} aria-hidden>
                        {t.filledPercent}%
                      </span>
                      {t.pending > 0 && (
                        <span className={s.pendCount} title="Boletins com pendências">
                          {t.pending}
                          <span className="sr-only"> com pendências</span>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
              <DataTable
                caption="Preenchimento por professor"
                rows={d.byTeacher}
                rowKey={(r) => r.teacherId}
                columns={[
                  { key: 'name', header: 'Professor(a)', render: (r) => <strong>{r.name}</strong> },
                  { key: 'classes', header: 'Turmas', render: (r) => r.classNames.join(', '), hideBelow: 'md' },
                  { key: 'filled', header: 'Preenchido', align: 'end', render: (r) => `${r.filledPercent}%` },
                  { key: 'pending', header: 'Com pendências', align: 'end', render: (r) => r.pending },
                ]}
              />
              )}
            </Card>
            <Card>
              <h2 className={s.sectionTitle}>Atividades recentes</h2>
              <ol className={s.activity}>
                {d.activities.map((a) => {
                  const body = (
                    <>
                      <span className={s.actDot} aria-hidden />
                      <span>
                        {a.text}
                        <small>
                          {a.actorName} · {formatRelative(a.at)}
                        </small>
                      </span>
                    </>
                  );
                  return (
                    <li key={a.id}>
                      {a.href ? (
                        <Link to={a.href} className={s.actRow} viewTransition={viewTransitions}>
                          {body}
                        </Link>
                      ) : (
                        <div className={s.actRow}>{body}</div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

function StateTile({ to, tone, icon: Icon, label, value, hint }: { to: string; tone: 'blue' | 'warm' | 'lime' | 'green' | 'neutral'; icon: LucideIcon; label: string; value: number; hint?: string }) {
  return (
    <Link to={to} className={cx(s.stateTile, s[`tile-${tone}`])} viewTransition={viewTransitions}>
      <Icon aria-hidden size={20} className={s.stateIcon} />
      <span className={s.stateValue}>{value}</span>
      <span className={s.stateLabel}>{label}</span>
      {hint && <span className={s.kpiHint}>{hint}</span>}
    </Link>
  );
}
