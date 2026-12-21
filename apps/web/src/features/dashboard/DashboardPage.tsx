import { useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { AnimatePresence, useMotionValue, useTransform, type MotionStyle } from 'motion/react';
import * as m from 'motion/react-m';
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  CalendarCheck,
  RotateCcw,
  CircleDashed,
  EyeOff,
  Clock3,
  GraduationCap,
  Info,
  CalendarRange,
  School,
  SlidersHorizontal,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Avatar, Button, Card, DataTable, IconButton, LoadingRegion, Modal, Select, Skeleton, Stat, cx } from '@semear/ui';
import { api, qk, type Dashboard, type DashboardFilters } from '../../lib/api';
import { formatLongDay, formatMonthName, formatRelative } from '../../lib/format';
import { useDocumentTitle, useIsMobile, useSchoolContext } from '../../lib/hooks';
import { PageHeader, QueryError } from '../../components/Page';
import s from './Dashboard.module.css';
import { viewTransitions } from '../../lib/view-transitions';
import ProgressByClass from './ProgressByClassChart';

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
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [filters, setFilters] = useState<{ year: string; stage: string; cls: string; period: string }>({ year: 'sy-2026', stage: ALL, cls: ALL, period: '' });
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
  const filterDefs: { label: string; options: { id: string; label: string }[]; value: string | null; onChange: (v: string) => void; active: boolean }[] = [
    {
      label: 'Período avaliativo',
      options: (ctx.data?.periods ?? []).map((p) => ({ id: p.id, label: p.name })),
      value: periodId || null,
      onChange: (v) => setFilters((x) => ({ ...x, period: v })),
      active: !!filters.period && filters.period !== ctx.data?.currentPeriodId,
    },
    {
      label: 'Etapa de ensino',
      options: [{ id: ALL, label: 'Todas as etapas' }, ...(ctx.data?.stages ?? []).map((st) => ({ id: st.id, label: st.name }))],
      value: filters.stage,
      onChange: (v) => setFilters((x) => ({ ...x, stage: v, cls: ALL })),
      active: filters.stage !== ALL,
    },
    {
      label: 'Turma',
      options: [{ id: ALL, label: 'Todas as turmas' }, ...classOptions],
      value: filters.cls,
      onChange: (v) => setFilters((x) => ({ ...x, cls: v })),
      active: filters.cls !== ALL,
    },
    {
      label: 'Ano letivo',
      options: (ctx.data?.schoolYears ?? []).map((y) => ({ id: y.id, label: y.label })),
      value: filters.year,
      onChange: (v) => setFilters((x) => ({ ...x, year: v })),
      active: false,
    },
  ];
  const activeCount = filterDefs.filter((f) => f.active).length;
  // Linha de contexto do painel de filtros (padrão da biblioteca de referência): o período e o que mudou.
  const applied = filterDefs
    .filter((f, i) => i === 0 || f.active)
    .map((f) => f.options.find((o) => o.id === f.value)?.label)
    .filter(Boolean)
    .join(', ');

  return (
    <>
      <section className={s.hero} aria-labelledby="painel-titulo">
        {ctx.data && (
          <span className={s.cal} aria-hidden>
            <small>{formatMonthName(ctx.data.today).slice(0, 3)}</small>
            <strong>{Number(ctx.data.today.slice(8, 10))}</strong>
          </span>
        )}
        <div className={s.heroText}>
          <PageHeader titleId="painel-titulo" title="Painel da escola" subtitle={ctx.data ? capitalize(formatLongDay(ctx.data.today)) : undefined} />
          {/* Filtros num ícone na linha do título; abre os campos em painel (no celular, meia tela a partir da base). */}
          <span className={s.filterWrap}>
            <IconButton
              label={activeCount ? `Filtros, ${activeCount} ${activeCount === 1 ? 'alterado' : 'alterados'}` : 'Filtros'}
              variant="secondary"
              icon={<SlidersHorizontal size={20} />}
              className={cx(s.filterButton, activeCount > 0 && s.filterButtonActive)}
              aria-haspopup="dialog"
              onPress={() => setFiltersOpen(true)}
            />
            {activeCount > 0 && (
              <span className={s.filterCount} aria-hidden>
                {activeCount}
              </span>
            )}
          </span>
        </div>
      </section>

      <Modal
        isOpen={filtersOpen}
        onOpenChange={setFiltersOpen}
        title="Filtros do painel"
        description={
          <span className={s.modalContext}>
            <CalendarRange aria-hidden size={15} />
            {applied}
          </span>
        }
        size="sm"
        footer={
          <>
            {activeCount > 0 && (
              <Button variant="ghost" onPress={() => setFilters((x) => ({ ...x, stage: ALL, cls: ALL, period: '' }))}>
                Limpar filtros
              </Button>
            )}
            <Button onPress={() => setFiltersOpen(false)}>Ver painel</Button>
          </>
        }
      >
        <div className={s.filterFields}>
          {filterDefs.map((f) => (
            <Select key={f.label} label={f.label} options={f.options} value={f.value} onChange={f.onChange} />
          ))}
        </div>
      </Modal>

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
            <Card><Stat label={isMobile ? 'Alunos' : 'Alunos matriculados'} value={d.totals.students} icon={<GraduationCap size={18} aria-hidden />} /></Card>
            <Card><Stat label={isMobile ? 'Professores' : 'Professores ativos'} value={d.totals.teachers} icon={<Users size={18} aria-hidden />} /></Card>
            <Card><Stat label="Turmas" value={d.totals.classes} icon={<School size={18} aria-hidden />} /></Card>
          </div>

          <ReportsByState d={d} inProgress={inProgress} />

          {/* Computador: sem o gráfico de preenchimento por turma (decisão do dono, 21/12/2026); o celular segue igual. */}
          {isMobile ? (
            <>
              <div className={s.columns}>
            <Card className={s.chartCard}>
              <div className={s.cardHead}>
                <h2 className={s.sectionTitle}>Preenchimento por turma</h2>
                <IconButton label="Sobre este indicador" icon={<Info size={18} />} className={s.infoButton} aria-haspopup="dialog" onPress={() => setInfoOpen(true)} />
              </div>
              <Modal isOpen={infoOpen} onOpenChange={setInfoOpen} title="Sobre este indicador" size="sm">
                <p className={s.infoText}>{CHART_NOTE}</p>
              </Modal>
              <ProgressByClass data={d.byClass} />
            </Card>

            <Card>
              <h2 className={s.sectionTitle}>Pendências pedagógicas</h2>
              {d.pendencies.length === 0 ? (
                <p className={s.note}>Nenhuma pendência no período selecionado.</p>
              ) : (
                <PendencyPad items={d.pendencies} />
              )}
            </Card>
              </div>
              <div className={s.columns}>
            <Card padded={false}>
              <h2 className={s.sectionTitle} style={{ padding: 'var(--space-5) var(--space-5) 0' }}>
                Acompanhamento por professor
              </h2>
              {isMobile ? (
                <ul className={cx(s.teacherList, s.ruled)}>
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
              <div className={s.ruled}>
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
              </div>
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
                        {/* O nome da turma entre parênteses não quebra no meio ("Infantil 4 — Girassol"). */}
                        {a.text.split(/(\([^)]*\))/).map((part, i) => (i % 2 ? <span key={i} className={s.nowrap}>{part}</span> : part))}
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
            </>
          ) : (
            <>
            <Card padded={false}>
              <h2 className={s.sectionTitle} style={{ padding: 'var(--space-5) var(--space-5) 0' }}>
                Acompanhamento por professor
              </h2>
              {isMobile ? (
                <ul className={cx(s.teacherList, s.ruled)}>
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
              <div className={s.ruled}>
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
              </div>
              )}
            </Card>
              <div className={cx(s.columns, s.even)}>
            <Card>
              <h2 className={s.sectionTitle}>Pendências pedagógicas</h2>
              {d.pendencies.length === 0 ? (
                <p className={s.note}>Nenhuma pendência no período selecionado.</p>
              ) : (
                <PendencyPad items={d.pendencies} />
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
                        {/* O nome da turma entre parênteses não quebra no meio ("Infantil 4 — Girassol"). */}
                        {a.text.split(/(\([^)]*\))/).map((part, i) => (i % 2 ? <span key={i} className={s.nowrap}>{part}</span> : part))}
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
            </>
          )}
        </div>
      )}
    </>
  );
}

