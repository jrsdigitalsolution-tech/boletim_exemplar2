import { lazy, Suspense, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams, useSearchParams } from 'react-router';
import {
  BookOpenText,
  Cake,
  CalendarCheck,
  CalendarDays,
  ClipboardPen,
  Download,
  FileText,
  Hash,
  History,
  LineChart,
  School,
  ShieldAlert,
  ShieldCheck,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { hashDocument, isEditable, type PublishedVersion, type ReportCardDraft } from '@semear/contracts';
import { Sprout } from '@semear/illustrations';
import { Avatar, Button, buttonClass, Card, EmptyState, LoadingRegion, Modal, Skeleton, StatusPill, Tabs, useToast } from '@semear/ui';
import { api, qk, type SchoolContext, type StudentProfile } from '../../lib/api';
import { formatDate, formatDateTime, formatPercent, formatRelative, shortHash } from '../../lib/format';
import { useDocumentTitle, useIsMobile, useSchoolContext } from '../../lib/hooks';
import { stateUi } from '../../lib/report-card-ui';
import { PageHeader, QueryError } from '../../components/Page';
import { ReportCardView } from '../../components/ReportCardView';
import { useSession } from '../../app/session';
import { AttendancePanel } from './AttendancePanel';
import s from './StudentProfile.module.css';
import { viewTransitions } from '../../lib/view-transitions';

const EvolutionPanel = lazy(() => import('./EvolutionPanel'));

const tabs = ['visao-geral', 'boletim', 'presenca', 'evolucao', 'historico', 'documentos'] as const;
type TabKey = (typeof tabs)[number];

export function StudentProfilePage() {
  const { alunoId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = (tabs as readonly string[]).includes(params.get('aba') ?? '') ? (params.get('aba') as TabKey) : 'visao-geral';
  const ctx = useSchoolContext();
  const { can } = useSession();
  const isMobile = useIsMobile();
  const q = useQuery({ queryKey: qk.student(alunoId), queryFn: () => api.getStudent(alunoId) });
  useDocumentTitle(q.data ? q.data.student.name.split(' ')[0] : 'Aluno');

  if (q.isError) return <QueryError error={q.error} onRetry={() => q.refetch()} />;
  const p = q.data;

  return (
    <>
      <PageHeader
        crumbs={[
          { label: 'Turmas', to: '/turmas' },
          { label: p?.summary.group.name ?? '…', to: p ? `/turmas/${p.summary.group.id}` : undefined },
          { label: p?.student.name ?? '…' },
        ]}
        leading={
          <span style={{ viewTransitionName: `aluno-avatar-${alunoId}` }}>
            <Avatar name={p?.student.name ?? ''} seed={alunoId} size={isMobile ? 84 : 72} />
          </span>
        }
        title={p ? p.student.name : <Skeleton width={260} height={28} />}
        centered={isMobile}
        subtitle={
          p &&
          (isMobile ? (
            <span className={s.metaIcons}>
              <span>
                <Hash aria-hidden size={13} />
                <span className="sr-only">Matrícula </span>
                {p.student.registration.split('-').at(-1)}
              </span>
              <span>
                <School aria-hidden size={13} /> {p.summary.group.name}
              </span>
              <span>
                <Cake aria-hidden size={13} /> {p.ageYears} anos
              </span>
            </span>
          ) : (
            `Matrícula ${p.student.registration} · ${p.summary.group.name} · ${p.summary.stage.name}`
          ))
        }
        extra={
          isMobile &&
          p && (
            <nav className={s.quick} aria-label="Atalhos do aluno">
              {can('reportCard.edit', { classId: p.summary.group.id }) && isEditable(p.currentReport.state) && (
                <QuickAction to={`/turmas/${p.summary.group.id}/boletins/${p.summary.currentPeriod.id}?aluno=${p.student.id}`} icon={ClipboardPen} label="Editar" />
              )}
              {can('attendance.view', { classId: p.summary.group.id }) && <QuickAction to={`/turmas/${p.summary.group.id}/chamada`} icon={CalendarCheck} label="Chamada" />}
              <QuickAction to={`/turmas/${p.summary.group.id}`} icon={Users} label="Turma" />
              <QuickAction to="?aba=documentos" icon={FileText} label="Docs" />
            </nav>
          )
        }
      />
      {!p || !ctx.data ? (
        <LoadingRegion label="Carregando perfil">
          <Skeleton height={44} radius={12} />
          <div className={s.grid}>
            <Skeleton height={140} radius={20} />
            <Skeleton height={140} radius={20} />
            <Skeleton height={140} radius={20} />
          </div>
        </LoadingRegion>
      ) : (
        <Tabs<TabKey>
          sticky
          label="Seções do perfil do aluno"
          selectedKey={tab}
          onSelectionChange={(k) => setParams(k === 'visao-geral' ? {} : { aba: k }, { replace: true })}
          items={[
            { id: 'visao-geral', label: 'Visão geral', icon: <UserRound aria-hidden size={16} />, content: <Overview p={p} /> },
            { id: 'boletim', label: 'Boletim atual', icon: <BookOpenText aria-hidden size={16} />, content: <CurrentReport p={p} ctx={ctx.data} /> },
            ...(can('attendance.view', { classId: p.summary.group.id })
              ? [{ id: 'presenca' as const, label: 'Presença', icon: <CalendarDays aria-hidden size={16} />, content: <AttendancePanel studentId={p.student.id} /> }]
              : []),
            {
              id: 'evolucao',
              label: 'Evolução',
              icon: <LineChart aria-hidden size={16} />,
              content: (
                <Suspense fallback={<Skeleton height={240} radius={16} />}>
                  <EvolutionPanel studentId={p.student.id} />
                </Suspense>
              ),
            },
            { id: 'historico', label: 'Histórico', icon: <History aria-hidden size={16} />, content: <VersionsPanel p={p} ctx={ctx.data} mode="history" /> },
            { id: 'documentos', label: 'Documentos', icon: <FileText aria-hidden size={16} />, content: <VersionsPanel p={p} ctx={ctx.data} mode="documents" /> },
          ]}
        />
      )}
    </>
  );
}

/** Atalho redondo de ícone com rótulo curto (padrão de cartão de contato nativo). */
function QuickAction({ to, icon: Icon, label }: { to: string; icon: LucideIcon; label: string }) {
  return (
    <Link to={to} className={s.quickItem} viewTransition={viewTransitions}>
      <span className={s.quickIcon} aria-hidden>
        <Icon size={20} />
      </span>
      <span>{label}</span>
    </Link>
  );
}

function Overview({ p }: { p: StudentProfile }) {
  const ui = stateUi[p.currentReport.state];
  return (
    <div className={s.grid}>
      <Card tint="green">
        <h2 className={s.cardTitle}>Situação escolar</h2>
        <dl className={s.facts}>
          <div><dt>Situação</dt><dd>Matriculado(a)</dd></div>
          <div><dt>Idade</dt><dd>{p.ageYears} anos</dd></div>
          <div><dt>Ano letivo</dt><dd>{p.summary.currentPeriod.schoolYearId.replace('sy-', '')}</dd></div>
          <div><dt>Turno</dt><dd>{p.summary.group.shift}</dd></div>
        </dl>
      </Card>
      <Card tint="blue">
        <h2 className={s.cardTitle}>Boletim do {p.summary.currentPeriod.name}</h2>
        <StatusPill tone={ui.tone} icon={ui.icon}>
          {ui.label}
        </StatusPill>
        <p className={s.muted}>
          Atualizado {formatRelative(p.currentReport.updatedAt)} por {p.currentReport.updatedByName}
          {p.currentReport.pendingCount > 0 && isEditable(p.currentReport.state) && ` · ${p.currentReport.pendingCount} pendências`}
        </p>
        <p className={s.bigStat}>
          <CalendarCheck aria-hidden size={18} /> Frequência no período: <strong>{formatPercent(p.attendancePercent)}</strong>
        </p>
      </Card>
      <Card tint="lime">
        <h2 className={s.cardTitle}>Professores responsáveis</h2>
        <ul className={s.people}>
          {p.summary.teachers.map((t) => (
            <li key={t.id}>
              <Avatar name={t.name} seed={t.id} size={32} /> {t.name}
            </li>
          ))}
        </ul>
      </Card>
      {p.guardians && (
        <Card tint="warm">
          <h2 className={s.cardTitle}>
            <Users aria-hidden size={18} /> Responsáveis autorizados
          </h2>
          <ul className={s.people}>
            {p.guardians.map((g) => (
              <li key={g.id}>
                <Avatar name={g.name} seed={g.id} size={32} />
                <span>
                  {g.name} <small className={s.muted}>({g.relationship})</small>
                </span>
              </li>
            ))}
          </ul>
          <p className={s.privacy}>
            <ShieldCheck aria-hidden size={14} /> Visível apenas para a gestão. Dados de contato e informações sensíveis ficam em área administrativa separada.
          </p>
        </Card>
      )}
    </div>
  );
}

function CurrentReport({ p, ctx }: { p: StudentProfile; ctx: SchoolContext }) {
  const { can } = useSession();
  const period = p.summary.currentPeriod;
  const q = useQuery({ queryKey: qk.reportCard(p.student.id, period.id), queryFn: () => api.getReportCard(p.student.id, period.id) });
  if (q.isPending) return <Skeleton height={320} radius={16} />;
  if (q.isError) return <QueryError error={q.error} onRetry={() => q.refetch()} />;
  const editable = can('reportCard.edit', { classId: p.summary.group.id }) && isEditable(q.data.summary.state);
  return (
    <div className={s.stack}>
      <div className={s.row}>
        <p className={s.muted}>{q.data.summary.state === 'PUBLISHED' ? 'Versão publicada.' : 'Conteúdo em elaboração — ainda não disponível às famílias.'}</p>
        {editable && (
          <Link to={`/turmas/${p.summary.group.id}/boletins/${period.id}?aluno=${p.student.id}`} className={buttonClass('primary', 'sm')} viewTransition={viewTransitions}>
            <ClipboardPen aria-hidden size={16} /> Abrir no editor
          </Link>
        )}
      </div>
      <ReportCardView
        draft={q.data.draft}
        context={ctx}
        watermark={q.data.summary.state === 'PUBLISHED' ? undefined : 'Em elaboração — documento não oficial'}
        header={{
          institution: ctx.institution.name,
          student: p.student.name,
          registration: p.student.registration,
          className: p.summary.group.name,
          period: period.name,
          schoolYear: String(ctx.schoolYears[0]?.year ?? ''),
        }}
      />
    </div>
  );
}

/** Recalcula o hash do conteúdo publicado e compara com o registrado na publicação. */
function IntegrityBadge({ version }: { version: PublishedVersion }) {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    hashDocument(version.snapshot).then((h) => alive && setOk(h === version.sha256));
    return () => {
      alive = false;
    };
  }, [version]);
  if (ok === null) return <StatusPill tone="neutral">Verificando integridade…</StatusPill>;
  return ok ? (
    <StatusPill tone="success" icon={ShieldCheck}>
      Integridade verificada
    </StatusPill>
  ) : (
    <StatusPill tone="danger" icon={ShieldAlert}>
      Conteúdo divergente do hash
    </StatusPill>
  );
}

