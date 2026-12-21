import { useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams, useSearchParams } from 'react-router';
import { AlertCircle, ArrowUpDown, ChevronRight, ClipboardPen, Clock3, Filter, HeartPulse, UserCheck, Users } from 'lucide-react';
import { Sprout } from '@semear/illustrations';
import { Avatar, buttonClass, ChipSelect, cx, EmptyState, LoadingRegion, Pagination, SearchField, Skeleton, type SortDirection } from '@semear/ui';
import { api, qk, type StudentQuery, type StudentRow, type StudentStatusFilter } from '../../lib/api';
import { AbsenceStreakBadge } from '../../lib/attendance-ui';
import { formatRelative } from '../../lib/format';
import { useDebouncedValue, useDocumentTitle, useIsMobile } from '../../lib/hooks';
import { stateUi } from '../../lib/report-card-ui';
import { QueryError } from '../../components/Page';
import { ClassHeader } from '../../components/ClassHeader';
import { useSession } from '../../app/session';
import s from './ClassStudentsPage.module.css';
import { viewTransitions } from '../../lib/view-transitions';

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
  const { can, profile } = useSession();
  const isMobile = useIsMobile();
  const [params, setParams] = useSearchParams();
  // A busca pode conter nomes de crianças: fica só em memória, nunca na URL (histórico/logs).
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search, 250);
  const status = (params.get('status') as StudentStatusFilter) || 'all';
  const sort = (params.get('ordem') as SortKey) || 'name';
  const direction: SortDirection = params.get('dir') === 'desc' ? 'descending' : 'ascending'; // links antigos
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

  // Celular: o carrossel traz a turma inteira (sem paginação); 100 cobre qualquer turma da escola.
  const query = isMobile ? { ...buildStudentQuery({ q: debounced, status, sort, direction, page: 1 }), pageSize: 100 } : buildStudentQuery({ q: debounced, status, sort, direction, page });
  const cls = useQuery({ queryKey: qk.class(turmaId), queryFn: () => api.getClass(turmaId) });
  const students = useQuery({ queryKey: qk.students(turmaId, query), queryFn: () => api.listStudents(turmaId, query), placeholderData: keepPreviousData });
  useDocumentTitle(cls.data?.group.name);

  if (cls.isError) return <QueryError error={cls.error} onRetry={() => cls.refetch()} />;
  const c = cls.data;
  // Faixa da carteirinha na cor da etapa (a mesma do cabeçalho da turma).
  const stage = c && s[`stage-${c.stage.kind}`];

  return (
    <>
      <ClassHeader
        classId={turmaId}
        c={c}
        section="alunos"
        actions={
          c &&
          !(isMobile && profile === 'professor') && // docente no celular: Boletins está no menu de baixo
          can('reportCard.edit', { classId: c.group.id }) && (
            <Link
              to={`/turmas/${c.group.id}/boletins/${c.currentPeriod.id}`}
              className={buttonClass('primary', 'md', 'collapse-link collapse-keep')}
              aria-label={`Preencher boletins — ${c.currentPeriod.name}`}
              viewTransition={viewTransitions}
            >
              <ClipboardPen aria-hidden size={18} /> {/* Celular: só "boletins" fica visível (o nome acessível completo contém o texto visível). */}
              <span>
                <span className="collapse-label">Preencher </span>boletins<span className="collapse-label"> — {c.currentPeriod.name}</span>
              </span>
            </Link>
          )
        }
      />

      {/* Uma linha só: a busca ocupa o espaço livre; filtro e ordem são ícones que abrem as opções (o nome acessível diz o valor atual). */}
      <div className={s.toolbar} role="search">
        <SearchField label="Buscar aluno por nome ou matrícula" placeholder={isMobile ? 'Buscar aluno' : 'Buscar por nome ou matrícula'} value={search} onChange={onSearch} className={s.search} />
        <span className={s.iconSelect} data-active={status !== 'all' || undefined}>
          <ChipSelect label="Filtrar por status" icon={<Filter aria-hidden size={18} />} options={statusOptions} value={status} active={status !== 'all'} onChange={(v) => update({ status: v === 'all' ? null : v })} />
        </span>
        <span className={s.iconSelect} data-active={sort !== 'name' || undefined}>
          <ChipSelect label="Ordenar por" icon={<ArrowUpDown aria-hidden size={18} />} options={sortOptions} value={sort} active={sort !== 'name'} onChange={(v) => update({ ordem: v === 'name' ? null : v, dir: null })} />
        </span>
      </div>

      <p className={s.resultCount} aria-live="polite">
        {students.data && `${students.data.total} ${students.data.total === 1 ? 'aluno encontrado' : 'alunos encontrados'}`}
      </p>

      {students.isPending && (
        <LoadingRegion label="Carregando alunos">
          <div className={cx(s.grid, stage)}>
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className={s.card}>
                <Skeleton width={44} height={58} radius={4} />
                <span className={s.id}>
                  <Skeleton width="70%" />
                  <Skeleton width="40%" height={12} />
                </span>
              </div>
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
          {isMobile ? (
            <PassportCarousel rows={students.data.items} className={c?.group.name ?? ''} stage={stage} />
          ) : (
            <ul className={cx(s.grid, stage)} aria-label={`Alunos da turma ${c?.group.name ?? ''}`}>
              {students.data.items.map((r) => (
                <li key={r.student.id}>
                  <StudentCard row={r} />
                </li>
              ))}
            </ul>
          )}
          {!isMobile && <Pagination page={students.data.page} pageCount={students.data.pageCount} onChange={(p) => update({ pagina: p === 1 ? null : String(p) }, false)} label="Paginação de alunos" />}
        </div>
      )}
    </>
  );
}

