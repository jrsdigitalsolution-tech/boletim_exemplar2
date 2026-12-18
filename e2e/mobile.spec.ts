import type { Page } from '@playwright/test';
import { expect, expectAccessible, test } from './fixtures';

/**
 * Experiência nativa do celular (< 768 px): título grande que encolhe para a barra, botão voltar,
 * ações em ícones, filtros em chips com painel inferior, faixa de alunos com gesto de deslizar
 * e abas fixas. O desktop não muda (coberto pelas demais suítes).
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
test.skip(({ browserName }) => browserName === 'firefox', 'Experiência móvel verificada nos motores de Android (Chromium) e iOS (WebKit)');

const bar = (page: Page) => page.locator('[data-topbar]');

async function ready(page: Page, url: string) {
  await page.goto(url);
  await expect(page.locator('main h1').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
}

/** Deslize horizontal com toque real (CDP), só no Chromium. */
async function swipe(page: Page, fromX: number, toX: number, y: number) {
  const cdp = await page.context().newCDPSession(page);
  const point = (x: number) => [{ x, y, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(fromX) });
  for (let i = 1; i <= 8; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(fromX + ((toX - fromX) * i) / 8) });
    await page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('nenhuma tela alarga a página no celular real (sem zoom-out automático nem rolagem lateral)', async ({ browser, browserName }) => {
  // isMobile respeita o meta viewport como o Chrome do Android: conteúdo que escapa da rolagem
  // interna (ex.: texto absoluto de leitor de tela) expandiria a área de layout e "afastaria" a página.
  test.setTimeout(90_000);
  const ctx = await browser.newContext({ viewport: { width: 412, height: 839 }, isMobile: browserName === 'chromium', hasTouch: true, deviceScaleFactor: 2.625 });
  const page = await ctx.newPage();
  for (const url of ['/painel', '/turmas', '/turmas/c3', '/turmas/c3/chamada', '/turmas/c3/boletins/p4', '/turmas/c1/boletins/p4', '/alunos/s40', '/revisao']) {
    await ready(page, url);
    expect(await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth]), url).toEqual([412, 412]);
  }
  await ctx.close();
});

test('título grande encolhe para a barra ao rolar; trilha vira "voltar" e ações viram ícones', async ({ page }) => {
  // Tela baixa: com o carrossel de passaportes, a página da turma cabe inteira numa tela alta e não rola.
  await page.setViewportSize({ width: 412, height: 640 });
  await ready(page, '/turmas/c3');
  await expect(page.getByRole('navigation', { name: 'Trilha de navegação' })).toBeHidden();
  await expect(bar(page)).not.toHaveAttribute('data-collapsed');
  const action = bar(page).getByRole('link', { name: 'Preencher boletins — 4º bimestre' });
  await expect(action).toBeVisible();
  await expect(action).toHaveText(/^boletins$/i, { useInnerText: true }); // só a palavra-chave visível; nome acessível completo
  expect((await action.boundingBox())!.width).toBeLessThanOrEqual(140); // pílula compacta

  await page.mouse.wheel(0, 500);
  await expect(bar(page)).toHaveAttribute('data-collapsed', 'true');
  await expect(bar(page).getByText('1º ano A', { exact: true })).toBeVisible();

  await bar(page).getByRole('link', { name: 'Voltar para Turmas' }).click();
  await expect(page.getByRole('heading', { name: 'Turmas', level: 1 })).toBeVisible();
  await expect(bar(page).getByRole('link', { name: /^Voltar/ })).toHaveCount(0); // raiz: marca no lugar do voltar
});

test('painel: ícone de filtros abre os campos em painel inferior', async ({ page }) => {
  await ready(page, '/painel');
  const button = page.getByRole('button', { name: 'Filtros', exact: true });
  await button.click();
  const sheet = page.getByRole('dialog', { name: 'Filtros do painel' });
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('[class*="modalContext"]')).toHaveText('4º bimestre'); // linha de contexto
  await page.waitForTimeout(400); // fim da animação de entrada
  const box = await sheet.evaluate((d) => d.parentElement!.getBoundingClientRect());
  expect(Math.round(box.bottom)).toBe(844); // ancorado na base (bottom sheet)
  await expectAccessible(page, 'painel — filtros em painel inferior');
  await sheet.getByRole('button', { name: /Etapa de ensino/ }).click();
  await page.getByRole('option', { name: 'Educação Infantil' }).click();
  await expect(sheet.getByRole('button', { name: 'Limpar filtros' })).toBeVisible();
  await sheet.getByRole('button', { name: 'Ver painel' }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole('button', { name: 'Filtros, 1 alterado' })).toBeVisible();
});

