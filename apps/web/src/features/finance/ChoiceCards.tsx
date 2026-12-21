import type { LucideIcon } from 'lucide-react';
import { Label, Radio, RadioGroup } from 'react-aria-components';
import { cx } from '@semear/ui';
import s from './Finance.module.css';

export interface Choice<T extends string> {
  id: T;
  label: string;
  hint: string;
  Icon: LucideIcon;
  danger?: boolean;
}

/** Escolha em cartões (rótulo, explicação e ícone); a cor só aparece no escolhido. */
export function ChoiceCards<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: readonly Choice<T>[] }) {
  return (
    <RadioGroup value={value} onChange={(v) => onChange(v as T)} orientation="horizontal" className={s.choiceGroup} style={{ '--cols': options.length } as React.CSSProperties}>
      <Label className={s.choiceLegend}>{label}</Label>
      {options.map(({ id, label: name, hint, Icon, danger }) => (
        <Radio key={id} value={id} className={cx(s.choiceCard, danger && s.choiceDanger)}>
          <span className={s.choiceIcon} aria-hidden>
            <Icon size={20} />
          </span>
          <span>
            <span className={s.choiceLabel}>{name}</span>
            <span className={s.choiceHint}>{hint}</span>
          </span>
        </Radio>
      ))}
    </RadioGroup>
  );
}
