# SECURITY.md — Segurança

Referência de verificação: **OWASP ASVS 5.0 nível 2** (confirmar versão vigente na Fase 2), com controles de nível 3 nas operações críticas (publicação, retificação, break-glass, exportação). Nenhuma conformidade é declarada sem evidência de verificação.

## 1. Defesa em profundidade

| Camada | Controles |
|---|---|
| Borda | TLS 1.2+ (preferência 1.3), HSTS, WAF/rate-limit no proxy, compressão Brotli |
| Cabeçalhos | CSP estrita (sem `unsafe-inline` em scripts; nonces), `frame-ancestors 'none'`, `X-Content-Type-Options`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` mínima, COOP/CORP |
| CORS | Lista explícita de origens por ambiente; credenciais só para a origem do frontend |
| Autenticação | Senhas com **Argon2id** (parâmetros OWASP), verificação contra listas de senhas vazadas (k-anonymity, **a autorizar** por ser serviço externo), MFA TOTP obrigatório para gestor, coordenador e admin; WebAuthn opcional; bloqueio progressivo e rate-limit por conta e por IP; mensagens de erro genéricas |
| Sessão | ID opaco de 256 bits armazenado com hash no banco; cookie `__Host-` `HttpOnly; Secure; SameSite=Lax`; expiração ociosa e absoluta; rotação no login e na elevação de privilégio; revogação imediata |
| CSRF | SameSite + token sincronizador em header customizado para métodos mutáveis |
| Autorização | Guards NestJS: autenticação → tenant → RBAC/escopo → política do recurso. Negação por padrão. IDs nunca bastam para acessar (anti-IDOR/BOLA) |
| Isolamento | RLS forçado no PostgreSQL; FKs compostas por tenant; testes automatizados de vazamento entre instituições |
| Entrada | Zod em todas as fronteiras; consultas parametrizadas; limites de tamanho de corpo; rejeição de campos desconhecidos (anti mass-assignment) |
| Saída | React escapa por padrão; proibido `dangerouslySetInnerHTML` (lint); pareceres em texto puro ou Markdown restrito sanitizado no servidor |
| Uploads | Allowlist de MIME **verificada por assinatura de bytes**, tamanho máximo, re-encode de imagens (remove EXIF/GPS), nomes gerados pelo servidor, bucket privado, varredura antimalware (a definir), download sempre via API autorizada com `Content-Disposition: attachment` |
| Dados | Criptografia em repouso (disco/volume do provedor + campo para dados sensíveis); backups criptografados |
| Segredos | Nunca no repositório; cofre do provedor / secrets do CI; rotação documentada; gitleaks no pre-commit e CI |
| Logs | JSON estruturado; redator de campos (`password`, `token`, `cookie`, `authorization`, CPF, nomes de alunos, textos de parecer); IDs em vez de nomes |
| Dependências | `npm audit` + OSV-Scanner no CI, Renovate/Dependabot (a autorizar), SBOM (CycloneDX), lockfile obrigatório, `npm ci` com `--ignore-scripts` onde possível |
| Código | ESLint (regras de segurança), TypeScript estrito, Semgrep/CodeQL (a escolher), revisão obrigatória |

## 2. Acesso excepcional da plataforma (break-glass)

1. Operador abre solicitação com justificativa e escopo (instituição, recurso, duração ≤ 4 h).
2. Gestor da instituição aprova (ou procedimento de emergência documentado com dupla aprovação interna).
3. Concessão gera `platform_access_grants` com `expires_at`; todas as ações são auditadas com o ID da concessão.
4. A instituição é notificada e pode ver o relatório da sessão.

## 3. Requisitos de ambiente

- Nenhuma conta administrativa compartilhada; contas nominais com MFA.
- Produção e homologação em contas/projetos separados; dados de homologação são **sintéticos**.
- Acesso ao banco de produção somente via bastion com MFA e registro de sessão.

## 4. Modelagem de ameaças

Ver [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md). Deve ser revisada antes de qualquer exposição pública (Fase 5).

## 5. Resposta a incidentes (resumo)

Detecção → contenção → avaliação de risco aos titulares → comunicação à **instituição controladora** sem demora → apoio à controladora na comunicação à ANPD e aos titulares conforme Resolução CD/ANPD nº 15/2024 (prazo a confirmar no texto vigente) → erradicação → lições aprendidas. Plano completo será redigido na Fase 5.

## 6. Relato de vulnerabilidades

Canal a definir pelo proprietário (ex.: e-mail dedicado de segurança + `security.txt`).
