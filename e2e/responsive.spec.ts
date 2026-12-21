import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/**
 * Responsividade: em cada viewport e em cada tela verifica
 *  1. nenhuma rolagem horizontal do documento;
 *  2. nenhum elemento visível vazando da viewport (fora de regiões roláveis intencionais);
 *  3. barras fixas (abas/ações) nunca cobrem o fim do conteúdo;
 *  4. alvos de toque ≥ 24 px (WCAG 2.5.8) em telas de toque.
 */
type PageCheck = string | [path: string, label: string, act: (page: Page) => Promise<void>];
const PAGES: PageCheck[] = [
  '/painel',
  '/turmas',
  '/turmas/c3',
  '/turmas/c3/boletins/p3',
  '/turmas/c1/boletins/p3',
  '/alunos/s40',
  '/alunos/s40?aba=presenca',
  '/revisao',
  '/turmas/c3/chamada',
  // Modo de edição da chamada (seletores por aluno + barra de ações fixa).
  ['/turmas/c3/chamada', 'correção', (p) => p.getByRole('button', { name: 'Corrigir chamada' }).click()],
];
const VIEWPORTS: [string, number, number][] = [
  ['celular pequeno', 320, 640],
  ['celular', 360, 780],
  ['iPhone', 390, 844],
  ['celular grande', 430, 932],
  ['tablet pequeno', 600, 960],
  ['tablet retrato', 768, 1024],
  ['tablet grande', 820, 1180],
  ['tablet paisagem', 1024, 768],
  ['notebook', 1280, 800],
  ['desktop', 1440, 900],
  ['full HD', 1920, 1080],
  ['QHD', 2560, 1440],
  ['celular paisagem', 844, 390],
  ['celular paisagem pequeno', 667, 375],
];

