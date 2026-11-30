import { expect, test } from './fixtures';

// Executado isoladamente (npm run test:perf, 1 worker): concorrência de CPU invalida medições de desempenho.
test.describe('desempenho (Core Web Vitals de laboratório)', () => {
  test('turmas: LCP ≤ 2,5 s e CLS ≤ 0,1 com CPU 4× mais lenta e rede 4G lenta', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Throttling via CDP disponível apenas no Chromium');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await page.goto('/turmas');
    await expect(page.getByRole('link', { name: /1º ano A/ })).toBeVisible();
    await page.waitForTimeout(1000);
    const vitals = await page.evaluate(
      () =>
        new Promise<{ lcp: number; cls: number }>((resolve) => {
          let lcp = 0;
          let cls = 0;
          new PerformanceObserver((l) => l.getEntries().forEach((e) => (lcp = Math.max(lcp, e.startTime)))).observe({ type: 'largest-contentful-paint', buffered: true });
          new PerformanceObserver((l) =>
            l.getEntries().forEach((e) => {
              const s = e as PerformanceEntry & { value: number; hadRecentInput: boolean };
              if (!s.hadRecentInput) cls += s.value;
            }),
          ).observe({ type: 'layout-shift', buffered: true });
          setTimeout(() => resolve({ lcp, cls }), 300);
        }),
    );
    console.log(`LCP=${Math.round(vitals.lcp)}ms CLS=${vitals.cls.toFixed(3)}`);
    expect(vitals.lcp).toBeLessThanOrEqual(2500);
    expect(vitals.cls).toBeLessThanOrEqual(0.1);
  });
});
