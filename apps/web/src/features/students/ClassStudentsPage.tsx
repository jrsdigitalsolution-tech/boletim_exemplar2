import { useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams, useSearchParams } from 'react-router';
import { AlertCircle, ArrowUpDown, ClipboardPen, Filter, LayoutGrid, List, Users } from 'lucide-react';
import { Sprout } from '@semear/illustrations';
import {
  Avatar,
  buttonClass,
  Card,
  ChipSelect,
  cx,
  DataTable,
  EmptyState,
  LoadingRegion,
  Pagination,
  SearchField,
  SegmentedControl,
  Select,
  Skeleton,
  StatusPill,
  type SortDirection,
} from '@semear/ui';
import { api, qk, type StudentQuery, type StudentRow, type StudentStatusFilter } from '../../lib/api';
import { AbsenceStreakBadge } from '../../lib/attendance-ui';
import { formatRelative } from '../../lib/format';
import { useDebouncedValue, useDocumentTitle, useIsMobile } from '../../lib/hooks';
import { stateUi } from '../../lib/report-card-ui';
import { QueryError, Stagger } from '../../components/Page';
import { ClassHeader } from '../../components/ClassHeader';
import { StatusAvatar } from '../../components/StatusAvatar';
import { useSession } from '../../app/session';
import s from './ClassStudentsPage.module.css';
import { viewTransitions } from '../../lib/view-transitions';

type View = 'cards' | 'list';
type SortKey = NonNullable<StudentQuery['sort']>;

const statusOptions: { id: StudentStatusFilter; label: string }[] = [
  { id: 'all', label: 'Todos os status' },
  { id: 'pending', label: 'Em elaboração' },
  { id: 'review', label: 'Em revisão / aprovados' },
  { id: 'published', label: 'Publicados' },
];
const sortOptions: { id: SortKey; label: string }[] = [
  { id: 'name', label: 'Nome (A–Z)' },
  { id: 'status', label: 'Status do boletim' },
  { id: 'updated', label: 'Última atualização' },
];

/** Monta a consulta omitindo valores padrão (mantém chaves de cache estáveis para prefetch). */
export function buildStudentQuery(p: { q: string; status: StudentStatusFilter; sort: SortKey; direction: SortDirection; page: number }): StudentQuery {
  return {
    ...(p.q.trim() ? { q: p.q.trim() } : {}),
    ...(p.status !== 'all' ? { status: p.status } : {}),
    ...(p.sort !== 'name' ? { sort: p.sort } : {}),
    ...(p.direction !== 'ascending' ? { direction: p.direction } : {}),
    page: p.page,
  };
}

