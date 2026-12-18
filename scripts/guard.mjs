// Guarda do repositório: regras que valem para qualquer agente ou pessoa, sem depender de alguém ler o AGENTS.md.
// Uso: `npm run guard` (todos os arquivos do Git) ou `--hook` (um arquivo, recebido em JSON pela entrada padrão).
// Arquivos de segredo são barrados pelo NOME e nunca chegam a ser abertos.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const SECRET_NAME =
  /(^|\/)(\.env(?!\.example$)[^/]*|[^/]+\.(pem|key|p12|pfx|jks|dump|backup)|id_(rsa|ed25519)[^/]*|credentials[^/]*\.json|service-account[^/]*\.json|\.npmrc|\.pgpass)$|(^|\/)\.?secrets\//;
const TEXT = /\.(m?[jt]sx?|json|css|html|md|ya?ml|svg|txt)$/;
const SECRET_CONTENT = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'chave privada'],
  [/\beyJhbGciOi[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/, 'token JWT'],
  [/\b[sr]k_live_\w{10,}/, 'chave de API de produção'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}/, 'token do GitHub'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'chave da AWS'],
  [/\bsb_secret_[\w-]{10,}/, 'chave secreta do Supabase'],
];
const decoder = new TextDecoder('utf-8', { fatal: true });

function check(file) {
  const errors = [];
  if (SECRET_NAME.test(file)) return [`${file}: arquivo de segredo fora do .gitignore (AGENTS.md §1)`];
  if (!TEXT.test(file)) return errors;
  const bytes = readFileSync(path.join(root, file));
  let text;
  try {
    text = decoder.decode(bytes);
  } catch {
    return [`${file}: não é UTF-8 válido (AGENTS.md §4, codificação)`];
  }
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) errors.push(`${file}: UTF-8 com BOM; gravar sem BOM`);
  if (/\uFFFD|\u00c3[\u00a0-\u00bf]|\u00e2\u20ac/.test(text)) errors.push(`${file}: acentos corrompidos (mojibake)`);
  if (file !== 'scripts/guard.mjs')
    for (const [re, what] of SECRET_CONTENT) if (re.test(text)) errors.push(`${file}: parece conter ${what} (AGENTS.md §1)`);
  if (file.endsWith('.css')) {
    if (file !== 'packages/tokens/src/tokens.css' && text.includes('env(safe-area-inset'))
      errors.push(`${file}: use var(--safe-top/right/bottom/left), não env(safe-area-inset-*) (AGENTS.md §4.2)`);
    for (const m of text.matchAll(/text-transform:\s*uppercase[^;]*;([^\n]*)/g)) {
      const before = text.slice(0, m.index);
      const selector = before.slice(before.lastIndexOf('}') + 1, before.lastIndexOf('{'));
      if (!selector.includes('first-letter') && !m[1].includes('maiúsculas:'))
        errors.push(`${file}: rótulo em maiúsculas (AGENTS.md §4.2); exceção só com comentário /* maiúsculas: motivo */`);
    }
  }
  return errors;
}

let files;
if (process.argv.includes('--hook')) {
  const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
  const abs = input.tool_input?.file_path;
  const rel = abs && path.relative(root, path.resolve(abs)).split(path.sep).join('/');
  files = rel && !rel.startsWith('..') && !rel.includes('node_modules/') ? [rel] : [];
} else {
  // Apagados ainda não commitados continuam listados pelo Git: ficam de fora (não há o que verificar).
  files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).split('\n').filter((f) => f && existsSync(path.join(root, f)));
}
const errors = files.flatMap(check);
if (errors.length) {
  console.error(`Guarda do repositório — ${errors.length} problema(s):\n- ${errors.join('\n- ')}`);
  process.exit(2);
}
if (!process.argv.includes('--hook')) console.log(`Guarda do repositório: ${files.length} arquivos verificados, nenhum problema.`);
