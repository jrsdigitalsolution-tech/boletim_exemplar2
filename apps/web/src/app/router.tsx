import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { AppLayout } from './layout/AppLayout';
import { AppShellFallback } from './layout/AppShellFallback';
import { RouteError } from './RouteError';
import { RequirePermission, HomeRedirect } from './guards';

/** Rotas carregadas sob demanda (code splitting por página). */
const routes: RouteObject[] = [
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
      { path: 'inicio', element: <Navigate to="/" replace /> },
      { path: '*', lazy: async () => ({ Component: (await import('./NotFound')).NotFound }) },
    ],
  },
];

// basename acompanha o caminho de publicação (ex.: GitHub Pages em /boletim_exemplar2/).
export const router = createBrowserRouter(routes, { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' });
