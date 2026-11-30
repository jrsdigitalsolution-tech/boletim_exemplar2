import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ProgressBar } from 'react-aria-components';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { AlertTriangle, CheckCircle2, CircleAlert, Info, Loader2, WifiOff, X, type LucideIcon } from 'lucide-react';
import { motion as tokens } from '@semear/tokens';
import { cx } from './cx';
import s from './feedback.module.css';

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export function StatusPill({ tone, icon: Icon, children }: { tone: Tone; icon?: LucideIcon; children: ReactNode }) {
  return (
    <span className={cx(s.pill, s[tone])}>
      {Icon && <Icon aria-hidden size={14} />}
      {children}
    </span>
  );
}

/** Anel de progresso acessível (role="progressbar"). */
export function ProgressRing({ value, label, size = 56, showValue = true }: { value: number; label: string; size?: number; showValue?: boolean }) {
  const stroke = Math.max(4, size / 10);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.min(100, Math.max(0, value));
  return (
    <ProgressBar value={v} aria-label={label} className={s.ring} style={{ width: size, height: size }}>
      {({ valueText }) => (
        <>
          <svg width="100%" height="100%" viewBox={`0 0 ${size} ${size}`} aria-hidden>
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: 'var(--color-chart-track)' }} strokeWidth={stroke} />
            <m.circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              style={{ stroke: 'var(--color-chart-series)' }}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={c}
              initial={{ strokeDashoffset: c }}
              animate={{ strokeDashoffset: c * (1 - v / 100) }}
              transition={{ duration: 0.4, ease: tokens.ease.enter }}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          </svg>
          {showValue && (
            <span className={s.ringValue} style={{ fontSize: size * 0.24 }} aria-hidden>
              {valueText}
            </span>
          )}
        </>
      )}
    </ProgressBar>
  );
}

export function Skeleton({ width = '100%', height = 16, radius = 8, className }: { width?: number | string; height?: number | string; radius?: number; className?: string }) {
  return <span className={cx(s.skeleton, className)} style={{ width, height, maxWidth: '100%', borderRadius: radius }} aria-hidden />;
}

/** Contêiner de carregamento: anuncia o estado para leitores de tela. */
export function LoadingRegion({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={s.loadingRegion}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function EmptyState({ illustration, title, description, action }: { illustration?: ReactNode; title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className={s.state}>
      {illustration}
      <h2 className={s.stateTitle}>{title}</h2>
      {description && <p className={s.stateText}>{description}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ illustration, title = 'Algo não saiu como esperado', description, action }: { illustration?: ReactNode; title?: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className={s.state} role="alert">
      {illustration ?? <CircleAlert aria-hidden size={40} className={s.errorIcon} />}
      <h2 className={s.stateTitle}>{title}</h2>
      {description && <p className={s.stateText}>{description}</p>}
      {action}
    </div>
  );
}

export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error' | 'offline' | 'conflict';

const saveCopy: Record<SaveStatus, string> = {
  idle: 'Sem alterações',
  dirty: 'Alterações não salvas',
  saving: 'Salvando…',
  saved: 'Salvo',
  error: 'Falha ao salvar — tentaremos novamente',
  offline: 'Sem conexão — alterações mantidas nesta tela',
  conflict: 'Conflito de edição',
};

export function SaveIndicator({ status, lastSavedAt }: { status: SaveStatus; lastSavedAt?: string | null }) {
  const icon = {
    idle: null,
    dirty: <span className={s.dot} aria-hidden />,
    saving: <Loader2 aria-hidden size={14} className={s.spin} />,
    saved: (
      <svg width={14} height={14} viewBox="0 0 24 24" aria-hidden>
        <m.path
          d="M4 12.5l5 5L20 6.5"
          fill="none"
          stroke="currentColor"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.24, ease: tokens.ease.enter }}
        />
      </svg>
    ),
    error: <AlertTriangle aria-hidden size={14} />,
    offline: <WifiOff aria-hidden size={14} />,
    conflict: <AlertTriangle aria-hidden size={14} />,
  }[status];
  const tone = status === 'saved' ? s.ok : status === 'error' || status === 'conflict' ? s.bad : status === 'offline' || status === 'dirty' ? s.warn : '';
  return (
    <span className={cx(s.save, tone)} role="status" aria-live="polite" data-status={status}>
      {icon}
      <span>{saveCopy[status]}</span>
      {status === 'saved' && lastSavedAt && <span className={s.saveTime}>às {lastSavedAt}</span>}
    </span>
  );
}

export function PrototypeBanner({ children }: { children?: ReactNode }) {
  return (
    <div className={s.banner} role="note" aria-label="Aviso de protótipo">
      <Info aria-hidden size={16} />
      <span className={s.bannerLong}>
        <strong>Protótipo com dados fictícios</strong> — sem validade oficial e sem autorização de produção.
      </span>
      <span className={s.bannerShort}>
        <strong>Protótipo</strong> · dados fictícios
      </span>
      {children && <span className={s.bannerSlot}>{children}</span>}
    </div>
  );
}

/* ---------- Toasts ---------- */

interface ToastItem {
  id: number;
  tone: Exclude<Tone, 'neutral'>;
  title: string;
  description?: string;
}
interface ToastApi {
  show: (t: Omit<ToastItem, 'id'>) => void;
}
const ToastContext = createContext<ToastApi | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast fora do ToastProvider');
  return ctx;
}

const toastIcons = { info: Info, success: CheckCircle2, warning: AlertTriangle, danger: CircleAlert } as const;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setItems((xs) => xs.filter((x) => x.id !== id));
  }, []);

  const schedule = useCallback((id: number) => timers.current.set(id, setTimeout(() => dismiss(id), 5000)), [dismiss]);

  const show = useCallback(
    (t: Omit<ToastItem, 'id'>) => {
      const id = ++seq.current;
      setItems((xs) => [...xs.slice(-2), { ...t, id }]);
      // Erros permanecem até serem fechados (WCAG 2.2.1 — tempo ajustável).
      if (t.tone !== 'danger') schedule(id);
    },
    [schedule],
  );

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach(clearTimeout);
  }, []);

  const api = useMemo(() => ({ show }), [show]);
  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className={s.toasts} role="region" aria-label="Notificações" aria-live="polite">
        <AnimatePresence initial={false}>
          {items.map((t) => {
            const Icon = toastIcons[t.tone];
            return (
              <m.div
                key={t.id}
                layout
                className={cx(s.toast, s[t.tone])}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0, transition: { duration: tokens.duration.base, ease: tokens.ease.enter } }}
                exit={{ opacity: 0, y: 8, transition: { duration: tokens.duration.fast, ease: tokens.ease.exit } }}
                onMouseEnter={() => clearTimeout(timers.current.get(t.id))}
                onMouseLeave={() => schedule(t.id)}
                onFocus={() => clearTimeout(timers.current.get(t.id))}
              >
                <Icon aria-hidden size={18} />
                <div className={s.toastText}>
                  <strong>{t.title}</strong>
                  {t.description && <span>{t.description}</span>}
                </div>
                <button type="button" className={s.toastClose} aria-label="Fechar notificação" onClick={() => dismiss(t.id)}>
                  <X size={16} aria-hidden />
                </button>
              </m.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
