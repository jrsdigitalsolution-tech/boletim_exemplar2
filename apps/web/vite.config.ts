import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Cabeçalhos de segurança aplicados nos servidores de desenvolvimento e preview.
 * Em produção, os mesmos cabeçalhos serão definidos no proxy/CDN (ver SECURITY.md).
 * `style-src 'unsafe-inline'` é necessário para estilos inline de animação (Motion);
 * scripts permanecem restritos à própria origem.
 */
const csp = (scriptSrc: string) =>
  [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.supabase.co",
    "font-src 'self'",
    "connect-src 'self' ws://localhost:* ws://127.0.0.1:* https://*.supabase.co wss://*.supabase.co",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; ');

const securityHeaders = (scriptSrc: string) => ({
  'Content-Security-Policy': csp(scriptSrc),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
});

export default defineConfig({
  plugins: [react()],
  // Variáveis VITE_* lidas do .env da raiz do repositório (preenchido só pelo proprietário).
  // Só as que começam com VITE_ chegam ao navegador; o resto do .env nunca sai do computador.
  envDir: '../..',
  // Desenvolvimento local: o Vite injeta um script inline (preâmbulo do React Refresh) que a CSP estrita
  // bloqueava, deixando a página em branco. Só aqui scripts inline são permitidos; preview e produção
  // mantêm `script-src 'self'` (o build não tem scripts inline).
  server: { port: 5173, strictPort: true, headers: securityHeaders("'self' 'unsafe-inline'") },
  preview: { port: 4173, strictPort: true, headers: securityHeaders("'self'") },
  // GitHub Pages serve em /<repositório>/ (definido pelo workflow); local e testes usam a raiz.
  base: process.env.PAGES_BASE ?? '/',
  // Code splitting por rota (lazy) e gráficos carregados sob demanda; sem source maps públicos.
  // assetsInlineLimit 0: fontes/imagens sempre como arquivos da própria origem (compatível com a CSP, sem data: URIs).
  // O papel de parede é baixado sob demanda, só depois da primeira tela (ver global.css e main.tsx).
  build: { target: 'es2022', sourcemap: false, assetsInlineLimit: 0 },
});
