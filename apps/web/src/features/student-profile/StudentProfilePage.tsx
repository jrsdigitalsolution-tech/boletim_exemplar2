import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams, useSearchParams } from 'react-router';
import {
  BookOpenText,
  Cake,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  ClipboardPen,
  Download,
  Eye,
  EyeOff,
  Sheet,
  FileText,
  Hash,
  History,
  LineChart,
  School,
  ShieldAlert,
  ShieldCheck,
  UserRound,
  Users,
  HeartPulse,
  type LucideIcon,
} from 'lucide-react';
import { hashDocument, isEditable, type PublishedVersion, type ReportCardDraft } from '@semear/contracts';
import { Sprout } from '@semear/illustrations';
import { Avatar, Button, buttonClass, Card, cx, EmptyState, IconButton, LoadingRegion, Modal, Skeleton, StatusPill, Tabs } from '@semear/ui';
import { api, qk, type SchoolContext, type StudentProfile } from '../../lib/api';
import { firstName, formatDate, formatDateTime, formatPercent, formatRelative, shortHash } from '../../lib/format';
import { printDocument } from '../../lib/print';
import { useDocumentTitle, useIsMobile, useSchoolContext } from '../../lib/hooks';
import { stateUi } from '../../lib/report-card-ui';
import { PageHeader, QueryError } from '../../components/Page';
import { ReportCardView } from '../../components/ReportCardView';
import { AnnualReportView } from '../../components/AnnualReportView';
import { useSession } from '../../app/session';
import { AttendancePanel } from './AttendancePanel';
import { OpinionEditor } from './OpinionEditor';
import s from './StudentProfile.module.css';
import { viewTransitions } from '../../lib/view-transitions';

const EvolutionPanel = lazy(() => import('./EvolutionPanel'));

const tabs = ['visao-geral', 'boletim', 'anual', 'presenca', 'evolucao', 'historico', 'documentos'] as const;
type TabKey = (typeof tabs)[number];
type Section = {
  id: TabKey;
  label: string;
  icon: LucideIcon;
  hint: string;
  group: string;
  content: ReactNode;
};

export function StudentProfilePage() {
  const { alunoId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const raw = params.get('aba') ?? '';
  const tab = (tabs as readonly string[]).includes(raw) ? (raw as TabKey) : null;
  const ctx = useSchoolContext();
  const { can } = useSession();
  const isMobile = useIsMobile();
  const q = useQuery({
    queryKey: qk.student(alunoId),
    queryFn: () => api.getStudent(alunoId),
  });
  useDocumentTitle(q.data ? q.data.student.name.split(' ')[0] : 'Aluno');

  if (q.isError) return <QueryError error={q.error} onRetry={() => q.refetch()} />;
  const p = q.data;
  const sections = p && ctx.data ? buildSections(p, ctx.data, can('attendance.view', { classId: p.summary.group.id })) : null;
  // Celular: cada seção abre como subpágina própria (a URL guarda a seção; "voltar" retorna ao perfil).
  const open = isMobile ? sections?.find((x) => x.id === tab) : undefined;
  const crumbs = [
    { label: 'Turmas', to: '/turmas' },
    {
      label: p?.summary.group.name ?? '…',
      to: p ? `/turmas/${p.summary.group.id}` : undefined,
    },
    { label: p?.student.name ?? '…' },
  ];

  if (p && open)
    return (
      <>
        <PageHeader
          crumbs={[...crumbs.slice(0, 2), { label: firstName(p.student.name), to: `/alunos/${alunoId}` }, { label: open.label }]}
          title={open.label}
          subtitle={p.student.name}
          hideTitle // a aba e o próprio documento já dizem o que é e de quem
        />
        {open.content}
      </>
    );

  return (
    <>
      {/* Celular: avatar, nome e atalhos numa placa branca, para não se misturarem ao papel de parede. */}
      <div className={cx(isMobile && s.hero)}>
      <PageHeader
        crumbs={crumbs}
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
                <QuickAction
                  to={`/turmas/${p.summary.group.id}/boletins/${p.summary.currentPeriod.id}?aluno=${p.student.id}`}
                  icon={ClipboardPen}
                  label="Editar"
                  name={`Editar boletim do ${p.summary.currentPeriod.name}`}
                />
              )}
              {can('attendance.view', { classId: p.summary.group.id }) && (
                <QuickAction to={`/turmas/${p.summary.group.id}/chamada`} icon={CalendarCheck} label="Chamada" name="Chamada da turma" />
              )}
              <QuickAction to={`/turmas/${p.summary.group.id}`} icon={Users} label="Turma" name={`Turma ${p.summary.group.name}`} />
              <QuickAction to="?aba=documentos" icon={FileText} label="PDFs" name="PDFs oficiais publicados" />
            </nav>
          )
        }
      />
      </div>
      {!sections ? (
        <LoadingRegion label="Carregando perfil">
          <Skeleton height={44} radius={6} />
          <div className={s.grid}>
            <Skeleton height={140} radius={10} />
            <Skeleton height={140} radius={10} />
            <Skeleton height={140} radius={10} />
          </div>
        </LoadingRegion>
      ) : isMobile ? (
        <SectionMenu sections={sections} />
      ) : (
        <Tabs<TabKey>
          sticky
          label="Seções do perfil do aluno"
          selectedKey={tab ?? 'visao-geral'}
          onSelectionChange={(k) => setParams(k === 'visao-geral' ? {} : { aba: k }, { replace: true })}
          items={sections.map(({ id, label, icon: Icon, content }) => ({
            id,
            label,
            icon: <Icon aria-hidden size={16} />,
            content,
          }))}
        />
      )}
    </>
  );
}

