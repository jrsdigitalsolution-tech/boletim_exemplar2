# Instruções para o GitHub Copilot

As regras completas e obrigatórias estão em [AGENTS.md](../AGENTS.md). Em conflito, vale a regra mais restritiva. O essencial:

- **Segredos:** nunca ler, citar nem sugerir valores de `.env*` (exceto `.env.example`), chaves, `credentials*.json`, `.npmrc`, `secrets/`. Nada de credencial em código, teste, log ou commit.
- **Dados de crianças (LGPD):** somente dados sintéticos; nada em `localStorage`, `sessionStorage`, IndexedDB ou Cache Storage; autorização com escopo em toda leitura e escrita.
- **Segurança de código:** sem `eval`, `dangerouslySetInnerHTML` ou HTML montado com texto do usuário; validação com Zod também no servidor.
- **Design (AGENTS.md §4.2):** azul da logo predominante e só tokens de `packages/tokens`; áreas seguras por `var(--safe-*)`; ações importantes com rótulo; situação escrita, não só cor; sem rótulos em maiúsculas; `prefers-reduced-motion` respeitado; WCAG 2.2 AA.
- **Arquivos:** UTF-8 sem BOM. Antes de entregar: `npm run check` (inclui `npm run guard`).
