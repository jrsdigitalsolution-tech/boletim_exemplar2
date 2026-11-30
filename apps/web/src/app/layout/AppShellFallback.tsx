import { PrototypeBanner, Skeleton } from '@semear/ui';
import s from './AppLayout.module.css';

/** Primeira pintura enquanto a rota inicial é carregada: mesma estrutura do layout, sem dados. */
export function AppShellFallback() {
  return (
    <div className={s.shell} aria-busy="true">
      <div className={s.banner}>
        <PrototypeBanner />
      </div>
      <aside className={s.sidebar} aria-hidden>
        <Skeleton width={150} height={36} radius={10} />
        <Skeleton height={44} radius={12} />
        <Skeleton height={44} radius={12} />
      </aside>
      <header className={s.topbar} aria-hidden />
      <main className={s.main}>
        <span className="sr-only" role="status">
          Carregando…
        </span>
        <Skeleton width="40%" height={32} />
      </main>
    </div>
  );
}