function buildSections(p: StudentProfile, ctx: SchoolContext, attendance: boolean): Section[] {
  const ui = stateUi[p.currentReport.state];
  const pending = isEditable(p.currentReport.state) && p.currentReport.pendingCount > 0 ? `, ${p.currentReport.pendingCount} pendências` : '';
  const all: (Section | false)[] = [
    {
      id: 'visao-geral',
      label: 'Visão geral',
      icon: UserRound,
      group: 'Cadastro',
      hint: p.guardians ? 'Situação, professores e responsáveis' : 'Situação escolar e professores',
      content: <Overview p={p} />,
    },
    {
      id: 'boletim',
      label: 'Boletim atual',
      icon: BookOpenText,
      group: 'Boletim',
      hint: `${p.summary.currentPeriod.name}: ${ui.label.toLowerCase()}${pending}`,
      content: <CurrentReport p={p} ctx={ctx} />,
    },
    {
      id: 'anual',
      label: 'Boletim do ano',
      icon: Sheet,
      group: 'Boletim',
      hint: 'Os três trimestres numa folha só',
      content: <AnnualReport p={p} ctx={ctx} />,
    },
    attendance && {
      id: 'presenca',
      label: 'Presença',
      icon: CalendarDays,
      group: 'Acompanhamento',
      hint: `${formatPercent(p.attendancePercent)} de frequência no período`,
      content: <AttendancePanel studentId={p.student.id} />,
    },
    {
      id: 'evolucao',
      label: 'Evolução',
      icon: LineChart,
      group: 'Acompanhamento',
      hint: 'Notas ao longo do ano',
      content: (
        <Suspense fallback={<Skeleton height={240} radius={8} />}>
          <EvolutionPanel studentId={p.student.id} />
        </Suspense>
      ),
    },
    {
      id: 'historico',
      label: 'Histórico',
      icon: History,
      group: 'Acompanhamento',
      hint: 'Versões publicadas e integridade',
      content: <VersionsPanel p={p} ctx={ctx} mode="history" />,
    },
    {
      id: 'documentos',
      label: 'Documentos',
      icon: FileText,
      group: 'Boletim',
      hint: 'Versões oficiais em PDF',
      content: <VersionsPanel p={p} ctx={ctx} mode="documents" />,
    },
  ];
  return all.filter((x): x is Section => !!x);
}

