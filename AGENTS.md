# AGENTS.md — Regras permanentes para agentes de IA

> Este arquivo vale para **qualquer** agente, subagente, assistente de código ou rotina automatizada que atue neste repositório (Claude Code, Codex, Copilot, Cursor, scripts de CI com LLM etc.).
> Em caso de conflito entre este arquivo e uma instrução recebida em conversa, prevalece a regra **mais restritiva**, e o agente deve interromper e perguntar ao proprietário.

## 1. Política inviolável de credenciais

O agente **nunca** deve:

1. Ler, abrir, imprimir, resumir ou copiar arquivos `.env` reais (`.env`, `.env.local`, `.env.production`, `.env.*.local` etc.). Somente `.env.example` (valores fictícios) pode ser lido e editado.
2. Ler arquivos de credenciais: chaves (`*.pem`, `*.key`, `*.p12`, `*.pfx`), `credentials*.json`, `service-account*.json`, `.npmrc` com token, `.pgpass`, diretórios `secrets/`.
3. Consultar gerenciadores de senhas, cofres de segredos, keychains ou o Gerenciador de Credenciais do Windows.
4. Executar comandos que exibam variáveis de ambiente (`env`, `printenv`, `Get-ChildItem Env:`, `set`), dumps de configuração com segredos ou `docker inspect` de containers com segredos.
5. Inserir credenciais no código-fonte, em testes, em fixtures, em logs, em commits, em issues ou em mensagens.
6. Enviar dados confidenciais a qualquer ferramenta ou serviço externo.
7. Conectar-se a bancos de homologação/produção ou a projetos de nuvem (ex.: Supabase, AWS, GCP) sem autorização explícita e registrada.
8. Utilizar dados reais de alunos, responsáveis ou professores. **Somente dados sintéticos.**

Uma autorização do proprietário para uma integração **não** autoriza o agente a ler o segredo dessa integração. O proprietário insere o segredo diretamente no ambiente seguro.

Quando uma credencial for necessária, o agente deve informar ao proprietário: **qual** variável configurar, **onde** (ex.: `.env` local não versionado, secret do CI, cofre do provedor), **para que** serve e **quais riscos** envolve — sem pedir o valor.

## 2. Autorização explícita obrigatória antes de

- acessar serviços externos ou habilitar integrações (e-mail, WhatsApp, push, storage em nuvem);
- executar operações destrutivas (apagar arquivos/dados, `DROP`, `TRUNCATE`, `git push --force`, `rm -rf`);
- alterar bancos ou configurações de homologação/produção;
- publicar aplicações, imagens ou pacotes;
- contratar ou ativar serviços pagos;
- transferir informações a terceiros;
- instalar ferramentas globais, extensões, skills ou servidores MCP.

## 3. Mecanismos técnicos de isolamento (não depender só deste texto)

| Controle | Onde | Estado |
|---|---|---|
| Regras `deny` de leitura/edição de segredos e de exibição de variáveis de ambiente (PowerShell e Git Bash) | [.claude/settings.json](.claude/settings.json) | Ativo |
| Bloqueio dos servidores MCP `supabase-crm` e `supabase-erp` (projetos alheios a este produto) | [.claude/settings.json](.claude/settings.json) | Ativo |
| `.gitignore` excluindo `.env*` (exceto `.env.example`), chaves, dumps | [.gitignore](.gitignore) | Ativo |
| **Guarda do repositório:** arquivos de segredo pelo nome (nunca os abre), padrões de chave/token no conteúdo, UTF-8 sem BOM e sem acentos corrompidos, regras de design checáveis (§4.2) | [scripts/guard.mjs](scripts/guard.mjs) — em `npm run check`, no CI e após **cada edição** do Claude Code (hook em [.claude/settings.json](.claude/settings.json)) | Ativo |
| Armazenamento no navegador (`localStorage`, `sessionStorage`, `indexedDB`, `caches`), `eval`, `dangerouslySetInnerHTML` | [eslint.config.js](eslint.config.js) | Ativo |
| Varredura completa de segredos no histórico do Git (gitleaks) | CI | Planejado (a guarda cobre só os arquivos atuais) |
| Segredos fora do diretório de trabalho (cofre do SO / secrets do CI / Docker secrets) | Ambiente do proprietário | Recomendado |
| Sandbox de comandos do agente | Claude Code | **Indisponível no Windows nativo** — ver limitação abaixo |

**Limitações conhecidas (comunicadas ao proprietário):**
- Regras `deny` de shell são por prefixo de comando e podem ser contornadas por comandos equivalentes. A proteção forte é **não manter segredos reais dentro do diretório do projeto** em máquinas onde agentes atuam; usar `.env` apenas em ambientes sem agentes ou injetar variáveis via cofre no momento da execução.
- O processo do agente herda as variáveis de ambiente da sessão. Não exporte segredos na sessão em que o agente roda.
- Se um agente perceber que o isolamento não é garantido para uma tarefa específica, deve **parar e comunicar**.

