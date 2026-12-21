import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { AppLayout } from './layout/AppLayout';
import { AppShellFallback } from './layout/AppShellFallback';
import { RouteError } from './RouteError';
import { RequireLogin, RequirePermission, HomeRedirect } from './guards';

/** Rotas carregadas sob demanda (code splitting por página). */
const routes: RouteObject[] = [
  { path: 'entrar', errorElement: <RouteError />, lazy: async () => ({ Component: (await import('../features/auth/LoginPage')).LoginPage }) },
  {
    element: <RequireLogin />,
    children: [
  {
    element: <AppLayout />,
    errorElement: <RouteError />,
    hydrateFallbackElement: <AppShellFallback />,
    children: [
      { index: true, element: <HomeRedirect /> },
      {
        path: 'painel',
        element: <RequirePermission permission="dashboard.view" />,
        children: [{ index: true, lazy: async () => ({ Component: (await import('../features/dashboard/DashboardPage')).DashboardPage }) }],
      },
      { path: 'turmas', lazy: async () => ({ Component: (await import('../features/classes/ClassesPage')).ClassesPage }) },
      { path: 'turmas/:turmaId', lazy: async () => ({ Component: (await import('../features/students/ClassStudentsPage')).ClassStudentsPage }) },
      {
        path: 'turmas/:turmaId/chamada',
        element: <RequirePermission permission="attendance.view" />,
        children: [{ index: true, lazy: async () => ({ Component: (await import('../features/attendance/AttendancePage')).AttendancePage }) }],
      },
      {
        path: 'turmas/:turmaId/boletins/:periodoId',
        lazy: async () => ({ Component: (await import('../features/report-editor/ReportEditorPage')).ReportEditorPage }),
      },
      { path: 'alunos/:alunoId', lazy: async () => ({ Component: (await import('../features/student-profile/StudentProfilePage')).StudentProfilePage }) },
      {
        path: 'revisao',
        element: <RequirePermission permission="reviewQueue.view" />,
        children: [{ index: true, lazy: async () => ({ Component: (await import('../features/review/ReviewPage')).ReviewPage }) }],
      },
      {
        path: 'agenda',
        element: <RequirePermission permission="agenda.use" />,
        children: [{ index: true, lazy: async () => ({ Component: (await import('../features/agenda/AgendaPage')).AgendaPage }) }],
      },
      {
        path: 'financeiro',
        element: <RequirePermission permission="finance.manage" />,
        children: [{ index: true, lazy: async () => ({ Component: (await import('../features/finance/FinancePage')).FinancePage }) }],
      },
      {
        path: 'cadastros',
        element: <RequirePermission permission="registry.manage" />,
        children: [
          { index: true, lazy: async () => ({ Component: (await import('../features/registry/RegistryPage')).RegistryPage }) },
          { path: 'alunos/novo', lazy: async () => ({ Component: (await import('../features/registry/StudentRecordPage')).StudentRecordPage }) },
          { path: 'alunos/:alunoId', lazy: async () => ({ Component: (await import('../features/registry/StudentRecordPage')).StudentRecordPage }) },
        ],
      },
      { path: 'inicio', element: <Navigate to="/" replace /> },
      { path: '*', lazy: async () => ({ Component: (await import('./NotFound')).NotFound }) },
    ],
  },
  {
    // Portal das famílias: layout e visual próprios, carregado sob demanda (fora do pacote da equipe).
    path: 'familia',
    errorElement: <RouteError />,
    hydrateFallbackElement: <AppShellFallback />,
    lazy: async () => ({ Component: (await import('../features/family/PortalLayout')).PortalLayout }),
    children: [
      { index: true, lazy: async () => ({ Component: (await import('../features/family/FamilyHomePage')).FamilyHomePage }) },
      { path: 'avisos', lazy: async () => ({ Component: (await import('../features/family/FamilyPages')).FamilyNoticesPage }) },
      { path: 'eventos/:eventoId', lazy: async () => ({ Component: (await import('../features/family/FamilyEventPage')).FamilyEventPage }) },
      { path: ':alunoId/boletim', lazy: async () => ({ Component: (await import('../features/family/FamilyPages')).FamilyReportPage }) },
      { path: ':alunoId/frequencia', lazy: async () => ({ Component: (await import('../features/family/FamilyPages')).FamilyAttendancePage }) },
      { path: '*', element: <Navigate to="/familia" replace /> },
    ],
  },
    ],
  },
];

// basename acompanha o caminho de publicação (ex.: GitHub Pages em /boletim_exemplar2/).
export const router = createBrowserRouter(routes, { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' });
