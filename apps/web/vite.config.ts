import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Cabeçalhos de segurança aplicados nos servidores de desenvolvimento e preview.
 * Em produção, os mesmos cabeçalhos serão definidos no proxy/CDN (ver SECURITY.md).
 * `style-src 'unsafe-inline'` é necessário para estilos inline de animação (Motion);
 * scripts permanecem restritos à própria origem.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self' ws://localhost:*",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const securityHeaders = {
  'Content-Security-Policy': csp,
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
};

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, headers: securityHeaders },
  preview: { port: 4173, strictPort: true, headers: securityHeaders },
  // GitHub Pages serve em /<repositório>/ (definido pelo workflow); local e testes usam a raiz.
  base: process.env.PAGES_BASE ?? '/',
  // Code splitting por rota (lazy) e gráficos carregados sob demanda; sem source maps públicos.
  // assetsInlineLimit 0: fontes/imagens sempre como arquivos da própria origem (compatível com a CSP, sem data: URIs).
  // O papel de parede é baixado sob demanda, só depois da primeira tela (ver global.css e main.tsx).
  build: { target: 'es2022', sourcemap: false, assetsInlineLimit: 0 },
});
