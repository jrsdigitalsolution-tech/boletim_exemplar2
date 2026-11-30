# ADR-0007 — PDF via HTML + Chromium headless

**Status:** Proposto (decisão final na Fase 4, após prova de conceito) · 2026-11-27

**Contexto:** PDF A4 com texto selecionável, fontes embutidas, estrutura acessível e consistência com a interface.

**Decisão proposta:** Templates HTML/CSS (mesmos tokens do design system) renderizados pelo Chromium headless (Playwright) no worker, com `tagged: true` e outline; sem acesso de rede no processo de renderização; marca d'água "DOCUMENTO NÃO OFICIAL" em rascunhos.

**Alternativas:** Typst (tipografia excelente, saída menor; acessibilidade de PDF em evolução); pdfmake/React-PDF (layout limitado, acessibilidade fraca).

**Consequências:** Imagem do worker maior (Chromium); isolamento do renderizador necessário. Avaliar conformidade PDF/UA na prova de conceito.
