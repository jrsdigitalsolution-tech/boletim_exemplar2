# ADR-0009 — Integridade documental por hash, sem blockchain

**Status:** Aceito (aprovação da arquitetura, Fase 1) · 2026-11-27

**Contexto:** Boletins publicados precisam ser verificáveis e à prova de adulteração.

**Decisão:** Snapshot canônico (JSON RFC 8785) + SHA-256 armazenados na versão; SHA-256 do PDF; trilha de auditoria encadeada por hash; exportação periódica do hash-âncora para armazenamento WORM. Verificação: código curto no rodapé do PDF → página de verificação que confirma apenas validade, instituição, período e data de emissão (sem nome completo nem notas); conferência completa só para usuários autenticados e autorizados.

**Alternativas:** Blockchain (sem necessidade técnica comprovada; custo e questões de eliminação LGPD); assinatura digital ICP-Brasil (pode ser exigida por norma — **a validar**; compatível com esta decisão como camada adicional).

**Consequências:** Simples, auditável e compatível com eliminação legal (dados podem ser removidos mantendo o hash).
