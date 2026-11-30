# DEPLOYMENT.md — Ambientes e implantação

> Nenhuma implantação será feita sem aprovação expressa do proprietário. Provedor de nuvem **a definir**: preferir um com região no Brasil, PostgreSQL gerenciado com PITR, storage S3-compatível e cofre de segredos.

## Ambientes

| Ambiente | Finalidade | Dados | Acesso |
|---|---|---|---|
| Local | Desenvolvimento | Sintéticos (seed) | Desenvolvedor |
| Homologação | Testes integrados, validação pedagógica e jurídica | **Sintéticos** | Equipe + avaliadores convidados |
| Produção | Uso real | Reais | Somente via pipeline; acesso humano por break-glass |

Contas/projetos, bancos, buckets, chaves e domínios **separados** por ambiente.

## Desenvolvimento local (a partir da Fase 2)

`infra/docker/compose.dev.yml`: PostgreSQL, MinIO (storage), Mailpit (e-mail falso local). Sem dependências externas reais.

## Pipeline de CI/CD (proposta)

1. `npm ci --ignore-scripts` → lint → typecheck → testes unitários e de componente.
2. Testes de integração com PostgreSQL em container.
3. Playwright E2E + axe + regressão visual.
4. Segurança: gitleaks, `npm audit`/OSV, SAST, SBOM.
5. Build de imagens OCI assinadas (cosign) com usuário não-root e base mínima.
6. Deploy em homologação → smoke tests → ZAP baseline.
7. Produção: aprovação manual de duas pessoas; migrações *expand/contract* compatíveis com rollback.

## Backups

PITR do PostgreSQL + snapshot diário criptografado em conta separada; versionamento e bloqueio de objeto (WORM) no bucket de documentos publicados; restauração testada trimestralmente (T-BACKUP).

## Observabilidade

Logs JSON sanitizados, métricas e traces OpenTelemetry; alertas de taxa de erro, latência p95, falhas de job de PDF/notificação, tentativas de login anômalas e violações de RLS.
