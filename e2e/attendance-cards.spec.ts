import type { Page } from '@playwright/test';
import { expect, expectAccessible, switchProfile, test } from './fixtures';
import { cardOf, cardPile, chooseReason, clientNavigate, live, markTop, reasonGroup, tally, topCard, topCardName, expectMark } from './helpers';

/**
 * Chamada em cartões ("tinder" de presença): gestos de mouse, teclado e botões sobre o cartão do topo.
 * Roda em todos os projetos: a pilha existe em qualquer largura enquanto há aluno sem marcação.
 */
const count = (page: Page) => cardPile(page).getByText(/^Aluno \d+ de \d+$/);
const total = async (page: Page) => Number((await topCard(page).getAttribute('aria-label'))!.match(/de (\d+)$/)![1]);
const byName = (page: Page, name: string) => page.getByRole('radiogroup', { name: `Presença de ${name}`, exact: true });

/** Centro do cartão do topo, trazido para a tela (no celular ele pode começar abaixo da dobra). */
async function center(page: Page) {
  await topCard(page).scrollIntoViewIfNeeded();
  const b = (await topCard(page).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
/** Arraste lento com o mouse (abaixo da velocidade de arremesso: vale a distância). */
async function drag(page: Page, dx: number, dy: number) {
  const { x, y } = await center(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 16 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/turmas');
  await switchProfile(page, 'Professor(a)');
  // A troca de perfil ainda pode estar redirecionando (lento no WebKit): repete a navegação até a pilha aparecer.
  await expect(async () => {
    await clientNavigate(page, '/turmas/c7/chamada');
    await expect(topCard(page)).toBeVisible({ timeout: 3_000 });
  }).toPass();
});

test('arrastar para a direita marca Presente; para cima pula', async ({ page }) => {
  const first = await topCardName(page);
  await drag(page, 160, 0);
  await expect(cardOf(page, first)).toHaveCount(0);
  await expect(tally(page, 'Presentes')).toHaveText('1');
  await expectMark(page, first, 'Presente');
  const second = await topCardName(page);
  await expect(live(page, first)).toContainText(`${first}: Presente. Próximo: ${second}.`);

  await drag(page, 0, -160);
  await expect(topCard(page)).not.toHaveAccessibleName(new RegExp(`^${second}, aluno`));
  await expect(live(page, 'pulado')).toContainText(`${second}: pulado, volta no fim da pilha.`);
  await expect(tally(page, 'Presentes')).toHaveText('1'); // pular não marca
  await expect(byName(page, second)).toHaveCount(0);

  // Arraste curto não decide nada: o cartão volta ao lugar.
  const third = await topCardName(page);
  await drag(page, 40, 0);
  await expect(topCard(page)).toHaveAccessibleName(new RegExp(`^${third}, aluno`));
  await expect(tally(page, 'Presentes')).toHaveText('1');
});

test('teclado: seta ← marca Falta, seta ↑ pula e o foco fica no novo cartão do topo', async ({ page }) => {
  const first = await topCardName(page);
  await topCard(page).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(cardOf(page, first)).toHaveCount(0);
  await expect(tally(page, 'Faltas')).toHaveText('1');
  await expectMark(page, first, 'Falta');
  await expect(topCard(page)).toBeFocused();

  const second = await topCardName(page);
  await page.keyboard.press('ArrowUp');
  await expect(cardOf(page, second)).toHaveCount(0);
  await expect(topCard(page)).toBeFocused();
  await expect(tally(page, 'Faltas')).toHaveText('1');
});

test('pressão longa marca Justificada e pede o motivo; com o motivo, o cartão sai', async ({ page }) => {
  const first = await topCardName(page);
  const { x, y } = await center(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(600); // a pressão longa é medida em tempo (450 ms parada)
  await page.mouse.up();
  await expect(reasonGroup(page, first)).toBeVisible();
  await expect(tally(page, 'Justificadas')).toHaveText('1');
  await expect(cardOf(page, first)).toBeVisible(); // continua no topo até o motivo
  await expectAccessible(page, 'chamada (cartão aguardando o motivo)');
  await chooseReason(page, first, 'Atestado apresentado');
  await expect(cardOf(page, first)).toHaveCount(0);
  await expect(live(page, first)).toContainText(`${first}: Falta justificada (Atestado apresentado).`);
  await expectMark(page, first, 'Justificada');
});

test('Pular manda o aluno para o fim; ele reaparece e, ao terminar, mostra o aviso e a lista de revisão', async ({ page, isMobile }) => {
  test.setTimeout(90_000); // percorre a turma inteira
  const n = await total(page);
  const first = await topCardName(page);
  await expect(count(page)).toHaveText(`Aluno 1 de ${n}`);
  await cardPile(page).getByRole('button', { name: `Pular — ${first}`, exact: true }).click();
  await expect(cardOf(page, first)).toHaveCount(0);
  const second = await topCardName(page);
  await expect(live(page, 'pulado')).toContainText(`${first}: pulado, volta no fim da pilha. Próximo: ${second}.`);
  await expect(count(page)).toHaveText(`Aluno 1 de ${n}`); // o número conta marcados + 1: pular não avança

  for (let i = 1; i < n; i++) await markTop(page, 'Presente');
  await expect(topCard(page)).toHaveAccessibleName(`${first}, aluno ${n} de ${n}`); // o pulado volta no fim
  await expect(count(page)).toHaveText(`Aluno ${n} de ${n}`);
  await markTop(page, 'Falta');

  await expect(cardPile(page)).toHaveCount(0);
  await expect(page.getByText(`Todos os ${n} alunos marcados.`, { exact: true })).toBeVisible();
  await expect(page.getByText('Todos os alunos marcados', { exact: true })).toBeVisible(); // rodapé
  const review = page.getByRole('list', { name: 'Alunos da turma' });
  // Celular: a lista só mostra a marcação, com um lápis por aluno; computador: um seletor por aluno.
  await expect(isMobile ? review.getByRole('button', { name: /^Editar marcação de/ }) : review.getByRole('radiogroup', { name: /^Presença de/ })).toHaveCount(n);
  await expect(page.getByRole('heading', { name: /^Marcados/ })).toHaveText(new RegExp(`${n}`));
  await expectMark(page, first, 'Falta');
  await expect(tally(page, 'Presentes')).toHaveText(String(n - 1));
  await expect(page.getByRole('button', { name: 'Concluir chamada' })).toBeEnabled();
});

test('Desfazer devolve o aluno ao topo, sem marcação', async ({ page }) => {
  const first = await topCardName(page);
  await drag(page, -160, 0);
  await expect(cardOf(page, first)).toHaveCount(0);
  await expect(tally(page, 'Faltas')).toHaveText('1');
  await page.getByRole('button', { name: `Desfazer marcação de ${first}` }).click();
  await expect(topCard(page)).toHaveAccessibleName(new RegExp(`^${first}, aluno 1 de \\d+$`));
  await expect(tally(page, 'Faltas')).toHaveText('0');
  await expect(byName(page, first)).toHaveCount(0);
  await expect(live(page, 'desfeita')).toHaveText(`Marcação de ${first} desfeita.`);
  await expect(page.getByRole('button', { name: /^Desfazer marcação/ })).toHaveCount(0);
});

test('acessibilidade da pilha: botões na ordem dos gestos, alvos de 44 px e axe sem violações', async ({ page, isMobile }) => {
  const name = await topCardName(page);
  await expect(topCard(page)).toHaveAttribute('aria-roledescription', 'cartão');
  await expect(topCard(page)).toHaveAttribute('data-student-id', /.+/);
  await expect(topCard(page)).toHaveCount(1); // os de trás ficam fora da árvore de acessibilidade
  const buttons = cardPile(page).getByRole('button', { name: new RegExp(` — ${name}$`) });
  // No celular a fileira redonda é pequeno–grande–pequeno–grande–pequeno (pedido do proprietário).
  await expect(buttons).toHaveText(isMobile ? ['Falta', 'Justificada', 'Presente', 'Pular'] : ['Falta', 'Justificada', 'Pular', 'Presente']);
  for (const b of await buttons.all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expectAccessible(page, 'chamada (pilha de cartões)');
  await markTop(page, 'Presente'); // pilha + lista "Marcados"
  await expectAccessible(page, 'chamada (pilha com marcados)');
});
