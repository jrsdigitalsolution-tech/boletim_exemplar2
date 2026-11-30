import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

/** Medição de Core Web Vitals isolada: um worker, um navegador, sem concorrência de CPU. */
export default defineConfig({
  ...base,
  testIgnore: [],
  testMatch: ['**/perf.spec.ts'],
  fullyParallel: false,
  workers: 1,
  projects: [{ name: 'perf-chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 960 } } }],
});