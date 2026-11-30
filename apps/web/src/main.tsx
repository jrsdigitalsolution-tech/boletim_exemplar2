import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/manrope/wght.css';
import './styles/global.css';
import { App } from './app/App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

/**
 * Papel de parede revelado depois que a primeira tela com conteúdo foi pintada e o navegador ficou ocioso:
 * rasterizar a camada de tela inteira fica fora do caminho crítico (LCP) em aparelhos lentos.
 */
function revealWallpaper() {
  // O título aparece antes dos dados: espera a tela assentar (dados + cartões) e então um momento ocioso.
  const SETTLE_MS = 1500;
  const idle = (cb: () => void) =>
    setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 2000 }) : cb()), SETTLE_MS);
  const root = document.documentElement;
  const show = () =>
    idle(() => {
      // Associa a imagem e, quando decodificada, faz o fade (sem "piscar" a textura parcialmente carregada).
      root.dataset.wallpaper = '';
      const url = getComputedStyle(document.body, '::before').backgroundImage.slice(5, -2);
      const img = new Image();
      img.src = url;
      void img
        .decode()
        .catch(() => undefined)
        .finally(() => (root.dataset.wallpaperShown = ''));
    });
  const ready = () => document.querySelector('main h1');
  if (ready()) return show();
  const mo = new MutationObserver(() => {
    if (!ready()) return;
    mo.disconnect();
    requestAnimationFrame(() => requestAnimationFrame(show)); // após a pintura do título
  });
  mo.observe(document.getElementById('root')!, { childList: true, subtree: true });
}
window.addEventListener('load', revealWallpaper, { once: true });
