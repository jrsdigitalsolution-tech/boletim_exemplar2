import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Tab as AriaTab, TabList, TabPanel, Tabs as AriaTabs } from 'react-aria-components';
import { Ban, BookOpen, BookUser, School, CircleCheck, FilePlus2, HeartPulse, Pencil, ShieldAlert, UserPlus, Users } from 'lucide-react';
import { canUseSystem, essentialSections, staffFunctionLabels, staffRecordInputSchema, type StaffFunction, type StaffRecordInput } from '@semear/contracts';
import {
  Avatar,
  Button,
  Checkbox,
  DataTable,
  EmptyState,
  LoadingRegion,
  Modal,
  SearchField,
  SegmentedControl,
  Select,
  Skeleton,
  StatusPill,
  Switch,
  TextField,
  buttonClass,
  useToast,
  type Column,
} from '@semear/ui';
import { api, qk, type StaffRow, type StudentRecordRow } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { useDebouncedValue, useDocumentTitle, useIsMobile } from '../../lib/hooks';
import { PageHeader, QueryError } from '../../components/Page';
import { ClassesTab } from './ClassesTab';
import { SubjectsTab } from './SubjectsTab';
import s from './Registry.module.css';

type Tab = 'alunos' | 'turmas' | 'materias' | 'equipe';
type Filter = 'todas' | 'incompletas' | 'avisos';
const fold = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Secretaria: fichas dos alunos, das turmas e da equipe (computador primeiro; ADR-0017). */
export function RegistryPage() {
  useDocumentTitle('Cadastros');
  const [params, setParams] = useSearchParams();
  const isMobile = useIsMobile();
  const records = useQuery({ queryKey: qk.studentRecords, queryFn: api.listStudentRecords });
  const staff = useQuery({ queryKey: qk.staff, queryFn: api.listStaff });
  const classes = useQuery({ queryKey: qk.classes, queryFn: api.listClasses });
  const aba = params.get('aba');
  const subjects = useQuery({ queryKey: qk.subjects, queryFn: api.listSubjects });
  const tab: Tab = aba === 'equipe' || aba === 'turmas' || aba === 'materias' ? aba : 'alunos';
  return (
    <>
      {/* Computador: sem título visível; a aba e o menu já dizem onde se está (decisão do dono, 21/12/2026). */}
      <PageHeader title="Cadastros" subtitle="Fichas dos alunos, turmas, matérias e equipe. Saúde, endereços, documentos e contatos são guardados cifrados." hideTitle={!isMobile} />
      {/* Abas de pasta presas à folha (arquivo da secretaria), com a contagem de cada uma. */}
      <AriaTabs selectedKey={tab} onSelectionChange={(k) => setParams(k === 'alunos' ? {} : { aba: String(k) }, { replace: true })}>
        <TabList aria-label="Cadastros" className={s.folderTabs}>
          <AriaTab id="alunos" className={s.folderTab}>
            <BookUser aria-hidden size={18} />
            Fichas dos alunos
            {records.data && <span className={s.tabCount}>{records.data.length}</span>}
          </AriaTab>
          <AriaTab id="turmas" className={s.folderTab}>
            <School aria-hidden size={18} />
            Turmas
            {classes.data && <span className={s.tabCount}>{classes.data.length}</span>}
          </AriaTab>
          <AriaTab id="materias" className={s.folderTab}>
            <BookOpen aria-hidden size={18} />
            Matérias
            {subjects.data && <span className={s.tabCount}>{subjects.data.length}</span>}
          </AriaTab>
          <AriaTab id="equipe" className={s.folderTab}>
            <Users aria-hidden size={18} />
            Equipe
            {staff.data && <span className={s.tabCount}>{staff.data.length}</span>}
          </AriaTab>
        </TabList>
        <TabPanel id="alunos">
          <StudentsTab />
        </TabPanel>
        <TabPanel id="turmas">
          <ClassesTab />
        </TabPanel>
        <TabPanel id="materias">
          <SubjectsTab />
        </TabPanel>
        <TabPanel id="equipe">
          <StaffTab />
        </TabPanel>
      </AriaTabs>
    </>
  );
}