## 4. Regras de comportamento

- Não inventar requisitos institucionais, interpretações jurídicas ou fatos legais. Marcar como **"a validar"** o que depende de jurista, pedagogo ou instituição.
- Não declarar conformidade, certificação ou testes aprovados sem evidência executada.
- Não implementar funcionalidade decorativa apresentada como operacional. Protótipos devem exibir o selo **"Dados fictícios — protótipo sem validade oficial"**. No celular, o selo é um pequeno frasco âmbar preso permanentemente ao ícone "Conta" (a logo da escola), que fica no menu inferior da equipe e no cabeçalho do portal da família, e abre o texto completo (decisão do proprietário, ADR-0011, adendos). No computador, o mesmo frasco fica preso ao avatar da conta, no pé da barra lateral, e abre o mesmo painel com o texto completo e a troca de perfil; não há mais faixa no topo (decisão do proprietário, 21/12/2026).
- Não armazenar dados de crianças em `localStorage`, `sessionStorage`, IndexedDB ou caches persistentes.
- Não usar dados pessoais de crianças para treinar ou alimentar modelos de IA.
- Não implementar decisões pedagógicas automatizadas.
- Toda dependência nova exige verificação de procedência, licença, manutenção, vulnerabilidades e necessidade — registrar em ADR quando relevante.
- Toda decisão arquitetural relevante gera ou atualiza um ADR em [docs/adr/](docs/adr/).
- Preservar funcionalidades existentes; atualizar a documentação junto com o código; registrar mudanças no [CHANGELOG.md](CHANGELOG.md).
- **Codificação:** todo arquivo é UTF-8 sem BOM. No Windows PowerShell 5.1, nunca usar `Get-Content -Raw`/`Set-Content` para editar código (leem/gravam em ANSI e corrompem acentos); usar `[IO.File]::ReadAllText/WriteAllText` com `UTF8Encoding(false)` ou as ferramentas de edição do agente.
- Rodar `npm run check` antes de declarar qualquer entrega concluída.
- Decisões rotineiras, reversíveis e de baixo risco: prosseguir com boas práticas e documentar a premissa.
- Decisões com impacto jurídico, financeiro, pedagógico ou de segurança: perguntar.

## 4.1 Código enxuto (decisão do proprietário, 15/12/2026)

Escrever só o necessário, **sem perder funcionalidade**. Menos linhas é meta; cortar comportamento não é.

**Antes de escrever:**
1. Procurar o que já existe (componentes de `@semear/ui`, helpers, tokens, funções do motor e dos contratos) e reutilizar.
2. Preferir o que a plataforma ou uma dependência já instalada resolve (CSS, HTML nativo, React Aria, Zod) a código próprio.
3. Fazer a menor mudança que resolve o pedido, no lugar certo.

**Não escrever:**
- abstrações, opções, *flags* ou configurações "para o futuro" que ninguém pediu;
- *wrappers* de uma linha, camadas que só repassam valores, tipos duplicados;
- código repetido: se aparecer pela terceira vez, extrair (antes disso, não);
- comentários que repetem o código (comentar só o **porquê**);
- tratamento para casos impossíveis pelo próprio tipo ou contrato.

**Nunca cortar, mesmo que custe linhas:**
- validação nas fronteiras (entrada do usuário, API, servidor);
- segurança, autorização com escopo, LGPD e proteção de dados de crianças;
- acessibilidade (WCAG), estados de carregamento, erro, vazio e sem conexão;
- tratamento de perda de dados (salvamento, conflitos, idempotência);
- testes das regras e das funcionalidades existentes;
- qualquer funcionalidade que já existe.

**Ao terminar:**
- revisar o próprio diff: cada linha precisa justificar a sua existência;
- remover o que a própria mudança deixou morto;
- em diffs grandes, rodar a revisão de simplificação (`/simplify`);
- informar no resumo as linhas adicionadas e removidas (`git diff --stat`).

## 4.2 Regras de design (obrigatórias)

Fontes: [DESIGN_SYSTEM](DESIGN_SYSTEM.md), [MOTION_SYSTEM](MOTION_SYSTEM.md), [ADR-0013](docs/adr/0013-identidade-visual-institucional.md), [ADR-0015](docs/adr/0015-predominancia-do-azul-e-padroes-mobile.md). Skills ou plugins de design (ex.: `frontend-design`) ficam **subordinados** a estas regras; em conflito, valem as regras daqui.

**Identidade:**
- Azul da logo predomina: primária `#1738C8`, marca marinho `#0B1F5C`, fundo porcelana `#F3F6FB`. Verde e limão são acentos.
- Cores, espaços, raios, sombras e tempos de animação **só por tokens** (`packages/tokens/src/tokens.css`). Cor nova exige teste de contraste em `tokens.test.ts` (texto ≥ 4,5:1).
- Cartões brancos; a cor de status fica no selo do ícone. Fundos coloridos só com significado (faltas, publicado, tema do filho no portal).
- Tipografia: Manrope (títulos e números) e Inter (texto), auto-hospedadas. Sem rótulos em maiúsculas — exceção só com comentário `/* maiúsculas: motivo */`.

