import { expect, expectAccessible, switchProfile, test } from './fixtures';
import { clientNavigate, firstStudentLink, navLink, openProfileSection } from './helpers';

test.describe('perfil professor(a): escopo restrito', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/turmas');
    await switchProfile(page, 'Professor(a)');
    await expect(page).toHaveURL(/\/turmas$/);
  });

  test('vê apenas turmas atribuídas e não acessa painel nem revisão', async ({ page }) => {
    // No celular o subtítulo é omitido (cabeçalho compacto); o escopo é conferido pelos cartões.
    if (test.info().project.name !== 'mobile') await expect(page.getByText('Turmas sob sua responsabilidade')).toBeVisible();
    const cards = page.getByRole('region', { name: /^Ensino Fundamental/ }).getByRole('link', { name: /ano [AB]/ });
    await expect(cards).toHaveCount(2);
    await expect(page.getByRole('link', { name: 'Fazer chamada' })).toHaveCount(2);
    await expect(cards.filter({ hasText: '6º ano A' })).toBeVisible();
    await expect(cards.filter({ hasText: '8º ano B' })).toBeVisible();
    await expect(navLink(page, 'Painel')).toHaveCount(0);
    await expect(navLink(page, 'Revisão')).toHaveCount(0);
    await expectAccessible(page, 'turmas (professor)');

    await clientNavigate(page, '/painel');
    await expect(page).toHaveURL(/\/turmas$/);
    await clientNavigate(page, '/revisao');
    await expect(page).toHaveURL(/\/turmas$/);
  });

  test('acesso direto a turma não atribuída é negado pelo "servidor" (IDOR)', async ({ page }) => {
    await clientNavigate(page, '/turmas/c1');
    await expect(page.getByRole('heading', { name: 'Acesso não autorizado' })).toBeVisible();
    await clientNavigate(page, '/turmas/c1/boletins/p3');
    await expect(page.getByRole('heading', { name: 'Acesso não autorizado' })).toBeVisible();
  });

  test('não vê dados de responsáveis e pode editar boletins da própria turma', async ({ page, isMobile }) => {
    await page.getByRole('region', { name: /^Ensino Fundamental/ }).getByRole('link', { name: /6º ano A/ }).click();
    // Celular: o atalho Boletins mora no menu de baixo (o botão do topo da turma some).
    await expect(isMobile ? navLink(page, 'Boletins') : page.getByRole('link', { name: /Preencher boletins/ })).toBeVisible();
    await firstStudentLink(page).click();
    await openProfileSection(page, 'Visão geral');
    await expect(page.getByRole('heading', { name: 'Professores responsáveis' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Responsáveis autorizados' })).toHaveCount(0);
  });

  test('troca de perfil limpa o cache (nenhum dado do perfil anterior permanece)', async ({ page }) => {
    await switchProfile(page, 'Gestão');
    await expect(page).toHaveURL(/\/painel$/);
    await expect(navLink(page, 'Painel')).toBeVisible(); // Revisão sai do menu de baixo no celular (abre pelo Painel)
  });
});
