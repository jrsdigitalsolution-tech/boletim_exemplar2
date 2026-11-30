# Documento de requisitos — Módulo 1 (Boletins)

Prioridade: **M** = obrigatório no MVP · **S** = desejável no MVP · **C** = posterior.
Origem: especificação mestre do proprietário (27/11/2026). Requisitos institucionais específicos (regimento, médias, nomenclaturas) **não foram inventados** — são configuráveis.

## Requisitos funcionais

| ID | Requisito | Prior. | Fase |
|---|---|---|---|
| RF01 | Multi-instituição com isolamento total de dados | M | 2 |
| RF02 | Autenticação com MFA para perfis privilegiados | M | 2 |
| RF03 | RBAC com escopo (gestor, coordenação, professor, responsável, admin plataforma) | M | 2 |
| RF04 | Acesso excepcional da plataforma: justificado, temporário, aprovado e auditado | M | 2 |
| RF05 | Cadastros: anos letivos, períodos, etapas (nomes configuráveis), turmas, turnos, matrículas | M | 2–3 |
| RF06 | Cadastros: professores, alunos, responsáveis, vínculos (múltiplos responsáveis, restrições legais) | M | 2–3 |
| RF07 | Dashboard do gestor com indicadores de processo e filtros (ano, etapa, turma, período), com navegação até os registros | M | 1 (mock) / 3 |
| RF08 | Tela de turmas por etapa com cards (professor, turno, alunos, período, progresso, ilustração) | M | 1 |
| RF09 | Lista de alunos (cards/lista), busca, filtros, ordenação, paginação | M | 1 |
| RF10 | Perfil do aluno com abas Visão geral, Boletim atual, Evolução, Histórico, Documentos | M | 1 |
| RF11 | Infantil: registros por campos de experiências BNCC, objetivos, observações, pareceres, frequência, indicadores qualitativos configuráveis; sem notas/aprovação/comparação | M | 1 (demo) / 3 |
| RF12 | Fundamental: componentes, avaliações, pesos, recuperação, médias, frequência, pareceres, resultados por período e anual — regras configuráveis e versionadas | M | 3 |
| RF13 | Distinção entre nota ausente, zero, dispensa e pendência | M | 3 |
| RF14 | Editor com autosave, indicador de salvamento, validação, alterações não salvas, navegação aluno/componente, pré-visualização, histórico, falha de conexão, controle de concorrência | M | 1 (demo) / 3 |
| RF15 | Máquina de estados do boletim com transições autorizadas | M | 3 |
| RF16 | Publicação transacional e idempotente com versão imutável e hash SHA-256 | M | 3 |
| RF17 | Retificação formal com nova versão vinculada | M | 3 |
| RF18 | PDF oficial A4 gerado no servidor; rascunho com marca "não oficial" | M | 4 |
| RF19 | Verificação de integridade sem exposição de dados pessoais | S | 4 |
| RF20 | Portal dos responsáveis: boletins publicados, evolução, download, ciência, solicitação de correção | M | 4 |
| RF21 | Notificações por adaptadores (e-mail, WhatsApp Business, push, interno), desligadas por padrão, sem conteúdo pedagógico, com estados de entrega distintos | S | 4 |
| RF22 | Auditoria de operações críticas com acesso restrito | M | 2 |
| RF23 | Personalização de cor/logotipo por instituição | S | 1 (tokens) / 4 |
| RF24 | Exportação de dados pela escola (auditada) | C | 5 |
| RF25 | Chamada diária por turma, com marcação explícita de cada aluno, justificativa por categoria, correção auditada e período encerrado somente para consulta; sugestão (não automática) da frequência do boletim; alerta informativo de faltas seguidas ([ADR-0012](adr/0012-chamada-diaria.md)) | S | 1 (demo) / 3 |

## Requisitos não funcionais

| ID | Requisito | Meta / critério |
|---|---|---|
| RNF01 | Desempenho | LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1 no p75, medido em dispositivo intermediário e rede 4G lenta |
| RNF02 | Acessibilidade | WCAG 2.2 AA; zero violações críticas no axe; teste manual com NVDA e VoiceOver |
| RNF03 | Segurança | OWASP ASVS L2; Top 10 mitigado; pentest antes da produção |
| RNF04 | Privacidade | Nenhum dado de criança em armazenamento persistente do navegador; sem rastreadores de terceiros |
| RNF05 | Integridade | Documentos publicados imutáveis no app e no banco; verificação de hash |
| RNF06 | Disponibilidade | Meta a definir com o proprietário (sugestão inicial 99,5% mensal), sem promessa contratual antes de medição |
| RNF07 | Recuperação | RPO ≤ 24 h (meta inicial ≤ 1 h com PITR), RTO ≤ 4 h — a validar; restauração testada trimestralmente |
| RNF08 | Responsividade | 320 px a 1920 px; editor utilizável em tablet e smartphone |
| RNF09 | Internacionalização | pt-BR inicial; textos externalizados; datas/números via `Intl` |
| RNF10 | Manutenibilidade | TS estrito, lint sem erros, cobertura ≥ 90% no motor de regras e ≥ 80% nos módulos de domínio |
| RNF11 | Observabilidade | Logs estruturados sanitizados, traces OpenTelemetry, alertas de erro e latência |
| RNF12 | Portabilidade | Containers OCI; S3-compatível; PostgreSQL padrão; sem serviço proprietário obrigatório |
