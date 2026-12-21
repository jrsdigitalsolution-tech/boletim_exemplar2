import type { ReactNode } from 'react';
import {
  Button as AriaButton,
  Checkbox as AriaCheckbox,
  FieldError,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  NumberField as AriaNumberField,
  Popover,
  Radio,
  RadioGroup as AriaRadioGroup,
  SearchField as AriaSearchField,
  Select as AriaSelect,
  SelectValue,
  Switch as AriaSwitch,
  Text,
  TextArea as AriaTextArea,
  TextField as AriaTextField,
  type Key,
} from 'react-aria-components';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { cx } from './cx';
import s from './fields.module.css';

interface FieldBase {
  label: string;
  description?: string;
  /** Mensagem de erro vinda da validação (ex.: React Hook Form + Zod). */
  error?: string;
  hideLabel?: boolean;
  className?: string;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  isRequired?: boolean;
}

function fieldChrome({ label, description, error, hideLabel }: Pick<FieldBase, 'label' | 'description' | 'error' | 'hideLabel'>) {
  return {
    label: <Label className={cx(s.label, hideLabel && 'sr-only')}>{label}</Label>,
    help: (
      <>
        {description && !error && (
          <Text slot="description" className={s.description}>
            {description}
          </Text>
        )}
        <FieldError className={s.error}>{error}</FieldError>
      </>
    ),
  };
}

export interface TextFieldProps extends FieldBase {
  value?: string;
  onChange?: (v: string) => void;
  onBlur?: () => void;
  name?: string;
  type?: 'text' | 'email' | 'password' | 'tel' | 'date' | 'time';
  inputMode?: 'numeric' | 'decimal' | 'tel' | 'email';
  maxLength?: number;
  placeholder?: string;
  autoComplete?: string;
}

export function TextField({ className, error, placeholder, ...p }: TextFieldProps) {
  const c = fieldChrome({ ...p, error });
  return (
    <AriaTextField {...p} isInvalid={!!error} className={cx(s.field, className)}>
      {c.label}
      <Input className={s.input} placeholder={placeholder} />
      {c.help}
    </AriaTextField>
  );
}

export interface TextAreaProps extends FieldBase {
  value?: string;
  onChange?: (v: string) => void;
  onBlur?: () => void;
  name?: string;
  maxLength?: number;
  rows?: number;
  placeholder?: string;
}

export function TextArea({ className, error, maxLength, rows = 4, value = '', placeholder, ...p }: TextAreaProps) {
  const c = fieldChrome({ ...p, error });
  const near = maxLength !== undefined && value.length > maxLength * 0.9;
  return (
    <AriaTextField {...p} value={value} isInvalid={!!error} className={cx(s.field, className)}>
      {c.label}
      <AriaTextArea className={cx(s.input, s.textarea)} rows={rows} placeholder={placeholder} />
      <div className={s.row}>
        <div>{c.help}</div>
        {maxLength !== undefined && (
          <span className={cx(s.counter, near && s.counterNear)} aria-live={near ? 'polite' : 'off'}>
            {value.length}/{maxLength}
          </span>
        )}
      </div>
    </AriaTextField>
  );
}

export interface NumberFieldProps extends FieldBase {
  value?: number;
  onChange?: (v: number) => void;
  onBlur?: () => void;
  minValue?: number;
  maxValue?: number;
  step?: number;
  maximumFractionDigits?: number;
}

/** Campo numérico com formatação pt-BR (vírgula decimal). `NaN` representa campo vazio. */
export function NumberField({ className, error, maximumFractionDigits = 2, ...p }: NumberFieldProps) {
  const c = fieldChrome({ ...p, error });
  return (
    <AriaNumberField
      {...p}
      isInvalid={!!error}
      formatOptions={{ maximumFractionDigits, useGrouping: false }}
      className={cx(s.field, className)}
    >
      {c.label}
      <Input className={cx(s.input, s.number)} />
      {c.help}
    </AriaNumberField>
  );
}

export function SearchField({
  label,
  value,
  onChange,
  placeholder,
  className,
}: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <AriaSearchField value={value} onChange={onChange} className={cx(s.field, s.search, className)} aria-label={label}>
      <Search aria-hidden size={18} className={s.searchIcon} />
      <Input className={cx(s.input, s.searchInput)} placeholder={placeholder} />
      <AriaButton className={s.clear} aria-label="Limpar busca">
        <X size={16} aria-hidden />
      </AriaButton>
    </AriaSearchField>
  );
}

export interface SelectOption<K extends string = string> {
  id: K;
  label: string;
}

export interface SelectProps<K extends string> extends FieldBase {
  options: readonly SelectOption<K>[];
  value: K | null;
  onChange: (v: K) => void;
  placeholder?: string;
}

export function Select<K extends string>({ options, value, onChange, className, error, placeholder = 'Selecione', ...p }: SelectProps<K>) {
  const c = fieldChrome({ ...p, error });
  return (
    <AriaSelect
      {...p}
      value={value}
      onChange={(k: Key | null) => k !== null && onChange(String(k) as K)}
      isInvalid={!!error}
      placeholder={placeholder}
      className={cx(s.field, className)}
    >
      {c.label}
      <AriaButton className={cx(s.input, s.selectButton)}>
        <SelectValue className={s.selectValue} />
        <ChevronDown aria-hidden size={18} />
      </AriaButton>
      {c.help}
      <Popover className={s.popover} offset={6}>
        <ListBox className={s.listbox} items={options}>
          {(o) => (
            <ListBoxItem id={o.id} textValue={o.label} className={s.option}>
              {({ isSelected }) => (
                <>
                  <span>{o.label}</span>
                  {isSelected && <Check aria-hidden size={16} />}
                </>
              )}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
}

export interface RadioOption {
  id: string;
  label: string;
  description?: string;
}

export function RadioGroup({
  label,
  options,
  value,
  onChange,
  error,
  isDisabled,
  orientation = 'horizontal',
  className,
}: {
  label: string;
  options: readonly RadioOption[];
  value: string | null;
  onChange: (v: string) => void;
  error?: string;
  isDisabled?: boolean;
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}) {
  return (
    <AriaRadioGroup
      value={value}
      onChange={onChange}
      isInvalid={!!error}
      isDisabled={isDisabled}
      orientation={orientation}
      className={cx(s.field, className)}
    >
      <Label className={s.label}>{label}</Label>
      <div className={cx(s.radios, orientation === 'vertical' && s.radiosVertical)}>
        {options.map((o) => (
          <Radio key={o.id} value={o.id} className={s.radio}>
            <span className={s.radioDot} aria-hidden />
            <span>
              <span className={s.radioLabel}>{o.label}</span>
              {o.description && <span className={s.radioDesc}>{o.description}</span>}
            </span>
          </Radio>
        ))}
      </div>
      <FieldError className={s.error}>{error}</FieldError>
    </AriaRadioGroup>
  );
}

export function Switch({ children, isSelected, onChange }: { children: ReactNode; isSelected: boolean; onChange: (v: boolean) => void }) {
  return (
    <AriaSwitch isSelected={isSelected} onChange={onChange} className={s.switch}>
      <span className={s.track} aria-hidden>
        <span className={s.thumb} />
      </span>
      {children}
    </AriaSwitch>
  );
}

export function Checkbox({ children, isSelected, onChange }: { children: ReactNode; isSelected: boolean; onChange: (v: boolean) => void }) {
  return (
    <AriaCheckbox isSelected={isSelected} onChange={onChange} className={s.checkbox}>
      <span className={s.box} aria-hidden>
        <Check size={14} />
      </span>
      {children}
    </AriaCheckbox>
  );
}
