import type { Page } from '@playwright/test';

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

/** Primeiro link para o perfil de um aluno na lista da turma. */
export const firstStudentLink = (page: Page) => page.locator('main a[href^="/alunos/"]').first();