function StudentsTab() {
  const q = useQuery({ queryKey: qk.studentRecords, queryFn: api.listStudentRecords });
  const [search, setSearch] = useState('');
  const [classId, setClassId] = useState<string>('todas');
  const [filter, setFilter] = useState<Filter>('todas');
  const term = fold(useDebouncedValue(search));
  const rows = q.data ?? [];
  const classes = [...new Map(rows.map((r) => [r.classId, r.className])).entries()];
  const visible = rows.filter(
    (r) =>
      (classId === 'todas' || r.classId === classId) &&
      (filter === 'todas' || (filter === 'incompletas' ? r.missing.length > 0 : r.healthAlert || r.restriction)) &&
      (!term || fold(`${r.name} ${r.socialName} ${r.registration}`).includes(term)),
  );
  const incomplete = rows.filter((r) => r.missing.length > 0).length;

  const columns: Column<StudentRecordRow>[] = [
    {
      key: 'nome',
      header: 'Aluno',
      render: (r) => (
        <span className={s.who}>
          <Avatar name={r.name} seed={r.id} size={36} />
          <span>
            <Link to={`/cadastros/alunos/${r.id}`} className={s.whoName}>
              {r.socialName || r.name}
            </Link>
            {r.socialName && <small>Nome de registro: {r.name}</small>}
          </span>
        </span>
      ),
    },
    { key: 'matricula', header: 'Matrícula', render: (r) => <span className={s.mono}>{r.registration}</span> },
    { key: 'turma', header: 'Turma', render: (r) => r.className },
    { key: 'resp', header: 'Responsáveis', render: (r) => r.guardians, align: 'end', hideBelow: 'lg' },
    {
      key: 'ficha',
      header: 'Ficha',
      render: (r) =>
        r.missing.length === 0 ? (
          <StatusPill tone="success" icon={CircleCheck}>
            Completa
          </StatusPill>
        ) : (
          <span className={s.missing}>Falta: {r.missing.map((m) => essentialSections[m].toLowerCase()).join(', ')}</span>
        ),
    },
    {
      key: 'avisos',
      header: 'Avisos',
      render: (r) => (
        <span className={s.flags}>
          {r.healthAlert && (
            <StatusPill tone="warning" icon={HeartPulse}>
              Saúde
            </StatusPill>
          )}
          {r.restriction && (
            <StatusPill tone="danger" icon={ShieldAlert}>
              Restrição
            </StatusPill>
          )}
        </span>
      ),
    },
  ];

  if (q.isError) return <QueryError error={q.error} onRetry={() => void q.refetch()} />;
  return (
    <section className={s.panel} aria-labelledby="fichas-titulo">
      <div className={s.head}>
      <div className={s.toolbar}>
        <h2 id="fichas-titulo" className={s.count}>
          {q.isPending ? 'Carregando fichas' : `${rows.length} fichas`}
          {incomplete > 0 && <span> e {incomplete} incompletas</span>}
        </h2>
        <Link to="/cadastros/alunos/novo" className={buttonClass('primary', 'md')}>
          <FilePlus2 aria-hidden size={18} />
          Nova ficha de aluno
        </Link>
      </div>
      <div className={s.filters}>
        <SearchField label="Buscar aluno por nome ou matrícula" placeholder="Nome ou matrícula" value={search} onChange={setSearch} className={s.search} />
        <Select
          label="Turma"
          hideLabel
          value={classId}
          onChange={setClassId}
          options={[{ id: 'todas', label: 'Todas as turmas' }, ...classes.map(([id, label]) => ({ id, label }))]}
          className={s.classSelect}
        />
        <SegmentedControl<Filter>
          label="Mostrar"
          value={filter}
          onChange={setFilter}
          options={[
            { id: 'todas', label: 'Todas' },
            { id: 'incompletas', label: 'Incompletas' },
            { id: 'avisos', label: 'Com avisos' },
          ]}
        />
      </div>
      </div>
      {q.isPending ? (
        <LoadingRegion label="Carregando fichas">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} height={52} />
          ))}
        </LoadingRegion>
      ) : visible.length === 0 ? (
        <EmptyState title="Nenhuma ficha encontrada" description="Confira a busca ou os filtros." />
      ) : (
        <DataTable caption="Fichas dos alunos" columns={columns} rows={visible} rowKey={(r) => r.id} />
      )}
    </section>
  );
}

const statusUi: Record<StaffRow['status'], { tone: 'success' | 'info' | 'neutral'; label: (r: StaffRow) => string }> = {
  ativo: { tone: 'success', label: () => 'Ativo' },
  convite_pendente: { tone: 'info', label: (r) => `Convite até ${formatDate(r.expiresAt!)}` },
  convite_revogado: { tone: 'neutral', label: () => 'Convite cancelado ou vencido' },
  sem_acesso: { tone: 'neutral', label: () => 'Sem acesso ao sistema' },
};

