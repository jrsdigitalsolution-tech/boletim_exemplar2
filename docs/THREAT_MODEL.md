# Modelagem de ameaças — versão preliminar (Fase 0)

Método: STRIDE sobre o diagrama de [ARCHITECTURE.md](../ARCHITECTURE.md). Revisão obrigatória na Fase 2 (com código real) e na Fase 5 (antes da exposição pública).

## Ativos
A1 dados pedagógicos de crianças · A2 boletins publicados (integridade jurídica) · A3 vínculos aluno–responsável e restrições judiciais · A4 dados sensíveis (saúde/NEE) · A5 credenciais e sessões · A6 trilha de auditoria · A7 fotos de alunos.

## Fronteiras de confiança
Navegador ↔ API · API ↔ PostgreSQL · API/Worker ↔ Storage · Worker ↔ provedores de notificação · Operador da plataforma ↔ dados das escolas · Agentes de IA ↔ repositório.

## Ameaças priorizadas

| # | STRIDE | Ameaça | Impacto | Mitigação | Verificação |
|---|---|---|---|---|---|
| T1 | I | Escola A lê dados da escola B (bug de filtro) | Crítico | Guard de tenant + RLS forçado + FKs compostas | Testes de isolamento em todas as rotas; teste SQL direto com tenant errado |
| T2 | I/E | Professor acessa turma não atribuída alterando ID (IDOR/BOLA) | Alto | Política por recurso com escopo; IDs UUIDv7 | Testes de autorização por rota (matriz gerada de PERMISSIONS) |
| T3 | I | Responsável com restrição judicial acessa aluno | Crítico | `access_restriction` avaliada em toda consulta do portal; vínculo exige ativação pela escola | Testes dedicados |
| T4 | T | Alteração de boletim publicado (inclusive por gestor ou DBA de aplicação) | Crítico | Triggers de imutabilidade, privilégios `INSERT/SELECT`, hash SHA-256, auditoria encadeada | Teste tentando `UPDATE`/`DELETE` como `app_user`; verificação de hash |
| T5 | R | Negação de autoria de aprovação/publicação | Alto | Auditoria com ator, sessão, IP truncado, horário; cadeia de hash | Teste de cadeia |
| T6 | S | Roubo de sessão / phishing de gestor | Alto | MFA obrigatório, cookies `__Host-`, rotação, alerta de novo dispositivo | Testes de sessão; pentest |
| T7 | S | Força bruta / credential stuffing | Alto | Rate-limit, bloqueio progressivo, verificação de senhas vazadas | Teste de rate-limit |
| T8 | I | PDF acessível por URL pública/adivinhável | Alto | Bucket privado; download só via API autorizada | Teste: acesso direto ao storage negado |
| T9 | I | Dados de crianças em logs, telemetria ou mensagens de notificação | Alto | Redator de logs; notificações sem conteúdo pedagógico | Teste que injeta dados marcadores e varre logs |
| T10 | T | Publicação duplicada por clique repetido/falha de rede | Médio | Idempotency-Key + constraint única + transação | Teste de concorrência |
| T11 | T | Sobrescrita silenciosa em edição simultânea | Médio | `row_version` + `If-Match` + 409 | Teste de concorrência |
| T12 | I | XSS via pareceres | Alto | Texto puro/Markdown sanitizado, CSP com nonce | Testes de payload XSS |
| T13 | D | Upload malicioso (polyglot, zip bomb, SVG com script) | Médio | Allowlist por magic bytes, re-encode, SVG proibido em upload | Testes de upload |
| T14 | E | Admin da plataforma lê dados pedagógicos | Alto | Sem acesso padrão; break-glass com aprovação e expiração | Teste de negação sem concessão |
| T15 | I | Agente de IA lê/vaza segredos do projeto | Alto | [AGENTS.md](../AGENTS.md), deny rules, segredos fora do workspace, gitleaks | Revisão de configuração; varredura |
| T16 | I | Dados offline em cache do navegador | Médio | Sem persistência; `Cache-Control: no-store` em respostas com dados pessoais; sem service worker de dados | Teste E2E inspecionando storage |
| T17 | T | Supply chain (pacote npm comprometido) | Alto | Lockfile, auditoria, poucas dependências, `--ignore-scripts`, SBOM | CI |