/** Carteirinha escolar: faixa da etapa, foto 3×4, nome, matrícula e a situação do boletim como carimbo. */
function StudentCard({ row }: { row: StudentRow }) {
  const qc = useQueryClient();
  const { student, reportCard } = row;
  const ui = stateUi[reportCard.state];
  const StateIcon = ui.icon;
  const prefetch = () => qc.prefetchQuery({ queryKey: qk.student(student.id), queryFn: () => api.getStudent(student.id) });
  const pending = reportCard.pendingCount > 0 && reportCard.state !== 'PUBLISHED';
  return (
    <Link to={`/alunos/${student.id}`} className={s.card} viewTransition={viewTransitions} onMouseEnter={prefetch} onFocus={prefetch}>
      <span className={s.photo}>
        <span style={{ viewTransitionName: `aluno-avatar-${student.id}` }}>
          <Avatar name={student.name} seed={student.id} size={40} />
        </span>
      </span>
      <span className={s.id}>
        <span className={s.studentName}>{student.name}</span>
        <span className={s.reg}>Matrícula {student.registration}</span>
      </span>
      <span className={s.foot}>
        <span className={cx(s.stamp, s[`tone-${ui.tone}`])}>
          <StateIcon aria-hidden size={14} /> {ui.label}
        </span>
        {pending && (
          <span className={s.pending}>
            <AlertCircle aria-hidden size={14} /> {reportCard.pendingCount} {reportCard.pendingCount === 1 ? 'pendência' : 'pendências'}
          </span>
        )}
        <AbsenceStreakBadge count={row.absenceStreak} />
      </span>
      <span className={s.updated}>
        <Clock3 aria-hidden size={12} /> Atualizado {formatRelative(reportCard.updatedAt)}
      </span>
    </Link>
  );
}

/** Celular: um passaporte escolar por aluno, deslizando para o lado; tocar abre o perfil. */
function PassportCarousel({ rows, className, stage }: { rows: StudentRow[]; className: string; stage: string | undefined }) {
  return (
    <ul className={cx(s.passportTrack, stage)} aria-label={`Alunos da turma ${className} (deslize para o lado)`}>
      {rows.map((r, i) => (
        <li key={r.student.id} className={`mix-${(i % 4) + 1}`}>
          <Passport row={r} className={className} />
        </li>
      ))}
    </ul>
  );
}

