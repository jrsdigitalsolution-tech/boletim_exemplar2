/**
 * Imprime ou salva em PDF só o elemento marcado com `data-print-target`.
 * O título da aba vira o nome sugerido do arquivo; tudo volta ao normal depois da impressão.
 * No protótipo, o PDF sai da impressão do navegador (ADR-0014). O PDF oficial, com hash e
 * armazenamento privado, é gerado no servidor na fase de produção (ADR-0007, ADR-0009).
 */
export function printDocument(fileName: string) {
  const root = document.documentElement;
  const title = document.title;
  document.title = fileName;
  root.dataset.printOnly = '';
  addEventListener(
    'afterprint',
    () => {
      document.title = title;
      delete root.dataset.printOnly;
    },
    { once: true },
  );
  window.print();
}
