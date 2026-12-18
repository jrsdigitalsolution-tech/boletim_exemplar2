import type { DemoProfile } from '../lib/api';

/** Perfis de demonstração exibidos no seletor (equipe e portal das famílias). */
export const PROFILE_OPTIONS: readonly { id: DemoProfile; label: string }[] = [
  { id: 'gestor', label: 'Gestão' },
  { id: 'professor', label: 'Professor(a)' },
  { id: 'familia', label: 'Família' },
];
