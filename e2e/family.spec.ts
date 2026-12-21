import { test, expect, expectAccessible, expectNoBrowserPersistence, switchProfile } from './fixtures';
import { clientNavigate, isMobileViewport } from './helpers';
import type { Page } from '@playwright/test';

/** Navegação do portal: barra superior no desktop, barra inferior flutuante no celular. */
const portalNav = (page: Page) =>
  page.getByRole('navigation', { name: isMobileViewport(page) ? 'Portal da família (móvel)' : 'Portal da família', exact: true });

/** Troca de filho pelo menu de navegação: o item com o filho em foco abre o painel "Escolher filho(a)". */
async function chooseChild(page: Page, name: string) {
  await portalNav(page).getByRole('button', { name: /^Trocar filho\(a\):/ }).click();
  await page.getByRole('dialog', { name: 'Escolher filho(a)' }).getByRole('button', { name: new RegExp(name) }).click();
  await expect(portalNav(page).getByRole('button', { name: `Trocar filho(a): ${name}` })).toBeVisible();
}

async function openPortal(page: Page) {
  await page.goto('/');
  await switchProfile(page, 'Família');
  await expect(page).toHaveURL(/\/familia$/);
  await expect(page.getByRole('heading', { level: 1, name: /Adriana!$/ })).toBeVisible();
}

