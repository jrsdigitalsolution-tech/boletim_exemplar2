import { useState, type ReactNode } from 'react';
import { Button as AriaButton, ListBox, ListBoxItem, type Selection } from 'react-aria-components';
import { Check, ChevronDown } from 'lucide-react';
import { Modal } from './overlays';
import { cx } from './cx';
import type { SelectOption } from './fields';
import s from './mobile.module.css';

/**
 * Filtro em chip (padrão de app): mostra o valor atual e abre as opções em painel inferior.
 * Nome acessível = "Rótulo: valor" (contém o texto visível, WCAG 2.5.3).
 */
export function ChipSelect<K extends string>({
  label,
  options,
  value,
  onChange,
  icon,
  active,
}: {
  label: string;
  options: readonly SelectOption<K>[];
  value: K | null;
  onChange: (v: K) => void;
  icon?: ReactNode;
  /** Destaca o chip quando o filtro difere do padrão. */
  active?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.id === value)?.label ?? 'Selecione';
  return (
    <>
      <AriaButton className={cx(s.chip, active && s.chipActive)} aria-label={`${label}: ${current}`} aria-haspopup="dialog" onPress={() => setOpen(true)}>
        {icon}
        <span className={s.chipText}>{current}</span>
        <ChevronDown aria-hidden size={16} />
      </AriaButton>
      <Modal isOpen={open} onOpenChange={setOpen} title={label} size="sm">
        <ListBox
          aria-label={label}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={value ? [value] : []}
          onSelectionChange={(keys: Selection) => {
            const k = keys === 'all' ? undefined : [...keys][0];
            if (k !== undefined) onChange(String(k) as K);
            setOpen(false);
          }}
          className={s.sheetList}
          items={options}
        >
          {(o) => (
            <ListBoxItem id={o.id} textValue={o.label} className={s.sheetOption}>
              {({ isSelected }) => (
                <>
                  <span>{o.label}</span>
                  {isSelected && <Check aria-hidden size={18} />}
                </>
              )}
            </ListBoxItem>
          )}
        </ListBox>
      </Modal>
    </>
  );
}
