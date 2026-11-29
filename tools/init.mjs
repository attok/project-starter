#!/usr/bin/env node
// Project init wizard. Scaffolds src/ with the chosen stack, writes project.config.json,
// env examples, CI/deploy files, and architecture doc. No dependencies.
//
// Interactive:      node tools/init.mjs
// Non-interactive:  node tools/init.mjs --yes --name my-app --stack nextjs|react-express|laravel \
//                     --db none|postgres|mysql --deploy docker-vps|paas [--remote <git-url>] [--skip-install] [--keep-stacks]
// Git is mandatory: init fails without git + git identity, always commits and creates `develop`.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import readline from 'node:readline/promises';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STACKS_DIR = path.join(ROOT, 'tools', 'stacks');
const CONFIG = path.join(ROOT, 'project.config.json');
const gh = (expr) => '${{ ' + expr + ' }}'; // GitHub Actions expression helper

// ---------- stack definitions ----------
const STACKS = {
  nextjs: {
    label: 'Next.js fullstack (TypeScript, Tailwind, Vitest)',
    needs: ['node', 'npm'],
    e2eBase: 'http://localhost:3000',
    apps: [{ name: 'web', path: 'src', port: 3000, containerPort: 3000, kind: 'node' }],
  },
  'react-express': {
    label: 'React (Vite) + Express API (TypeScript, Vitest)',
    needs: ['node', 'npm'],
    e2eBase: 'http://localhost:5173',
    apps: [
      { name: 'web', path: 'src/web', port: 5173, containerPort: 80, kind: 'node' },
      { name: 'api', path: 'src/api', port: 4000, containerPort: 4000, kind: 'node' },
    ],
  },
  laravel: {
    label: 'Laravel (PHP, Pest/PHPUnit, Pint)',
    needs: ['php', 'composer', 'node', 'npm'],
    e2eBase: 'http://localhost:8000',
    apps: [{ name: 'web', path: 'src', port: 8000, containerPort: 8080, kind: 'php' }],
  },
};
const NODE_COMMANDS = { install: 'npm install', dev: 'npm run dev', lint: 'npm run lint', test: 'npm test', build: 'npm run build' };
const PHP_COMMANDS = { install: 'composer install && npm install', dev: 'composer run dev', lint: 'vendor/bin/pint --test', test: 'php artisan test', build: 'npm run build' };
const DBS = { none: 'Tanpa database', postgres: 'PostgreSQL', mysql: 'MySQL' };
const DEPLOYS = { 'docker-vps': 'Docker Compose + GitHub Actions + VPS', paas: 'PaaS (Vercel / Railway / Render)' };

// ---------- helpers ----------
const log = (m) => console.log(`\x1b[36m›\x1b[0m ${m}`);
const ok = (m) => console.log(`\x1b[32m✔\x1b[0m ${m}`);
const die = (m) => { console.error(`\x1b[31m✖ ${m}\x1b[0m`); process.exit(1); };
const exists = (p) => fs.existsSync(path.join(ROOT, p));
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const write = (p, s) => { fs.mkdirSync(path.dirname(path.join(ROOT, p)), { recursive: true }); fs.writeFileSync(path.join(ROOT, p), s); };
const has = (bin) => spawnSync(`${bin} --version`, { shell: true, stdio: 'ignore' }).status === 0;

function run(cmd, cwd = '.') {
  log(`${cwd === '.' ? '' : `[${cwd}] `}${cmd}`);
  const r = spawnSync(cmd, { cwd: path.join(ROOT, cwd), shell: true, stdio: 'inherit' });
  if (r.status !== 0) die(`Perintah gagal: ${cmd}`);
}

function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name), d = path.join(dest, entry.name);
    if (entry.isDirectory()) { fs.mkdirSync(d, { recursive: true }); copyDir(s, d); } else fs.copyFileSync(s, d);
  }
}

function editJson(p, fn) { const j = JSON.parse(read(p)); fn(j); write(p, JSON.stringify(j, null, 2) + '\n'); }

function parseArgs(argv) {
  const f = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue;
    const [k, v] = argv[i].slice(2).split('=');
    f[k] = v ?? (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true);
  }
  return f;
}

