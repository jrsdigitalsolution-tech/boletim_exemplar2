import { forwardRef, type ReactNode } from 'react';
import { Button as AriaButton, type ButtonProps as AriaButtonProps } from 'react-aria-components';
import { Loader2 } from 'lucide-react';
import { cx } from './cx';
import s from './button.module.css';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

/** Classes do botão, reutilizáveis em links de navegação com aparência de botão. */
export const buttonClass = (variant: ButtonVariant = 'primary', size: ButtonSize = 'md', extra?: string) =>
  cx(s.button, s[variant], s[size], extra);

export interface ButtonProps extends Omit<AriaButtonProps, 'children' | 'className'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  children?: ReactNode;
  className?: string;
  /** No celular mostra só o ícone; o texto vira o nome acessível (exige `icon` e texto simples). */
  collapseLabel?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', icon, children, className, isPending, collapseLabel, ...rest },
  ref,
) {
  const collapsed = !!collapseLabel && !!icon && typeof children === 'string';
  return (
    <AriaButton
      ref={ref}
      aria-label={collapsed ? (children as string) : undefined}
      {...rest}
      isPending={isPending}
      className={buttonClass(variant, size, cx(className, collapsed && s.collapsible))}
    >
      {isPending ? <Loader2 aria-hidden className={s.spin} size={16} /> : icon}
      {children && <span className={collapsed ? 'collapse-label' : undefined}>{children}</span>}
    </AriaButton>
  );
});

export interface IconButtonProps extends Omit<ButtonProps, 'children' | 'icon'> {
  /** Rótulo acessível obrigatório. */
  label: string;
  icon: ReactNode;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, icon, variant = 'ghost', size = 'md', className, ...rest },
  ref,
) {
  return (
    <AriaButton ref={ref} aria-label={label} {...rest} className={cx(buttonClass(variant, size), s.icon, className)}>
      {icon}
    </AriaButton>
  );
});
