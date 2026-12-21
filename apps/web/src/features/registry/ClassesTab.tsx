import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Radio, RadioGroup as AriaRadioGroup, Label } from 'react-aria-components';
import { Pencil, Plus } from 'lucide-react';
import { classRecordInputSchema, illustrationOptions, shiftOptions, type ClassRecordInput } from '@semear/contracts';
import { Illustration } from '@semear/illustrations';
import { Button, Checkbox, cx, DataTable, EmptyState, LoadingRegion, Modal, Select, Skeleton, TextField, useToast, type Column } from '@semear/ui';
import { api, qk, type ClassRecord, type ClassSummary } from '../../lib/api';
import { useSchoolContext } from '../../lib/hooks';
import { QueryError } from '../../components/Page';
import s from './Registry.module.css';

const drawingNames: Record<ClassRecordInput['illustration'], string> = {
  blocks: 'Blocos',
  sprout: 'Broto',
  pencil: 'Lápis',
  book: 'Livro',
  globe: 'Globo',
  backpack: 'Mochila',
  star: 'Estrela',
};

/** Turmas do ano letivo: nome, etapa, turno, desenho e quem atende (vindo das fichas da equipe). */
export function ClassesTab() {
  const q = useQuery({ queryKey: qk.classes, queryFn: api.listClasses });
  const [editing, setEditing] = useState<string | null>(null); // id da turma, 'nova' ou null

  const columns: Column<ClassSummary>[] = [
    {
      key: 'nome',
      header: 'Turma',
      render: (c) => (
        <span className={s.who}>
          <span className={s.drawingIcon}>
            <Illustration name={c.group.illustration} size={36} />
          </span>
          <span>
            <span className={cx(s.whoName, s.nowrap)}>{c.group.name}</span>
            <small>{c.teachers.map((t) => t.name).join(', ') || 'Sem professor'}</small>
          </span>
        </span>
      ),
    },
    { key: 'etapa', header: 'Etapa', render: (c) => <span className={s.nowrap}>{c.stage.name.replace('Ensino Fundamental — ', '')}</span> },
    { key: 'turno', header: 'Turno', render: (c) => c.group.shift },
    { key: 'alunos', header: 'Alunos', render: (c) => c.studentCount, align: 'end' },
    {
      key: 'acoes',
      header: 'Ações',
      align: 'end',
      render: (c) => (
        <Button variant="ghost" size="sm" icon={<Pencil size={16} />} onPress={() => setEditing(c.group.id)} aria-label={`Editar ficha da turma ${c.group.name}`}>
          <span className={s.actionLabel}>Editar ficha</span>
        </Button>
      ),
    },
  ];

  if (q.isError) return <QueryError error={q.error} onRetry={() => void q.refetch()} />;
  return (
    <section className={s.panel} aria-labelledby="turmas-titulo">
      <div className={s.toolbar}>
        <h2 id="turmas-titulo" className={s.count}>
          {q.isPending ? 'Carregando turmas' : `${q.data.length} turmas no ano letivo`}
        </h2>
        <Button icon={<Plus size={18} />} onPress={() => setEditing('nova')}>
          Nova turma
        </Button>
      </div>
      {q.isPending ? (
        <LoadingRegion label="Carregando turmas">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} height={52} />
          ))}
        </LoadingRegion>
      ) : q.data.length === 0 ? (
        <EmptyState title="Nenhuma turma cadastrada" description="Crie a primeira turma do ano letivo." />
      ) : (
        <DataTable caption="Turmas do ano letivo" columns={columns} rows={q.data} rowKey={(c) => c.group.id} />
      )}
      {editing && <ClassRecordModal classId={editing === 'nova' ? null : editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

const emptyClass: ClassRecordInput = { id: null, rowVersion: 0, name: '', stageId: '', shift: 'Manhã', illustration: 'book', teacherIds: [], coordinatorIds: [] };

function ClassRecordModal({ classId, onClose }: { classId: string | null; onClose: () => void }) {
  const record = useQuery({ queryKey: [...qk.classes, 'ficha', classId], queryFn: () => api.getClassRecord(classId!), enabled: classId !== null });
  if (!classId || record.data) return <ClassForm initial={record.data ?? emptyClass} studentCount={record.data?.studentCount ?? 0} onClose={onClose} />;
  return (
    <Modal isOpen onOpenChange={(o) => !o && onClose()} title="Ficha da turma" size="lg">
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

function ClassForm({ initial, studentCount, onClose }: { initial: ClassRecordInput | ClassRecord; studentCount: number; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { data: ctx } = useSchoolContext();
  const staff = useQuery({ queryKey: qk.staff, queryFn: api.listStaff });
  const [form, setForm] = useState<ClassRecordInput>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: api.saveClassRecord,
    onSuccess: (r) => {
      // Professores aparecem em muitas telas (turmas, painel, chamada): recarrega tudo.
      void qc.invalidateQueries();
      toast.show({ tone: 'success', title: initial.id ? 'Turma salva' : 'Turma criada', description: r.name });
      onClose();
    },
    onError: (e) => setErrors({ form: e.message }),
  });
  const submit = () => {
    const parsed = classRecordInputSchema.safeParse(form);
    if (!parsed.success) return setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
    setErrors({});
    save.mutate(parsed.data);
  };
  const set = <K extends keyof ClassRecordInput>(k: K, v: ClassRecordInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const toggle = (k: 'teacherIds' | 'coordinatorIds', id: string, on: boolean) => set(k, on ? [...form[k], id] : form[k].filter((x) => x !== id));
  const people = (f: 'professor' | 'coordenador') => (staff.data ?? []).filter((m) => m.function === f && m.status !== 'convite_revogado');
  const stageLocked = initial.id !== null && studentCount > 0;

  return (
    <Modal
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={initial.id ? 'Ficha da turma' : 'Nova turma'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            Cancelar
          </Button>
          <Button onPress={submit} isPending={save.isPending}>
            Salvar turma
          </Button>
        </>
      }
    >
      <div className={s.staffGrid}>
        <TextField label="Nome da turma" isRequired value={form.name} onChange={(v) => set('name', v)} error={errors.name} maxLength={80} autoComplete="off" />
        <Select
          label="Etapa"
          isRequired
          className={s.span2}
          isDisabled={stageLocked}
          description={stageLocked ? 'Não muda depois que a turma tem alunos' : undefined}
          options={(ctx?.stages ?? []).map((st) => ({ id: st.id, label: st.name }))}
          value={form.stageId || null}
          onChange={(v) => set('stageId', v)}
          error={errors.stageId}
        />
        <Select label="Turno" isRequired options={shiftOptions.map((id) => ({ id, label: id }))} value={form.shift} onChange={(v) => set('shift', v)} error={errors.shift} />
      </div>

      <AriaRadioGroup value={form.illustration} onChange={(v) => set('illustration', v as ClassRecordInput['illustration'])} orientation="horizontal" className={s.drawings}>
        <Label className={s.pickLabel}>Desenho da turma</Label>
        <div className={s.drawingRow}>
          {illustrationOptions.map((id) => (
            <Radio key={id} value={id} aria-label={drawingNames[id]} className={s.drawing}>
              <Illustration name={id} size={44} />
            </Radio>
          ))}
        </div>
      </AriaRadioGroup>

      {(['professor', 'coordenador'] as const).map((f) => {
        const k = f === 'professor' ? 'teacherIds' : 'coordinatorIds';
        const list = people(f);
        return (
          <fieldset key={f} className={s.classPick}>
            <legend>{f === 'professor' ? 'Professores' : 'Coordenação'}</legend>
            {list.length === 0 ? (
              <p className={s.note}>Nenhuma ficha de {f === 'professor' ? 'professor(a)' : 'coordenação'} na equipe. Cadastre na aba Equipe.</p>
            ) : (
              <div className={s.classGrid}>
                {list.map((m) => (
                  <Checkbox key={m.id} isSelected={form[k].includes(m.id)} onChange={(on) => toggle(k, m.id, on)}>
                    {m.name}
                  </Checkbox>
                ))}
              </div>
            )}
          </fieldset>
        );
      })}

      {errors.form && (
        <p className={s.formError} role="alert">
          {errors.form}
        </p>
      )}
      {initial.id && <p className={s.note}>{studentCount === 1 ? '1 aluno matriculado' : `${studentCount} alunos matriculados`}. Os alunos entram pela ficha de cada um.</p>}
    </Modal>
  );
}