async function choose(rl, question, options, current) {
  if (current) return current;
  const keys = Object.keys(options);
  console.log(`\n${question}`);
  keys.forEach((k, i) => console.log(`  ${i + 1}) ${k} — ${options[k]}`));
  const ans = (await rl.question(`Pilih [1-${keys.length}] (default 1): `)).trim();
  return keys[Number(ans) - 1] ?? keys[0];
}

// ---------- main ----------
const flags = parseArgs(process.argv.slice(2));
const cfg0 = JSON.parse(read('project.config.json'));
if (cfg0.initialized && !flags.force) die('Project sudah di-init (project.config.json → initialized: true).');

let { name, stack, db, deploy } = flags;
if (!flags.yes) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  name = name || (await rl.question(`Nama project (kebab-case) [${path.basename(ROOT)}]: `)).trim() || path.basename(ROOT);
  stack = await choose(rl, 'Stack:', Object.fromEntries(Object.entries(STACKS).map(([k, v]) => [k, v.label])), stack);
  db = await choose(rl, 'Database:', DBS, db);
  deploy = await choose(rl, 'Target deploy:', DEPLOYS, deploy);
  flags.remote = flags.remote || (await rl.question('URL git remote origin (kosongkan jika belum ada): ')).trim() || undefined;
  rl.close();
}
name = (name || path.basename(ROOT)).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '');
db = db || 'none';
deploy = deploy || 'docker-vps';
const S = STACKS[stack];
if (!S) die(`--stack harus salah satu: ${Object.keys(STACKS).join(', ')}`);
if (!DBS[db]) die(`--db harus salah satu: ${Object.keys(DBS).join(', ')}`);
if (!DEPLOYS[deploy]) die(`--deploy harus salah satu: ${Object.keys(DEPLOYS).join(', ')}`);
const skipInstall = !!flags['skip-install'];

// prerequisites
const missing = ['git', ...S.needs].filter((b) => !has(b));
if (missing.length) die(`Prasyarat belum terpasang: ${missing.join(', ')}. Install dulu lalu jalankan ulang.`);
const git = (...args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });
for (const k of ['user.name', 'user.email']) {
  if (!git('config', k).stdout?.trim()) die(`Git wajib: set identitas dulu → git config --global ${k} "<nilai>"`);
}
if (deploy === 'docker-vps' && !has('docker')) console.warn('⚠ docker tidak ditemukan — tidak wajib untuk dev lokal, tapi perlu untuk mencoba image.');

// src must be empty (only .gitkeep allowed)
const srcDir = path.join(ROOT, 'src');
fs.mkdirSync(srcDir, { recursive: true });
const srcEntries = fs.readdirSync(srcDir).filter((f) => f !== '.gitkeep');
if (srcEntries.length) die('Folder src/ tidak kosong. Init hanya untuk project baru.');
if (fs.existsSync(path.join(srcDir, '.gitkeep'))) fs.rmSync(path.join(srcDir, '.gitkeep'));

console.log(`\n== Init ${name}: ${stack} / ${db} / ${deploy}${skipInstall ? ' (skip-install)' : ''} ==\n`);
const overlay = (kind) => copyDir(path.join(STACKS_DIR, stack, kind), ROOT);
const prismaProvider = db === 'postgres' ? 'postgresql' : 'mysql';
const dbUrlExample = db === 'postgres' ? 'postgresql://app:CHANGE_ME@localhost:5432/app' : 'mysql://app:CHANGE_ME@localhost:3306/app';

function addPrisma(appPath) {
  if (db === 'none') return;
  if (!skipInstall) {
    // Pinned to Prisma 7: Prisma 8 replaced `init --datasource-provider` and dropped MySQL from `orm init`
    run('npm install @prisma/client@^7', appPath);
    run('npm install -D prisma@^7', appPath);
    run(`npx prisma init --datasource-provider ${prismaProvider}`, appPath);
  }
  const ex = `${appPath}/.env.example`;
  write(ex, (exists(ex) ? read(ex) : '') + `\n# Database (Prisma)\nDATABASE_URL="${dbUrlExample}"\n`);
}