export function ClassStudentsPage() {
  const { turmaId = '' } = useParams();
  const { can } = useSession();
  const isMobile = useIsMobile();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<View>('cards');
  // A busca pode conter nomes de crianças: fica só em memória, nunca na URL (histórico/logs).
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search, 250);
  const status = (params.get('status') as StudentStatusFilter) || 'all';
  const sort = (params.get('ordem') as SortKey) || 'name';
  const direction: SortDirection = params.get('dir') === 'desc' ? 'descending' : 'ascending';
  const page = Number(params.get('pagina') ?? 1) || 1;

  const update = (patch: Record<string, string | null>, resetPage = true) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) {
          if (v === null || v === '') next.delete(k);
          else next.set(k, v);
        }
        if (resetPage) next.delete('pagina');
        return next;
      },
      { replace: true },
    );

  const onSearch = (v: string) => {
    setSearch(v);
    if (page !== 1) update({}); // nova busca volta para a primeira página
  };

  const query = buildStudentQuery({ q: debounced, status, sort, direction, page });
  const cls = useQuery({ queryKey: qk.class(turmaId), queryFn: () => api.getClass(turmaId) });
  const students = useQuery({ queryKey: qk.students(turmaId, query), queryFn: () => api.listStudents(turmaId, query), placeholderData: keepPreviousData });
  useDocumentTitle(cls.data?.group.name);

  if (cls.isError) return <QueryError error={cls.error} onRetry={() => cls.refetch()} />;
  const c = cls.data;
  const viewToggle = (
    <SegmentedControl<View>
      label="Modo de exibição"
      collapseLabels
      value={view}
      onChange={setView}
      options={[
        { id: 'cards', label: 'Cards', icon: <LayoutGrid aria-hidden size={16} /> },
        { id: 'list', label: 'Lista', icon: <List aria-hidden size={16} /> },
      ]}
    />
  );

  return (
    <>
      <ClassHeader
        classId={turmaId}
        c={c}
        section="alunos"
        actions={
          c &&
          can('reportCard.edit', { classId: c.group.id }) && (
            <Link
              to={`/turmas/${c.group.id}/boletins/${c.currentPeriod.id}`}
              className={buttonClass('primary', 'md', 'collapse-link')}
              aria-label={`Preencher boletins — ${c.currentPeriod.name}`}
              viewTransition={viewTransitions}
            >
              <ClipboardPen aria-hidden size={18} /> <span className="collapse-label">Preencher boletins — {c.currentPeriod.name}</span>
            </Link>
          )
        }
      />

      <div className={s.toolbar} role="search">
        <SearchField label="Buscar aluno por nome ou matrícula" placeholder={isMobile ? 'Buscar aluno' : 'Buscar por nome ou matrícula'} value={search} onChange={onSearch} className={s.search} />
        {isMobile ? (
          <div className={cx('h-scroll', s.chips)}>
            {viewToggle}
            <ChipSelect label="Filtrar por status" icon={<Filter aria-hidden size={15} />} options={statusOptions} value={status} active={status !== 'all'} onChange={(v) => update({ status: v === 'all' ? null : v })} />
            <ChipSelect label="Ordenar por" icon={<ArrowUpDown aria-hidden size={15} />} options={sortOptions} value={sort} active={sort !== 'name'} onChange={(v) => update({ ordem: v === 'name' ? null : v, dir: null })} />
          </div>
        ) : (
          <>
            <Select label="Filtrar por status" hideLabel options={statusOptions} value={status} onChange={(v) => update({ status: v === 'all' ? null : v })} className={s.filter} />
            <Select label="Ordenar por" hideLabel options={sortOptions} value={sort} onChange={(v) => update({ ordem: v === 'name' ? null : v, dir: null })} className={s.filter} />
            {viewToggle}
          </>
        )}
      </div>

      <p className={s.resultCount} aria-live="polite">
        {students.data && `${students.data.total} ${students.data.total === 1 ? 'aluno encontrado' : 'alunos encontrados'}`}
      </p>

      {students.isPending && (
        <LoadingRegion label="Carregando alunos">
          <div className={s.grid}>
            {Array.from({ length: 8 }, (_, i) => (
              <Card key={i} className={s.skel}>
                <Skeleton width={48} height={48} radius={24} />
                <Skeleton width="70%" />
                <Skeleton width="40%" height={12} />
              </Card>
            ))}
          </div>
        </LoadingRegion>
      )}
      {students.isError && <QueryError error={students.error} onRetry={() => students.refetch()} />}
      {students.data?.total === 0 && (
        <EmptyState
          illustration={<Sprout size={120} />}
          title="Nenhum aluno encontrado"
          description={debounced || status !== 'all' ? 'Ajuste a busca ou os filtros para ver mais resultados.' : 'Esta turma ainda não possui matrículas.'}
        />
      )}

      {students.data && students.data.total > 0 && (
        <div className={s.results} data-stale={students.isPlaceholderData || undefined}>
          {view === 'cards' ? (
            <Stagger as="ul" className={s.grid} key={`${query.page}-${query.q}-${query.status}-${query.sort}`}>
              {students.data.items.map((r) => (
                <StudentCard key={r.student.id} row={r} />
              ))}
            </Stagger>
          ) : (
            <Card padded={false}>
              <DataTable<StudentRow, 'name' | 'reg' | 'status' | 'updated' | 'pending'>
                caption={`Alunos da turma ${c?.group.name ?? ''}`}
                rows={students.data.items}
                rowKey={(r) => r.student.id}
                sort={{ key: sort === 'name' ? 'name' : sort === 'status' ? 'status' : 'updated', direction }}
                onSortChange={(n) =>
                  update({ ordem: n.key === 'name' ? null : n.key === 'status' ? 'status' : 'updated', dir: n.direction === 'descending' ? 'desc' : null })
                }
                columns={[
                  {
                    key: 'name',
                    header: 'Aluno',
                    sortable: true,
                    render: (r) => (
                      <span className={s.nameCell}>
                        <Link to={`/alunos/${r.student.id}`} className={s.rowLink} viewTransition={viewTransitions}>
                          <Avatar name={r.student.name} seed={r.student.id} size={32} />
                          {r.student.name}
                        </Link>
                        <AbsenceStreakBadge count={r.absenceStreak} />
                      </span>
                    ),
                  },
                  { key: 'reg', header: 'Matrícula', render: (r) => r.student.registration, hideBelow: 'md' },
                  { key: 'status', header: 'Boletim', sortable: true, render: (r) => <StatePill state={r.reportCard.state} /> },
                  { key: 'updated', header: 'Atualização', sortable: true, render: (r) => formatRelative(r.reportCard.updatedAt), hideBelow: 'lg' },
                  {
                    key: 'pending',
                    header: 'Pendências',
                    align: 'end',
                    render: (r) => (r.reportCard.pendingCount > 0 && r.reportCard.state !== 'PUBLISHED' ? r.reportCard.pendingCount : '—'),
                  },
                ]}
              />
            </Card>
          )}
          <Pagination page={students.data.page} pageCount={students.data.pageCount} onChange={(p) => update({ pagina: p === 1 ? null : String(p) }, false)} label="Paginação de alunos" />
        </div>
      )}
    </>
  );
}