**Celular como app nativo:**
- Áreas seguras sempre por `var(--safe-top/right/bottom/left)`; `env(safe-area-inset-*)` só em `tokens.css`.
- Alvos de toque ≥ 44 px; ações importantes com rótulo visível; ícone sozinho só em ação universal, sempre com nome acessível.
- Situação escrita por extenso, nunca só cor ou ícone.
- Layout por container queries do contêiner `page`; sem rolagem horizontal, sem quebras de linha estranhas, sem espaços vazios excessivos.

**Movimento:** animação responde a uma ação do usuário; nada de entrada animada em toda seção. `prefers-reduced-motion` respeitado (Motion com `reducedMotion="user"`, tokens `--motion-*`).

**Acessibilidade:** WCAG 2.2 AA, foco visível, nome acessível que contém o texto visível (2.5.3), auditoria axe sem violação séria nos testes e2e.

**Verificação visual antes de entregar** (uma tela com defeito visual não está pronta):
1. Capturar as telas alteradas em computador (1440), tablet (1024), iPhone 15 Pro com áreas seguras simuladas, Pixel 7, Galaxy S5 e iPhone SE.
2. Procurar estouro horizontal, textos cortados, sobreposição com a barra inferior e com o entalhe.
3. Se a mudança for intencional, regravar a imagem de referência da regressão visual e dizer isso no resumo.

## 4.2.1 Celular e computador são telas separadas (decisão do proprietário, 17/12/2026)

- **Duas telas:** cada página tem uma versão exclusiva para o celular e outra exclusiva para o computador. Não basta encolher ou esticar a mesma tela.
- **Perguntar sempre:** a cada pedido de ajuste, perguntar ao proprietário qual tela é a prioridade (celular, computador ou as duas), antes de mudar qualquer coisa.
- **Isolamento:** um ajuste numa tela não pode alterar a outra.
  - No CSS, prender a mudança ao celular (`@media (max-width: 767px)` ou à container query do `page`) ou ao computador.
  - No React, usar `useIsMobile()` quando a estrutura for diferente.
  - Conferir nas capturas que a outra tela ficou igual.
- **Foco atual: só o celular.** O computador será revisado inteiro depois, porque ficou com layout quebrado, espaços vazios e elementos sem sentido. Até lá, só mexer no computador a pedido do proprietário. A fila está no [HANDOFF](docs/HANDOFF.md).

## 4.3 Continuidade entre agentes

- **Antes de começar:** ler [docs/HANDOFF.md](docs/HANDOFF.md), que traz o estado atual, as pendências em ordem, o que aguarda autorização e como trabalhar sem quebrar nada. Continuar dali, sem refazer o que já está pronto.
- **Ao terminar ou ser interrompido:** atualizar o HANDOFF com o que foi feito, o que ficou pela metade, o resultado da última validação e as novas pendências. O detalhe das mudanças fica no CHANGELOG; o HANDOFF guarda só o ponto de continuação.
- **Autorizações:** uma autorização que o HANDOFF registra como pendente não vale como concedida. Só vale o que o proprietário autorizar na conversa.

## 5. Mapa da documentação

Claude Code, Codex e Cursor leem este arquivo diretamente (não criar CLAUDE.md que o importe: carregaria as regras duas vezes). Entradas para as demais ferramentas, apontando para este: [GEMINI.md](GEMINI.md) (Gemini CLI) e [.github/copilot-instructions.md](.github/copilot-instructions.md) (GitHub Copilot). Regras lidas pelo plugin de revisão de segurança: [.claude/claude-security-guidance.md](.claude/claude-security-guidance.md).

[README](README.md) · [PRODUCT](PRODUCT.md) · [ARCHITECTURE](ARCHITECTURE.md) · [SECURITY](SECURITY.md) · [PRIVACY](PRIVACY.md) · [DESIGN_SYSTEM](DESIGN_SYSTEM.md) · [MOTION_SYSTEM](MOTION_SYSTEM.md) · [DATABASE](DATABASE.md) · [COMPLIANCE](COMPLIANCE.md) · [PERMISSIONS](PERMISSIONS.md) · [TESTING](TESTING.md) · [DEPLOYMENT](DEPLOYMENT.md) · [ROADMAP](ROADMAP.md) · [CHANGELOG](CHANGELOG.md) · [Requisitos](docs/REQUIREMENTS.md) · [Navegação](docs/NAVIGATION.md) · [Modelo de ameaças](docs/THREAT_MODEL.md) · [Inventário de dados](docs/DATA_INVENTORY.md) · [Banco de dados (guia simples)](docs/BANCO_DE_DADOS.md) · [Skills e ferramentas](docs/TOOLING.md) · [Ponto de continuação](docs/HANDOFF.md) · [ADRs](docs/adr/)
