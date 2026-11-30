# ADR-0005 — React Aria Components como primitivas acessíveis

**Status:** Aceito (aprovação da arquitetura, Fase 1) · 2026-11-27

**Contexto:** WCAG 2.2 AA, uso intenso de teclado no editor, campos numéricos e de data em pt-BR, design próprio.

**Decisão:** `react-aria-components` (Adobe, Apache-2.0) sem estilos, estilizados com CSS Modules e tokens.

**Alternativas:** Radix Primitives (excelente e popular; ritmo de manutenção a observar); Base UI (promissor, mais recente); componentes próprios do zero (alto risco de falhas de acessibilidade).

**Consequências:** Comportamento acessível e internacionalizado (NumberField, DateField com locale) pronto; API um pouco mais verbosa; tamanho de bundle controlado por importações granulares.
