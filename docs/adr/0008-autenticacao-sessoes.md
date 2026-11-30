# ADR-0008 — Autenticação própria com sessões opacas

**Status:** Proposto — **requer aprovação do proprietário** · 2026-11-27

**Contexto:** Requer MFA, revogação imediata, sem tokens no navegador e baixa dependência de fornecedor. Usuários: profissionais da escola e responsáveis (muitos com pouca familiaridade técnica).

**Decisão proposta:** Módulo `identity` próprio: Argon2id, sessões opacas no servidor (cookie `__Host-`), TOTP obrigatório para perfis privilegiados, WebAuthn/passkeys opcional, convite por link de uso único com expiração, recuperação de conta assistida pela escola.

**Alternativas:**
- *Keycloak/Zitadel auto-hospedado*: padrões OIDC prontos, SSO futuro (Google Workspace/Microsoft das escolas); custo: mais um serviço a operar e atualizar.
- *IdP SaaS (Auth0, Clerk, Cognito etc.)*: rapidez; custo recorrente, lock-in e transferência de dados pessoais a terceiros (possível transferência internacional).

**Consequências:** Controle total e nenhum suboperador extra; responsabilidade de implementar corretamente (mitigada por bibliotecas consolidadas e testes ASVS V2/V3). SSO com contas institucionais pode ser adicionado depois via OIDC.
