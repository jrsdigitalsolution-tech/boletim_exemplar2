import { expect, expectAccessible, switchProfile, test } from './fixtures';

// Agenda é tela de computador primeiro (decisão do dono, 21/12/2026).
test.describe('agenda da equipe @desktop', () => {
  test('cria um compromisso pessoal que aparece no dia e no mês', async ({ page }) => {
    await page.goto('/agenda');
    await expect(page.getByRole('heading', { name: 'Agenda do dia' })).toBeVisible();
    await expectAccessible(page, 'agenda');

    await page.getByRole('button', { name: 'Novo compromisso' }).click();
    const dialog = page.getByRole('dialog', { name: 'Novo compromisso' });
    await dialog.getByRole('button', { name: 'Salvar' }).click();
    await expect(dialog.getByText('Escreva o título')).toBeVisible();
    await dialog.getByRole('textbox', { name: 'Título' }).fill('Preparar a reunião de pais');
    await expectAccessible(page, 'novo compromisso');
    await dialog.getByRole('button', { name: 'Salvar' }).click();
    await expect(dialog).toBeHidden();

    const dia = page.getByRole('region', { name: 'Agenda do dia' });
    await expect(dia.getByText('08:00 · Preparar a reunião de pais')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Quadro da semana' }).getByText('08:00 · Preparar a reunião de pais')).toBeVisible();

    await dia.getByRole('button', { name: /Editar: .*Preparar a reunião de pais/ }).click();
    await page.getByRole('dialog', { name: 'Editar compromisso' }).getByRole('button', { name: 'Apagar' }).click();
    await expect(dia.getByText('08:00 · Preparar a reunião de pais')).toHaveCount(0);
  });

  test('professora não publica no calendário da escola', async ({ page }) => {
    await page.goto('/agenda');
    await switchProfile(page, 'Professor(a)');
    await page.getByRole('link', { name: 'Agenda' }).click();
    await page.getByRole('button', { name: 'Novo compromisso' }).click();
    const dialog = page.getByRole('dialog', { name: 'Novo compromisso' });
    await expect(dialog.getByText('Calendário da escola')).toHaveCount(0);
    await expect(dialog.getByRole('button', { name: /Tipo/ })).toBeVisible();
  });
});

// Celular: semana no topo, dia em lista, mês numa folha que sobe e botão "Novo" acima do menu.
test.describe('agenda no celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test.skip(({ browserName }) => browserName === 'firefox', 'Experiência móvel verificada em Chromium e WebKit');

  test('escolhe o dia pelo mês e cria um compromisso pelo botão Novo', async ({ page }) => {
    await page.goto('/agenda');
    await switchProfile(page, 'Professor(a)');
    const dock = page.getByRole('navigation', { name: 'Navegação principal (móvel)' });
    await dock.getByRole('link', { name: 'Agenda' }).click();
    await expect(dock.getByRole('link', { name: 'Alunos' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: /^Hoje/ })).toBeVisible();
    await expectAccessible(page, 'agenda no celular');

    await page.getByRole('button', { name: 'Mês' }).click();
    const sheet = page.getByRole('dialog', { name: 'Escolher dia' });
    await sheet.getByRole('button', { name: /^22 ?, .*22 de dezembro/ }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByRole('heading', { name: /22 de dezembro/ })).toBeVisible();

    await page.getByRole('button', { name: 'Novo', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Novo compromisso' });
    await dialog.getByRole('textbox', { name: 'Título' }).fill('Separar material do recesso');
    await dialog.getByRole('button', { name: 'Salvar' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('region', { name: /22 de dezembro/ }).getByText('08:00 · Separar material do recesso')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
});
