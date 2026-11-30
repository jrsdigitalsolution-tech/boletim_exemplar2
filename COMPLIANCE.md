# COMPLIANCE.md — Matriz de conformidade

> **Status de verificação das fontes:** nesta execução da Fase 0 os textos legais **não** foram consultados on-line. As referências abaixo vêm do conhecimento prévio da equipe e estão marcadas como **"verificar texto vigente"**. Antes da Fase 5, cada linha deve ser conferida em fonte oficial (planalto.gov.br, gov.br/anpd, basenacionalcomum.mec.gov.br, normas do CNE e do sistema estadual/municipal de ensino).
> **Nenhuma conformidade é declarada.** A coluna "Evidência" indica o que comprovará o atendimento quando existir.

Legenda Tipo: **L** = requisito legal obrigatório · **N** = norma/diretriz oficial de observância esperada · **B** = boa prática voluntária (ISO, OWASP, WCAG quando não exigida por lei).

| ID | Fonte | Tipo | Requisito | Implementação prevista | Evidência | Responsável | Verificação | Validação externa |
|---|---|---|---|---|---|---|---|---|
| C01 | LGPD art. 14 | L | Tratamento de dados de crianças no seu melhor interesse | Princípios de produto, minimização, sem ranking/perfilamento | RIPD, revisão de telas | Produto + DPO da escola | Revisão de design | Jurídico |
| C02 | Enunciado CD/ANPD 01/2023 | N | Hipóteses legais além do consentimento para dados de crianças | Inventário com hipótese por categoria | [DATA_INVENTORY](docs/DATA_INVENTORY.md) aprovado | Jurídico | Revisão documental | Jurídico |
| C03 | LGPD arts. 6º, 46–49 | L | Segurança, prevenção, minimização | [SECURITY.md](SECURITY.md) | Relatório ASVS, pentest | Eng. segurança | Testes + auditoria | Auditor independente (recomendado) |
| C04 | LGPD art. 18 | L | Direitos dos titulares | Fluxo de solicitações | Registro de atendimentos | Escola (controladora) | Teste E2E do fluxo | Jurídico |
| C05 | LGPD art. 37 | L | Registro das operações de tratamento | ROPA | Documento | Escola + plataforma | Revisão | Jurídico |
| C06 | LGPD art. 38 | L | RIPD quando solicitado/indicado | RIPD na Fase 5 | Documento | DPO | Revisão | Jurídico |
| C07 | LGPD art. 39; contrato | L | Operador segue instruções do controlador | DPA | Contrato assinado | Comercial/Jurídico | — | Jurídico |
| C08 | LGPD art. 48; Res. CD/ANPD 15/2024 | L | Comunicação de incidentes (prazo e conteúdo — verificar texto vigente) | Plano de resposta | Plano + simulado | Segurança + DPO | Exercício simulado | Jurídico |
| C09 | LDB (Lei 9.394/96) arts. 24, 31 | L | Educação infantil: avaliação por acompanhamento e registro, sem promoção/retenção; frequência mínima | Modelo qualitativo; `check` contra notas na etapa infantil | Testes do domínio | Produto + pedagógico | Testes automatizados | Pedagógico |
| C10 | LDB art. 24 | L | Ensino fundamental: verificação do rendimento conforme regimento; recuperação; controle de frequência | Motor de regras configurável e versionado | Testes de fórmulas | Eng. + escola | Testes | Pedagógico / regimento |
| C11 | LDB art. 24, VII | L | Escola expede documentos escolares (histórico, boletim) | PDF oficial, versionado, íntegro | Amostras + hash | Escola | Revisão | Secretaria escolar |
| C12 | ECA (Lei 8.069/90) arts. 17, 18, 53 | L | Respeito, dignidade, inviolabilidade da imagem; direito dos pais a ciência do processo pedagógico | Foto opcional; sem exposição; portal dos responsáveis | Revisão de UX | Produto | Revisão | Jurídico |
| C13 | Lei 15.211/2025 (ECA Digital) | L | Obrigações de produtos digitais acessados por crianças/adolescentes — **verificar escopo, vigência e regulamentação** | Plataforma é usada por adultos (escola/responsáveis); avaliar se algum perfil para alunos fica sujeito | Parecer | Jurídico | — | **Jurídico obrigatório** |
| C14 | LBI (Lei 13.146/2015) art. 63 | L | Acessibilidade de sítios mantidos por empresas/órgãos — verificar aplicabilidade | WCAG 2.2 AA como meta | Relatório axe + teste manual com leitor de tela | Front-end + QA | Automatizado + manual | Usuários com deficiência (recomendado) |
| C15 | Marco Civil (Lei 12.965/2014) art. 15 | L* | Guarda de registros de acesso a aplicações (aplicabilidade a confirmar) | Logs de acesso com retenção | Política de logs | Infra | Revisão | Jurídico |
| C16 | BNCC — Educação Infantil | N | Campos de experiências e objetivos de aprendizagem | Catálogo configurável de campos/objetivos | Seed revisado | Pedagógico | Revisão | Coordenação pedagógica |
| C17 | DCNEI (Res. CNE/CEB 5/2009) | N | Avaliação sem seleção, promoção ou classificação; documentação que permita às famílias conhecer o trabalho | Sem ranking; pareceres; portal | Revisão de telas | Produto | Revisão | Pedagógico |
| C18 | Normas estaduais/municipais | N | Escrituração, prazos de guarda, formato de documentos | A levantar com a escola | Lista de normas aplicáveis | Escola | — | Secretaria de Educação |
| C19 | ISO/IEC 27001/27002 | B | SGSI e controles | Políticas e controles alinhados | Declaração de aplicabilidade (futura) | Segurança | Auditoria interna | Certificadora (se buscada) |
| C20 | ISO/IEC 27701 | B | Gestão de privacidade | Alinhamento das políticas | — | DPO | — | — |
| C21 | ISO/IEC 25010 | B | Qualidade de produto | Critérios em [TESTING.md](TESTING.md) | Relatórios | QA | — | — |
| C22 | OWASP ASVS L2 | B | Verificação de segurança | Checklist por requisito | Planilha ASVS com evidências | Segurança | Testes | Pentest |
| C23 | OWASP Top 10 | B | Riscos web | Controles do SECURITY.md | Testes | Segurança | DAST/SAST | — |
| C24 | WCAG 2.2 AA | B/L† | Acessibilidade | Design system acessível, testes | Relatório | Front-end | axe + manual | — |

\* aplicabilidade a confirmar · † exigível conforme interpretação da LBI e de contratos públicos.

## Pontos que exigem validação externa
1. Enquadramento da plataforma no ECA Digital (C13).
2. Hipóteses legais por categoria de dado (C02) e uso de foto.
3. Prazos de retenção por norma do sistema de ensino da escola (C18).
4. Necessidade de assinatura eletrônica/certificação digital nos boletins (C11).
5. Procedimento de eliminação legal × imutabilidade documental ([DATABASE.md](DATABASE.md) §6).
6. Necessidade de coletar CPF de responsáveis.
7. **Chamada diária ([ADR-0012](docs/adr/0012-chamada-diaria.md)):** cômputo da falta justificada na frequência oficial; calendário letivo (o protótipo assume segunda a sexta, sem feriados); limite e uso do alerta de faltas seguidas (fictício: 3) em eventual busca ativa; conversão de dias em faltas por componente nos Anos Finais.
