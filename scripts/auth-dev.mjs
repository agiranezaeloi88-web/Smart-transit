import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

// Verified Neon Auth and Postgres endpoints for smarttransit-auth-dev.
// This launcher is for local/Codespaces development only, not production.
const root = fileURLToPath(new URL('../', import.meta.url));
const authUrl = 'https://ep-muddy-meadow-bj2myyo2.neonauth.c-3.eu-west-2.aws.neon.tech/neondb/auth';
const jwksUrl = authUrl + '/.well-known/jwks.json';
const dbHosts = new Set([
  'ep-muddy-meadow-bj2myyo2.c-3.eu-west-2.aws.neon.tech',
  'ep-muddy-meadow-bj2myyo2-pooler.c-3.eu-west-2.aws.neon.tech'
]);
const readEnv = (path) => existsSync(path) ? parseEnv(readFileSync(path, 'utf8')) : {};
const frontendDir = resolve(root, 'frontend');
const backendEnv = readEnv(resolve(root, 'backend', '.env'));
const frontendEnv = Object.assign({}, ...['.env', '.env.local', '.env.development', '.env.development.local']
  .map((file) => readEnv(resolve(frontendDir, file))));
const currentFrontend = process.env.VITE_NEON_AUTH_URL ?? frontendEnv.VITE_NEON_AUTH_URL ?? null;
const currentBackend = process.env.NEON_AUTH_BASE_URL ?? backendEnv.NEON_AUTH_BASE_URL;
const currentJwks = process.env.NEON_AUTH_JWKS_URL ?? backendEnv.NEON_AUTH_JWKS_URL;

function match(label, value, expected) {
  const matches = value === expected;
  console.log(label + ': ' + (matches ? 'MATCH' : value ? 'MISMATCH' : 'NOT SET (will use verified value)'));
  return matches;
}

console.log('SmartTransit development authentication check');
console.log('Expected Auth endpoint:', authUrl);
const authMatches = [
  match('Frontend Auth URL', currentFrontend, authUrl),
  match('Backend Auth URL', currentBackend, authUrl),
  match('Backend JWKS URL', currentJwks, jwksUrl)
].every(Boolean);

const db = process.env.DATABASE_URL ?? backendEnv.DATABASE_URL;
let databaseCorrect = false;
try {
  const url = new URL(db);
  databaseCorrect = ['postgres:', 'postgresql:'].includes(url.protocol) &&
    dbHosts.has(url.hostname) && url.pathname === '/neondb';
  console.log('Database host:', url.hostname);
  console.log('Database branch:', databaseCorrect ? 'MATCH' : 'MISMATCH');
} catch {
  console.log('Database branch: DATABASE_URL missing or invalid');
}
if (process.env.CODESPACE_NAME && process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN) {
  console.log('Codespace origin: https://' + process.env.CODESPACE_NAME + '-5173.' +
    process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN);
}

if (!databaseCorrect) {
  console.error('Stopped: backend DATABASE_URL must point to the smarttransit-auth-dev neondb database. No files or secrets were modified.');
  process.exitCode = 1;
} else if (process.argv.includes('--check')) {
  console.log(authMatches ? 'All explicit Auth settings match.' : 'Run this script without --check to correct Auth URLs for the dev server.');
  if (!authMatches) process.exitCode = 2;
} else {
  console.log('Starting SmartTransit with all three verified Auth URLs. Existing database credentials are unchanged.');
  const child = spawn(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'dev'], {
    cwd: root, stdio: 'inherit', env: {
      ...process.env,
      VITE_NEON_AUTH_URL: authUrl,
      NEON_AUTH_BASE_URL: authUrl,
      NEON_AUTH_JWKS_URL: jwksUrl
    }
  });
  child.on('error', () => { console.error('Could not start npm run dev.'); process.exitCode = 1; });
  child.on('exit', (code) => { process.exitCode = code ?? 0; });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {
    if (!child.killed) child.kill(signal);
  });
}
