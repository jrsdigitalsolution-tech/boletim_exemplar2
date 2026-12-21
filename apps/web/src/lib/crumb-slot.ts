import { createContext } from 'react';

/** Lugar da trilha (breadcrumbs) na barra superior do computador, abaixo do nome da escola (decisão do dono, 21/12/2026). */
export const CrumbSlot = createContext<HTMLElement | null>(null);