function StaffTab() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: qk.staff, queryFn: api.listStaff });
  const [editing, setEditing] = useState<string | null>(null); // id da ficha, 'nova' ou null
  const [search, setSearch] = useState('');
  const term = fold(useDebouncedValue(search));
  const revoke = useMutation({
    mutationFn: api.revokeInvite,
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: qk.staff });
      toast.show({ tone: 'info', title: 'Convite cancelado', description: r.name });
    },
    onError: (e) => toast.show({ tone: 'danger', title: 'Não foi possível cancelar', description: e.message }),
  });
  const rows = (q.data ?? []).filter((r) => !term || fold(r.name).includes(term));
  const pending = (q.data ?? []).filter((r) => r.status === 'convite_pendente').length;

  const columns: Column<StaffRow>[] = [
    {
      key: 'nome',
      header: 'Nome',
      render: (r) => (
        <span className={s.who}>
          <Avatar name={r.name} seed={r.id} size={36} />
          <span>
            <span className={s.whoName}>{r.name}</span>
            {r.emailMasked && <small>{r.emailMasked}</small>}
          </span>
        </span>
      ),
    },
    { key: 'funcao', header: 'Função', render: (r) => staffFunctionLabels[r.function] },
    { key: 'turmas', header: 'Turmas', render: (r) => (r.function === 'gestor' ? 'Todas' : r.classNames.join(', ') || '—') },
    { key: 'situacao', header: 'Situação', render: (r) => <StatusPill tone={statusUi[r.status].tone}>{statusUi[r.status].label(r)}</StatusPill> },
    {
      key: 'acoes',
      header: 'Ações',
      align: 'end',
      render: (r) => (
        <span className={s.rowActions}>
          {r.status === 'convite_pendente' && (
            <Button variant="ghost" size="sm" icon={<Ban size={16} />} isDisabled={revoke.isPending} onPress={() => revoke.mutate(r.id)} aria-label={`Cancelar convite de ${r.name}`}>
              <span className={s.actionLabel}>Cancelar convite</span>
            </Button>
          )}
          <Button variant="ghost" size="sm" icon={<Pencil size={16} />} onPress={() => setEditing(r.id)} aria-label={`Editar ficha de ${r.name}`}>
            <span className={s.actionLabel}>Editar ficha</span>
          </Button>
        </span>
      ),
    },
  ];

  if (q.isError) return <QueryError error={q.error} onRetry={() => void q.refetch()} />;
  return (
    <section className={s.panel} aria-labelledby="equipe-titulo">
      <div className={s.head}>
      <div className={s.toolbar}>
        <h2 id="equipe-titulo" className={s.count}>
          {q.isPending ? 'Carregando equipe' : `${q.data.length} pessoas`}
          {pending > 0 && <span> e {pending === 1 ? '1 convite pendente' : `${pending} convites pendentes`}</span>}
        </h2>
        <Button icon={<UserPlus size={18} />} onPress={() => setEditing('nova')}>
          Nova ficha da equipe
        </Button>
      </div>
      <div className={s.filters}>
        <SearchField label="Buscar pessoa da equipe" placeholder="Nome" value={search} onChange={setSearch} className={s.search} />
      </div>
      </div>
      {q.isPending ? (
        <LoadingRegion label="Carregando equipe">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} height={52} />
          ))}
        </LoadingRegion>
      ) : (
        <DataTable caption="Equipe da escola" columns={columns} rows={rows} rowKey={(r) => r.id} />
      )}
      {editing && <StaffRecordModal staffId={editing === 'nova' ? null : editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

const emptyStaff: StaffRecordInput = { id: null, rowVersion: 0, name: '', function: 'professor', mobile: '', email: '', cpf: '', hiredOn: '', classIds: [], systemAccess: true };
const teaches = (f: StaffFunction) => f === 'professor' || f === 'coordenador';
const functionOptions = (Object.keys(staffFunctionLabels) as StaffFunction[]).map((id) => ({ id, label: staffFunctionLabels[id] }));

function StaffRecordModal({ staffId, onClose }: { staffId: string | null; onClose: () => void }) {
  const record = useQuery({ queryKey: [...qk.staff, staffId], queryFn: () => api.getStaffRecord(staffId!), enabled: staffId !== null });
  if (!staffId || record.data) return <StaffForm initial={record.data ?? emptyStaff} status={record.data?.status} onClose={onClose} />;
  return (
    <Modal isOpen onOpenChange={(o) => !o && onClose()} title="Ficha da equipe" size="lg">
      {record.isError ? (
        <QueryError error={record.error} onRetry={() => void record.refetch()} />
      ) : (
        <LoadingRegion label="Carregando ficha">
          <Skeleton height={240} />
        </LoadingRegion>
      )}
    </Modal>
  );
}

function StaffForm({ initial, status, onClose }: { initial: StaffRecordInput; status?: StaffRow['status']; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const classes = useQuery({ queryKey: qk.classes, queryFn: api.listClasses });
  const [form, setForm] = useState<StaffRecordInput>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: api.saveStaffRecord,
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: qk.staff });
      const invited = r.status === 'convite_pendente' && status !== 'convite_pendente';
      toast.show({ tone: 'success', title: invited ? 'Ficha salva e convite criado' : 'Ficha salva', description: invited ? `${r.name} entra com o e-mail ${r.emailMasked}` : r.name });
      onClose();
    },
    onError: (e) => setErrors({ form: e.message }),
  });
  const submit = () => {
    const parsed = staffRecordInputSchema.safeParse(form);
    if (!parsed.success) return setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
    setErrors({});
    save.mutate(parsed.data);
  };
  const set = <K extends keyof StaffRecordInput>(k: K, v: StaffRecordInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setFunction = (f: StaffFunction) => setForm((x) => ({ ...x, function: f, systemAccess: canUseSystem(f) && x.systemAccess }));
  const toggleClass = (id: string, on: boolean) => set('classIds', on ? [...form.classIds, id] : form.classIds.filter((c) => c !== id));
  const accessNote =
    status === 'ativo' ? 'Conta ativa. Desligar encerra o acesso.' : status === 'convite_pendente' ? 'Convite enviado, aguardando o primeiro acesso.' : 'Ao salvar, a pessoa recebe um convite de 14 dias neste e-mail.';

  return (
    <Modal
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={initial.id ? 'Ficha da equipe' : 'Nova ficha da equipe'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            Cancelar
          </Button>
          <Button onPress={submit} isPending={save.isPending}>
            Salvar ficha
          </Button>
        </>
      }
    >
      <div className={s.staffGrid}>
        <TextField label="Nome completo" isRequired value={form.name} onChange={(v) => set('name', v)} error={errors.name} autoComplete="off" className={s.span2} />
        <Select label="Função" isRequired options={functionOptions} value={form.function} onChange={setFunction} error={errors.function} />
        <TextField label="Data de admissão" type="date" value={form.hiredOn} onChange={(v) => set('hiredOn', v)} error={errors.hiredOn} />
        <TextField label="Celular" type="tel" inputMode="tel" value={form.mobile} onChange={(v) => set('mobile', v)} error={errors.mobile} autoComplete="off" />
        <TextField label="E-mail" type="email" isRequired={form.systemAccess} value={form.email} onChange={(v) => set('email', v)} error={errors.email} autoComplete="off" className={s.span2} />
        <TextField label="CPF" inputMode="numeric" maxLength={14} value={form.cpf} onChange={(v) => set('cpf', v)} error={errors.cpf} autoComplete="off" />
      </div>
      {teaches(form.function) && (
        <fieldset className={s.classPick}>
          <legend>Turmas</legend>
          <div className={s.classGrid}>
            {(classes.data ?? []).map((c) => (
              <Checkbox key={c.group.id} isSelected={form.classIds.includes(c.group.id)} onChange={(on) => toggleClass(c.group.id, on)}>
                {c.group.name}
              </Checkbox>
            ))}
          </div>
          {errors.classIds && (
            <p className={s.fieldError} role="alert">
              {errors.classIds}
            </p>
          )}
        </fieldset>
      )}
      <div className={s.access}>
        {canUseSystem(form.function) ? (
          <>
            <Switch isSelected={form.systemAccess} onChange={(v) => set('systemAccess', v)}>
              Acesso ao sistema
            </Switch>
            <p className={s.note}>{form.systemAccess ? accessNote : 'A pessoa fica só na ficha, sem entrar no sistema.'}</p>
          </>
        ) : (
          <p className={s.note}>{staffFunctionLabels[form.function]} não entra no sistema; a ficha fica só para a secretaria.</p>
        )}
      </div>
      {errors.form && (
        <p className={s.formError} role="alert">
          {errors.form}
        </p>
      )}
      <p className={s.note}>No protótipo nenhum e-mail é enviado. Celular, e-mail e CPF serão guardados cifrados no banco.</p>
    </Modal>
  );
}
