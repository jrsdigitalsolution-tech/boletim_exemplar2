import { expect, expectAccessible, expectNoBrowserPersistence, test } from './fixtures';
import { isMobileViewport, navLink, openProfileSection, profileSection } from './helpers';

test.describe('navegação principal (gestão)', () => {
  test('instituição → turmas → turma → aluno → abas, com acessibilidade em cada tela', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/painel$/);
    await expect(page.getByRole('heading', { name: 'Painel da escola' })).toBeVisible();
    if (isMobileViewport(page)) {
      // Celular: selo de protótipo na barra; o texto completo abre no painel da conta.
      await page.getByRole('button', { name: /^Conta e perfil de demonstração — protótipo com dados fictícios/ }).click();
      await expect(page.getByRole('dialog', { name: 'Conta de demonstração' })).toContainText('sem validade oficial');
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByText('Alunos', { exact: true })).toBeVisible();
    } else {
      await expect(page.getByRole('note', { name: 'Aviso de protótipo' })).toContainText('dados fictícios');
      await expect(page.getByText('Alunos matriculados')).toBeVisible();
    }
    await expectAccessible(page, 'painel');

    await navLink(page, 'Turmas').click();
    await expect(page.getByRole('heading', { name: 'Turmas', level: 1 })).toBeVisible();
    for (const etapa of ['Educação Infantil', 'Ensino Fundamental — Anos Iniciais', 'Ensino Fundamental — Anos Finais']) {
      await expect(page.getByRole('heading', { name: new RegExp(etapa) })).toBeVisible();
    }
    await expectAccessible(page, 'turmas');

    await page.getByRole('link', { name: /1º ano A/ }).click();
    await expect(page.getByRole('heading', { name: '1º ano A', level: 1 })).toBeVisible();
    await expect(page.getByText(/alunos encontrados/)).toBeVisible();
    const list = page.getByRole('list', { name: /Alunos da turma/ });
    await expect(list).toBeVisible();
    await expectAccessible(page, 'alunos (carteirinhas)');

    // Filtro e ordem: botões só com ícone; o nome acessível diz o valor atual e o painel aplica a escolha na URL.
    await page.getByRole('button', { name: 'Filtrar por status: Todos os status' }).click();
    await page.getByRole('option', { name: 'Publicados' }).click();
    await expect(page).toHaveURL(/status=published/);
    await page.getByRole('button', { name: 'Filtrar por status: Publicados' }).click();
    await page.getByRole('option', { name: 'Todos os status' }).click();
    await expect(page).not.toHaveURL(/status=/);
    await expect(page.getByRole('button', { name: 'Ordenar por: Nome (A–Z)' })).toBeVisible();

    await page.getByRole('searchbox', { name: /Buscar aluno/ }).fill('zzzz');
    await expect(page.getByRole('heading', { name: 'Nenhum aluno encontrado' })).toBeVisible();
    await expect(page).not.toHaveURL(/zzzz/); // termo de busca nunca vai para a URL
    await page.getByRole('searchbox', { name: /Buscar aluno/ }).fill('');

    await list.getByRole('link').first().click();
    await openProfileSection(page, 'Visão geral');
    await expect(profileSection(page, 'Visão geral')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Responsáveis autorizados' })).toBeVisible();
    await expectAccessible(page, 'perfil — visão geral');

    await openProfileSection(page, 'Boletim atual');
    await expect(page.getByRole('article', { name: /Boletim de/ })).toBeVisible();
    await expectAccessible(page, 'perfil — boletim atual');

    await openProfileSection(page, 'Evolução');
    if (!isMobileViewport(page)) await page.locator('[aria-label="Formato da evolução"]').getByText('Tabela').click();
    await expect(page.getByRole('table', { name: /Resultados por componente/ })).toBeAttached(); // celular: tabela só para leitores de tela
    await expectAccessible(page, 'perfil — evolução');

    await openProfileSection(page, 'Histórico');
    await expect(page.getByText('Integridade verificada').first()).toBeVisible();
    await expectAccessible(page, 'perfil — histórico');

    await openProfileSection(page, 'Documentos');
    await page.getByRole('button', { name: 'Ver e baixar' }).first().click();
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Baixar PDF' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Documento publicado' })).toContainText('SHA-256');
    await expectAccessible(page, 'documento publicado');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await expectNoBrowserPersistence(page);
  });

  test('página inexistente mostra estado de erro amigável', async ({ page }) => {
    await page.goto('/nao-existe');
    await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();
    await expectAccessible(page, '404');
  });

  test('cabeçalhos de segurança presentes', async ({ page }) => {
    const res = await page.goto('/turmas');
    const h = res!.headers();
    expect(h['content-security-policy']).toContain("script-src 'self'");
    expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
  });

  test('teclado: link para pular ao conteúdo e foco visível', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit não move foco para links com Tab por padrão');
    await page.goto('/turmas');
    await expect(page.getByRole('heading', { name: 'Turmas', level: 1 })).toBeVisible();
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Pular para o conteúdo' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
  });
});
