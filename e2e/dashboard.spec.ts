import { expect, expectAccessible, test } from './fixtures';

test.describe('Painel da gestão: resumo geral da escola', () => {
  test('chamada de hoje, financeiro, agenda e boletins resumidos', async ({ page }) => {
    await page.goto('/painel');
    const resumo = page.getByRole('region', { name: 'Resumo da escola' });
    await expect(resumo.getByRole('heading', { name: 'Chamada de hoje' })).toBeVisible();
    await expect(resumo.getByText(/turmas com chamada feita/)).toBeVisible();
    await expect(resumo.getByRole('heading', { name: 'Financeiro do mês' })).toBeVisible();
    await expect(resumo.getByText('em caixa')).toBeVisible();
    await expect(resumo.getByRole('heading', { name: 'Agenda e eventos' })).toBeVisible();
    await expect(resumo.getByText('Feliz Natal!')).toBeVisible();
    await expect(page.getByRole('heading', { name: /^Boletins do / })).toBeVisible();
    await expectAccessible(page, 'painel com resumo');

    // Detalhes dos boletins continuam disponíveis, guardados num bloco que abre ao toque.
    await expect(page.getByRole('heading', { name: 'Atividades recentes' })).toBeHidden();
    await page.getByText('Mais sobre os boletins').click();
    await expect(page.getByRole('heading', { name: 'Atividades recentes' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Acompanhamento por professor' })).toBeVisible();
    await expectAccessible(page, 'painel com detalhes abertos');

    // Turma sem chamada leva direto à chamada dela.
    const pendente = resumo.getByRole('link', { name: /ano|Infantil/ }).first();
    if (await pendente.count()) {
      await pendente.click();
      await expect(page).toHaveURL(/\/turmas\/[^/]+\/chamada$/);
    }
  });
});
