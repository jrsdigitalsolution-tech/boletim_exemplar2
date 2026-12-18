import { expect, type Page } from '@playwright/test';

/** Link de navegação principal visível (sidebar no desktop, barra inferior no celular). */
export const navLink = (page: Page, name: string) =>
  page
    .locator('aside[aria-label="Navegação principal"], nav[aria-label="Navegação principal (móvel)"]')
    // O nome pode ter o contador da aba ("Revisão, 22 na fila").
    .getByRole('link', { name: new RegExp(`^${name}(\\s*,|$)`) })
    .filter({ visible: true })
    .first();

/**
 * Navegação client-side (sem recarregar): a sessão de demonstração vive só em memória,
 * então `page.goto` voltaria ao perfil padrão.
 */
export async function clientNavigate(page: Page, url: string) {
  await page.evaluate((u) => {
    window.history.pushState({}, '', u);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, url);
}

export const saveStatus = (page: Page) => page.locator('[role="status"][data-status]');

/** Celular (< 768 px): a interface tem versão própria (barra nativa, chips, faixa de alunos). */
export const isMobileViewport = (page: Page) => (page.viewportSize()?.width ?? 1280) < 768;

/** Avança para o próximo aluno no editor: botão no desktop; faixa de alunos no celular. */
export async function nextStudent(page: Page) {
  if (!isMobileViewport(page)) return page.getByRole('button', { name: 'Próximo aluno' }).click();
  await page.locator('nav[aria-label="Alunos da turma"] li:has(button[aria-current="page"]) + li button').click();
}

/**
 * Abre uma seção do perfil do aluno: aba no computador; no celular, a linha do menu, que abre a
 * seção como subpágina (voltando antes ao menu, se outra seção estiver aberta).
 */
export async function openProfileSection(page: Page, name: string) {
  if (!isMobileViewport(page)) return page.getByRole('tab', { name }).click();
  await page.waitForURL(/\/alunos\//);
  if (new URL(page.url()).searchParams.has('aba')) await page.getByRole('link', { name: /^Voltar para / }).click();
  await page.getByRole('navigation', { name: 'Seções do perfil do aluno' }).getByRole('link', { name: new RegExp(`^${name}`) }).click();
}

/** A seção do perfil está aberta: aba selecionada no computador; título da subpágina no celular. */
export const profileSection = (page: Page, name: string) =>
  isMobileViewport(page) ? page.getByRole('heading', { level: 1, name }) : page.getByRole('tab', { name, selected: true });

/** Primeiro link para o perfil de um aluno na lista da turma. */
export const firstStudentLink = (page: Page) => page.locator('main a[href^="/alunos/"]').first();

/* ---------- Chamada em cartões: pilha de arrastar durante o registro; consulta e correção seguem pela lista ---------- */
export const cardPile = (page: Page) => page.getByRole('region', { name: 'Cartões da chamada' });
/** Cartão do topo: o único da pilha exposto à acessibilidade (os de trás são aria-hidden). */
export const topCard = (page: Page) => cardPile(page).getByRole('group', { name: /, aluno \d+ de \d+$/ });
// Nomes sintéticos sem caracteres especiais de expressão regular.
export const cardOf = (page: Page, name: string) => cardPile(page).getByRole('group', { name: new RegExp(`^${name}, aluno \\d+ de \\d+$`) });
export const topCardName = async (page: Page) => (await topCard(page).getAttribute('aria-label'))!.replace(/, aluno \d+ de \d+$/, '');
export const reasonGroup = (page: Page, name: string) => page.getByRole('radiogroup', { name: `Motivo da justificativa de ${name}`, exact: true }).first();
/** Número de uma contagem do resumo da folha ("Presentes", "Faltas", "Justificadas", "A marcar"). */
export const tally = (page: Page, label: string) =>
  page.getByRole('list', { name: 'Resumo da chamada' }).getByRole('listitem').filter({ hasText: label }).locator('strong');

export const live = (page: Page, text: string) => page.locator('[aria-live="polite"]').filter({ hasText: text });

/** Escolhe o motivo da justificativa, repetindo se o clique cair durante uma animação. */
export async function chooseReason(page: Page, name: string, reason: string) {
  const group = reasonGroup(page, name);
  await expect(async () => {
    if (!(await group.getByRole('radio', { name: reason }).isChecked())) await group.getByText(reason).click({ timeout: 2000 });
    await expect(group.getByRole('radio', { name: reason })).toBeChecked({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}

/**
 * Marca o cartão do topo pelo botão e confirma: o aluno sai do topo; Justificada fica até o motivo,
 * que passa a ser pedido. Devolve o nome do aluno marcado.
 */
export async function markTop(page: Page, label: 'Presente' | 'Falta' | 'Justificada') {
  const name = await topCardName(page);
  await cardPile(page).getByRole('button', { name: `${label} — ${name}`, exact: true }).click();
  if (label === 'Justificada') await expect(reasonGroup(page, name)).toBeVisible();
  else await expect(cardOf(page, name)).toHaveCount(0);
  return name;
}

/** Marcação do aluno na lista. No celular, a lista só mostra o selo (o lápis abre a edição); no computador, o seletor. */
export async function expectMark(page: Page, name: string, label: string) {
  if ((page.viewportSize()?.width ?? 1024) < 768)
    // O selo usa o rótulo longo ("Falta justificada"); o seletor, o curto ("Justificada").
    await expect(page.locator('ul[aria-label="Alunos da turma"] > li', { hasText: name })).toContainText(label, { ignoreCase: true });
  else await expect(page.getByRole('radiogroup', { name: `Presença de ${name}`, exact: true }).getByRole('radio', { name: label })).toBeChecked();
}
