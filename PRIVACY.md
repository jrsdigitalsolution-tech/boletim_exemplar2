# PRIVACY.md — Privacidade e governança de dados

> **Aviso:** este documento organiza requisitos técnicos e premissas. **Não é parecer jurídico.** Todos os itens marcados "a validar" dependem de advogado(a) com atuação em proteção de dados e direito educacional.

## 1. Princípios aplicados

- **Melhor interesse da criança e do adolescente** como critério central (LGPD art. 14; ECA).
- **Privacy by Design / by Default**: coleta mínima; perfis veem o mínimo; integrações desligadas; nenhuma telemetria de terceiros.
- **Sem** publicidade comportamental, perfilamento comercial, venda/compartilhamento comercial de dados escolares.
- **Sem** uso de dados pessoais de crianças para treinar ou alimentar IA. Qualquer função futura de IA exige RIPD, autorização institucional e revisão humana.
- **Sem** decisões pedagógicas automatizadas. O alerta de faltas seguidas da chamada é apenas informativo e não dispara nenhuma ação ([ADR-0012](docs/adr/0012-chamada-diaria.md)).
- **Justificativas de falta por categoria fixa, sem texto livre:** a plataforma não registra diagnósticos, sintomas nem o conteúdo de atestados.

## 2. Papéis (premissa a validar)

| Agente | Papel provável | Observação |
|---|---|---|
| Instituição de ensino | **Controladora** | Define finalidades (registro escolar, comunicação com famílias) |
| Empresa da plataforma | **Operadora** | Trata conforme instruções contratuais da escola |
| Provedores de nuvem, e-mail, WhatsApp | Suboperadores | Lista pública de suboperadores; cláusulas contratuais; transferência internacional avaliada |
| Encarregado (DPO) | Da escola; a plataforma também indica um canal | — |

Necessário: contrato de operação (DPA) com instruções, segurança, suboperadores, incidentes, devolução/eliminação ao término.

## 3. Hipóteses legais (a validar)

O Enunciado CD/ANPD nº 01/2023 indica que o tratamento de dados de crianças e adolescentes pode se apoiar nas hipóteses dos arts. 7º e 11 da LGPD, e não apenas no consentimento, desde que observado o melhor interesse (art. 14). Para o registro escolar, hipóteses como **cumprimento de obrigação legal/regulatória** (LDB — escrituração escolar) e **execução de contrato** (prestação de serviço educacional) são candidatas; dados sensíveis seguem o art. 11. **A atribuição por categoria será feita pelo jurídico** no [inventário](docs/DATA_INVENTORY.md).

## 4. Direitos dos titulares

Fluxo dentro da plataforma, operado pela **escola** (controladora): solicitação registrada → verificação de identidade e legitimidade (responsável legal) → atendimento (confirmação, acesso, correção via retificação, portabilidade, eliminação quando cabível, informação sobre compartilhamentos) → resposta registrada. Eliminação de documentos escolares oficiais pode conflitar com obrigações de guarda — decisão caso a caso pela controladora.

## 5. Retenção (a definir com a escola e o jurídico)

| Categoria | Proposta inicial | Fundamento a confirmar |
|---|---|---|
| Boletins/documentos oficiais publicados | Guarda prolongada conforme normas do sistema de ensino | Normas estaduais/municipais de escrituração escolar |
| Rascunhos e registros de trabalho | Até o encerramento do ano letivo + prazo curto definido | Minimização |
| Logs de acesso à aplicação | Mínimo de 6 meses | Marco Civil, art. 15 (aplicabilidade a confirmar) |
| Auditoria de operações críticas | Mesmo prazo do documento a que se refere | Rastreabilidade |
| Sessões expiradas | 30 dias | Segurança |
| Notificações (metadados) | 1 ano | Comprovação de entrega |
| Contas de responsáveis sem vínculo ativo | Desativação e eliminação após prazo definido | Minimização |

## 6. Documentos a produzir (Fases 4–5)

Política de privacidade (linguagem clara, versão para famílias) · Política de segurança · Política de retenção · Registro das operações de tratamento (ROPA) · Procedimento de atendimento aos titulares · RIPD/DPIA (fortemente indicado: dados de crianças em escala, possíveis dados sensíveis) · Plano de resposta a incidentes · Comunicação de incidentes (Res. CD/ANPD 15/2024) · Política de backup e recuperação · Lista de suboperadores.

## 7. Cookies e rastreadores

Apenas cookies estritamente necessários (sessão, CSRF). Sem analytics de terceiros. Caso a escola deseje métricas, usar solução própria/agregada e sem identificadores — sujeito a avaliação.
