import type { Page } from '@playwright/test';
import { expect, expectAccessible, expectNoBrowserPersistence, switchProfile, test } from './fixtures';
import { clientNavigate, firstStudentLink, saveStatus } from './helpers';

const marks = (page: Page) => page.getByRole('radiogroup', { name: /^Presença de/ });
const todayRegion = (page: Page) => page.getByRole('region', { name: /^Chamada de hoje/ });
const byName = (page: Page, name: string) => page.getByRole('radiogroup', { name: `Presença de ${name}`, exact: true });
async function studentNames(page: Page) {
  await marks(page).first().waitFor(); // evaluateAll não espera a lista carregar
  return marks(page).evaluateAll((gs) => gs.map((g) => g.getAttribute('aria-label')!.replace('Presença de ', '')));
}
/**
 * Marca e confirma. A fila move linhas com animação; se um clique cair numa linha em movimento
 * (o WebKit às vezes despacha o clique no meio do deslocamento), repete até a marcação certa estar ativa.
 */
async function mark(page: Page, name: string, label: 'Presente' | 'Falta' | 'Justificada') {
  const group = byName(page, name);
  await expect(async () => {
    if (!(await group.getByRole('radio', { name: label }).isChecked())) await group.getByText(label, { exact: true }).click({ timeout: 2000 });
    await expect(group.getByRole('radio', { name: label })).toBeChecked({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}
const currentDay = (page: Page) => page.locator('[aria-label="Data da chamada"] button[aria-current="date"]');

test.describe('chamada diária — docente', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/turmas');
    await switchProfile(page, 'Professor(a)');
    await expect(page).toHaveURL(/\/turmas$/);
  });

  test('registra com salvamento automático, conclui e corrige com histórico', async ({ page }) => {
    test.setTimeout(90_000); // marca a turma inteira (25 alunos), cada um aguardando a animação da fila
    await expect(todayRegion(page).getByRole('link', { name: /6º ano A.*Pendente/ })).toBeVisible();
    await todayRegion(page).getByRole('link', { name: /6º ano A/ }).click();
    await expect(page).toHaveURL(/\/turmas\/c6\/chamada$/);
    await expect(page.getByRole('navigation', { name: 'Seções da turma' }).getByRole('link', { name: /Chamada/ })).toHaveAttribute('aria-current', 'page');
    await expect(currentDay(page)).toHaveAccessibleName(/chamada pendente/);

    const conclude = page.getByRole('button', { name: 'Concluir chamada' });
    await expect(conclude).toBeDisabled(); // ninguém é marcado como presente por padrão
    const groups = marks(page);
    const n = await groups.count();
    expect(n).toBeGreaterThan(10);
    await expect(page.getByText(`Faltam ${n} alunos`)).toBeVisible();
    await expectAccessible(page, 'chamada (docente, em branco)');

    // A fila reordena a lista: cada aluno é localizado pelo nome, não pela posição.
    const names = await studentNames(page);
    await mark(page, names[0]!, 'Falta');
    await mark(page, names[1]!, 'Justificada');
    for (const name of names.slice(2)) await mark(page, name, 'Presente');
    await expect(page.getByText('1 justificativa sem motivo')).toBeVisible();
    await expect(conclude).toBeDisabled();
    const reason = page.getByRole('radiogroup', { name: /^Motivo da justificativa/ });
    await expect(async () => {
      if (!(await reason.getByRole('radio', { name: 'Atestado apresentado' }).isChecked())) await reason.getByText('Atestado apresentado').click({ timeout: 2000 });
      await expect(reason.getByRole('radio', { name: 'Atestado apresentado' })).toBeChecked({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await expect(page.getByText('Todos os alunos marcados', { exact: true })).toBeVisible();
    await expect(page.getByText('Todos os alunos marcados.', { exact: true })).toBeVisible(); // aviso no topo da fila
    await expect(saveStatus(page)).toHaveAttribute('data-status', 'saved', { timeout: 10_000 });
    await expectAccessible(page, 'chamada (docente, preenchida)');

    await conclude.click();
    await expect(page.getByRole('note').filter({ hasText: /Chamada concluída por|Concluída às/ })).toBeVisible();
    await expect(groups).toHaveCount(0); // concluída: somente leitura até "Corrigir chamada"
    await expect(currentDay(page)).toHaveAccessibleName(/chamada concluída/);

    await page.getByRole('button', { name: 'Corrigir chamada' }).click();
    const save = page.getByRole('button', { name: 'Salvar correção' });
    await expect(save).toBeDisabled();
    await marks(page).nth(0).getByText('Presente', { exact: true }).click();
    await expect(page.getByText('1 alteração', { exact: true })).toBeVisible();
    await save.click();
    await expect(page.getByRole('note').filter({ hasText: /corrigida/ })).toBeVisible();

    await page.getByRole('button', { name: 'Histórico' }).click();
    const drawer = page.getByRole('dialog', { name: 'Histórico da chamada' });
    await expect(drawer.getByText(/^Correção — .+: Falta → Presente$/)).toBeVisible();
    await expect(drawer.getByText('Chamada concluída', { exact: true })).toBeVisible();
    await expect(drawer.getByText('Chamada iniciada', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');

    await clientNavigate(page, '/turmas');
    await expect(todayRegion(page).getByRole('link', { name: /6º ano A.*Concluída/ })).toBeVisible();
    await expectNoBrowserPersistence(page);
  });

  test('marcações salvas sobrevivem à troca de dia; dias anteriores ficam só para consulta até a correção', async ({ page }) => {
    await clientNavigate(page, '/turmas/c7/chamada');
    const [first] = await studentNames(page);
    await byName(page, first!).getByText('Falta', { exact: true }).click();
    // Trocar de dia salva antes de sair (sem perda e sem diálogo de bloqueio).
    await page.getByRole('button', { name: 'Semana anterior' }).click();
    await expect(page).toHaveURL(/\/turmas\/c7\/chamada\?data=\d{4}-\d{2}-\d{2}$/);
    await expect(page.getByRole('note').filter({ hasText: /Chamada concluída por|Concluída às/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Corrigir chamada' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Ir para hoje' }).click();
    await expect(page).toHaveURL(/\/turmas\/c7\/chamada$/);
    await expect(byName(page, first!).getByRole('radio', { name: 'Falta' })).toBeChecked();
    await expect(marks(page).last()).toHaveAccessibleName(`Presença de ${first}`); // retomada: já marcados no fim da fila
    await expect(currentDay(page)).toHaveAccessibleName(/chamada em andamento/);
    await clientNavigate(page, '/turmas');
    await expect(todayRegion(page).getByRole('link', { name: /8º ano B.*1 de \d+ alunos marcados.*Em andamento/ })).toBeVisible();
  });

  test('fila: o aluno marcado vai para o fim, o próximo assume o topo e "Desfazer" devolve', async ({ page }) => {
    await clientNavigate(page, '/turmas/c7/chamada');
    const [first, second] = await studentNames(page);
    await byName(page, first!).getByText('Presente', { exact: true }).click();
    await expect(marks(page).first()).toHaveAccessibleName(`Presença de ${second}`);
    await expect(marks(page).last()).toHaveAccessibleName(`Presença de ${first}`);
    await expect(page.getByRole('heading', { name: /^Marcados/ })).toHaveText(/1/);
    // Após a animação, o próximo ocupa o mesmo lugar: o docente não precisa rolar a tela.
    // Medida relativa à lista (independe de rolagem feita pelo clique do teste).
    const list = page.locator('ul[aria-label="Alunos da turma"]');
    await expect
      .poll(async () => Math.abs((await page.locator('ul[aria-label="Alunos da turma"] > li').first().boundingBox())!.y - (await list.boundingBox())!.y) < 2)
      .toBe(true);
    await expect(page.locator('ul[aria-label="Alunos da turma"] > li').first().getByRole('radiogroup')).toHaveAccessibleName(`Presença de ${second}`);
    await expect(page.locator('[aria-live="polite"]').filter({ hasText: 'Próximo:' })).toContainText(`${first}: Presente. Próximo: ${second}.`);

    // Justificada só sai da fila depois do motivo.
    await byName(page, second!).getByText('Justificada', { exact: true }).click();
    await page.waitForTimeout(700);
    await expect(marks(page).first()).toHaveAccessibleName(`Presença de ${second}`);
    await page.getByRole('radiogroup', { name: `Motivo da justificativa de ${second}` }).getByText('Outro motivo informado').click();
    await expect(marks(page).last()).toHaveAccessibleName(`Presença de ${second}`);

    await page.getByRole('button', { name: `Desfazer marcação de ${second}` }).click();
    await expect(marks(page).first()).toHaveAccessibleName(`Presença de ${second}`);
    await expect(byName(page, second!).getByRole('radio', { name: 'Justificada' })).not.toBeChecked();
    await expect(page.getByRole('heading', { name: /^Marcados/ })).toHaveText(/1/);
    await expectAccessible(page, 'chamada (fila em andamento)');
  });

  test('teclado: ao marcar, o foco segue para o próximo aluno da fila', async ({ page }) => {
    await clientNavigate(page, '/turmas/c7/chamada');
    const [first, second] = await studentNames(page);
    await byName(page, first!).getByRole('radio', { name: 'Presente' }).focus();
    await page.keyboard.press('Space');
    await expect(byName(page, second!).getByRole('radio').first()).toBeFocused();
    await expect(marks(page).last()).toHaveAccessibleName(`Presença de ${first}`);
  });

  test('chamada de turma não atribuída é negada pelo "servidor"', async ({ page }) => {
    await clientNavigate(page, '/turmas/c1/chamada');
    await expect(page.getByRole('heading', { name: 'Acesso não autorizado' }).first()).toBeVisible();
  });
});

test.describe('chamada diária — gestão', () => {
  test('acompanha pendências no painel, não registra do zero e corrige chamada concluída', async ({ page }) => {
    await page.goto('/painel');
    await expect(page.getByRole('link', { name: /Chamadas de hoje ainda não concluídas/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Alunos com 3 ou mais faltas seguidas/ })).toBeVisible();

    await page.goto('/turmas/c6/chamada');
    await expect(page.getByText(/Chamada ainda não registrada pelo\(a\) docente/)).toBeVisible();
    await expect(marks(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Concluir chamada' })).toHaveCount(0);
    await expect(page.getByText(/\d+ faltas seguidas/).first()).toBeVisible();
    await expectAccessible(page, 'chamada (gestão, pendente)');

    await page.goto('/turmas/c3/chamada');
    await page.getByRole('button', { name: 'Corrigir chamada' }).click();
    await expect(page.getByRole('button', { name: 'Salvar correção' })).toBeDisabled();
    await expect(page.getByText('Nenhuma alteração')).toBeVisible();
    await expectAccessible(page, 'chamada (gestão, correção)');
    await page.getByRole('button', { name: 'Cancelar correção' }).click();
    await expect(page.getByRole('button', { name: 'Corrigir chamada' })).toBeVisible();
  });

  test('perfil do aluno: aba Presença com calendário acessível', async ({ page }) => {
    await page.goto('/alunos/s40?aba=presenca');
    await expect(page.getByRole('tab', { name: 'Presença' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText('Presença nas chamadas')).toBeVisible();
    await expect(page.getByRole('table', { name: /novembro de 2026/ })).toBeVisible();
    await expectAccessible(page, 'perfil — presença');
  });

  test('editor do boletim sugere a frequência da chamada e só aplica com confirmação', async ({ page }) => {
    await page.goto('/turmas/c1?status=pending');
    await firstStudentLink(page).click();
    await page.getByRole('tab', { name: 'Boletim atual' }).click();
    await page.getByRole('link', { name: 'Abrir no editor' }).click();
    const note = page.getByRole('note').filter({ hasText: 'Chamada diária' });
    await expect(note).toBeVisible();
    const recorded = Number((await note.textContent())!.match(/em (\d+) dias? registrados?/)![1]);
    const days = page.getByLabel('Dias letivos');
    await expect(days).not.toHaveValue(String(recorded)); // nada muda sozinho
    await note.getByRole('button', { name: 'Usar estes valores' }).click();
    await expect(days).toHaveValue(String(recorded));
    await expect(note.getByText('Valores da chamada aplicados')).toBeVisible();
    await expect(saveStatus(page)).toHaveAttribute('data-status', 'saved', { timeout: 10_000 });
  });
});
