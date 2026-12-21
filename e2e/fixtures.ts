import { test as base, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** Falha o teste se houver erro de console ou exceção não tratada na página. */
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      page.on('pageerror', (e) => errors.push(e.message));
      await use(errors);
      expect(errors, 'erros de console').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** Auditoria WCAG 2.2 A/AA com axe-core: nenhuma violação séria ou crítica. */
export async function expectAccessible(page: Page, context: string) {
  // Firefox 159 (build do Playwright 1.65): após a injeção do axe-core, abrir popovers derruba o processo
  // da página (reproduzido isoladamente; sem axe não ocorre). A auditoria roda em Chromium e WebKit (mesmo DOM);
  // os testes funcionais continuam no Firefox.
  if (page.context().browser()?.browserType().name() === 'firefox') return;
  // Audita o estado final: aguarda animações de entrada (opacidade parcial distorce o contraste).
  // Cobre animações CSS/WAAPI finitas e as conduzidas por JS (Motion grava opacidade inline).
  await page.waitForFunction(
    () =>
      document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity) &&
      [...document.querySelectorAll<HTMLElement>('[style*="opacity"]')].every((el) => el.style.opacity === '' || el.style.opacity === '1'),
  );
  const r =await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const serious = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) → ${v.nodes[0]?.target.join(' ')}`), `axe em ${context}`).toEqual([]);
}

/** Troca o perfil de demonstração pelo painel da conta (avatar da barra lateral no computador; "Conta" no menu inferior do celular). */
export async function switchProfile(page: Page, label: 'Gestão' | 'Professor(a)' | 'Família') {
  await page.getByRole('dialog').waitFor({ state: 'detached' }); // painel anterior terminando de fechar
  const visible = page.locator('[aria-label="Perfil de demonstração"]').filter({ visible: true });
  const account = page.getByRole('button', { name: 'Conta e perfil de demonstração' }).filter({ visible: true });
  await visible.or(account).first().waitFor(); // aguarda o layout (faixa no desktop ou avatar no celular)
  if ((await visible.count()) === 0) await account.click();
  await visible.first().getByText(label, { exact: true }).click();
}

/** Nenhum dado escolar pode ser persistido no navegador. */
export async function expectNoBrowserPersistence(page: Page) {
  const state = await page.evaluate(async () => ({
    local: localStorage.length,
    session: sessionStorage.length,
    idb: 'databases' in indexedDB ? (await indexedDB.databases()).length : 0,
    caches: 'caches' in window ? (await caches.keys()).length : 0,
  }));
  expect(state).toEqual({ local: 0, session: 0, idb: 0, caches: 0 });
}
