import { useMemo, useState } from 'react';
import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { CheckCircle2, Circle } from 'lucide-react';
import { assessmentStatusLabels, OPINION_MAX, type AssessmentEntry, type FundamentalDraft } from '@semear/contracts';
import { NumberField, Select, Tabs, TextArea } from '@semear/ui';
import type { AttendanceTotals, SchoolContext } from '../../lib/api';
import { formatDecimal } from '../../lib/format';
import { safePeriodResult } from '../../lib/grading';
import { RollAttendance } from './AttendanceSuggestion';
import s from './Editor.module.css';

const statusOptions = (Object.keys(assessmentStatusLabels) as AssessmentEntry['status'][]).map((id) => ({ id, label: assessmentStatusLabels[id] }));

export function FundamentalForm({ ctx, readOnly, attendance }: { ctx: SchoolContext; readOnly: boolean; attendance: AttendanceTotals | null }) {
  const { control } = useFormContext<FundamentalDraft>();
  const components = useWatch({ control, name: 'components' });
  const available = ctx.components.filter((c) => components[c.id]);
  const [tab, setTab] = useState(available[0]?.id ?? '');

  return (
    <div className={s.formStack}>
      <Tabs
        label="Componentes curriculares"
        selectedKey={tab}
        onSelectionChange={setTab}
        items={available.map((c) => {
          const done = components[c.id]!.assessments.every((a) => a.kind === 'RECOVERY' || a.status !== 'PENDING');
          return {
            id: c.id,
            label: c.name,
            icon: done ? <CheckCircle2 aria-label="completo" size={16} className={s.done} /> : <Circle aria-label="com pendências" size={16} className={s.todo} />,
            content: <ComponentPanel componentId={c.id} ctx={ctx} readOnly={readOnly} />,
          };
        })}
      />
      <RollAttendance ctx={ctx} totals={attendance} />
      <Controller
        control={control}
        name="generalOpinion"
        render={({ field, fieldState }) => (
          <TextArea
            label="Parecer pedagógico geral"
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

function ComponentPanel({ componentId, ctx, readOnly }: { componentId: string; ctx: SchoolContext; readOnly: boolean }) {
  const { control, setValue } = useFormContext<FundamentalDraft>();
  const comp = useWatch({ control, name: `components.${componentId}` });
  const result = useMemo(() => safePeriodResult(ctx.rule, comp.assessments), [ctx.rule, comp.assessments]);

  return (
    <div className={s.panel}>
      <div className={s.assessments} role="group" aria-label="Avaliações do período">
        {comp.assessments.map((a, i) => (
          <div key={a.id} className={s.assessmentRow}>
            <div className={s.assessmentName}>
              <strong>{a.label}</strong>
              <span>{a.kind === 'RECOVERY' ? 'Recuperação (opcional)' : ctx.rule.periodFormula === 'SUM' ? `Vale ${formatDecimal(a.weight)} ${a.weight === '1' ? 'ponto' : 'pontos'}` : `Peso ${a.weight}`}</span>
            </div>
            <Controller
              control={control}
              name={`components.${componentId}.assessments.${i}.status`}
              render={({ field }) => (
                <Select
                  label={`Situação — ${a.label}`}
                  hideLabel
                  options={statusOptions}
                  value={field.value}
                  isDisabled={readOnly}
                  onChange={(v) => {
                    field.onChange(v);
                    if (v !== 'GRADED') setValue(`components.${componentId}.assessments.${i}.value`, '', { shouldValidate: true, shouldDirty: true });
                  }}
                  className={s.statusSelect}
                />
              )}
            />
            <Controller
              control={control}
              name={`components.${componentId}.assessments.${i}.value`}
              render={({ field, fieldState }) => (
                <NumberField
                  label={`Nota — ${a.label}`}
                  hideLabel
                  // Sem min/max no campo: valores fora da escala são sinalizados, nunca ajustados silenciosamente.
                  value={field.value === '' ? Number.NaN : Number(field.value.replace(',', '.'))}
                  onChange={(n) => field.onChange(Number.isNaN(n) ? '' : String(n))}
                  onBlur={field.onBlur}
                  maximumFractionDigits={ctx.rule.decimals + 1}
                  isDisabled={readOnly || comp.assessments[i]!.status !== 'GRADED'}
                  error={fieldState.error?.message}
                />
              )}
            />
          </div>
        ))}
      </div>

      <div className={s.resultBar} aria-live="polite">
        <span>Resultado do período (prévia)</span>
        <strong>
          {result.status === 'COMPLETE'
            ? formatDecimal(result.value)
            : result.status === 'EXEMPT'
              ? 'Dispensado'
              : result.status === 'INVALID'
                ? 'Revise os valores'
                : `${result.pendingCount || ''} pendente${result.pendingCount === 1 ? '' : 's'}`.trim()}
        </strong>
        {result.status === 'COMPLETE' && result.recoveryApplied && <span className={s.badge}>Recuperação aplicada</span>}
        <small>{ctx.rule.label}. O cálculo oficial é refeito e validado no servidor na publicação.</small>
      </div>

      <Controller
        control={control}
        name={`components.${componentId}.opinion`}
        render={({ field, fieldState }) => (
          <TextArea label="Observações do componente (opcional)" value={field.value} onChange={field.onChange} onBlur={field.onBlur} maxLength={OPINION_MAX} error={fieldState.error?.message} isReadOnly={readOnly} rows={3} />
        )}
      />
    </div>
  );
}
