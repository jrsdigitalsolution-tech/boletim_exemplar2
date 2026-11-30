import type { ReactElement, ReactNode } from 'react';
import {
  Dialog,
  Heading,
  Modal as AriaModal,
  ModalOverlay,
  OverlayArrow,
  Tooltip as AriaTooltip,
  TooltipTrigger,
} from 'react-aria-components';
import { X } from 'lucide-react';
import { IconButton } from './button';
import { cx } from './cx';
import s from './overlays.module.css';

export interface ModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  /** Impede fechar clicando fora (ex.: diálogos de conflito). */
  isDismissable?: boolean;
  role?: 'dialog' | 'alertdialog';
}

export function Modal({ isOpen, onOpenChange, title, description, children, footer, size = 'md', isDismissable = true, role = 'dialog' }: ModalProps) {
  return (
    <ModalOverlay isOpen={isOpen} onOpenChange={onOpenChange} isDismissable={isDismissable} isKeyboardDismissDisabled={!isDismissable} className={s.overlay}>
      <AriaModal className={cx(s.modal, s[size])}>
        <Dialog role={role} className={s.dialog}>
          {({ close }) => (
            <>
              <header className={s.header}>
                <div>
                  <Heading slot="title" className={s.title}>
                    {title}
                  </Heading>
                  {description && <div className={s.description}>{description}</div>}
                </div>
                {isDismissable && <IconButton label="Fechar" icon={<X size={20} />} onPress={close} />}
              </header>
              {/* Região rolável alcançável por teclado (WCAG 2.1.1). */}
              <div className={s.body} tabIndex={0}>
                {children}
              </div>
              {footer && <footer className={s.footer}>{footer}</footer>}
            </>
          )}
        </Dialog>
      </AriaModal>
    </ModalOverlay>
  );
}

export function Drawer({
  isOpen,
  onOpenChange,
  title,
  children,
  side = 'right',
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  side?: 'right' | 'bottom';
}) {
  return (
    <ModalOverlay isOpen={isOpen} onOpenChange={onOpenChange} isDismissable className={s.overlay}>
      <AriaModal className={cx(s.drawer, s[side])}>
        <Dialog className={s.dialog}>
          {({ close }) => (
            <>
              <header className={s.header}>
                <Heading slot="title" className={s.title}>
                  {title}
                </Heading>
                <IconButton label="Fechar" icon={<X size={20} />} onPress={close} />
              </header>
              <div className={cx(s.body, s.drawerBody)} tabIndex={0}>
                {children}
              </div>
            </>
          )}
        </Dialog>
      </AriaModal>
    </ModalOverlay>
  );
}

export function Tooltip({ content, children }: { content: ReactNode; children: ReactElement }) {
  return (
    <TooltipTrigger delay={400} closeDelay={100}>
      {children}
      <AriaTooltip className={s.tooltip} offset={8}>
        <OverlayArrow className={s.arrow}>
          <svg width={10} height={6} viewBox="0 0 10 6" aria-hidden>
            <path d="M0 0 L5 6 L10 0" />
          </svg>
        </OverlayArrow>
        {content}
      </AriaTooltip>
    </TooltipTrigger>
  );
}
