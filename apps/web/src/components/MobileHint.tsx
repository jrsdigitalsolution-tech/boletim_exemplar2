import { useState, type ReactNode } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { ChevronRight, Info } from 'lucide-react';
import { Modal, cx } from '@semear/ui';
import { useIsMobile } from '../lib/hooks';
import s from './MobileHint.module.css';

/**
 * Texto de apoio adaptativo: no desktop exibe `desktop` como está; no celular vira uma linha
 * compacta (ícone + título) que abre o texto completo em painel inferior. Nada obrigatório some.
 */
export function MobileHint({
  title,
  children,
  desktop,
  icon,
  tone = 'neutral',
}: {
  title: string;
  children: ReactNode;
  desktop: ReactNode;
  icon?: ReactNode;
  tone?: 'neutral' | 'accent';
}) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  if (!isMobile) return <>{desktop}</>;
  return (
    <>
      <AriaButton className={cx(s.hint, s[tone])} aria-haspopup="dialog" onPress={() => setOpen(true)}>
        <span className={s.icon}>{icon ?? <Info aria-hidden size={16} />}</span>
        <span className={s.title}>{title}</span>
        <ChevronRight aria-hidden size={16} className={s.chevron} />
      </AriaButton>
      <Modal isOpen={open} onOpenChange={setOpen} title={title} size="sm">
        <div className={s.body}>{children}</div>
      </Modal>
    </>
  );
}
