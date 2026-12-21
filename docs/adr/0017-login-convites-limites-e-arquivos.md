# ADR-0017 — Login só por convite, limites de uso e arquivos privados no Supabase

**Status:** Proposto (código e SQL escritos; ainda não executados em nenhum projeto Supabase) · 2026-12-21

**Contexto:** O proprietário pediu:
- login moderno, com limite de tentativas;
- entrada pelo Google ou por e-mail e senha;
- cadastro só de contas autorizadas pela escola;
- limite de uso (rate limit);
- fotos dos alunos só para uso interno;
- PDFs dos boletins guardados vinculados à versão publicada, sem lotar o armazenamento.

Complementa o ADR-0016.

**Decisão:**
- **Só entra quem foi convidado.** A gestão cria um convite em `pessoas.convites`, com o e-mail cifrado e um índice cego, válido por 14 dias. Duas travas impedem contas não convidadas:
  - o gancho *Before User Created* do Supabase Auth recusa e-mail sem convite;
  - um gatilho em `auth.users` recusa de novo, caso o gancho esteja desligado.

  Quando a conta é criada, o banco liga a pessoa ao papel do convite e registra o fato na auditoria.
- **Entrada:** Google (OAuth com PKCE) e e-mail e senha. A tela não tem cadastro aberto.
- **Tentativas de senha:**
  - No aparelho, 5 erros bloqueiam o formulário por 15 minutos. Serve só de conforto: recarregar a página desfaz o bloqueio.
  - A trava real fica no servidor. O gancho *Password Verification Attempt* bloqueia a conta por 15 minutos depois de 5 erros em 15 minutos. Esse gancho depende do plano do Supabase (**a confirmar**).
  - Os limites do próprio Supabase Auth e o CAPTCHA completam a proteção.
- **Limite de uso das funções da `api`:** `privado.limitar(acao, maximo, janela)` conta as chamadas de cada pessoa e responde HTTP 429 quando passa do limite.
- **Arquivos privados:**

  | Bucket | Aceita | Limite | Quem vê | Quem grava |
  |---|---|---|---|---|
  | `fotos-alunos` | WebP ou JPEG, só com consentimento registrado | 300 KB | Gestão e quem atende a turma | Gestão |
  | `boletins-pdf` | PDF | 2 MB | Gestão, quem atende a turma e a família depois da publicação | Só o servidor |

  O caminho de cada arquivo contém o id do aluno ou do boletim, e o banco confere esse vínculo.
- **Compressão:**
  - A foto é reduzida no aparelho (WebP, cerca de 512 px) antes do envio. O limite do bucket recusa o que passar disso.
  - Os PDFs são gerados enxutos, e o limite de 2 MB é a trava.
  - Os arquivos ficam no Storage, fora das tabelas.
- **Sessão no navegador:**
  - O token de login fica em `sessionStorage` e some quando a aba é fechada.
  - É a única exceção à regra de não usar armazenamento do navegador. O token não contém dados de alunos.
  - A regra do ESLint é liberada só nessa linha, com justificativa.
- **Dependência nova:** `@supabase/supabase-js` 2.120.1, fixada sem `^`.
  - Licença MIT, mantida pela Supabase.
  - `npm audit` sem vulnerabilidades.
  - A 2.121.0 saiu no mesmo dia e foi evitada até amadurecer.

**Alternativas:**
- *Cadastro aberto, com aprovação depois:* deixaria contas desconhecidas existirem no banco. Recusado.
- *Só Google:* mais simples, mas exclui quem não tem conta Google.
- *Token só na memória:* mais seguro, mas a pessoa teria que entrar de novo a cada recarga.

**Consequências:**
- O proprietário liga no painel os ganchos, o provedor Google, o CAPTCHA e os limites do Auth. O passo a passo está em [BANCO_DE_DADOS §8](../BANCO_DE_DADOS.md).
- Sem as variáveis `VITE_SUPABASE_*`, o aplicativo continua em modo demonstração. Os testes e2e rodam sempre nesse modo.
- **A validar:**
  - prazo do convite, número de tentativas e tempo de bloqueio, com a escola;
  - disponibilidade dos ganchos no plano contratado.