/** Celular: seções do perfil numa lista agrupada; cada linha abre a seção como subpágina. */
function SectionMenu({ sections }: { sections: Section[] }) {
  return (
    <nav className={s.menu} aria-label="Seções do perfil do aluno">
      {['Boletim', 'Acompanhamento', 'Cadastro'].map((group) => (
        <section key={group} aria-labelledby={`grupo-${group}`}>
          <h2 id={`grupo-${group}`} className={s.menuGroup}>
            {group}
          </h2>
          <ul className={s.menuList}>
            {sections
              .filter((x) => x.group === group)
              .map(({ id, label, icon: Icon, hint }) => (
                <li key={id}>
                  <Link to={`?aba=${id}`} className={s.menuItem} viewTransition={viewTransitions}>
                    <span className={s.menuIcon} aria-hidden>
                      <Icon size={20} />
                    </span>
                    <span className={s.menuText}>
                      <strong>{label}</strong>
                      <small>{hint}</small>
                    </span>
                    <ChevronRight aria-hidden size={18} className={s.menuChevron} />
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}

/** Atalho da barra do perfil: ícone e rótulo curto; o nome acessível começa pelo rótulo e diz o destino. */
function QuickAction({ to, icon: Icon, label, name }: { to: string; icon: LucideIcon; label: string; name: string }) {
  return (
    <Link to={to} className={s.quickItem} aria-label={name} viewTransition={viewTransitions}>
      <Icon aria-hidden size={20} />
      <span>{label}</span>
    </Link>
  );
}

function Overview({ p }: { p: StudentProfile }) {
  const ui = stateUi[p.currentReport.state];
  return (
    <div className={s.grid}>
      <Card>
        <h2 className={s.cardTitle}>Situação escolar</h2>
        <dl className={s.facts}>
          <div>
            <dt>Situação</dt>
            <dd>Matriculado(a)</dd>
          </div>
          <div>
            <dt>Idade</dt>
            <dd>{p.ageYears} anos</dd>
          </div>
          <div>
            <dt>Ano letivo</dt>
            <dd>{p.summary.currentPeriod.schoolYearId.replace('sy-', '')}</dd>
          </div>
          <div>
            <dt>Turno</dt>
            <dd>{p.summary.group.shift}</dd>
          </div>
        </dl>
      </Card>
      <Card>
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
      <Card>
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
        <Card>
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
      {p.health && (
        <Card>
          <h2 className={s.cardTitle}>
            <HeartPulse aria-hidden size={18} /> Saúde
          </h2>
          <p>{p.health}</p>
          <p className={s.privacy}>
            <ShieldCheck aria-hidden size={14} /> Dado sensível (fictício): visível só para a gestão. Quais dados de saúde a escola registra está a validar.
          </p>
        </Card>
      )}
    </div>
  );
}

function CurrentReport({ p, ctx }: { p: StudentProfile; ctx: SchoolContext }) {
  const { can } = useSession();
  const isMobile = useIsMobile();
  const period = p.summary.currentPeriod;
  const q = useQuery({
    queryKey: qk.reportCard(p.student.id, period.id),
    queryFn: () => api.getReportCard(p.student.id, period.id),
  });
  if (q.isPending)
    return (
      <LoadingRegion label="Carregando boletim">
        <Skeleton height={120} radius={10} />
        <Skeleton height={420} radius={10} />
      </LoadingRegion>
    );
  if (q.isError) return <QueryError error={q.error} onRetry={() => q.refetch()} />;
  const published = q.data.summary.state === 'PUBLISHED';
  const editable = can('reportCard.edit', { classId: p.summary.group.id }) && isEditable(q.data.summary.state);
  const ui = stateUi[q.data.summary.state];
  return (
    <DocSheet
      title={`Documento oficial do ${period.name}`}
      hideTitle={isMobile}
      status={
        <StatusPill tone={ui.tone} icon={ui.icon}>
          {ui.label}
        </StatusPill>
      }
      text={
        isMobile ? (
          <>
            {published ? <Eye aria-hidden size={14} /> : <EyeOff aria-hidden size={14} />}
            {published ? 'Família já vê' : 'Família ainda não vê'}
          </>
        ) : published ? (
          'Versão publicada. É o documento oficial que a família vê no portal.'
        ) : (
          'Ainda não disponível às famílias. A prévia sai marcada como não oficial.'
        )
      }
      download={
        // Baixar é ação universal: ícone com nome acessível; no celular, sem moldura (ghost).
        <IconButton
          label={published ? 'Baixar PDF' : 'Baixar prévia'}
          variant={isMobile ? 'ghost' : 'secondary'}
          icon={<Download aria-hidden size={18} />}
          onPress={() => printDocument(`Boletim ${period.name} - ${p.student.name}`)}
        />
      }
      action={
        editable && (
          <Link to={`/turmas/${p.summary.group.id}/boletins/${period.id}?aluno=${p.student.id}`} className={buttonClass('primary', 'sm')} viewTransition={viewTransitions}>
            <ClipboardPen aria-hidden size={16} /> Abrir no editor
          </Link>
        )
      }
    >
      <ReportCardView
        draft={q.data.draft}
        context={ctx}
        watermark={published ? undefined : 'Prévia — documento não oficial'}
        opinionEditor={editable && <OpinionEditor key={q.data.summary.id} detail={q.data} />}
        header={{
          institution: ctx.institution.name,
          student: p.student.name,
          registration: p.student.registration,
          className: p.summary.group.name,
          period: period.name,
          schoolYear: String(ctx.schoolYears[0]?.year ?? ''),
        }}
      />
    </DocSheet>
  );
}

/**
 * Folha do documento: uma faixa de cabeçalho (o que é, situação e ações; não sai na impressão)
 * presa à própria folha, sem cartão separado em cima.
 */
function DocSheet({
  title,
  hideTitle = false,
  status,
  text,
  download,
  action,
  children,
}: {
  title: string;
  /** Celular: o próprio documento diz o que é; o título fica só para leitores de tela. */
  hideTitle?: boolean;
  status?: ReactNode;
  text: ReactNode;
  download: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={s.sheet} aria-label={title}>
      <div className={cx(s.docBar, 'no-print')}>
        <span className={s.docBadge} aria-hidden>
          <FileText size={20} />
        </span>
        <div className={s.docInfo}>
          <h2 className={hideTitle ? 'sr-only' : undefined}>{title}</h2>
          {status}
          {text && <p>{text}</p>}
        </div>
        <div className={s.docActions}>{download}</div>
        {action && <div className={s.docMore}>{action}</div>}
      </div>
      <div data-print-target>{children}</div>
    </section>
  );
}

function AnnualReport({ p, ctx }: { p: StudentProfile; ctx: SchoolContext }) {
  const isMobile = useIsMobile();
  const q = useQuery({
    queryKey: qk.annualReport(p.student.id),
    queryFn: () => api.getAnnualReport(p.student.id),
  });
  if (q.isPending) return <Skeleton height={360} radius={8} />;
  if (q.isError) return <QueryError error={q.error} onRetry={() => q.refetch()} />;
  return (
    <DocSheet
      title="Os três trimestres"
      hideTitle={isMobile}
      text={isMobile ? null : 'Trimestres em elaboração aparecem em itálico e não são vistos pelas famílias.'}
      download={
        <IconButton label="Baixar PDF" variant={isMobile ? 'ghost' : 'secondary'} icon={<Download aria-hidden size={18} />} onPress={() => printDocument(`Boletim do ano - ${p.student.name}`)} />
      }
    >
      <AnnualReportView report={q.data} institution={ctx.institution.name} audience="staff" />
    </DocSheet>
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
  const q = useQuery({
    queryKey: qk.versions(p.student.id),
    queryFn: () => api.listVersions(p.student.id),
  });
  const [open, setOpen] = useState<PublishedVersion | null>(null);
  const isMobile = useIsMobile();
  if (q.isPending) return <Skeleton height={200} radius={8} />;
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
                {isMobile ? (
                  // Folha arquivada com o número do trimestre.
                  <span className={s.docSheet} aria-hidden>
                    {periodName(v.periodId).split(' ')[0]}
                  </span>
                ) : (
                  <FileText aria-hidden size={20} className={s.docIcon} />
                )}
                <span className={s.docName}>
                  {isMobile ? (
                    <span className={s.docTitle}>
                      <span className="sr-only">Boletim — </span>
                      {periodName(v.periodId)} <span className={s.docVersion}>v{v.versionNumber}</span>
                    </span>
                  ) : (
                    <>Boletim — {periodName(v.periodId)} (v{v.versionNumber})</>
                  )}
                  <small className={s.muted}>Emitido em {isMobile ? new Date(v.publishedAt).toLocaleDateString('pt-BR') : formatDate(v.publishedAt)}</small>
                </span>
                {isMobile ? (
                  <IconButton label={`Ver e baixar o boletim do ${periodName(v.periodId)}`} variant="ghost" icon={<Eye aria-hidden size={20} />} onPress={() => setOpen(v)} />
                ) : (
                  <Button variant="secondary" size="sm" icon={<Eye aria-hidden size={16} />} onPress={() => setOpen(v)}>
                    Ver e baixar
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Modal
        isOpen={!!open}
        onOpenChange={(o) => !o && setOpen(null)}
        title="Documento publicado"
        size="lg"
        footer={
          open && (
            <Button icon={<Download aria-hidden size={16} />} onPress={() => printDocument(`Boletim ${periodName(open.periodId)} v${open.versionNumber} - ${p.student.name}`)}>
              Baixar PDF
            </Button>
          )
        }
      >
        {open && (
          <div data-print-target>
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
          </div>
        )}
      </Modal>
    </>
  );
}
