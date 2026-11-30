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
| Regras `deny` de leitura/edição de segredos e de exibição de variáveis de ambiente | [.claude/settings.json](.claude/settings.json) | Ativo |
| Bloqueio dos servidores MCP `supabase-crm` e `supabase-erp` (projetos alheios a este produto) | [.claude/settings.json](.claude/settings.json) | Ativo |
| `.gitignore` excluindo `.env*` (exceto `.env.example`), chaves, dumps | [.gitignore](.gitignore) | Ativo |
| Varredura de segredos em pre-commit e CI (gitleaks) | CI | Planejado — Fase 1 (requer Git) |
| Segredos fora do diretório de trabalho (cofre do SO / secrets do CI / Docker secrets) | Ambiente do proprietário | Recomendado |
| Sandbox de comandos do agente | Claude Code | **Indisponível no Windows nativo** — ver limitação abaixo |

**Limitações conhecidas (comunicadas ao proprietário):**
- Regras `deny` de shell são por prefixo de comando e podem ser contornadas por comandos equivalentes. A proteção forte é **não manter segredos reais dentro do diretório do projeto** em máquinas onde agentes atuam; usar `.env` apenas em ambientes sem agentes ou injetar variáveis via cofre no momento da execução.
- O processo do agente herda as variáveis de ambiente da sessão. Não exporte segredos na sessão em que o agente roda.
- Se um agente perceber que o isolamento não é garantido para uma tarefa específica, deve **parar e comunicar**.

## 4. Regras de comportamento

- Não inventar requisitos institucionais, interpretações jurídicas ou fatos legais. Marcar como **"a validar"** o que depende de jurista, pedagogo ou instituição.
- Não declarar conformidade, certificação ou testes aprovados sem evidência executada.
- Não implementar funcionalidade decorativa apresentada como operacional. Protótipos devem exibir o selo **"Dados fictícios — protótipo sem validade oficial"**. No celular, o selo é um ícone permanente na barra, que abre o texto completo (decisão do proprietário, ADR-0011, adendo).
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

## 5. Mapa da documentação

[README](README.md) · [PRODUCT](PRODUCT.md) · [ARCHITECTURE](ARCHITECTURE.md) · [SECURITY](SECURITY.md) · [PRIVACY](PRIVACY.md) · [DESIGN_SYSTEM](DESIGN_SYSTEM.md) · [MOTION_SYSTEM](MOTION_SYSTEM.md) · [DATABASE](DATABASE.md) · [COMPLIANCE](COMPLIANCE.md) · [PERMISSIONS](PERMISSIONS.md) · [TESTING](TESTING.md) · [DEPLOYMENT](DEPLOYMENT.md) · [ROADMAP](ROADMAP.md) · [CHANGELOG](CHANGELOG.md) · [Requisitos](docs/REQUIREMENTS.md) · [Navegação](docs/NAVIGATION.md) · [Modelo de ameaças](docs/THREAT_MODEL.md) · [Inventário de dados](docs/DATA_INVENTORY.md) · [Skills e ferramentas](docs/TOOLING.md) · [ADRs](docs/adr/)