test('editor: faixa de alunos rolável troca de aluno e o atual fica destacado', async ({ page }) => {
  await ready(page, '/turmas/c3/boletins/p4');
  const strip = page.getByRole('navigation', { name: 'Alunos da turma' });
  const current = strip.locator('button[aria-current="page"]');
  await expect(current).toHaveCount(1);
  const first = await page.getByRole('heading', { level: 1 }).textContent();
  await expect(current).toHaveAccessibleName(new RegExp(`^${first} — `));
  await strip.locator('li').nth(3).getByRole('button').click();
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(first!);
  await expect(strip.locator('li').nth(3).getByRole('button')).toHaveAttribute('aria-current', 'page');
  await expect(strip).toContainText('4 de');
  await expectAccessible(page, 'editor (celular)');
});

test('editor: deslizar o cartão para a esquerda avança para o próximo aluno @chromium-touch', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Toque simulado via CDP (Chromium)');
  await ready(page, '/turmas/c3/boletins/p4?aluno=s46');
  const first = await page.getByRole('heading', { level: 1 }).textContent();
  // Gesto sobre o título de uma avaliação (a faixa de chips e os campos de texto ficam fora do gesto).
  const label = (await page.getByText(/^Prova do 4º bimestre$/).first().boundingBox())!;
  await swipe(page, 330, 60, label.y + label.height / 2);
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(first!);
  await expect(page.getByRole('navigation', { name: 'Alunos da turma' })).toContainText('6 de');
  await expect(page.getByRole('dialog')).toHaveCount(0); // salvou antes de trocar, sem bloqueio
});

test('perfil: calendário de presença em carrossel, um mês por vez, navegado pelas setas', async ({ page }) => {
  await ready(page, '/alunos/s40?aba=presenca');
  const label = page.locator('[aria-live="polite"]').filter({ hasText: /de 20\d\d$/ });
  await expect(label).toBeVisible();
  const first = (await label.textContent())!;
  const inView = () => page.getByRole('table').filter({ visible: true }).evaluateAll((ts) => ts.filter((t) => { const r = t.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; }).map((t) => t.querySelector('caption')!.textContent));
  await expect.poll(inView).toEqual([first.toLowerCase()]); // só o mês ativo dentro da tela
  await page.getByRole('button', { name: 'Mês anterior' }).click();
  await expect(label).not.toHaveText(first);
  const second = (await label.textContent())!;
  await expect.poll(inView).toEqual([second.toLowerCase()]);
  await page.getByRole('button', { name: 'Próximo mês' }).click();
  await expect(label).toHaveText(first);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390); // carrossel não alarga a página
  await expectAccessible(page, 'perfil — calendário em carrossel');
});

test('perfil: cada seção abre como subpágina; voltar retorna ao menu; conta e selo abrem painel', async ({ page }) => {
  await ready(page, '/alunos/s40');
  const menu = page.getByRole('navigation', { name: 'Seções do perfil do aluno' });
  await expect(page.getByRole('tablist')).toHaveCount(0); // no celular, menu em lista (sem abas)
  await menu.getByRole('link', { name: /^Boletim atual/ }).click();
  await expect(page).toHaveURL(/aba=boletim/);
  await expect(page.getByRole('heading', { level: 1, name: 'Boletim atual' })).toBeVisible();
  await expect(menu).toHaveCount(0); // a seção ocupa a tela sozinha
  await expect(page.getByRole('region', { name: /^Documento oficial/ }).getByRole('button', { name: /^Baixar/ })).toBeVisible();
  await expect(page.getByRole('article', { name: /Boletim de/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await expectAccessible(page, 'perfil — subpágina do boletim');
  await page.goBack(); // voltar do aparelho retorna ao menu do perfil
  await expect(menu).toBeVisible();

  await page.getByRole('button', { name: /^Conta e perfil de demonstração — protótipo com dados fictícios/ }).click();
  const account = page.getByRole('dialog', { name: 'Conta de demonstração' });
  await expect(account).toContainText('Protótipo com dados fictícios');
  await expect(account.locator('[aria-label="Perfil de demonstração"]')).toBeVisible();
  await expectAccessible(page, 'painel da conta');
});