// ---------- scaffold ----------
if (stack === 'nextjs') {
  run(`npx --yes create-next-app@latest src --ts --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm --disable-git --yes${skipInstall ? ' --skip-install' : ''}`);
  overlay('base');
  editJson('src/package.json', (p) => { p.name = name; p.scripts.test = 'vitest run'; });
  // @types/node@^22: vitest requires >=22, create-next-app pins ^20
  if (!skipInstall) run('npm install -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/dom @types/node@^22', 'src');
  if (deploy === 'docker-vps') {
    const nc = ['src/next.config.ts', 'src/next.config.mjs', 'src/next.config.js'].find(exists);
    if (nc && !read(nc).includes('standalone')) write(nc, read(nc).replace(/(const nextConfig[^=]*=\s*\{)/, `$1\n  output: 'standalone',`));
    if (!nc || !read(nc).includes('standalone')) console.warn("⚠ Tambahkan output: 'standalone' di next.config secara manual (dibutuhkan Dockerfile).");
  }
  addPrisma('src');
}

if (stack === 'react-express') {
  run('npx --yes create-vite@latest src/web --template react-ts --no-interactive');
  overlay('base');
  editJson('src/web/package.json', (p) => { p.name = `${name}-web`; p.scripts.test = 'vitest run'; });
  editJson('src/api/package.json', (p) => { p.name = `${name}-api`; });
  if (!skipInstall) {
    run('npm install', 'src/web');
    run('npm install -D vitest jsdom @testing-library/react @testing-library/dom', 'src/web');
    run('npm install express cors', 'src/api');
    run('npm install -D typescript tsx vitest supertest @types/express @types/cors @types/node @types/supertest', 'src/api');
  }
  addPrisma('src/api');
}

if (stack === 'laravel') {
  run(`composer create-project laravel/laravel src --no-interaction${skipInstall ? ' --no-install --no-scripts' : ''}`);
  overlay('base');
  if (db !== 'none') {
    const conn = db === 'postgres' ? 'pgsql' : 'mysql', port = db === 'postgres' ? '5432' : '3306';
    for (const f of ['src/.env.example', 'src/.env'].filter(exists)) {
      write(f, read(f)
        .replace(/^DB_CONNECTION=.*$/m, `DB_CONNECTION=${conn}`)
        .replace(/^#\s*(DB_(HOST|PORT|DATABASE|USERNAME|PASSWORD)=)/gm, '$1')
        .replace(/^DB_PORT=.*$/m, `DB_PORT=${port}`)
        .replace(/^DB_DATABASE=.*$/m, 'DB_DATABASE=app')
        .replace(/^DB_USERNAME=.*$/m, 'DB_USERNAME=app')
        .replace(/^DB_PASSWORD=.*$/m, f.endsWith('.example') ? 'DB_PASSWORD=CHANGE_ME' : 'DB_PASSWORD='));
    }
  }
  if (!skipInstall) {
    run('npm install', 'src');
    run('composer require laravel/boost --dev --no-interaction', 'src'); // provides the Laravel Boost MCP server
  }
}

// ---------- MCP servers (.mcp.json, project scope) ----------
// Windows needs `cmd /c npx`; other OSes run npx directly.
const npxServer = (pkg) => (process.platform === 'win32'
  ? { command: 'cmd', args: ['/c', 'npx', '-y', pkg] }
  : { command: 'npx', args: ['-y', pkg] });
const mcpServers = {
  context7: { type: 'http', url: 'https://mcp.context7.com/mcp' },
  playwright: npxServer('@playwright/mcp@latest'),
};
if (stack === 'nextjs') mcpServers['next-devtools'] = npxServer('next-devtools-mcp@latest');
if (stack === 'laravel') mcpServers['laravel-boost'] = { command: 'php', args: ['src/artisan', 'boost:mcp'] };
write('.mcp.json', JSON.stringify({ mcpServers }, null, 2) + '\n');
ok(`.mcp.json: ${Object.keys(mcpServers).join(', ')}`);

// ---------- env files ----------
let rootEnv = read('.env.example').replace(/^APP_NAME=.*$/m, `APP_NAME=${name}`);
if (db === 'mysql') rootEnv += 'DB_ROOT_PASSWORD=CHANGE_ME\n';
if (deploy === 'docker-vps') rootEnv += `\n# Docker image (diisi otomatis oleh GitHub Actions saat deploy)\nIMAGE_PREFIX=local\nIMAGE_TAG=latest\nWEB_PORT=${stack === 'react-express' ? 80 : S.apps[0].port}\n`;
write('.env.example', rootEnv);
for (const p of ['.', ...S.apps.map((a) => a.path)]) {
  const ex = path.join(p, '.env.example'), env = path.join(p, '.env');
  if (exists(ex) && !exists(env)) { fs.copyFileSync(path.join(ROOT, ex), path.join(ROOT, env)); ok(`${env} dibuat dari .env.example (isi nilai asli!)`); }
}

// ---------- e2e (root Playwright) ----------
write('tests/e2e/playwright.config.ts', read('tests/e2e/playwright.config.ts').replace(/'http:\/\/localhost:\d+'/, `'${S.e2eBase}'`));
if (!skipInstall) run('npm install -D @playwright/test');

// ---------- CI / deploy ----------
function ciJob(app) {
  const dir = app.path;
  if (app.kind === 'php') return `
  ${app.name}:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: ${dir}
    steps:
      - uses: actions/checkout@v4
      - uses: shivammathur/setup-php@v2
        with:
          php-version: '8.4'
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: composer install --no-interaction --prefer-dist
      - run: cp .env.example .env && php artisan key:generate
      - run: npm ci && npm run build
      - run: vendor/bin/pint --test
      - run: php artisan test
`;
  return `
  ${app.name}:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: ${dir}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
          cache-dependency-path: ${dir}/package-lock.json
      - run: npm ci${db !== 'none' && fs.existsSync(path.join(ROOT, dir, 'prisma')) ? '\n      - run: npx prisma generate' : ''}
      - run: npm run lint
      - run: npm test
      - run: npm run build
`;
}

write('.github/workflows/ci.yml', `name: CI
on:
  pull_request:
  push:
    branches: ['feat/**', 'fix/**', 'chore/**']
  workflow_call:

jobs:${S.apps.map(ciJob).join('')}
  secrets-scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: gitleaks/gitleaks-action@v2
        env:
          GITHUB_TOKEN: ${gh('secrets.GITHUB_TOKEN')}
`);

if (deploy === 'docker-vps') {
  overlay('docker');
  const image = (app) => `\${IMAGE_PREFIX:-local}/${name}-${app}:\${IMAGE_TAG:-latest}`;
  const dbService = db === 'none' ? '' : db === 'postgres' ? `
  db:
    image: postgres:17-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: \${DB_NAME}
      POSTGRES_USER: \${DB_USER}
      POSTGRES_PASSWORD: \${DB_PASSWORD}
    volumes:
      - db-data:/var/lib/postgresql/data
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U \${DB_USER}']
      interval: 10s
      retries: 5
` : `
  db:
    image: mysql:8.4
    restart: unless-stopped
    environment:
      MYSQL_DATABASE: \${DB_NAME}
      MYSQL_USER: \${DB_USER}
      MYSQL_PASSWORD: \${DB_PASSWORD}
      MYSQL_ROOT_PASSWORD: \${DB_ROOT_PASSWORD}
    volumes:
      - db-data:/var/lib/mysql
    healthcheck:
      test: ['CMD', 'mysqladmin', 'ping', '-h', 'localhost']
      interval: 10s
      retries: 5
`;
  const dependsDb = db === 'none' ? '' : `
    depends_on:
      db:
        condition: service_healthy`;
  const services = S.apps.map((app) => {
    const isPublic = app.name === 'web';
    const deps = stack === 'react-express' && app.name === 'web' ? `
    depends_on:
      - api` : (app.name === 'api' || stack !== 'react-express' ? dependsDb : '');
    return `
  ${app.name}:
    build: ./${app.path}
    image: ${image(app.name)}
    restart: unless-stopped
    env_file: .env${isPublic ? `
    ports:
      - '\${WEB_PORT:-${stack === 'react-express' ? 80 : app.port}}:${app.containerPort}'` : ''}${deps}
`;
  }).join('');
  write('docker-compose.yml', `# Satu file untuk local, staging, production. Perbedaan environment ada di .env server.
# Server: simpan docker-compose.yml + .env di DEPLOY_PATH. Image di-pull dari GHCR.
services:${services}${dbService}${db === 'none' ? '' : '\nvolumes:\n  db-data:\n'}`);

  const buildSteps = S.apps.map((app) => `
      - name: Build & push ${app.name}
        uses: docker/build-push-action@v6
        with:
          context: ./${app.path}
          push: true
          tags: ${gh('env.IMAGE_PREFIX')}/${name}-${app.name}:${gh('env.IMAGE_TAG')}${stack === 'react-express' && app.name === 'web' ? '\n          build-args: VITE_API_URL=/api' : ''}
`).join('');
  const deployWf = (envName, on, tagExpr) => `name: Deploy ${envName}
on:
${on}
  workflow_dispatch:

concurrency: deploy-${envName}

jobs:
  ci:
    uses: ./.github/workflows/ci.yml

  deploy:
    needs: ci
    runs-on: ubuntu-latest
    environment: ${envName}
    permissions:
      contents: read
      packages: write
    steps:
      - uses: actions/checkout@v4
      - name: Image prefix & tag
        run: |
          echo "IMAGE_PREFIX=ghcr.io/\${GITHUB_REPOSITORY_OWNER,,}" >> "$GITHUB_ENV"
          echo "IMAGE_TAG=${tagExpr}" >> "$GITHUB_ENV"
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${gh('github.actor')}
          password: ${gh('secrets.GITHUB_TOKEN')}
      - uses: docker/setup-buildx-action@v3
${buildSteps}
      - name: Copy compose file to server
        uses: appleboy/scp-action@v0.1.7
        with:
          host: ${gh('secrets.SSH_HOST')}
          username: ${gh('secrets.SSH_USER')}
          key: ${gh('secrets.SSH_KEY')}
          source: docker-compose.yml
          target: ${gh('secrets.DEPLOY_PATH')}
      - name: Deploy on server
        uses: appleboy/ssh-action@v1
        with:
          host: ${gh('secrets.SSH_HOST')}
          username: ${gh('secrets.SSH_USER')}
          key: ${gh('secrets.SSH_KEY')}
          script: |
            cd ${gh('secrets.DEPLOY_PATH')}
            export IMAGE_PREFIX=${gh('env.IMAGE_PREFIX')} IMAGE_TAG=${gh('env.IMAGE_TAG')}
            docker compose pull
            docker compose up -d --remove-orphans
            docker image prune -f
`;
  write('.github/workflows/deploy-staging.yml', deployWf('staging', '  push:\n    branches: [develop]', gh('github.sha')));
  write('.github/workflows/deploy-production.yml', deployWf('production', "  push:\n    tags: ['v*']", gh('github.ref_name')));
}

// ---------- project.config.json ----------
const apps = S.apps.map((a) => ({ name: a.name, path: a.path, port: a.port, commands: a.kind === 'php' ? PHP_COMMANDS : NODE_COMMANDS }));
write('project.config.json', JSON.stringify({
  initialized: true,
  name, stack, db, deploy,
  apps,
  e2e: { command: 'npm run e2e', baseUrl: S.e2eBase },
  environments: { staging: { branch: 'develop', url: '' }, production: { branch: 'main', url: '' } },
}, null, 2) + '\n');
editJson('package.json', (p) => { p.name = name; });

// ---------- architecture doc ----------
const testLoc = stack === 'laravel' ? '`src/tests/Feature`, `src/tests/Unit` (Pest/PHPUnit)' : '`*.test.ts(x)` di samping kode (Vitest)';
write('docs/tech/architecture.md', `# Architecture

> Dibuat oleh \`tools/init.mjs\` pada ${new Date().toISOString().slice(0, 10)}. Perbarui saat struktur berubah.

## Ringkasan
| Item | Nilai |
|---|---|
| Stack | ${S.label} |
| Database | ${DBS[db]}${db !== 'none' && stack !== 'laravel' ? ' via Prisma' : db !== 'none' ? ' via Eloquent' : ''} |
| Deploy | ${DEPLOYS[deploy]} |
| E2E | Playwright (\`tests/e2e\`), base URL ${S.e2eBase} |

## Apps
| App | Path | Port dev | dev | lint | test | build |
|---|---|---|---|---|---|---|
${apps.map((a) => `| ${a.name} | \`${a.path}\` | ${a.port} | \`${a.commands.dev}\` | \`${a.commands.lint}\` | \`${a.commands.test}\` | \`${a.commands.build}\` |`).join('\n')}

Jalankan perintah dari folder app (\`cd ${apps[0].path}\`).

## Test
- Unit/integration: ${testLoc}
- E2E: \`tests/e2e/*.spec.ts\` → \`npm run e2e\` dari root (sekali: \`npx playwright install chromium\`)
- Health check: ${stack === 'laravel' ? '`GET /up`' : '`GET /api/health`'}

## Env
${['.', ...apps.map((a) => a.path)].filter((p) => exists(path.join(p, '.env.example'))).map((p) => `- \`${p === '.' ? '' : p + '/'}.env.example\``).join('\n')}

