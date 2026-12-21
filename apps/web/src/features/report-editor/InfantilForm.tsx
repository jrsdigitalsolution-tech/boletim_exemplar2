import { useState } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { Info } from 'lucide-react';
import { OBSERVATION_MAX, OPINION_MAX, type InfantilDraft } from '@semear/contracts';
import { IconButton, Modal, RadioGroup, TextArea } from '@semear/ui';
import type { AttendanceTotals, SchoolContext } from '../../lib/api';
import { useIsMobile } from '../../lib/hooks';
import { MobileHint } from '../../components/MobileHint';
import { RollAttendance } from './AttendanceSuggestion';
import s from './Editor.module.css';

const INFANTIL_HINT =
  'Registre observações sobre o desenvolvimento individual. Os indicadores são descritivos e não geram nota, aprovação, reprovação ou comparação entre crianças.';

/** Celular: descrição do campo de experiências sob demanda (ícone ⓘ). */
function FieldInfo({ title, text }: { title: string; text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton label={`Sobre: ${title}`} size="sm" icon={<Info size={18} />} onPress={() => setOpen(true)} className={s.fieldInfo} />
      <Modal isOpen={open} onOpenChange={setOpen} title={title} size="sm">
        <p>{text}</p>
      </Modal>
    </>
  );
}

/** Educação infantil: acompanhamento qualitativo por campos de experiências. Não há campo de nota. */
export function InfantilForm({ ctx, readOnly, attendance }: { ctx: SchoolContext; readOnly: boolean; attendance: AttendanceTotals | null }) {
  const { control } = useFormContext<InfantilDraft>();
  const isMobile = useIsMobile();
  return (
    <div className={s.formStack}>
      <MobileHint title="Como registrar na Educação Infantil" tone="accent" desktop={<p className={s.hint}>{INFANTIL_HINT}</p>}>
        <p>{INFANTIL_HINT}</p>
      </MobileHint>
      {ctx.experienceFields.map((f) => (
        <section key={f.id} className={s.fieldCard} aria-labelledby={`campo-${f.id}`}>
          <header>
            <span className={s.fieldCode}>{f.code}</span>
            <div className={s.fieldTitle}>
              <h3 id={`campo-${f.id}`}>{f.name}</h3>
              {isMobile ? null : <p>{f.description}</p>}
            </div>
            {isMobile && <FieldInfo title={f.name} text={f.description} />}
          </header>
          <Controller
            control={control}
            name={`fields.${f.id}.indicatorId`}
            render={({ field }) => (
              <RadioGroup
                label={isMobile ? 'Evolução no campo' : 'Como a criança tem se desenvolvido neste campo'}
                options={ctx.indicators.map((i) => ({ id: i.id, label: i.label, description: i.description }))}
                value={field.value}
                onChange={field.onChange}
                isDisabled={readOnly}
                className={s.levels}
              />
            )}
          />
          <Controller
            control={control}
            name={`fields.${f.id}.observation`}
            render={({ field, fieldState }) => (
              <TextArea label="Observações e registros" value={field.value} onChange={field.onChange} onBlur={field.onBlur} maxLength={OBSERVATION_MAX} error={fieldState.error?.message} isReadOnly={readOnly} rows={3} />
            )}
          />
        </section>
      ))}
      <RollAttendance ctx={ctx} totals={attendance} />
      <Controller
        control={control}
        name="generalOpinion"
        render={({ field, fieldState }) => (
          <TextArea
            label="Parecer descritivo"
            description="Texto apresentado às famílias. Evite informações de saúde ou dados sensíveis."
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            maxLength={OPINION_MAX}
            error={fieldState.error?.message}
            isReadOnly={readOnly}
            rows={5}
          />
        )}
      />
    </div>
  );
}
