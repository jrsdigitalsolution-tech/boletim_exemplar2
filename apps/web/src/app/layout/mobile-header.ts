import { createContext, useContext } from 'react';

export interface MobileHeaderState {
  /** Título da página (aparece na barra quando o título grande sai da tela). */
  title: string;
  /** Destino do botão "voltar" (substitui a trilha de navegação no celular). */
  back: { to: string; label: string } | null;
}

export interface MobileHeaderApi {
  set: (h: MobileHeaderState | null) => void;
  setCollapsed: (collapsed: boolean) => void;
  /** Ponto da barra onde as ações da página são exibidas como ícones. */
  actionsSlot: HTMLElement | null;
}

export const MobileHeaderContext = createContext<MobileHeaderApi | null>(null);
export const useMobileHeader = () => useContext(MobileHeaderContext);
