import { expect, test } from './fixtures';

test.describe('movimento reduzido', () => {
  test.use({ reducedMotion: 'reduce' });
  test('interface funciona e não depende de animação', async ({ page }) => {
    await page.goto('/turmas');
    await page.getByRole('link', { name: /3º ano B/ }).click();
    await expect(page.getByRole('heading', { name: '3º ano B', level: 1 })).toBeVisible();
  });
});

test.describe('regressão visual @desktop', () => {
  test('tela de turmas', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Referência visual mantida para Chromium');
    await page.goto('/turmas');
    await expect(page.getByRole('link', { name: /9º ano A/ })).toBeVisible();
    await page.waitForLoadState('networkidle');
    // Papel de parede: revelado após a primeira tela; captura depois do fade (camada fixa: referência = área visível).
    await page.locator('html[data-wallpaper-shown]').waitFor({ state: 'attached', timeout: 10_000 });
    await page.waitForFunction(() => getComputedStyle(document.body, '::before').opacity !== '0' && document.getAnimations().every((a) => a.playState !== 'running'));
    await expect(page).toHaveScreenshot('turmas.png');
  });
});