/** Boletins por etapa do fluxo: barra empilhada (parte do todo) e, abaixo, cada etapa como atalho com número e fatia. */
function ReportsByState({ d, inProgress }: { d: Dashboard; inProgress: number }) {
  const total = d.reportCardTotal;
  const parts = [
    { key: 'draft', to: '/turmas', label: 'Em elaboração', hint: 'Rascunhos, em andamento e devolvidos', value: inProgress },
    { key: 'review', to: '/revisao', label: 'Aguardando revisão', value: d.byState.AWAITING_REVIEW },
    { key: 'approved', to: '/revisao', label: 'Aprovados', hint: 'Prontos para publicação', value: d.byState.APPROVED },
    { key: 'published', to: '/turmas', label: 'Publicados', hint: 'Visíveis às famílias', value: d.byState.PUBLISHED },
  ];
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  return (
    <section className={s.reports} aria-labelledby="boletins-titulo">
      <div className={s.reportsHead}>
        <h2 id="boletins-titulo" className={s.sectionTitle}>
          Boletins do {d.period.name}
        </h2>
        <span>
          <strong>{total}</strong> no total
        </span>
      </div>
      <ul className={s.stateList}>
        {parts.map((p) => (
          <li key={p.key}>
            <Link to={p.to} className={s.stateItem} viewTransition={viewTransitions}>
              <span className={cx(s.key, s[`k-${p.key}`])} aria-hidden />
              <span className={s.stateText}>
                {p.label}
                {p.hint && <small>{p.hint}</small>}
              </span>
              <strong className={s.stateNum}>{p.value}</strong>
              <span className={s.statePct}>{pct(p.value)}%</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className={s.unseen}>
        <EyeOff aria-hidden size={15} />
        {total - d.byState.PUBLISHED} ainda não visíveis às famílias ({pct(total - d.byState.PUBLISHED)}%)
      </p>
    </section>
  );
}

const capitalize = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

type Pendency = Dashboard['pendencies'][number];

/** Post-it de uma pendência: número grande + frase; abre a lista correspondente. Faltas seguidas em papel rosado (alerta). */
function PendencyNote({ p, className, ...rest }: { p: Pendency; className?: string; tabIndex?: number; 'aria-describedby'?: string; onClick?: (e: MouseEvent) => void; onKeyDown?: (e: KeyboardEvent) => void }) {
  const Icon = PENDENCY_ICON[p.id] ?? ArrowRight;
  return (
    <Link to={p.href} className={cx(s.postit, className, p.id === 'streak' && s.paperRose)} viewTransition={viewTransitions} draggable={false} {...rest}>
      <strong className={s.postitCount}>{p.count}</strong>
      <span>{p.text}</span>
      <Icon aria-hidden size={16} className={s.postitIcon} />
    </Link>
  );
}

/**
 * Bloco de recados preso por espiral: arrastar a folha de cima para o lado a arranca (como página de caderno)
 * e mostra a próxima; depois da última, o bloco recomeça. Só muda a visualização — nada é concluído.
 * Alternativas ao arrasto (WCAG 2.5.7): tocar na folha de baixo ou usar as setas no post-it focado.
 */
function PendencyPad({ items }: { items: Pendency[] }) {
  const [torn, setTorn] = useState(0); // folhas já arrancadas (cresce sempre; o índice volta ao início)
  const [dir, setDir] = useState(1);
  const stack = useRef<HTMLDivElement>(null);
  const n = items.length;
  const tear = (d: number, refocus = false) => {
    if (n < 2) return;
    setDir(d);
    setTorn((t) => t + 1);
    if (refocus) requestAnimationFrame(() => stack.current?.querySelector<HTMLElement>('[data-top] a')?.focus());
  };
  const shown = Array.from({ length: Math.min(3, n) }, (_, k) => torn + k);
  return (
    <div className={s.pad}>
      <p id="pad-hint" className="sr-only" aria-live="polite">
        {`Pendência ${(torn % n) + 1} de ${n}.`}
        {n > 1 && ' Arraste para o lado, toque na folha de baixo ou use as setas para ver a próxima.'}
      </p>
      <div ref={stack} className={s.padStack}>
        <AnimatePresence initial={false} custom={dir}>
          {shown
            .map((abs, depth) => (
              <PadSheet key={abs} p={items[abs % n]!} tone={(abs % n) % 4} depth={depth} canTear={n > 1} onTear={tear} />
            ))
            .reverse()}
        </AnimatePresence>
      </div>
    </div>
  );
}

function PadSheet({ p, tone, depth, canTear, onTear }: { p: Pendency; tone: number; depth: number; canTear: boolean; onTear: (d: number, refocus?: boolean) => void }) {
  const top = depth === 0;
  const x = useMotionValue(0);
  // Papel em 3D, preso pelo alto: ao puxar, a folha levanta em direção a quem olha (rotateX),
  // curva para o lado puxado (rotateY), ganha sombra maior e um brilho de papel dobrado.
  const lift = useTransform(x, (v) => Math.min(Math.abs(v) / 150, 1));
  const rotate = useTransform(x, [-150, 0, 150], [-5, 0, 5]);
  const rotateX = useTransform(lift, [0, 1], [0, 16]);
  const rotateY = useTransform(x, [-150, 0, 150], [16, 0, -16]);
  const filter = useTransform(lift, (v) => `drop-shadow(0 ${3 + v * 16}px ${4 + v * 18}px rgb(11 31 92 / ${0.08 + v * 0.2}))`);
  const dragged = useRef(false);
  return (
    <m.div
      className={s.padSheet}
      style={{ x, rotate, rotateX, rotateY, filter, originY: 0, transformPerspective: 900, zIndex: 3 - depth }}
      data-top={top || undefined}
      drag={top && canTear ? 'x' : false}
      dragSnapToOrigin
      dragTransition={{ bounceStiffness: 260, bounceDamping: 22 }}
      onDragStart={() => (dragged.current = true)}
      onDragEnd={(_, info) => {
        if (Math.abs(info.offset.x) > 90 || Math.abs(info.velocity.x) > 500) onTear(Math.sign(info.offset.x) || 1);
      }}
      // Ao soltar além do limite: um puxão curto para cima (o rasgo na espiral) e a folha flutua para o lado,
      // girando e caindo devagar, por cima das outras.
      variants={{
        out: (d: number) => ({
          x: [null, d * 70, d * 380],
          y: [null, -18, 170],
          rotate: [null, d * 8, d * 32],
          rotateX: [null, 22, 40],
          rotateY: [null, d * -22, d * -42],
          opacity: [1, 1, 0],
          zIndex: 10,
          transition: { duration: 0.8, times: [0, 0.22, 1], ease: ['easeOut', [0.45, 0, 0.75, 0.6]] },
        }),
      }}
      exit="out"
      aria-hidden={!top || undefined}
      onClickCapture={
        top
          ? undefined
          : (e) => {
              e.preventDefault();
              if (depth === 1) onTear(1);
            }
      }
    >
      <m.div
        className={s.padTilt}
        initial={{ y: 16, opacity: 0 }}
        animate={{ y: depth * 8, rotate: top ? 0 : depth % 2 ? 2.2 : -2.4, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      >
        {/* Intensidade por variável CSS (e não opacity inline), para não parecer animação inacabada. */}
        {top && <m.span aria-hidden className={s.padShine} style={{ '--lift': lift } as unknown as MotionStyle} />}
        <PendencyNote
          p={p}
          className={`mix-${tone + 1}`}
          tabIndex={top ? undefined : -1}
          aria-describedby={top ? 'pad-hint' : undefined}
          onKeyDown={(e: KeyboardEvent) => {
            if (top && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
              e.preventDefault();
              onTear(e.key === 'ArrowRight' ? 1 : -1, true);
            }
          }}
          onClick={(e) => {
            // Arrastar para arrancar não deve abrir a lista.
            if (dragged.current) e.preventDefault();
            dragged.current = false;
          }}
        />
      </m.div>
    </m.div>
  );
}
