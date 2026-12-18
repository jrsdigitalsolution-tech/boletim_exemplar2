/**
 * View Transitions como melhoria progressiva.
 * Desativadas em motores WebKit (Safari e todos os navegadores iOS): travamentos do processo da página
 * reproduzidos no WebKit do Playwright (2 de 4 navegações). Reavaliar a cada atualização do motor.
 * Sem suporte, a navegação ocorre normalmente (sem a transição compartilhada).
 */
export const viewTransitions =
  typeof document !== 'undefined' &&
  'startViewTransition' in document &&
  !(typeof navigator !== 'undefined' && navigator.vendor === 'Apple Computer, Inc.');

// Tocar de novo durante uma transição a interrompe (comportamento esperado do navegador). O roteador
// encadeia `.finally()` na promessa da transição, e a interrupção virava "erro não tratado". Só esse
// caso é silenciado; qualquer outro erro continua aparecendo.
if (viewTransitions) {
  window.addEventListener('unhandledrejection', (e) => {
    const r: unknown = e.reason;
    if (r instanceof DOMException && /^Transition was (aborted|skipped)/.test(r.message)) e.preventDefault();
  });
}
