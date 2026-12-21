import { defineConfig, devices } from '@playwright/test';

/**
 * E2E contra o build de produção (vite preview), com dados sintéticos em memória.
 * Projetos: desktop (Chromium, Firefox, WebKit) e móvel (Pixel 7).
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  // Paralelismo limitado: quatro motores de navegador simultâneos esgotam CPU/memória e geram falsos negativos.
  workers: process.env.CI ? 2 : 3,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  timeout: 45_000,
  expect: { timeout: 10_000, toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' } },
  use: {
    baseURL: 'http://localhost:4180',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    // Porta própria (4180): o preview do dono (4173) nunca é reaproveitado nem disputa com os testes.
    command: 'npm run build && npm run preview:e2e -w @semear/web',
    url: 'http://localhost:4180',
    reuseExistingServer: !process.env.CI,
    // Os testes rodam sempre no modo demonstração, mesmo que o .env do dono tenha o Supabase.
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
    timeout: 120_000,
  },
  // Desempenho roda isolado (sem concorrência de CPU): npm run test:perf (playwright.perf.config.ts)
  testIgnore: ['**/perf.spec.ts'],
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 960 } } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 960 } } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, grepInvert: /@desktop/ },
  ],
});
