import { Navigate, Outlet } from 'react-router';
import type { Permission } from '@semear/contracts';
import { useSession } from './session';

export function RequirePermission({ permission }: { permission: Permission }) {
  const { can } = useSession();
  return can(permission) ? <Outlet /> : <Navigate to="/turmas" replace />;
}

export function HomeRedirect() {
  const { can } = useSession();
  return <Navigate to={can('portal.view') ? '/familia' : can('dashboard.view') ? '/painel' : '/turmas'} replace />;
}
