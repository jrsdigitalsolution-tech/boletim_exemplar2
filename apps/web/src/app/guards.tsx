import { lazy, Suspense } from 'react';
import { Navigate, Outlet } from 'react-router';
import type { Permission } from '@semear/contracts';
import { useSession } from './session';

export function RequirePermission({ permission }: { permission: Permission }) {
  const { can } = useSession();
  return can(permission) ? <Outlet /> : <Navigate to="/turmas" replace />;
}

/** Com o Supabase configurado, exige login; o cliente do Supabase só é baixado nesse caso. */
const LoginGate = lazy(() =>
  import('../lib/supabase').then(({ useAuthSession }) => ({
    default: function Gate() {
      const session = useAuthSession();
      if (session === undefined) return null;
      return session ? <Outlet /> : <Navigate to="/entrar" replace />;
    },
  })),
);

export function RequireLogin() {
  if (!import.meta.env.VITE_SUPABASE_URL) return <Outlet />; // modo demonstração
  return (
    <Suspense fallback={null}>
      <LoginGate />
    </Suspense>
  );
}

export function HomeRedirect() {
  const { can } = useSession();
  return <Navigate to={can('portal.view') ? '/familia' : can('dashboard.view') ? '/painel' : '/turmas'} replace />;
}
