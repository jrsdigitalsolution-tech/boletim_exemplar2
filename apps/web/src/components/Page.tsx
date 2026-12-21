import { useContext, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import * as m from 'motion/react-m';
import { Book } from '@semear/illustrations';
import { ChevronLeft, Info } from 'lucide-react';
import { Breadcrumbs, Button, ErrorState, IconButton, Modal, cx } from '@semear/ui';
import { motion as tokens } from '@semear/tokens';
import { ApiError, NetworkError } from '../lib/api';
import { useIsMobile } from '../lib/hooks';
import { CrumbSlot } from '../lib/crumb-slot';
import s from './Page.module.css';
import { viewTransitions } from '../lib/view-transitions';

/**
 * Cabeçalho de página. No celular não há barra superior (decisão do dono, 21/12/2026):
 * a trilha vira um "voltar" acima do título grande e as ações ficam ao lado do título, rolando com a página.
 */
export function PageHeader({
  title,
  subtitle,
  crumbs,
  actions,
  leading,
  titleId,
  centered = false,
  compact = false,
  hideTitle = false,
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
  /** Celular: subtítulo atrás de um ícone de informação. */
  compact?: boolean;
  /** Título e subtítulo só para leitores de tela (o conteúdo já se apresenta, ex.: um documento). */
  hideTitle?: boolean;
  /** Conteúdo abaixo do título (ex.: atalhos em botões redondos). */
  extra?: ReactNode;
}) {
  const isMobile = useIsMobile();
  const back = crumbs?.filter((c) => c.to).at(-1);
  const tuck = compact && isMobile;
  const [infoOpen, setInfoOpen] = useState(false);
  const info = tuck && subtitle && (
    <IconButton label="Sobre esta página" icon={<Info size={20} />} aria-haspopup="dialog" onPress={() => setInfoOpen(true)} />
  );
  const actionBox = (actions || info) && (
    <div className={cx(s.actions, isMobile && s.mobileActions)}>
      {info}
      {actions}
    </div>
  );
  const crumbSlot = useContext(CrumbSlot);
  const crumbTrail = crumbs && (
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
  );
  // Celular com "voltar": voltar e ações numa linha acima do título, que fica com a largura toda.
  const topRow = isMobile && back;
  return (
    // Computador sem título visível nem ações: o cabeçalho não ocupa espaço.
    <header className={cx(s.header, centered && s.centered, hideTitle && !isMobile && !actionBox && !extra && s.bare)}>
      {topRow && (
        <div className={s.topRow}>
          <Link to={back.to!} className={s.back} viewTransition={viewTransitions} aria-label={`Voltar para ${back.label}`}>
            <ChevronLeft aria-hidden size={22} />
            {back.label}
          </Link>
          {actionBox}
        </div>
      )}
      {crumbs && !isMobile && (crumbSlot ? createPortal(crumbTrail, crumbSlot) : crumbTrail)}
      <div className={s.row}>
        {leading && <span className={s.leading}>{leading}</span>}
        <div className={s.titles}>
          <h1 id={titleId} className={hideTitle ? 'sr-only' : undefined}>
            {title}
          </h1>
          {subtitle && !tuck && <div className={hideTitle ? 'sr-only' : s.subtitle}>{subtitle}</div>}
        </div>
        {!topRow && actionBox}
      </div>
      {extra}
      {info && (
        <Modal isOpen={infoOpen} onOpenChange={setInfoOpen} title={typeof title === 'string' ? title : 'Sobre esta página'} size="sm">
          <p className={s.infoText}>{subtitle}</p>
        </Modal>
      )}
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