async function settle(page: Page) {
  await expect(page.locator('main h1').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(() =>
    [...document.querySelectorAll<HTMLElement>('[style*="opacity"]')].every((el) => el.style.opacity === '' || el.style.opacity === '1'),
  );
}

async function layoutProblems(page: Page, touch: boolean) {
  return page.evaluate((checkTouch) => {
    const problems: string[] = [];
    const vw = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > vw + 1) problems.push(`rolagem horizontal: ${document.documentElement.scrollWidth}px > ${vw}px`);

    const clipped = (el: Element) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const ox = getComputedStyle(p).overflowX;
        if (ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip') return true;
      }
      return false;
    };
    const label = (el: Element) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${String(el.className).split(' ')[0] ?? ''} "${(el.textContent ?? '').trim().slice(0, 30)}"`;

    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === 'hidden') continue;
      if (el.closest('.sr-only, .skip-link')) continue;
      if ((r.right > vw + 1 || r.left < -1) && !clipped(el)) problems.push(`vaza da viewport (${Math.round(r.left)}–${Math.round(r.right)}): ${label(el)}`);
    }

    if (checkTouch) {
      for (const el of document.querySelectorAll('main button, main a, main [role="tab"], main [role="radio"], nav a, nav button')) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || el.closest('p, .sr-only')) continue;
        if (r.width < 24 || r.height < 24) problems.push(`alvo de toque pequeno (${Math.round(r.width)}×${Math.round(r.height)}): ${label(el)}`);
      }
    }
    return problems.slice(0, 8);
  }, touch);
}

async function fixedBarsCoverContent(page: Page) {
  return page.evaluate(async () => {
    const root = document.scrollingElement!;
    // Rola até o fim e espera a altura estabilizar (conteúdo carregado sob demanda).
    for (let h = -1; h !== root.scrollHeight; ) {
      h = root.scrollHeight;
      root.scrollTop = h;
      await new Promise((r) => setTimeout(r, 200));
    }
    const pinned = (e: Element | null): boolean => {
      for (let p = e; p; p = p.parentElement) if (['sticky', 'fixed', 'absolute'].includes(getComputedStyle(p).position)) return true;
      return false;
    };
    const visible = (e: Element) => {
      const r = e.getBoundingClientRect();
      return r.height > 0 && r.width > 0 && getComputedStyle(e).visibility !== 'hidden';
    };
    // Conteúdo = folhas visíveis do <main> fora de barras fixas/sticky e de camadas absolutas (ex.: tooltips).
    const leaves = [...document.querySelectorAll('main *')].filter((e) => e.children.length === 0 && visible(e) && !pinned(e));
    const bottom = Math.max(...leaves.map((e) => e.getBoundingClientRect().bottom));
    const bars = [...document.querySelectorAll('nav[aria-label="Navegação principal (móvel)"], main footer')].filter((b) => {
      const cs = getComputedStyle(b);
      return cs.display !== 'none' && (cs.position === 'fixed' || cs.position === 'sticky');
    });
    const top = Math.min(window.innerHeight, ...bars.map((b) => b.getBoundingClientRect().top));
    return bottom > top + 1 ? `último conteúdo (${Math.round(bottom)}px) coberto por barra fixa (${Math.round(top)}px)` : null;
  });
}

test.describe('responsividade em todas as telas @desktop', () => {
  test.skip(({ browserName }) => browserName === 'firefox', 'Layout verificado em Chromium e WebKit (motores de Android/iOS)');
  for (const [name, width, height] of VIEWPORTS) {
    test(`${name} (${width}×${height})`, async ({ page }) => {
      test.setTimeout(180_000);
      await page.setViewportSize({ width, height });
      for (const check of PAGES) {
        const [path, label, act] = typeof check === 'string' ? [check, '', null] : check;
        const where = `${path}${label && ` (${label})`} @ ${width}×${height}`;
        await page.goto(path);
        await settle(page);
        if (act) {
          await act(page);
          await settle(page);
        }
        const problems = await layoutProblems(page, width < 768 || height < 500);
        expect(problems, where).toEqual([]);
        expect(await fixedBarsCoverContent(page), where).toBeNull();
      }
    });
  }
});

test.describe('áreas seguras (notch, ilha dinâmica, barra de gestos)', () => {
  test.skip(({ browserName }) => browserName === 'firefox');
  const simulate = (page: Page, insets: { top: number; right: number; bottom: number; left: number }) =>
    page.addStyleTag({
      content: `:root{--safe-top:${insets.top}px;--safe-right:${insets.right}px;--safe-bottom:${insets.bottom}px;--safe-left:${insets.left}px}`,
    });

  test('retrato: conteúdo fora do notch e da barra de gestos', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/turmas/c3/boletins/p3');
    await settle(page);
    await simulate(page, { top: 47, right: 0, bottom: 34, left: 0 });
    // Sem cabeçalho no celular: o topo da página (voltar e ações) começa abaixo do notch.
    const pageTop = await page.getByRole('main').locator('header').first().locator(':is(a, button)').filter({ visible: true }).evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
    expect(pageTop.length).toBeGreaterThan(0);
    expect(Math.min(...pageTop)).toBeGreaterThanOrEqual(47);
    const r = await page.evaluate(() => {
      const tabs = [...document.querySelectorAll('nav[aria-label="Navegação principal (móvel)"] a')].map((a) => a.getBoundingClientRect());
      window.scrollTo(0, 600);
      return { tabsBottom: Math.max(...tabs.map((t) => t.bottom)), vh: window.innerHeight };
    });
    expect(r.tabsBottom).toBeLessThanOrEqual(r.vh - 34 + 1);
    await page.waitForTimeout(150);
    await expect(page.getByRole('button', { name: /^Conta e perfil de demonstração — protótipo com dados fictícios/ })).toBeVisible(); // selo sempre visível
    const footerBottom = await page.locator('footer').last().evaluate((f) => f.getBoundingClientRect().bottom);
    const tabTop = await page.locator('nav[aria-label="Navegação principal (móvel)"]').evaluate((n) => n.getBoundingClientRect().top);
    expect(footerBottom).toBeLessThanOrEqual(tabTop); // barra de ações acima da barra de abas
  });

  test('paisagem: conteúdo fora das laterais do notch', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/turmas');
    await settle(page);
    await simulate(page, { top: 0, right: 47, bottom: 21, left: 47 });
    const r = await page.evaluate(() => {
      const items = [...document.querySelectorAll('main h1, main a, aside a')].map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0);
      return { minLeft: Math.min(...items.map((b) => b.left)), maxRight: Math.max(...items.map((b) => b.right)), vw: document.documentElement.clientWidth };
    });
    expect(r.minLeft).toBeGreaterThanOrEqual(47);
    expect(r.maxRight).toBeLessThanOrEqual(r.vw - 47 + 1);
  });
});

test.describe('padrões de app no celular', () => {
  test.use({ viewport: { width: 360, height: 780 }, hasTouch: true });
  test.skip(({ browserName }) => browserName === 'firefox');

  test('modal abre como bottom sheet de largura total', async ({ page }) => {
    await page.goto('/turmas/c3/boletins/p3');
    await settle(page);
    await page.getByRole('button', { name: 'Pré-visualizar' }).click();
    const dialog = page.getByRole('dialog', { name: 'Pré-visualização' });
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(400);
    const box = await page.locator('[role="dialog"]').evaluate((d) => d.parentElement!.getBoundingClientRect());
    expect(Math.round(box.left)).toBe(0);
    expect(Math.round(box.width)).toBe(360);
    expect(Math.round(box.bottom)).toBe(780);
  });

  test('chamada: seletor de largura total com alvos de 44 px e ações acima das abas', async ({ page }) => {
    await page.goto('/turmas/c3/chamada');
    await settle(page);
    await page.getByRole('button', { name: 'Corrigir chamada' }).click();
    const group = page.getByRole('radiogroup', { name: /^Presença de/ }).first();
    const row = page.locator('ul[aria-label="Alunos da turma"] > li').first();
    const [g, r] = await Promise.all([group.boundingBox(), row.boundingBox()]);
    expect(g!.width).toBeGreaterThan(r!.width - 40); // linha nativa: nome em cima, seletor ocupando a largura
    const segments = await group.locator('label').evaluateAll((ls) => ls.map((l) => l.getBoundingClientRect()));
    expect(Math.min(...segments.map((b) => b.height))).toBeGreaterThanOrEqual(43.9); // 44 px, com folga de arredondamento subpixel
    expect(Math.max(...segments.map((b) => b.width)) - Math.min(...segments.map((b) => b.width))).toBeLessThan(2); // segmentos iguais
    const footerBottom = await page.locator('main footer').evaluate((f) => f.getBoundingClientRect().bottom);
    const tabTop = await page.locator('nav[aria-label="Navegação principal (móvel)"]').evaluate((n) => n.getBoundingClientRect().top);
    expect(footerBottom).toBeLessThanOrEqual(tabTop);
  });

  test('barra de abas inferior visível e navegação principal lateral oculta', async ({ page }) => {
    await page.goto('/turmas');
    await settle(page);
    await expect(page.getByRole('navigation', { name: 'Navegação principal (móvel)' })).toBeVisible();
    await expect(page.locator('aside[aria-label="Navegação principal"]')).toBeHidden();
  });
});