/** Passaporte: capa na cor da etapa, foto 3×4, nome, matrícula e a situação do boletim como carimbo pontilhado. */
function Passport({ row, className }: { row: StudentRow; className: string }) {
  const qc = useQueryClient();
  const { student, reportCard } = row;
  const ui = stateUi[reportCard.state];
  const StateIcon = ui.icon;
  const prefetch = () => qc.prefetchQuery({ queryKey: qk.student(student.id), queryFn: () => api.getStudent(student.id) });
  const pending = reportCard.pendingCount > 0 && reportCard.state !== 'PUBLISHED';
  const [first, ...rest] = student.name.split(' ');
  return (
    <Link to={`/alunos/${student.id}`} className={s.passport} viewTransition={viewTransitions} onFocus={prefetch} onTouchStart={prefetch}>
      <span className={s.cover}>
        <span>Passaporte escolar</span>
        <span>{className}</span>
      </span>
      <span className={s.passportBody}>
        <span className={s.passportPhoto}>
          <span style={{ viewTransitionName: `aluno-avatar-${student.id}` }}>
            <Avatar name={student.name} seed={student.id} size={64} />
          </span>
        </span>
        <span className={s.fields}>
          <span className={s.field}>
            <small>Nome</small>
            <span className={s.passportName}>
              {first} <span>{rest.join(' ')}</span>
            </span>
          </span>
          <span className={s.field}>
            <small>Matrícula</small>
            <span className={s.passportReg}>{student.registration}</span>
          </span>
        </span>
      </span>
      {/* Cuidados do dia: quem busca hoje e aviso de saúde (o detalhe fica no perfil, só para quem pode ver). */}
      <span className={s.care}>
        {row.care.pickupToday ? (
          <span className={cx(s.careRow, s.careNotice)}>
            <UserCheck aria-hidden size={16} />
            <span>
              <small>Hoje quem busca</small>
              {row.care.pickupToday.name} ({row.care.pickupToday.relationship.toLowerCase()})
            </span>
          </span>
        ) : (
          <span className={s.careRow}>
            <Users aria-hidden size={16} />
            <span>
              <small>Busca</small>
              {row.care.authorizedPickups} {row.care.authorizedPickups === 1 ? 'responsável autorizado' : 'responsáveis autorizados'}
            </span>
          </span>
        )}
        {row.care.healthAlert && (
          <span className={cx(s.careRow, s.careHealth)}>
            <HeartPulse aria-hidden size={16} />
            <span>
              <small>Saúde</small>
              Atenção: ver no perfil
            </span>
          </span>
        )}
        {/* Tudo empilhado, no mesmo molde: ícone, rótulo pequeno e o valor (a cor fica no ícone e no valor). */}
        <span className={cx(s.careRow, s[`ink-${ui.tone}`])}>
          <StateIcon aria-hidden size={16} />
          <span>
            <small>Boletim</small>
            <strong>{ui.label}</strong>
          </span>
        </span>
        {pending && (
          <span className={cx(s.careRow, s['ink-danger'])}>
            <AlertCircle aria-hidden size={16} />
            <span>
              <small>Pendências</small>
              <strong>{reportCard.pendingCount}</strong>
            </span>
          </span>
        )}
      </span>
      {row.absenceStreak > 0 && (
        <span className={s.passportFoot}>
          <AbsenceStreakBadge count={row.absenceStreak} />
        </span>
      )}
      <span className={s.openProfile}>
        <span className={s.updatedInline}>
          <Clock3 aria-hidden size={12} /> Atualizado {formatRelative(reportCard.updatedAt)}
        </span>
        <span>
          Abrir perfil <ChevronRight aria-hidden size={16} />
        </span>
      </span>
    </Link>
  );
}
