import { expect, expectAccessible, expectNoBrowserPersistence, switchProfile, test } from './fixtures';
import { clientNavigate } from './helpers';

// Cadastro é tela de computador primeiro (decisão do dono, 21/12/2026).
test.describe('cadastros da secretaria @desktop', () => {
  test('nova ficha: valida, salva e aparece na lista', async ({ page }) => {
    await page.goto('/cadastros');
    await expect(page.getByRole('heading', { level: 1, name: 'Cadastros' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /\d+ fichas/ })).toBeVisible();
    await expectAccessible(page, 'lista de fichas');

    await page.getByRole('link', { name: 'Nova ficha de aluno' }).click();
    await page.getByRole('button', { name: 'Salvar ficha' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'precisam de correção' })).toBeVisible();
    await expect(page.getByText('Escreva o nome completo').first()).toBeVisible();

    await page.getByRole('textbox', { name: 'Nome completo' }).first().fill('Aluna Teste Fictícia');
    await page.getByLabel('Data de nascimento').fill('2019-04-12');
    await page.getByRole('textbox', { name: 'Matrícula' }).fill('2026-77001');
    await page.getByRole('button', { name: /Turma/ }).click();
    await page.getByRole('option', { name: '1º ano A' }).click();
    const guardian = page.locator('#sec-responsaveis fieldset').first();
    await guardian.getByRole('textbox', { name: 'Nome completo' }).fill('Responsável Teste Fictícia');
    await guardian.getByRole('textbox', { name: 'Celular' }).fill('(85) 99999-0000');
    await expectAccessible(page, 'ficha nova');
    await page.getByRole('button', { name: 'Salvar ficha' }).click();

    await expect(page.getByRole('status').filter({ hasText: 'Tudo salvo' })).toBeVisible();
    await expect(page).toHaveURL(/\/cadastros\/alunos\/s\d+$/);
    await expect(page.getByRole('link', { name: /Endereço/ })).toContainText('Falta preencher');
    await page.getByRole('link', { name: 'Voltar à lista' }).click();
    await page.getByRole('searchbox', { name: 'Buscar aluno por nome ou matrícula' }).fill('77001');
    const row = page.getByRole('row', { name: /Aluna Teste Fictícia/ });
    await expect(row).toContainText('Falta: endereço, certidão');
    await expectNoBrowserPersistence(page);
  });

  test('sair com alterações pede confirmação', async ({ page }) => {
    await page.goto('/cadastros/alunos/s18');
    await page.getByRole('textbox', { name: 'Complemento' }).fill('Casa 2');
    await page.getByRole('link', { name: 'Voltar à lista' }).click();
    const dialog = page.getByRole('alertdialog', { name: 'Sair sem salvar?' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Continuar editando' }).click();
    await expect(page.getByRole('textbox', { name: 'Complemento' })).toHaveValue('Casa 2');
  });

  test('ficha da equipe: convite para professor, só ficha para colaborador', async ({ page }) => {
    await page.goto('/cadastros?aba=equipe');
    await page.getByRole('button', { name: 'Nova ficha da equipe' }).click();
    let dialog = page.getByRole('dialog', { name: 'Nova ficha da equipe' });
    await dialog.getByRole('textbox', { name: 'Nome completo' }).fill('Professora Convidada Teste');
    await dialog.getByRole('textbox', { name: 'E-mail' }).fill('convidada@escola.example');
    await dialog.getByRole('button', { name: 'Salvar ficha' }).click();
    await expect(dialog.getByText('Escolha ao menos uma turma')).toBeVisible();
    await dialog.getByText('1º ano A', { exact: true }).click();
    await expectAccessible(page, 'ficha da equipe');
    await dialog.getByRole('button', { name: 'Salvar ficha' }).click();
    await expect(dialog).toBeHidden();
    const row = page.getByRole('row', { name: /Professora Convidada Teste/ });
    await expect(row).toContainText('Convite até');
    await expect(row).toContainText('co•••@escola.example');

    await page.getByRole('button', { name: 'Nova ficha da equipe' }).click();
    dialog = page.getByRole('dialog', { name: 'Nova ficha da equipe' });
    await dialog.getByRole('textbox', { name: 'Nome completo' }).fill('Porteiro Fictício Teste');
    await dialog.getByRole('button', { name: /Função/ }).click();
    await page.getByRole('option', { name: 'Portaria' }).click();
    await expect(dialog.getByText('Portaria não entra no sistema')).toBeVisible();
    await dialog.getByRole('button', { name: 'Salvar ficha' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('row', { name: /Porteiro Fictício Teste/ })).toContainText('Sem acesso ao sistema');

    await switchProfile(page, 'Professor(a)');
    await expect(page.getByRole('link', { name: 'Cadastros' })).toHaveCount(0);
    await clientNavigate(page, '/cadastros');
    await expect(page).toHaveURL(/\/turmas$/); // sem permissão, volta para as turmas
  });

  test('ficha da turma: nova turma com professor aparece em Turmas', async ({ page }) => {
    await page.goto('/cadastros?aba=turmas');
    await page.getByRole('button', { name: 'Nova turma' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nova turma' });
    await dialog.getByRole('button', { name: 'Salvar turma' }).click();
    await expect(dialog.getByText('Escreva o nome da turma')).toBeVisible();
    await dialog.getByRole('textbox', { name: 'Nome da turma' }).fill('2º ano C');
    await dialog.getByRole('button', { name: /Etapa/ }).click();
    await page.getByRole('option', { name: 'Ensino Fundamental — Anos Iniciais' }).click();
    await dialog.locator('label', { has: page.getByRole('radio', { name: 'Estrela' }) }).click();
    await expect(dialog.getByRole('radio', { name: 'Estrela' })).toBeChecked();
    await dialog.getByRole('group', { name: 'Professores' }).locator('label').first().click();
    await expectAccessible(page, 'ficha da turma');
    await dialog.getByRole('button', { name: 'Salvar turma' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('row', { name: /2º ano C/ })).toContainText('Anos Iniciais');
    await clientNavigate(page, '/turmas');
    await expect(page.getByText('2º ano C').first()).toBeVisible();
  });

  test('ficha da matéria: nova matéria só nos Anos Finais', async ({ page }) => {
    await page.goto('/cadastros?aba=materias');
    await page.getByRole('button', { name: 'Nova matéria' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nova matéria' });
    await dialog.getByRole('textbox', { name: 'Nome da matéria' }).fill('Ensino Religioso');
    await dialog.getByRole('button', { name: 'Salvar matéria' }).click();
    await expect(dialog.getByText('Escolha ao menos uma etapa')).toBeVisible();
    await dialog.getByText('Anos Finais (6º ao 9º ano)').click();
    await expectAccessible(page, 'ficha da matéria');
    await dialog.getByRole('button', { name: 'Salvar matéria' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('row', { name: /Ensino Religioso/ })).toContainText('Sem notas');
  });
});
