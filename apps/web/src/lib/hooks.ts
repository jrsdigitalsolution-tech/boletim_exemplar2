import { useEffect, useState, useSyncExternalStore } from 'react';

/** Celular = mesma faixa da barra de abas inferior (≤ 767 px). O desktop não muda. */
const MOBILE_QUERY = '(max-width: 767px)';
const subscribeMobile = (cb: () => void) => {
  const mq = window.matchMedia(MOBILE_QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};
// Na impressão a largura passa a ser a da folha: mantém o layout da tela para a página não ser recriada (fecharia o visualizador do documento).
let lastScreen = false;
const isMobileNow = () => (window.matchMedia('print').matches ? lastScreen : (lastScreen = window.matchMedia(MOBILE_QUERY).matches));
export const useIsMobile = () => useSyncExternalStore(subscribeMobile, isMobileNow, () => false);
import { useQuery } from '@tanstack/react-query';
import { api, qk } from './api';

export function useDebouncedValue<T>(value: T, delay = 250): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    if (title) document.title = `${title} · Semear`;
  }, [title]);
}

export function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

/** Contexto escolar (instituição, períodos, regras, catálogos) — raramente muda. */
export const useSchoolContext = () => useQuery({ queryKey: qk.context, queryFn: api.getContext, staleTime: Infinity });
