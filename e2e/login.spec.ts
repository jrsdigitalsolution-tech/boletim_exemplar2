import { expect, expectAccessible, expectNoBrowserPersistence, test } from './fixtures';

test('login: Google e e-mail e senha, acessível, sem servidor ligado no modo demonstração', async ({ page }) => {
  await page.goto('/entrar');
  await expect(page.getByRole('heading', { level: 1, name: 'Entrar no Semear' })).toBeVisible();
  await expect(page.getByRole('note')).toContainText('ainda não foi ligado ao servidor');
  // Sem Supabase configurado, nada é enviado: os campos e botões ficam desativados.
  await expect(page.getByRole('button', { name: 'Entrar com Google' })).toBeDisabled();
  await expect(page.getByRole('textbox', { name: 'E-mail' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeDisabled();
  await expect(page.getByText('Só entra quem a escola cadastrou.')).toBeVisible();
  await expect(page.getByText('Dados fictícios — protótipo sem validade oficial.')).toBeVisible();
  await expectAccessible(page, 'login');
  await expectNoBrowserPersistence(page);
  await page.getByRole('button', { name: 'Abrir a demonstração' }).click();
  await expect(page).not.toHaveURL(/\/entrar$/);
});
