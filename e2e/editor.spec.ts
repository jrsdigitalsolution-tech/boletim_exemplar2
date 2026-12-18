import { expect, expectAccessible, expectNoBrowserPersistence, test } from './fixtures';
import type { Page } from '@playwright/test';
import { isMobileViewport, navLink, nextStudent, saveStatus } from './helpers';

/** 5º aluno (ordem alfabética) do "1º ano A" nos dados sintéticos determinísticos: boletim do 4º bimestre em elaboração. */
const EDITOR = '/turmas/c3/boletins/p4?aluno=s46';

async function openEditor(page: Page) {
  await page.goto(EDITOR);
  await expect(page.getByRole('form', { name: /Boletim de/ })).toBeVisible();
  await expect(page.locator('main').getByText('Em elaboração').first()).toBeVisible();
}

async function gradeTrabalho(page: Page, value: string) {
  await page.getByRole('button', { name: /Situação — Trabalho/ }).click();
  await page.getByRole('option', { name: 'Lançada' }).click();
  const field = page.getByLabel('Nota — Trabalho');
  // Digitação real (tecla a tecla), como um professor faria; `fill` injeta o valor de uma vez
  // e é intermitente no Firefox com campos numéricos controlados.
  await field.click();
  await field.press('ControlOrMeta+a');
  await field.pressSequentially(value);
  await field.blur();
}

test.describe('editor de boletins — ensino fundamental', () => {
  test('salvamento automático persiste no servidor e calcula a prévia', async ({ page }) => {
    await openEditor(page);
    await expectAccessible(page, 'editor');
    await expect(page.getByText('Vale 3 pontos').first()).toBeVisible(); // soma de pontos: valor da atividade
    await gradeTrabalho(page, '1,5');
    await expect(saveStatus(page)).toHaveAttribute('data-status', 'saved', { timeout: 8000 });

    // Sai e volta sem recarregar: o valor veio do "servidor".
    await navLink(page, 'Turmas').click();
    await expect(page.getByRole('heading', { name: 'Turmas', level: 1 })).toBeVisible();
    await page.goBack();
    await expect(page.getByLabel('Nota — Trabalho')).toHaveValue('1,5');
    await page.getByRole('button', { name: 'Histórico' }).click();
    await expect(page.getByRole('dialog', { name: 'Histórico de alterações' })).toContainText('Rascunho salvo automaticamente');
    await expectNoBrowserPersistence(page);
  });

  test('"Próximo aluno" logo após editar salva e avança sem diálogo de bloqueio indevido', async ({ page }) => {
    await openEditor(page);
    const opinion = page.getByRole('textbox', { name: 'Parecer pedagógico geral' });
    await opinion.fill('Texto digitado e salvo ao trocar de aluno (fictício).');
    const from = page.url();
    await nextStudent(page); // antes do debounce de 1,5 s
    await expect(page).not.toHaveURL(from);
    await expect(page.getByRole('dialog', { name: 'Alterações ainda não salvas' })).toHaveCount(0);
    await page.goBack();
    await expect(page.getByRole('textbox', { name: 'Parecer pedagógico geral' })).toHaveValue('Texto digitado e salvo ao trocar de aluno (fictício).');
  });

  test('nota fora da escala é sinalizada, não é salva e a saída é protegida', async ({ page }) => {
    await openEditor(page);
    await gradeTrabalho(page, '11');
    await expect(page.getByText('Nota entre 0 e 10')).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: 'valores inválidos' })).toBeVisible();
    await expect(saveStatus(page)).toHaveAttribute('data-status', 'dirty');
    await expect(page.getByRole('button', { name: 'Enviar para revisão' })).toBeDisabled();

    await navLink(page, 'Turmas').click();
    const dialog = page.getByRole('dialog', { name: 'Alterações ainda não salvas' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Continuar editando' }).click();
    await expect(page).toHaveURL(/boletins/);
    await expect(page.getByLabel('Nota — Trabalho')).toHaveValue('11');
  });

  test('soma de pontos: nota acima do valor da atividade é sinalizada e não é salva', async ({ page }) => {
    await openEditor(page);
    await gradeTrabalho(page, '4');
    await expect(page.getByText('Esta atividade vale até 3 pontos')).toBeVisible();
    await expect(saveStatus(page)).toHaveAttribute('data-status', 'dirty');
  });

  test('sem conexão: nada é perdido e o salvamento acontece quando a conexão volta', async ({ page, context }) => {
    await openEditor(page);
    // Recursos carregados após a primeira pintura (papel de parede) terminam antes de cair a conexão.
    await page.locator('html[data-wallpaper-shown]').waitFor({ state: 'attached' });
    await page.waitForLoadState('networkidle');
    await context.setOffline(true);
    const opinion = page.getByRole('textbox', { name: 'Parecer pedagógico geral' });
    await opinion.fill('Registro feito sem conexão (fictício).');
    await expect(saveStatus(page)).toHaveAttribute('data-status', 'offline', { timeout: 8000 });
    await expect(page.getByRole('alert').filter({ hasText: 'sem conexão' })).toBeVisible();
    await expectNoBrowserPersistence(page);
    await context.setOffline(false);
    await expect(saveStatus(page)).toHaveAttribute('data-status', 'saved', { timeout: 8000 });
    await expect(opinion).toHaveValue('Registro feito sem conexão (fictício).');
  });

  test('edição simultânea gera conflito explícito, sem sobrescrita silenciosa @desktop', async ({ page }) => {
    await openEditor(page);
    await page.getByRole('button', { name: 'Simular edição simultânea (demo)' }).click();
    await expect(page.getByText('Edição simultânea simulada')).toBeVisible();
    await page.getByRole('textbox', { name: 'Parecer pedagógico geral' }).fill('Minha versão do parecer (fictício).');
    const dialog = page.getByRole('alertdialog', { name: 'Este boletim foi alterado por outra pessoa' });
    await expect(dialog).toBeVisible({ timeout: 8000 });
    await expect(dialog).toContainText('Ajuste simultâneo feito pela coordenação');
    await expect(dialog).toContainText('Minha versão do parecer');
    await expectAccessible(page, 'diálogo de conflito');
    await dialog.getByRole('button', { name: 'Manter minhas alterações' }).click();
    await expect(saveStatus(page)).toHaveAttribute('data-status', 'saved', { timeout: 8000 });
  });

  test('pré-visualização identifica documento não oficial', async ({ page }) => {
    await openEditor(page);
    await page.getByRole('button', { name: 'Pré-visualizar' }).click();
    const dialog = page.getByRole('dialog', { name: 'Pré-visualização' });
    await expect(dialog.getByRole('note')).toContainText('documento não oficial');
    await expectAccessible(page, 'pré-visualização');
  });

  test('navegação entre alunos salva antes de trocar', async ({ page }) => {
    await openEditor(page);
    const name = await page.getByRole('heading', { level: 1 }).textContent();
    await nextStudent(page);
    await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(name!);
    await expect(page.getByText('6 de')).toBeVisible();
  });
});

