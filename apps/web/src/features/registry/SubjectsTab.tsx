import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Pencil, Plus } from 'lucide-react';
import { subjectInputSchema, subjectStageKinds, type SubjectInput } from '@semear/contracts';
import { Button, Checkbox, DataTable, EmptyState, LoadingRegion, Modal, Skeleton, StatusPill, TextField, useToast, type Column } from '@semear/ui';
import { api, qk, type SubjectRecord } from '../../lib/api';
import { QueryError } from '../../components/Page';
import s from './Registry.module.css';

const stageNames: Record<SubjectInput['stageKinds'][number], string> = {
  FUNDAMENTAL_INICIAIS: 'Anos Iniciais',
  FUNDAMENTAL_FINAIS: 'Anos Finais',
};

/** Matérias do Ensino Fundamental. A Educação Infantil usa campos de experiência, sem matérias. */
export function SubjectsTab() {
  const q = useQuery({ queryKey: qk.subjects, queryFn: api.listSubjects });
  const [editing, setEditing] = useState<SubjectRecord | 'nova' | null>(null);

  const columns: Column<SubjectRecord>[] = [
    {
      key: 'nome',
      header: 'Matéria',
      render: (m) => (
        <span className={s.who}>
          <span className={s.subjectIcon} aria-hidden>
            <BookOpen size={18} />
          </span>
          <span className={s.whoName}>{m.name}</span>
        </span>
      ),
    },
    { key: 'etapas', header: 'Etapas', render: (m) => (m.stageKinds.length === 2 ? 'Anos Iniciais e Finais' : stageNames[m.stageKinds[0]!]) },
    { key: 'notas', header: 'Boletins', render: (m) => <StatusPill tone={m.inUse ? 'success' : 'neutral'}>{m.inUse ? 'Com notas' : 'Sem notas'}</StatusPill> },
    {
      key: 'acoes',
      header: 'Ações',
      align: 'end',
      render: (m) => (
        <Button variant="ghost" size="sm" icon={<Pencil size={16} />} onPress={() => setEditing(m)} aria-label={`Editar ficha da matéria ${m.name}`}>
          <span className={s.actionLabel}>Editar ficha</span>
        </Button>
      ),
    },
  ];

  if (q.isError) return <QueryError error={q.error} onRetry={() => void q.refetch()} />;
  return (
    <section className={s.panel} aria-labelledby="materias-titulo">
      <div className={s.toolbar}>
        <h2 id="materias-titulo" className={s.count}>
          {q.isPending ? 'Carregando matérias' : `${q.data.length} matérias do Ensino Fundamental`}
        </h2>
        <Button icon={<Plus size={18} />} onPress={() => setEditing('nova')}>
          Nova matéria
        </Button>
      </div>
      {q.isPending ? (
        <LoadingRegion label="Carregando matérias">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} height={52} />
          ))}
        </LoadingRegion>
      ) : q.data.length === 0 ? (
        <EmptyState title="Nenhuma matéria cadastrada" description="Crie a primeira matéria do Ensino Fundamental." />
      ) : (
        <DataTable caption="Matérias do Ensino Fundamental" columns={columns} rows={q.data} rowKey={(m) => m.id} />
      )}
      {editing && <SubjectModal initial={editing === 'nova' ? null : editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

function SubjectModal({ initial, onClose }: { initial: SubjectRecord | null; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState<SubjectInput>(initial ?? { id: null, rowVersion: 0, name: '', stageKinds: [] });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: api.saveSubject,
    onSuccess: (r) => {
      // Matérias aparecem no editor, no perfil e no portal: recarrega tudo.
      void qc.invalidateQueries();
      toast.show({ tone: 'success', title: initial ? 'Matéria salva' : 'Matéria criada', description: r.name });
      onClose();
    },
    onError: (e) => setErrors({ form: e.message }),
  });
  const submit = () => {
    const parsed = subjectInputSchema.safeParse(form);
    if (!parsed.success) return setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
    setErrors({});
    save.mutate(parsed.data);
  };
  const toggle = (k: SubjectInput['stageKinds'][number], on: boolean) => setForm((f) => ({ ...f, stageKinds: on ? [...f.stageKinds, k] : f.stageKinds.filter((x) => x !== k) }));

  return (
    <Modal
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={initial ? 'Ficha da matéria' : 'Nova matéria'}
      size="md"
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            Cancelar
          </Button>
          <Button onPress={submit} isPending={save.isPending}>
            Salvar matéria
          </Button>
        </>
      }
    >
      <TextField label="Nome da matéria" isRequired value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} error={errors.name} maxLength={80} autoComplete="off" />
      <fieldset className={s.classPick}>
        <legend>Ensino Fundamental: etapas com esta matéria</legend>
        <div className={s.classGrid}>
          {subjectStageKinds.map((k) => (
            <Checkbox key={k} isSelected={form.stageKinds.includes(k)} onChange={(on) => toggle(k, on)}>
              {stageNames[k]} ({k === 'FUNDAMENTAL_INICIAIS' ? '1º ao 5º ano' : '6º ao 9º ano'})
            </Checkbox>
          ))}
        </div>
        {errors.stageKinds && (
          <p className={s.fieldError} role="alert">
            {errors.stageKinds}
          </p>
        )}
      </fieldset>
      {errors.form && (
        <p className={s.formError} role="alert">
          {errors.form}
        </p>
      )}
      <p className={s.note}>
        {initial?.inUse
          ? 'Já há notas lançadas: a etapa com notas não pode sair da matéria.'
          : 'A matéria entra nos boletins ainda em edição do trimestre atual. A Educação Infantil usa campos de experiência.'}
      </p>
    </Modal>
  );
}
