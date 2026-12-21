import { expect, expectAccessible, test } from './fixtures';
import { openProfileSection, profileSection } from './helpers';

test.describe('revisão e publicação (gestão)', () => {
  test('publicar gera versão oficial com hash íntegro e bloqueia edição', async ({ page }) => {
    await page.goto('/revisao');
    await expect(page.getByRole('heading', { name: 'Revisão e publicação' })).toBeVisible();
    // Audita a lista já carregada (itens entram com animação após a resposta da API).
    await expect(page.getByRole('button', { name: 'Publicar' }).first()).toBeVisible();
    await expectAccessible(page, 'revisão');

    const item = page.getByRole('listitem').filter({ has: page.getByRole('button', { name: 'Publicar' }) }).first();
    const student = (await item.getByRole('link').textContent())!.trim();
    await item.getByRole('button', { name: 'Publicar' }).click();
    const dialog = page.getByRole('dialog', { name: 'Publicar boletim oficial' });
    await expect(dialog).toContainText('versão oficial imutável');
    // Duplo clique: a chave de idempotência garante uma única versão.
    await dialog.getByRole('button', { name: 'Publicar', exact: true }).dblclick();
    await expect(page.getByText(/Publicado — versão 1/)).toHaveCount(1);
    // Saiu da fila: publicado não volta para revisão.
    await expect(page.getByRole('link', { name: student, exact: true })).toHaveCount(0);
  });

  test('aprovar e devolver exigem as condições da máquina de estados', async ({ page }) => {
    await page.goto('/revisao');
    const toApprove = page.getByRole('listitem').filter({ has: page.getByRole('button', { name: 'Aprovar' }) });
    await toApprove.first().getByRole('button', { name: 'Aprovar' }).click();
    await expect(page.getByText('Boletim aprovado')).toBeVisible();

    await toApprove.first().getByRole('button', { name: 'Devolver' }).click();
    const dialog = page.getByRole('dialog', { name: 'Devolver para correção' });
    const confirm = dialog.getByRole('button', { name: 'Devolver' });
    await expect(confirm).toBeDisabled();
    await dialog.getByRole('textbox', { name: 'Motivo da devolução' }).fill('Completar o parecer de Ciências (fictício).');
    await confirm.click();
    await expect(page.getByText('Devolvido para correção')).toBeVisible();
  });

  test('histórico do aluno publicado mostra versão vigente e integridade verificada', async ({ page }) => {
    await page.goto('/revisao');
    const item = page.getByRole('listitem').filter({ has: page.getByRole('button', { name: 'Publicar' }) }).first();
    const link = item.getByRole('link');
    const href = await link.getAttribute('href');
    await item.getByRole('button', { name: 'Publicar' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Publicar', exact: true }).click();
    await expect(page.getByText(/Publicado — versão/)).toBeVisible();

    // navegação client-side para manter os dados em memória
    await page.evaluate((u) => {
      window.history.pushState({}, '', u.replace('aba=boletim', 'aba=historico'));
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, href!);
    await expect(profileSection(page, 'Histórico')).toBeVisible();
    await expect(page.getByText('3º trimestre · versão 1')).toBeVisible();
    await expect(page.getByText('Vigente').first()).toBeVisible();
    await expect(page.getByText('Integridade verificada').first()).toBeVisible();
    await expect(page.getByText('Conteúdo divergente do hash')).toHaveCount(0);

    await openProfileSection(page, 'Boletim atual');
    await expect(page.getByText(/^(Versão publicada\.|Família já vê)/)).toBeVisible(); // celular: frase curta
    await expect(page.getByRole('link', { name: 'Abrir no editor' })).toHaveCount(0);
    await expect(page.getByRole('textbox', { name: 'Parecer pedagógico geral' })).toHaveCount(0); // publicado: parecer só para leitura
  });
});