test.describe('editor — educação infantil', () => {
  test('registro qualitativo por campos de experiências, sem campo de nota', async ({ page }) => {
    await page.goto('/turmas/c1/boletins/p4');
    await expect(page.getByRole('form', { name: /Boletim de/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'O eu, o outro e o nós' })).toBeVisible();
    await expect(page.getByLabel(/^Nota/)).toHaveCount(0);
    if (isMobileViewport(page)) {
      // Celular: orientação sob demanda (ⓘ) em painel inferior.
      await page.getByRole('button', { name: 'Como registrar na Educação Infantil' }).click();
      await expect(page.getByRole('dialog').getByText('não geram nota, aprovação, reprovação ou comparação')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
    } else {
      await expect(page.getByText('não geram nota, aprovação, reprovação ou comparação')).toBeVisible();
    }
    await expectAccessible(page, 'editor infantil');
    const group = page.getByRole('radiogroup', { name: /^(Como a criança tem se desenvolvido neste campo|Desenvolvimento no campo)$/ }).first();
    await group.getByText('Em desenvolvimento').click();
    await expect(saveStatus(page)).toHaveAttribute('data-status', 'saved', { timeout: 8000 });
  });
});

test.describe('perfil do aluno — parecer pedagógico', () => {
  test('quem edita o boletim grava o parecer pelo perfil e o editor recebe o mesmo texto', async ({ page }) => {
    await page.goto('/alunos/s46?aba=boletim');
    const region = page.getByRole('region', { name: /^Documento oficial/ });
    await expect(region.getByRole('button', { name: 'Baixar prévia' })).toBeVisible(); // só o ícone, com nome acessível
    await expect(region.getByRole('note')).toContainText('documento não oficial');
    const text = 'Parecer registrado pelo perfil do aluno (fictício).';
    await page.getByRole('textbox', { name: 'Parecer pedagógico geral' }).fill(text);
    await expect(saveStatus(page)).toHaveAttribute('data-status', 'saved', { timeout: 8000 });
    await expectAccessible(page, 'perfil — parecer editável');
    await region.getByRole('link', { name: 'Abrir no editor' }).click();
    await expect(page.getByRole('form', { name: /Boletim de/ })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Parecer pedagógico geral' })).toHaveValue(text);
    await expectNoBrowserPersistence(page);
  });
});