function StatePill({ state }: { state: StudentRow['reportCard']['state'] }) {
  const ui = stateUi[state];
  return (
    <StatusPill tone={ui.tone} icon={ui.icon}>
      {ui.label}
    </StatusPill>
  );
}

function StudentCard({ row }: { row: StudentRow }) {
  const qc = useQueryClient();
  const isMobile = useIsMobile();
  const { student, reportCard } = row;
  const ui = stateUi[reportCard.state];
  const prefetch = () => qc.prefetchQuery({ queryKey: qk.student(student.id), queryFn: () => api.getStudent(student.id) });
  const pending = reportCard.pendingCount > 0 && reportCard.state !== 'PUBLISHED';
  return (
    <Link to={`/alunos/${student.id}`} className={s.card} viewTransition={viewTransitions} onMouseEnter={prefetch} onFocus={prefetch}>
      <span style={{ viewTransitionName: `aluno-avatar-${student.id}` }}>
        {isMobile ? (
          <StatusAvatar name={student.name} seed={student.id} size={44} tone={ui.tone} icon={ui.icon} label={`Boletim: ${ui.label}`} />
        ) : (
          <Avatar name={student.name} seed={student.id} size={48} />
        )}
      </span>
      <span className={s.cardBody}>
        <span className={s.studentName}>{student.name}</span>
        <span className={s.reg}>Matrícula {student.registration}</span>
        <span className={s.cardFoot}>
          {!isMobile && <StatePill state={reportCard.state} />}
          {pending && (
            <span className={s.pending}>
              <AlertCircle aria-hidden size={14} /> {reportCard.pendingCount} {reportCard.pendingCount === 1 ? 'pendência' : 'pendências'}
            </span>
          )}
          <AbsenceStreakBadge count={row.absenceStreak} />
        </span>
        <span className={s.updated}>
          <Users aria-hidden size={12} /> Atualizado {formatRelative(reportCard.updatedAt)}
        </span>
      </span>
    </Link>
  );
}