test.describe('Portal das famílias', () => {
  test('início: filhos vinculados, troca de filho e atalhos', async ({ page }) => {
    await openPortal(page);
    // Um ícone só no cabeçalho (fora da navegação): o perfil, com o selo de protótipo no nome acessível.
    await expect(page.getByRole('banner').locator(':scope > button')).toHaveCount(1);
    await expect(page.getByRole('banner').getByRole('button', { name: 'Conta e perfil de demonstração — protótipo com dados fictícios' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Rosa Ramos Santana' })).toBeVisible();
    await portalNav(page).getByRole('button', { name: 'Trocar filho(a): Rosa' }).click();
    const picker = page.getByRole('dialog', { name: 'Escolher filho(a)' });
    await expect(picker.getByRole('button')).toHaveCount(3); // dois filhos + fechar
    await expect(picker.getByRole('button', { name: /Rosa/ })).toHaveAttribute('aria-current', 'true');
    await picker.getByRole('button', { name: /Mariana/ }).click();
    await expect(portalNav(page).getByRole('button', { name: 'Trocar filho(a): Mariana' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Mariana Ramos Santana' })).toBeVisible();
    await expectAccessible(page, 'portal — início');
    await page.getByRole('navigation', { name: 'Atalhos de Mariana' }).getByRole('link', { name: /Boletim/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Boletim de Mariana' })).toBeVisible();
    await expectNoBrowserPersistence(page);
  });

  test('boletim do ano: só trimestres publicados, tabela acessível e troca entre irmãs', async ({ page }) => {
    await openPortal(page);
    await portalNav(page).getByRole('link', { name: 'Boletim' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Boletim de Rosa' })).toBeVisible();
    // Educação Infantil: campos de experiência, sem notas.
    await expect(page.getByRole('table', { name: /campo de experiência/ })).toBeVisible();
    // A troca no menu de navegação mantém a seção aberta (boletim → boletim da irmã).
    await chooseChild(page, 'Mariana');
    await expect(page.getByRole('heading', { level: 1, name: 'Boletim de Mariana' })).toBeVisible();
    await expect(page).toHaveURL(/\/familia\/[^/]+\/boletim$/);
    const table = page.getByRole('table', { name: /Pontos por trimestre/ });
    await expect(table.getByRole('rowheader', { name: 'Matemática' })).toBeVisible();
    const periods = page.getByRole('list', { name: 'Situação dos trimestres' }).getByRole('listitem');
    await expect(periods).toHaveCount(3);
    await expect(periods.filter({ hasText: 'Em elaboração' })).toHaveCount(0); // família nunca vê rascunho
    await expect(page.getByRole('button', { name: 'Imprimir ou salvar PDF' })).toBeVisible();
    await expectAccessible(page, 'portal — boletim');
  });

  test('frequência e avisos (faltas aparecem só no portal)', async ({ page }) => {
    await openPortal(page);
    await portalNav(page).getByRole('link', { name: 'Frequência' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Frequência de Rosa' })).toBeVisible();
    await expect(page.getByText('Presença nas chamadas')).toBeVisible();
    await portalNav(page).getByRole('link', { name: 'Avisos' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Avisos' })).toBeVisible();
    const filters = page.getByRole('group', { name: 'Filtrar avisos por filho(a)' });
    await filters.getByRole('button', { name: 'Mariana' }).click();
    const notices = page.getByRole('main').getByRole('listitem');
    await expect(notices.first()).toBeVisible();
    await expect(notices.filter({ hasText: 'Rosa' })).toHaveCount(0);
    await expectAccessible(page, 'portal — avisos');
    await notices.filter({ hasText: 'Boletim do' }).first().getByRole('link').click();
    await expect(page.getByRole('heading', { level: 1, name: 'Boletim de Mariana' })).toBeVisible();
  });

  test('deslizar o cartão troca de filho(a)', async ({ page }) => {
    await openPortal(page);
    const card = page.getByRole('region', { name: 'Rosa Ramos Santana' });
    const box = (await card.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    await expect(page.getByRole('heading', { level: 2, name: 'Mariana Ramos Santana' })).toBeVisible();
    await expect(portalNav(page).getByRole('button', { name: 'Trocar filho(a): Mariana' })).toBeVisible();
  });

  test('isolamento: outro aluno e área da equipe voltam ao início do portal', async ({ page }) => {
    await openPortal(page);
    await clientNavigate(page, '/familia/s1/boletim');
    await expect(page).toHaveURL(/\/familia$/);
    for (const url of ['/painel', '/turmas', '/alunos/s61', '/revisao']) {
      await clientNavigate(page, url);
      await expect(page).toHaveURL(/\/familia$/);
    }
    // Volta para a equipe pelo painel da conta.
    await page.getByRole('button', { name: /^Conta e perfil de demonstração/ }).click();
    await expect(page.getByRole('dialog', { name: 'Conta de demonstração' }).getByText('Protótipo com dados fictícios')).toBeVisible();
    await page.getByRole('dialog').getByText('Gestão', { exact: true }).click();
    await expect(page).toHaveURL(/\/painel$/);
  });

  test('celular: sem rolagem horizontal em nenhuma tela do portal', async ({ page }) => {
    test.skip(!isMobileViewport(page), 'verificação do celular');
    await openPortal(page);
    for (const label of ['Boletim', 'Frequência', 'Avisos', 'Início']) {
      await portalNav(page).getByRole('link', { name: label }).click();
      await page.waitForLoadState('networkidle');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), label).toBeLessThanOrEqual(0);
    }
  });

  test('eventos da escola: pilha de cartazes, arrancar e página do evento', async ({ page }) => {
    await openPortal(page);
    const pilha = page.getByRole('region', { name: 'Eventos da escola' });
    await expect(pilha.getByRole('link', { name: /Feliz Natal!/ })).toBeVisible();
    await expectAccessible(page, 'início com eventos');
    // Giro sem fim: arrastar (ou a seta do teclado) manda o cartão de cima para o fundo.
    const topo = pilha.getByRole('link', { name: /Feliz Natal!/ });
    const box = (await topo.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 - 200, box.y + box.height / 3, { steps: 8 });
    await page.mouse.up();
    await expect(pilha.getByRole('link', { name: /Colônia de Férias 2027/ })).toBeVisible();
    await expect(page).toHaveURL(/\/familia$/); // arrastar não abre o evento
    await pilha.getByRole('link', { name: /Colônia de Férias 2027/ }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(pilha.getByRole('link', { name: /Feliz Natal!/ })).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await pilha.getByRole('link', { name: /Colônia de Férias 2027/ }).click();

    await expect(page).toHaveURL(/\/familia\/eventos\/ev-colonia-2027$/);
    await expect(page.getByRole('img', { name: /Cartaz da Colônia de Férias/ })).toBeVisible();
    await expect(page.getByText('11 a 22 de janeiro')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'O que levar' })).toBeVisible();
    await expectAccessible(page, 'página do evento');
  });
});

test('equipe: aba "Boletim do ano" com os 3 trimestres', async ({ page }) => {
  await page.goto('/alunos/s47?aba=anual');
  const table = page.getByRole('table', { name: /Pontos por trimestre/ });
  await expect(table).toBeVisible();
  await expect(table.getByRole('columnheader', { name: '3º trimestre' })).toBeAttached();
  await expect(page.getByRole('list', { name: 'Situação dos trimestres' }).getByText('Em elaboração')).toBeVisible();
  await expectAccessible(page, 'perfil — boletim do ano');
});