Aturan: [docs/guide/04-env-secrets.md](../guide/04-env-secrets.md)

## MCP servers (\`.mcp.json\`)
| Server | Untuk |
|---|---|
| context7 | dokumentasi library terbaru (cek API sebelum coding) |
| playwright | kontrol browser: cek UI, jalankan skenario AC |
${stack === 'nextjs' ? '| next-devtools | error runtime/build Next.js, daftar route, docs Next.js |\n' : ''}${stack === 'laravel' ? '| laravel-boost | artisan, skema DB, log, query, docs Laravel sesuai versi |\n' : ''}
## Branch & environment
| Branch | Environment |
|---|---|
| \`feat/*\`, \`fix/*\` | lokal + CI |
| \`develop\` | staging |
| \`main\` + tag \`vX.Y.Z\` | production |
`);

// ---------- cleanup & git ----------
if (!flags['keep-stacks']) fs.rmSync(STACKS_DIR, { recursive: true, force: true });
// ---------- git (mandatory) ----------
if (!exists('.git')) run('git init -b main');
else if (git('branch', '--show-current').stdout.trim() === 'master') {
  // unborn branch (no commits yet) can't be renamed with `branch -m` on every git version
  if (git('rev-parse', '--verify', '--quiet', 'HEAD').status === 0) run('git branch -m master main');
  else run('git symbolic-ref HEAD refs/heads/main');
}
if (git('branch', '--show-current').stdout.trim() !== 'main') run('git switch main');
process.env.ALLOW_MAIN_COMMIT = '1'; // the init commit is the only allowed direct commit on main
for (const h of ['pre-commit', 'commit-msg']) { try { fs.chmodSync(path.join(ROOT, '.githooks', h), 0o755); } catch { /* windows */ } }
run('git add -A');
run('git commit -q -m "chore: initialize project"'); // before hooks are enabled (hooks block commits on main)
run('npm run git:setup'); // core.hooksPath=.githooks + merge driver for tasks/BOARD.md
if (git('show-ref', '--verify', '--quiet', 'refs/heads/develop').status !== 0) run('git branch develop');
run('git switch develop');
const origin = git('remote', 'get-url', 'origin');
if (flags.remote) {
  run(`git remote ${origin.status === 0 ? 'set-url' : 'add'} origin ${flags.remote}`);
  run('git push -u origin main');
  run('git push -u origin develop');
} else if (origin.status === 0) {
  console.warn(`⚠ origin masih menunjuk ke ${origin.stdout.trim()}. Jika itu repo starter, ganti: git remote set-url origin <url-project> lalu git push -u origin main develop`);
} else {
  console.warn('⚠ Belum ada remote. Setelah buat repo kosong di GitHub: git remote add origin <url> lalu git push -u origin main develop');
}

console.log(`
== Selesai ==
Stack   : ${S.label}
Apps    : ${apps.map((a) => `${a.name} (${a.path})`).join(', ')}
Dev     : cd ${apps[0].path} && ${apps[0].commands.dev}
Langkah : 1) isi nilai asli di file .env  2) /task-new "<fitur pertama>"
`);
