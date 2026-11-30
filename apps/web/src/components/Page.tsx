import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import * as m from 'motion/react-m';
import { Book } from '@semear/illustrations';
import { Breadcrumbs, Button, ErrorState, cx } from '@semear/ui';
import { motion as tokens } from '@semear/tokens';
import { ApiError, NetworkError } from '../lib/api';
import { useIsMobile } from '../lib/hooks';
import { useMobileHeader } from '../app/layout/mobile-header';
import s from './Page.module.css';
import { viewTransitions } from '../lib/view-transitions';

/**
 * Cabeçalho de página. No celular segue o padrão nativo de "título grande":
 * a trilha vira o botão voltar da barra, as ações viram ícones na barra e,
 * ao rolar, o título encolhe para dentro da barra translúcida.
 */
export function PageHeader({
  title,
  subtitle,
  crumbs,
  actions,
  leading,
  titleId,
  centered = false,
  extra,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  crumbs?: { label: string; to?: string }[];
  actions?: ReactNode;
  leading?: ReactNode;
  titleId?: string;
  /** Celular: cabeçalho centralizado estilo "cartão de contato" (perfil). */
  centered?: boolean;
  /** Conteúdo abaixo do título (ex.: atalhos em botões redondos). */
  extra?: ReactNode;
}) {
  const isMobile = useIsMobile();
  const header = useMobileHeader();
  const h1 = useRef<HTMLHeadingElement>(null);
  const back = crumbs?.filter((c) => c.to).at(-1);
  const backTo = back?.to;
  const backLabel = back?.label;

  // Publica título e destino de volta para a barra do celular (o set ignora valores iguais).
  useEffect(() => {
    header?.set({ title: h1.current?.textContent ?? '', back: backTo && backLabel ? { to: backTo, label: backLabel } : null });
  });
  useEffect(() => () => header?.set(null), [header]);

  // Título grande → barra compacta quando sai de baixo do cabeçalho fixo.
  useEffect(() => {
    if (!header) return;
    if (!isMobile || !h1.current) return header.setCollapsed(false);
    // Altura da barra fixa (0 quando ela deixa de ser fixa, em telas baixas).
    const top = Math.max(0, Math.round(document.querySelector('[data-topbar]')?.getBoundingClientRect().bottom ?? 52));
    const io = new IntersectionObserver(([e]) => header.setCollapsed(!e!.isIntersecting), { rootMargin: `-${top}px 0px 0px 0px` });
    io.observe(h1.current);
    return () => {
      io.disconnect();
      header.setCollapsed(false);
    };
  }, [header, isMobile]);

  const mobileActions = isMobile && header?.actionsSlot;
  return (
    <header className={cx(s.header, centered && s.centered)}>
      {crumbs && (
        <div className={s.crumbs}>
          <Breadcrumbs
            items={crumbs.map((c) => ({
              label: c.label,
              render: c.to
                ? (l: string) => (
                    <Link to={c.to!} viewTransition={viewTransitions}>
                      {l}
                    </Link>
                  )
                : undefined,
            }))}
          />
        </div>
      )}
      <div className={s.row}>
        {leading && <span className={s.leading}>{leading}</span>}
        <div className={s.titles}>
          <h1 id={titleId} ref={h1}>
            {title}
          </h1>
          {subtitle && <div className={s.subtitle}>{subtitle}</div>}
        </div>
        {actions && !mobileActions && <div className={s.actions}>{actions}</div>}
      </div>
      {extra}
      {actions && mobileActions && createPortal(<div className={s.barActions}>{actions}</div>, mobileActions)}
    </header>
  );
}

/** Erro de consulta com mensagem adequada e ação de nova tentativa. */
export function QueryError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const forbidden = error instanceof ApiError && error.status === 403;
  const offline = error instanceof NetworkError;
  return (
    <ErrorState
      illustration={<Book size={110} />}
      title={forbidden ? 'Acesso não autorizado' : offline ? 'Sem conexão' : 'Não foi possível carregar'}
      description={
        forbidden
          ? 'Este conteúdo não está no escopo do seu perfil.'
          : offline
            ? 'Verifique sua conexão e tente novamente.'
            : 'Ocorreu uma falha temporária. Tente novamente.'
      }
      action={!forbidden && onRetry ? <Button onPress={onRetry}>Tentar novamente</Button> : undefined}
    />
  );
}

/** Lista com entrada escalonada (apenas os primeiros itens animam). */
export function Stagger({ children, className, as = 'div' }: { children: ReactNode[]; className?: string; as?: 'div' | 'ul' }) {
  const Comp = as === 'ul' ? m.ul : m.div;
  const Item = as === 'ul' ? m.li : m.div;
  return (
    <Comp className={className} initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: tokens.stagger.list } } }}>
      {children.map((child, i) => (
        <Item
          key={(child as { key?: string } | null)?.key ?? i}
          className={s.staggerItem}
          variants={
            i < tokens.stagger.maxAnimated
              ? { hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0, transition: { duration: tokens.duration.base, ease: tokens.ease.enter } } }
              : { hidden: { opacity: 1 }, show: { opacity: 1 } }
          }
        >
          {child}
        </Item>
      ))}
    </Comp>
  );
}
