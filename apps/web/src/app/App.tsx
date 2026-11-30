import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LazyMotion, MotionConfig } from 'motion/react';
import { RouterProvider } from 'react-router';
import { I18nProvider } from 'react-aria-components';
import { ToastProvider } from '@semear/ui';
import { ApiError } from '../lib/api';
import { SessionProvider } from './session';
import { router } from './router';

const loadMotionFeatures = () => import('./motion-features').then((r) => r.default);

/**
 * Cache somente em memória (sem persister): nenhum dado escolar é gravado no disco do navegador.
 * Erros 4xx não são repetidos; falhas de rede/5xx têm até 2 novas tentativas.
 */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
    },
    mutations: { retry: false },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <I18nProvider locale="pt-BR">
          {/* Núcleo de animação mínimo no pacote inicial; recursos (incl. layout) carregados de forma assíncrona. */}
          <LazyMotion features={loadMotionFeatures} strict>
            <MotionConfig reducedMotion="user">
              <ToastProvider>
                <RouterProvider router={router} />
              </ToastProvider>
            </MotionConfig>
          </LazyMotion>
        </I18nProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
