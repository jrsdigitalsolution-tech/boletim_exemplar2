import { useEffect, useId, useRef, type ReactNode } from 'react';
import {
  Tab,
  TabList,
  TabPanel,
  Tabs as AriaTabs,
  ToggleButton,
  ToggleButtonGroup,
  type Key,
} from 'react-aria-components';
import * as m from 'motion/react-m';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { motion as tokens } from '@semear/tokens';
import { IconButton } from './button';
import { cx } from './cx';
import s from './navigation.module.css';

export interface TabItem<K extends string> {
  id: K;
  label: string;
  icon?: ReactNode;
  content: ReactNode;
}

/** Abas com indicador deslizante (layout animation). Conteúdo só é montado na aba ativa. */
export function Tabs<K extends string>({
  label,
  items,
  selectedKey,
  onSelectionChange,
  sticky = false,
}: {
  label: string;
  items: readonly TabItem<K>[];
  selectedKey: K;
  onSelectionChange: (k: K) => void;
  /** No celular, a faixa de abas fica fixa sob o cabeçalho ao rolar. */
  sticky?: boolean;
}) {
  const layoutId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  // Mantém a aba ativa centralizada na faixa rolável (sem rolar a página).
  useEffect(() => {
    const list = listRef.current;
    const tab = list?.querySelector<HTMLElement>('[data-selected]');
    if (!list || !tab || list.scrollWidth <= list.clientWidth) return;
    list.scrollTo({ left: tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' });
  }, [selectedKey]);
  return (
    <AriaTabs selectedKey={selectedKey} onSelectionChange={(k: Key) => onSelectionChange(String(k) as K)} className={cx(s.tabs, sticky && s.sticky)}>
      <TabList ref={listRef} aria-label={label} className={s.tabList}>
        {items.map((t) => (
          <Tab key={t.id} id={t.id} className={s.tab}>
            {({ isSelected }) => (
              <>
                {t.icon}
                <span>{t.label}</span>
                {isSelected && <m.span layoutId={layoutId} className={s.indicator} transition={tokens.spring.snappy} />}
              </>
            )}
          </Tab>
        ))}
      </TabList>
      {items.map((t) => (
        <TabPanel key={t.id} id={t.id} className={s.panel}>
          <m.div
            initial={{ opacity: 0, y: tokens.distance.sm }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: tokens.duration.fast, ease: tokens.ease.enter }}
          >
            {t.content}
          </m.div>
        </TabPanel>
      ))}
    </AriaTabs>
  );
}

export function SegmentedControl<K extends string>({
  label,
  options,
  value,
  onChange,
  collapseLabels = false,
}: {
  label: string;
  options: readonly { id: K; label: string; icon?: ReactNode }[];
  value: K;
  onChange: (k: K) => void;
  /** No celular, exibe apenas os ícones (o nome acessível é mantido). */
  collapseLabels?: boolean;
}) {
  const layoutId = useId();
  return (
    <ToggleButtonGroup
      aria-label={label}
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[value]}
      onSelectionChange={(keys) => {
        const k = [...keys][0];
        if (k !== undefined) onChange(String(k) as K);
      }}
      className={cx(s.segmented, collapseLabels && s.collapse)}
    >
      {options.map((o) => (
        <ToggleButton key={o.id} id={o.id} className={s.segment} aria-label={collapseLabels ? o.label : undefined}>
          {({ isSelected }) => (
            <>
              {isSelected && <m.span layoutId={layoutId} className={s.segmentBg} transition={tokens.spring.snappy} />}
              <span className={s.segmentContent}>
                {o.icon}
                <span className={s.segmentLabel}>{o.label}</span>
              </span>
            </>
          )}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

export function Breadcrumbs({ items }: { items: readonly { label: string; href?: string; render?: (label: string) => ReactNode }[] }) {
  return (
    <nav aria-label="Trilha de navegação" className={s.breadcrumbs}>
      <ol>
        {items.map((it, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${it.label}-${i}`}>
              {last ? <span aria-current="page">{it.label}</span> : (it.render?.(it.label) ?? <span>{it.label}</span>)}
              {!last && <ChevronRight aria-hidden size={14} />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function Pagination({
  page,
  pageCount,
  onChange,
  label = 'Paginação',
}: {
  page: number;
  pageCount: number;
  onChange: (p: number) => void;
  label?: string;
}) {
  if (pageCount <= 1) return null;
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p === 1 || p === pageCount || Math.abs(p - page) <= 1);
  return (
    <nav aria-label={label} className={s.pagination}>
      <IconButton label="Página anterior" icon={<ChevronLeft size={18} />} variant="secondary" size="sm" isDisabled={page <= 1} onPress={() => onChange(page - 1)} />
      {pages.map((p, i) => (
        <span key={p} className={s.pageWrap}>
          {i > 0 && p - pages[i - 1]! > 1 && <span aria-hidden>…</span>}
          <button
            type="button"
            className={cx(s.page, p === page && s.pageCurrent)}
            aria-current={p === page ? 'page' : undefined}
            aria-label={`Página ${p}`}
            onClick={() => onChange(p)}
          >
            {p}
          </button>
        </span>
      ))}
      <IconButton label="Próxima página" icon={<ChevronRight size={18} />} variant="secondary" size="sm" isDisabled={page >= pageCount} onPress={() => onChange(page + 1)} />
    </nav>
  );
}
