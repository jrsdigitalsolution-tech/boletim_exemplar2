import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { agendaEventInputSchema, agendaKindLabels, schoolOnlyKinds, type AgendaEvent, type AgendaEventInput, type AgendaKind } from '@semear/contracts';
import { Button, Modal, RadioGroup, Select, Switch, TextArea, TextField, useToast } from '@semear/ui';
import { api } from '../../lib/api';
import s from './Agenda.module.css';

const kindsFor = (scope: AgendaEventInput['scope']) =>
  (Object.keys(agendaKindLabels) as AgendaKind[]).filter((k) => scope === 'escola' || !schoolOnlyKinds.includes(k)).map((id) => ({ id, label: agendaKindLabels[id] }));

export function EventModal({ event, date, canPublish, onClose }: { event: AgendaEvent | null; date: string; canPublish: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState<AgendaEventInput>(
    event ?? { id: null, scope: 'pessoal', kind: 'compromisso', title: '', date, allDay: false, start: '08:00', end: '', notes: '' },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof AgendaEventInput>(k: K, v: AgendaEventInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const done = (title: string, description: string) => {
    void qc.invalidateQueries({ queryKey: ['agenda'] });
    toast.show({ tone: 'success', title, description });
    onClose();
  };
  const save = useMutation({
    mutationFn: api.saveAgendaEvent,
    onSuccess: (r) => done(event ? 'Compromisso salvo' : 'Compromisso criado', r.title),
    onError: (e) => setErrors({ form: e.message }),
  });
  const remove = useMutation({
    mutationFn: () => api.deleteAgendaEvent(event!.id),
    onSuccess: () => done('Compromisso apagado', event!.title),
    onError: (e) => setErrors({ form: e.message }),
  });
  const submit = () => {
    const parsed = agendaEventInputSchema.safeParse(form);
    if (!parsed.success) return setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
    setErrors({});
    save.mutate(parsed.data);
  };
  const setScope = (scope: AgendaEventInput['scope']) => setForm((f) => ({ ...f, scope, kind: scope === 'pessoal' && schoolOnlyKinds.includes(f.kind) ? 'compromisso' : f.kind }));
  const busy = save.isPending || remove.isPending;

  return (
    <Modal
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={event ? 'Editar compromisso' : 'Novo compromisso'}
      size="lg"
      footer={
        <>
          {event && (
            <Button variant="ghost" icon={<Trash2 size={18} />} onPress={() => remove.mutate()} isDisabled={busy} className={s.deleteButton}>
              Apagar
            </Button>
          )}
          <Button variant="secondary" onPress={onClose}>
            Cancelar
          </Button>
          <Button onPress={submit} isPending={save.isPending} isDisabled={busy}>
            Salvar
          </Button>
        </>
      }
    >
      {canPublish && !event && (
        <RadioGroup
          label="Onde aparece"
          value={form.scope}
          onChange={(v) => setScope(v as AgendaEventInput['scope'])}
          options={[
            { id: 'pessoal', label: 'Só na minha agenda' },
            { id: 'escola', label: 'Calendário da escola', description: 'Toda a equipe vê' },
          ]}
        />
      )}
      <div className={s.formGrid}>
        <TextField label="Título" isRequired value={form.title} onChange={(v) => set('title', v)} error={errors.title} maxLength={120} autoComplete="off" className={s.span3} />
        <Select label="Tipo" isRequired options={kindsFor(form.scope)} value={form.kind} onChange={(v) => set('kind', v)} error={errors.kind} />
        <TextField label="Data" type="date" isRequired value={form.date} onChange={(v) => set('date', v)} error={errors.date} />
        <div className={s.allDay}>
          <Switch isSelected={form.allDay} onChange={(v) => set('allDay', v)}>
            Dia todo
          </Switch>
        </div>
        {!form.allDay && (
          <>
            <TextField label="Início" type="time" isRequired value={form.start} onChange={(v) => set('start', v)} error={errors.start} />
            <TextField label="Fim" type="time" value={form.end} onChange={(v) => set('end', v)} error={errors.end} />
          </>
        )}
      </div>
      <TextArea
        label="Observações"
        value={form.notes}
        onChange={(v) => set('notes', v)}
        error={errors.notes}
        maxLength={500}
        rows={3}
        description="Não registre dados de saúde nem informações sensíveis de alunos."
      />
      {errors.form && (
        <p className={s.formError} role="alert">
          {errors.form}
        </p>
      )}
    </Modal>
  );
}