function VersionsPanel({ p, ctx, mode }: { p: StudentProfile; ctx: SchoolContext; mode: 'history' | 'documents' }) {
  const q = useQuery({ queryKey: qk.versions(p.student.id), queryFn: () => api.listVersions(p.student.id) });
  const [open, setOpen] = useState<PublishedVersion | null>(null);
  const toast = useToast();
  if (q.isPending) return <Skeleton height={200} radius={16} />;
  if (q.isError) return <QueryError error={q.error} onRetry={() => q.refetch()} />;
  if (q.data.length === 0)
    return <EmptyState illustration={<Sprout size={120} />} title="Nenhum boletim publicado" description="As versões oficiais aparecerão aqui após a publicação." />;
  const periodName = (id: string) => ctx.periods.find((x) => x.id === id)?.name ?? id;
  const snapshotDraft = (v: PublishedVersion) => (v.snapshot as { content: ReportCardDraft }).content;

  return (
    <>
      {mode === 'history' ? (
        <ol className={s.versionList}>
          {q.data.map((v) => (
            <li key={v.id}>
              <Card className={s.version}>
                <div className={s.versionHead}>
                  <h3>
                    {periodName(v.periodId)} · versão {v.versionNumber}
                  </h3>
                  {v.current ? <StatusPill tone="success">Vigente</StatusPill> : <StatusPill tone="neutral">Substituída</StatusPill>}
                </div>
                <p className={s.muted}>
                  Publicado em {formatDateTime(v.publishedAt)} por {v.publishedByName} · aprovado por {v.approvedByName}
                </p>
                <p className={s.hash}>
                  SHA-256 <code title={v.sha256}>{shortHash(v.sha256)}</code>
                </p>
                <div className={s.row}>
                  <IntegrityBadge version={v} />
                  <Button variant="secondary" size="sm" onPress={() => setOpen(v)}>
                    Ver documento
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      ) : (
        <Card padded={false}>
          <ul className={s.docs}>
            {q.data.map((v) => (
              <li key={v.id}>
                <FileText aria-hidden size={20} className={s.docIcon} />
                <span className={s.docName}>
                  Boletim — {periodName(v.periodId)} (v{v.versionNumber})
                  <small className={s.muted}>Emitido em {formatDate(v.publishedAt)}</small>
                </span>
                <Button variant="ghost" size="sm" onPress={() => setOpen(v)}>
                  Visualizar
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Download aria-hidden size={16} />}
                  aria-label="PDF oficial (disponível na Fase 4)"
                  onPress={() => toast.show({ tone: 'info', title: 'PDF oficial ainda não disponível', description: 'A geração no servidor, com hash e armazenamento privado, chega na Fase 4.' })}
                >
                  PDF
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Modal isOpen={!!open} onOpenChange={(o) => !o && setOpen(null)} title="Documento publicado" size="lg">
        {open && (
          <ReportCardView
            draft={snapshotDraft(open)}
            context={ctx}
            header={{
              institution: ctx.institution.name,
              student: p.student.name,
              registration: p.student.registration,
              className: p.summary.group.name,
              period: periodName(open.periodId),
              schoolYear: String(ctx.schoolYears[0]?.year ?? ''),
            }}
            footer={
              <>
                Versão {open.versionNumber} · {open.ruleLabel} · Identificador {open.id} · SHA-256 {open.sha256}
              </>
            }
          />
        )}
      </Modal>
    </>
  );
}
