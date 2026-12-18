import type { Page } from '@playwright/test';
import { expect, expectAccessible, expectNoBrowserPersistence, switchProfile, test } from './fixtures';
import {
  cardOf,
  cardPile,
  chooseReason,
  clientNavigate,
  live,
  markTop,
  profileSection,
  reasonGroup,
  saveStatus,
  tally,
  topCard,
  topCardName,
  expectMark,
} from './helpers';

const marks = (page: Page) => page.getByRole('radiogroup', { name: /^Presença de/ });
/** Cartão da turma na página Turmas (nome acessível = nome da turma). */
const classCard = (page: Page, name: string) => page.getByRole('article', { name });
const byName = (page: Page, name: string) => page.getByRole('radiogroup', { name: `Presença de ${name}`, exact: true });
const marked = (page: Page) => page.getByRole('heading', { name: /^Marcados/ });
const currentDay = (page: Page) => page.locator('[aria-label="Data da chamada"] button[aria-current="date"]');

test.describe('chamada diária — docente', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/turmas');
    await switchProfile(page, 'Professor(a)');
    await expect(page).toHaveURL(/\/turmas$/);
  });

  test('registra com salvamento automático, conclui e corrige com histórico', async ({ page, isMobile }) => {
    test.setTimeout(90_000); // marca a turma inteira (25 alunos), cada um aguardando a animação da pilha
    await expect(classCard(page, '6º ano A')).toContainText('Falta a chamada de hoje');
    await classCard(page, '6º ano A').getByRole('link', { name: 'Fazer chamada' }).click();
    await expect(page).toHaveURL(/\/turmas\/c6\/chamada$/);
    await expect(page.getByRole('navigation', { name: 'Seções da turma' }).getByRole('link', { name: /Chamada/ })).toHaveAttribute('aria-current', 'page');
    await expect(currentDay(page)).toHaveAccessibleName(/chamada pendente/);

    const conclude = page.getByRole('button', { name: 'Concluir chamada' });
    const n = Number((await topCard(page).getAttribute('aria-label'))!.match(/de (\d+)$/)![1]);
    expect(n).toBeGreaterThan(10);
    // Celular: salvamento automático, então a barra de baixo só aparece quando a pilha acaba.
    if (isMobile) await expect(conclude).toHaveCount(0);
    else {
      await expect(conclude).toBeDisabled(); // ninguém é marcado como presente por padrão
      await expect(page.getByText(`Faltam ${n} alunos`)).toBeVisible();
    }
    await expect(cardPile(page).getByText(`Aluno 1 de ${n}`, { exact: true })).toBeVisible();
    await expect(marks(page)).toHaveCount(0); // ninguém marcado: a lista "Marcados" ainda não aparece
    await expectAccessible(page, 'chamada (docente, em branco)');

    // Cada aluno é marcado na vez dele, no topo da pilha.
    const first = await markTop(page, 'Falta');
    for (let i = 2; i < n; i++) await markTop(page, 'Presente');
    const last = await markTop(page, 'Justificada');
    if (!isMobile) {
      await expect(page.getByText('1 justificativa sem motivo')).toBeVisible();
      await expect(conclude).toBeDisabled();
    }
    await expect(tally(page, 'Presentes')).toHaveText(String(n - 2));
    await expect(tally(page, 'Faltas')).toHaveText('1');
    await expect(tally(page, 'Justificadas')).toHaveText('1');
    await chooseReason(page, last, 'Atestado apresentado');
    await expect(page.getByText('Todos os alunos marcados', { exact: true })).toBeVisible(); // pendências no rodapé
    await expect(page.getByText(`Todos os ${n} alunos marcados.`, { exact: true })).toBeVisible(); // aviso no lugar da pilha
    await expect(cardPile(page)).toHaveCount(0);
    await expect(isMobile ? page.getByRole('button', { name: /^Editar marcação de/ }) : marks(page)).toHaveCount(n); // lista de revisão
    await expect(marked(page)).toHaveText(new RegExp(`${n}`));
    await expectMark(page, first, 'Falta');
    await expect(saveStatus(page)).toHaveAttribute('data-status', 'saved', { timeout: 10_000 });
    // Volta ao topo: com a página rolada, o botão Histórico fica sob a barra fixa e o axe conta a sobreposição como alvo pequeno.
    await page.evaluate(() => scrollTo(0, 0));
    // Espera o rótulo "voltar" da barra terminar de reaparecer (no meio da transição, o contraste fica baixo).
    await page.waitForFunction(() => [...document.querySelectorAll('[data-topbar] [class*="backLabel"]')].every((e) => getComputedStyle(e).opacity === '1'));
    await expectAccessible(page, 'chamada (docente, preenchida)');

    await conclude.click();
    await expect(page.getByRole('note').filter({ hasText: /Chamada concluída por|Concluída às/ })).toBeVisible();
    await expect(marks(page)).toHaveCount(0); // concluída: somente leitura até "Corrigir chamada"
    await expect(cardPile(page)).toHaveCount(0);
    await expect(currentDay(page)).toHaveAccessibleName(/chamada concluída/);

    await page.getByRole('button', { name: 'Corrigir chamada' }).click();
    await expect(cardPile(page)).toHaveCount(0); // correção é pela lista
    const save = page.getByRole('button', { name: 'Salvar correção' });
    await expect(save).toBeDisabled();
    await byName(page, first).getByText('Presente', { exact: true }).click();
    await expect(page.getByText('1 alteração', { exact: true })).toBeVisible();
    await save.click();
    await expect(page.getByRole('note').filter({ hasText: /corrigida/ })).toBeVisible();

    await page.getByRole('button', { name: 'Histórico' }).click();
    const drawer = page.getByRole('dialog', { name: 'Histórico da chamada' });
    await expect(drawer.getByText(`Correção — ${first.split(' ')[0]}: Falta → Presente`, { exact: true })).toBeVisible();
    await expect(drawer.getByText('Chamada concluída', { exact: true })).toBeVisible();
    await expect(drawer.getByText('Chamada iniciada', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');

    await clientNavigate(page, '/turmas');
    await expect(classCard(page, '6º ano A')).toContainText('Chamada de hoje feita');
    await expectNoBrowserPersistence(page);
  });

  test('marcações salvas sobrevivem à troca de dia; dias anteriores ficam só para consulta até a correção', async ({ page }) => {
    await clientNavigate(page, '/turmas/c7/chamada');
    const first = await markTop(page, 'Falta');
    // Trocar de dia salva antes de sair (sem perda e sem diálogo de bloqueio).
    await page.getByRole('button', { name: 'Semana anterior' }).click();
    await expect(page).toHaveURL(/\/turmas\/c7\/chamada\?data=\d{4}-\d{2}-\d{2}$/);
    await expect(page.getByRole('note').filter({ hasText: /Chamada concluída por|Concluída às/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Corrigir chamada' })).toBeVisible();
    await expect(cardPile(page)).toHaveCount(0); // dia anterior: consulta pela lista
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Ir para hoje' }).click();
    await expect(page).toHaveURL(/\/turmas\/c7\/chamada$/);
    // Retomada: o marcado fica na lista "Marcados" e não volta à pilha; o próximo está no topo.
    await expectMark(page, first, 'Falta');
    await expect(tally(page, 'Faltas')).toHaveText('1');
    await expect(cardPile(page).getByText(/^Aluno 2 de \d+$/)).toBeVisible();
    await expect(cardOf(page, first)).toHaveCount(0);
    await expect(currentDay(page)).toHaveAccessibleName(/chamada em andamento/);
    await clientNavigate(page, '/turmas');
    await expect(classCard(page, '8º ano B')).toContainText(/Chamada: 1 de \d+ marcados/);
    await expect(classCard(page, '8º ano B').getByRole('link', { name: 'Continuar' })).toBeVisible();
  });

  test('pilha: o aluno marcado sai do topo, o próximo assume o lugar e "Desfazer" devolve', async ({ page }) => {
    await clientNavigate(page, '/turmas/c7/chamada');
    // Posição do cartão em relação à pilha, depois de terminada a animação de entrada.
    const slot = async () => {
      const [b, p] = [(await topCard(page).boundingBox())!, (await cardPile(page).boundingBox())!];
      return { x: Math.round(b.x - p.x), y: Math.round(b.y - p.y) };
    };
    let before = await slot();
    await expect
      .poll(async () => {
        const now = await slot();
        const still = now.x === before.x && now.y === before.y;
        before = now;
        return still;
      })
      .toBe(true);
    const first = await markTop(page, 'Presente');
    const second = await topCardName(page);
    await expect(cardPile(page).getByText(/^Aluno 2 de \d+$/)).toBeVisible();
    await expect(tally(page, 'Presentes')).toHaveText('1');
    await expect(marked(page)).toHaveText(/1/);
    await expectMark(page, first, 'Presente'); // corrigível na lista "Marcados"
    // O próximo cartão ocupa o mesmo lugar: a professora não precisa rolar (medida relativa à pilha).
    await expect
      .poll(async () => {
        const b = await slot();
        return Math.abs(b.x - before.x) < 2 && Math.abs(b.y - before.y) < 2;
      })
      .toBe(true);
    await expect(live(page, 'Próximo:')).toContainText(`${first}: Presente. Próximo: ${second}.`);

    // Justificada só sai da pilha depois do motivo (pausa maior que a da saída, para provar que ficou).
    await markTop(page, 'Justificada');
    await page.waitForTimeout(700);
    await expect(cardOf(page, second)).toBeVisible();
    await chooseReason(page, second, 'Outro motivo informado');
    await expect(cardOf(page, second)).toHaveCount(0);
    await expect(tally(page, 'Justificadas')).toHaveText('1');
    await expect(marked(page)).toHaveText(/2/);

    await page.getByRole('button', { name: `Desfazer marcação de ${second}` }).click();
    await expect(topCard(page)).toHaveAccessibleName(new RegExp(`^${second}, aluno`));
    await expect(live(page, 'desfeita')).toHaveText(`Marcação de ${second} desfeita.`);
    await expect(reasonGroup(page, second)).toHaveCount(0);
    await expect(byName(page, second)).toHaveCount(0);
    await expect(tally(page, 'Justificadas')).toHaveText('0');
    await expect(marked(page)).toHaveText(/1/);
    await expectAccessible(page, 'chamada (pilha em andamento)');
  });

  test('teclado: ao marcar, o foco vai para o novo cartão do topo', async ({ page }) => {
    await clientNavigate(page, '/turmas/c7/chamada');
    const first = await topCardName(page);
    await topCard(page).focus();
    await page.keyboard.press('ArrowRight');
    await expect(cardOf(page, first)).toHaveCount(0);
    await expect(topCard(page)).toBeFocused();
    await expect(tally(page, 'Presentes')).toHaveText('1');
    await expect(live(page, first)).toContainText(`${first}: Presente`);
  });

  test('chamada de turma não atribuída é negada pelo "servidor"', async ({ page }) => {
    await clientNavigate(page, '/turmas/c1/chamada');
    await expect(page.getByRole('heading', { name: 'Acesso não autorizado' }).first()).toBeVisible();
  });
});

test.describe('chamada diária — gestão', () => {
  test('acompanha pendências no painel, não registra do zero e corrige chamada concluída', async ({ page }) => {
    await page.goto('/painel');
    // Bloco de recados: só a folha de cima aparece; as setas arrancam a folha e mostram a próxima.
    for (const name of [/Chamadas de hoje ainda não concluídas/, /Alunos com 3 ou mais faltas seguidas/]) {
      const top = page.locator('[data-top] a');
      for (let i = 0; i < 8 && !name.test((await top.textContent()) ?? ''); i++) {
        await top.press('ArrowRight');
        await expect(top).toHaveCount(1);
      }
      await expect(page.getByRole('link', { name })).toBeVisible();
    }

    await page.goto('/turmas/c6/chamada');
    await expect(page.getByText(/Chamada ainda não registrada pelo\(a\) docente/)).toBeVisible();
    await expect(marks(page)).toHaveCount(0);
    await expect(cardPile(page)).toHaveCount(0); // gestão não registra: sem pilha
    await expect(page.getByRole('button', { name: 'Concluir chamada' })).toHaveCount(0);
    await expect(page.getByText(/\d+ faltas seguidas/).first()).toBeVisible();
    await expectAccessible(page, 'chamada (gestão, pendente)');

    await page.goto('/turmas/c3/chamada');
    await page.getByRole('button', { name: 'Corrigir chamada' }).click();
    await expect(page.getByRole('button', { name: 'Salvar correção' })).toBeDisabled();
    await expect(page.getByText('Nenhuma alteração')).toBeVisible();
    await expect(cardPile(page)).toHaveCount(0);
    await expectAccessible(page, 'chamada (gestão, correção)');
    await page.getByRole('button', { name: 'Cancelar correção' }).click();
    await expect(page.getByRole('button', { name: 'Corrigir chamada' })).toBeVisible();
  });

  test('perfil do aluno: aba Presença com calendário acessível', async ({ page }) => {
    await page.goto('/alunos/s40?aba=presenca');
    await expect(profileSection(page, 'Presença')).toBeVisible();
    await expect(page.getByText('Presença nas chamadas')).toBeVisible();
    await expect(page.getByRole('table', { name: /novembro de 2026/ })).toBeVisible();
    await expectAccessible(page, 'perfil — presença');
  });

  test('editor do boletim mostra a frequência da chamada, sem campos para digitar', async ({ page }) => {
    for (const url of ['/turmas/c1/boletins/p4', '/turmas/c6/boletins/p4']) {
      await page.goto(url);
      const freq = page.getByRole('region', { name: 'Frequência no bimestre' });
      await expect(freq).toContainText(/Da chamada diária: \d+ faltas? .*em \d+ dias? registrados?/);
      await expect(freq).toContainText('%');
      await expect(page.getByRole('textbox', { name: /Aulas dadas|Dias letivos|^Faltas$/ })).toHaveCount(0);
    }
  });
});
