import { expect, expectAccessible, switchProfile, test } from './fixtures';
import { clientNavigate } from './helpers';

// Financeiro é tela de computador primeiro e só da gestão (decisão do dono, 21/12/2026).
test.describe('financeiro da gestão @desktop', () => {
  test('registra uma saída e ela aparece nos lançamentos do mês', async ({ page }) => {
    await page.goto('/financeiro');
    await expect(page.getByRole('heading', { name: '2026 mês a mês' })).toBeVisible();
    await expectAccessible(page, 'fluxo de caixa');

    // Lançamentos ficam numa subpágina, aberta pelo mês do resumo
    await page.getByRole('button', { name: /^Nov ?, Novembro de 2026: ver lançamentos/ }).click();
    await expect(page).toHaveURL(/aba=lancamentos&mes=2026-11/);
    await expect(page.getByRole('tab', { name: 'Lançamentos', selected: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Novembro de 2026' })).toBeVisible();
    await page.getByRole('button', { name: 'Próximo mês' }).click();
    await expect(page.getByRole('heading', { name: 'Dezembro de 2026' })).toBeVisible();
    await expectAccessible(page, 'lançamentos do mês');

    await page.getByRole('button', { name: 'Novo lançamento' }).click();
    const dialog = page.getByRole('dialog', { name: 'Novo lançamento' });
    await dialog.getByRole('textbox', { name: 'Descrição' }).fill('Conserto do portão');
    await dialog.getByRole('textbox', { name: 'Valor (R$)' }).fill('abc');
    await dialog.getByRole('button', { name: 'Salvar' }).click();
    await expect(dialog.getByText('Use o formato 1.234,56')).toBeVisible();
    await dialog.getByRole('textbox', { name: 'Valor (R$)' }).fill('1.250,00');
    await dialog.getByRole('button', { name: 'Salvar' }).click();
    await expect(dialog).toBeHidden();

    const lista = page.getByRole('region', { name: 'Lançamentos de Dezembro de 2026' });
    await expect(lista.getByRole('row', { name: /Conserto do portão.*R\$ 1\.250,00/ })).toBeVisible();
  });

  test('registra acordo e dá baixa numa mensalidade vencida', async ({ page }) => {
    await page.goto('/financeiro?aba=inadimplencia');
    await expect(page.getByRole('heading', { name: 'Mensalidades vencidas' })).toBeVisible();
    await expectAccessible(page, 'inadimplência');
    // lista paginada: 10 por página
    await expect(page.getByRole('button', { name: /^Abrir conta de / })).toHaveCount(10);
    await page.getByRole('navigation', { name: 'Paginação dos alunos' }).getByRole('button', { name: 'Página 2' }).click();
    await expect(page.getByRole('button', { name: /^Abrir conta de / })).toHaveCount(10);
    await page.getByRole('navigation', { name: 'Paginação dos alunos' }).getByRole('button', { name: 'Página 1' }).click();

    await page.getByRole('button', { name: /^Abrir conta de / }).first().click();
    const conta = page.getByRole('dialog').first();
    await conta.getByRole('button', { name: 'Registrar contato' }).click();
    const contato = page.getByRole('dialog', { name: 'Registrar contato' });
    await contato.getByText('Acordo', { exact: true }).click();
    await contato.getByRole('button', { name: 'Salvar' }).click();
    await expect(contato.getByText('Informe a data combinada')).toBeVisible();
    await contato.getByLabel('Primeiro pagamento').fill('2026-12-28');
    await contato.getByRole('button', { name: 'Salvar' }).click();
    await expect(contato).toBeHidden();
    await expect(conta.getByText(/Acordo de pagamento/).first()).toBeVisible();
    await expect(conta.getByText('Em acordo').first()).toBeVisible();

    await conta.getByRole('button', { name: /^Dar baixa na mensalidade de / }).first().click();
    await page.getByRole('dialog', { name: 'Dar baixa na mensalidade' }).getByRole('button', { name: 'Confirmar baixa' }).click();
    await expect(page.getByRole('dialog', { name: 'Dar baixa na mensalidade' })).toBeHidden();
    await expect(conta.getByText(/^Paga em /).first()).toBeVisible();
  });

  test('professora não vê o financeiro', async ({ page }) => {
    await page.goto('/turmas');
    await switchProfile(page, 'Professor(a)');
    await expect(page.getByRole('link', { name: 'Financeiro' })).toHaveCount(0);
    await clientNavigate(page, '/financeiro');
    await expect(page).toHaveURL(/\/turmas$/);
  });
});
