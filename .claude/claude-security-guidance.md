# Regras de segurança do projeto Semear (lidas pelo plugin security-guidance)

Contexto: sistema escolar com **dados de crianças** (LGPD, art. 14). Fonte completa: AGENTS.md, SECURITY.md, PRIVACY.md.

- **Nunca abrir, ler ou citar** `.env*` (exceto `.env.example`), `*.pem`, `*.key`, `secrets/`, `credentials*.json`, `.npmrc`, `*.dump`, `*.backup`.
- **Autorização com escopo** em toda leitura e escrita da API: o perfil precisa ter a permissão **e** o recurso precisa estar no escopo (turma, aluno ou instituição). Sinalizar qualquer caminho que permita IDOR/BOLA.
- **Portal das famílias:** só filhos vinculados e só boletins publicados. Rascunho exposto ao responsável é falha grave.
- **Nada de dados de crianças** em `localStorage`, `sessionStorage`, IndexedDB, Cache Storage, logs ou URLs.
- **Nenhum segredo, token ou dado pessoal real** em código, testes, fixtures ou commits. Somente dados sintéticos.
- Validação de entrada no servidor (Zod) mesmo quando já existe na interface.
- Sem `dangerouslySetInnerHTML`, `eval` ou HTML montado com texto do usuário.
- A CSP de produção é `script-src 'self'`: não afrouxar (só o servidor de desenvolvimento permite inline).
- Dependência nova só após verificar procedência, licença, manutenção e vulnerabilidades.
