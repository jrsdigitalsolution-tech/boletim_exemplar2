# ADR-0010 — Política de dependências

**Status:** Aceito · 2026-11-27

**Contexto:** Risco de cadeia de suprimentos (pacotes comprometidos costumam ser detectados nos primeiros dias) e compatibilidade entre majors recentes.

**Decisão:**
1. Versões **exatas** (sem `^`) e lockfile versionado.
2. Usar a versão mais nova publicada há **≥ 14 dias**, respeitando as faixas de compatibilidade (peer dependencies).
3. **Exceção:** correções de segurança podem ser adotadas antes dos 14 dias (ex.: `typescript-eslint` 8.74.0, que corrige um alerta moderado em `minimatch`).
4. Instalação com `--ignore-scripts`; `npm audit` sem vulnerabilidades como critério de aceite.
5. Licenças permitidas: MIT, ISC, Apache-2.0, BSD, OFL-1.1 (fontes); MPL-2.0 apenas em ferramentas de teste (axe-core).

**Consequências registradas na Fase 1:**
- TypeScript **6.0.3** (não 7.x): `typescript-eslint` exige `< 6.1`.
- ESLint **10** (o 9 perdeu suporte); `eslint-plugin-jsx-a11y` **removido** (sem versão desde 2024 e sem suporte ao ESLint 10). A acessibilidade é verificada em execução por axe-core (componentes e E2E), que é mais fiel que a análise estática.
- Zod 4 em modo `jitless`, para manter a CSP sem `unsafe-eval`.
