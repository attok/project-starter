#!/usr/bin/env node
// Project init wizard. Scaffolds src/ with the chosen stack, writes project.config.json,
// env examples, CI/deploy files, and architecture doc. No dependencies.
//
// Interactive:      node tools/init.mjs
// Non-interactive:  node tools/init.mjs --yes --name my-app --stack nextjs|nuxt|sveltekit|react-express|react-nestjs|django|laravel \
//                     --db none|postgres|supabase|mysql|mariadb --deploy docker-vps|vps-ssh|paas [--remote <git-url>]
//                     [--fresh-git] [--cleanup] [--ai] [--skip-install] [--keep-stacks]
//   --ai         add an AI SDK (Laravel: laravel/ai · Node stacks: Vercel AI SDK) + provider key placeholders
//   --fresh-git  delete the starter's .git (history + remote) and start a brand-new repo for this project
//   --cleanup    delete starter-only files after init (init wizard, /init-project skill, starter notes in README)
// Git is mandatory: init fails without git + git identity, always commits and creates `develop`.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import readline from 'node:readline/promises';
import { randomBytes } from 'node:crypto';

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
  nuxt: {
    label: 'Nuxt fullstack (Vue, TypeScript, ESLint, Vitest)',
    needs: ['node', 'npm'],
    e2eBase: 'http://localhost:3000',
    apps: [{ name: 'web', path: 'src', port: 3000, containerPort: 3000, kind: 'node' }],
  },
  sveltekit: {
    label: 'SvelteKit fullstack (Svelte 5, TypeScript, ESLint, Vitest)',
    needs: ['node', 'npm'],
    e2eBase: 'http://localhost:5173',
    // dev server on 5173, production (adapter-node) on 3000
    apps: [{ name: 'web', path: 'src', port: 5173, hostPort: 3000, containerPort: 3000, kind: 'node' }],
  },
  'react-nestjs': {
    label: 'React (Vite) + NestJS API (TypeScript, Vitest, oxlint)',
    needs: ['node', 'npm'],
    e2eBase: 'http://localhost:5173',
    apps: [
      { name: 'web', path: 'src/web', port: 5173, containerPort: 80, kind: 'node' },
      { name: 'api', path: 'src/api', port: 4000, containerPort: 4000, kind: 'node' },
    ],
  },
  django: {
    label: 'Django (Python, uv, pytest-django, Ruff, Gunicorn)',
    needs: [],
    needsInstall: ['uv'], // uv installs Python itself; only needed when dependencies are installed
    e2eBase: 'http://localhost:8000',
    apps: [{ name: 'web', path: 'src', port: 8000, containerPort: 8000, kind: 'python' }],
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
const PY_COMMANDS = { install: 'uv sync', dev: 'uv run python manage.py runserver 8000', lint: 'uv run ruff check .', test: 'uv run pytest', build: 'uv run python manage.py collectstatic --noinput', migrate: 'uv run python manage.py migrate' };
const COMMANDS_BY_KIND = { node: NODE_COMMANDS, php: PHP_COMMANDS, python: PY_COMMANDS };
const DBS = {
  none: 'Tanpa database',
  postgres: 'PostgreSQL (container lokal / server sendiri)',
  supabase: 'Supabase (PostgreSQL managed + Auth/Storage, cloud)',
  mysql: 'MySQL',
  mariadb: 'MariaDB',
};
// Per database: Prisma provider, Laravel driver, port, example URL, whether docker-compose runs it
const DB_INFO = {
  postgres: { prisma: 'postgresql', laravel: 'pgsql', port: 5432, container: true, url: 'postgresql://app:CHANGE_ME@localhost:5432/app' },
  supabase: { prisma: 'postgresql', laravel: 'pgsql', port: 5432, container: false, url: 'postgresql://postgres.PROJECT_REF:CHANGE_ME@aws-0-REGION.pooler.supabase.com:5432/postgres' },
  mysql: { prisma: 'mysql', laravel: 'mysql', port: 3306, container: true, url: 'mysql://app:CHANGE_ME@localhost:3306/app' },
  mariadb: { prisma: 'mysql', laravel: 'mariadb', port: 3306, container: true, url: 'mysql://app:CHANGE_ME@localhost:3306/app' },
};
const DEPLOYS = {
  'docker-vps': 'Docker Compose + GitHub Actions + VPS',
  'vps-ssh': 'VPS Ubuntu via SSH (GitHub Actions → git checkout, build, PM2/php-fpm; tanpa Docker)',
  paas: 'PaaS (Vercel / Railway / Render)',
};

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
  fs.mkdirSync(dest, { recursive: true });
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
  const yes = async (q) => !/^n/i.test((await rl.question(`${q} [Y/n]: `)).trim());
  if (exists('.git') && flags['fresh-git'] === undefined) {
    flags['fresh-git'] = await yes('Hapus history git starter (folder .git) dan mulai repo baru untuk project ini?');
  }
  if (flags.cleanup === undefined) flags.cleanup = await yes('Hapus file khusus starter setelah init (wizard init, skill /init-project)?');
  if (flags.ai === undefined) flags.ai = /^y/i.test((await rl.question('Tambahkan AI SDK untuk fitur AI (chatbot, ringkasan, RAG)? [y/N]: ')).trim());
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
const missing = ['git', ...S.needs, ...(skipInstall ? [] : S.needsInstall ?? [])].filter((b) => !has(b));
if (missing.includes('uv')) console.error('  uv: Windows → powershell -c "irm https://astral.sh/uv/install.ps1 | iex" · macOS/Linux → curl -LsSf https://astral.sh/uv/install.sh | sh');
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
const D = DB_INFO[db]; // undefined when db === 'none'
const SPLIT = stack === 'react-express' || stack === 'react-nestjs'; // separate web (Vite) + api apps
const hasDbContainer = !!D?.container;
const appendEnv = (p, text) => { const ex = `${p}/.env.example`; write(ex, (exists(ex) ? read(ex) : '') + text); };

function addPrisma(appPath) {
  if (!D) return;
  if (!skipInstall) {
    // Pinned to Prisma 7: Prisma 8 replaced `init --datasource-provider` and dropped MySQL from `orm init`.
    // MariaDB uses Prisma's mysql provider.
    run('npm install @prisma/client@^7', appPath);
    run('npm install -D prisma@^7 dotenv', appPath); // the generated prisma config imports dotenv/config
    if (stack === 'sveltekit') run('npx svelte-kit sync', appPath); // npm install removes node_modules/$app; prisma reads tsconfig
    run(`npx prisma init --datasource-provider ${D.prisma}`, appPath);
    // Type-aware ESLint (SvelteKit) only parses files listed in tsconfig "include"
    const tsc = `${appPath}/tsconfig.json`;
    const pcfg = ['prisma.config.ts', 'prisma7.config.ts'].filter((f) => exists(`${appPath}/${f}`));
    if (stack === 'sveltekit' && exists(tsc) && pcfg.length) {
      try { editJson(tsc, (j) => { j.include = [...new Set([...(j.include || []), ...pcfg])]; }); } catch { console.warn(`⚠ Tambahkan ${pcfg.join(', ')} ke "include" di ${tsc}`); }
    }
  }
  appendEnv(appPath, `\n# Database (Prisma)${db === 'supabase' ? ' — Supabase: Project Settings → Database → Connection string (Session pooler)' : ''}\nDATABASE_URL="${D.url}"\n`);
}

// Supabase JS client (Auth, Storage, Realtime). Publishable key is public; secret key is server-only.
function addSupabaseClient(appPath, prefix, { server = true, browser = true, ssr = false } = {}) {
  if (db !== 'supabase') return;
  if (!skipInstall) run(`npm install @supabase/supabase-js${ssr ? ' @supabase/ssr' : ''}`, appPath);
  let env = '\n# Supabase (Project Settings → API)\n';
  if (browser) env += `${prefix}SUPABASE_URL=https://PROJECT_REF.supabase.co\n${prefix}SUPABASE_PUBLISHABLE_KEY=CHANGE_ME\n`;
  if (server) env += `${browser ? '' : 'SUPABASE_URL=https://PROJECT_REF.supabase.co\n'}# server-only, JANGAN pakai prefix publik\nSUPABASE_SECRET_KEY=CHANGE_ME\n`;
  appendEnv(appPath, env);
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
  addSupabaseClient('src', 'NEXT_PUBLIC_', { ssr: true });
}

// React (Vite) web app shared by react-express and react-nestjs (templates live in tools/stacks/react-express)
function scaffoldReactWeb() {
  run('npx --yes create-vite@latest src/web --template react-ts --no-interactive');
  copyDir(path.join(STACKS_DIR, 'react-express', 'base', 'src', 'web'), path.join(ROOT, 'src', 'web'));
  if (deploy === 'docker-vps') copyDir(path.join(STACKS_DIR, 'react-express', 'docker', 'src', 'web'), path.join(ROOT, 'src', 'web'));
  editJson('src/web/package.json', (p) => { p.name = `${name}-web`; p.scripts.test = 'vitest run'; });
  if (!skipInstall) {
    run('npm install', 'src/web');
    run('npm install -D vitest jsdom @testing-library/react @testing-library/dom', 'src/web');
  }
  addSupabaseClient('src/web', 'VITE_', { server: false });
}

if (stack === 'react-express') {
  scaffoldReactWeb();
  copyDir(path.join(STACKS_DIR, 'react-express', 'base', 'src', 'api'), path.join(ROOT, 'src', 'api'));
  editJson('src/api/package.json', (p) => { p.name = `${name}-api`; });
  if (!skipInstall) {
    run('npm install express cors', 'src/api');
    run('npm install -D typescript tsx vitest supertest @types/express @types/cors @types/node @types/supertest', 'src/api');
  }
  addPrisma('src/api');
  addSupabaseClient('src/api', '', { browser: false });
}

if (stack === 'react-nestjs') {
  scaffoldReactWeb();
  run(`npx --yes @nestjs/cli@latest new api --directory src/api --package-manager npm --skip-git --no-interactive --skip-skills --no-observe${skipInstall ? ' --skip-install' : ''}`);
  overlay('base'); // main.ts (/api prefix, port 4000, .env, CORS) + health controller
  const mod = 'src/api/src/app.module.ts';
  if (exists(mod) && !read(mod).includes('HealthController')) {
    write(mod, read(mod)
      .replace(/(import \{ AppService \} from '\.\/app\.service\.js';)/, "$1\nimport { HealthController } from './health/health.controller.js';")
      .replace(/controllers: \[AppController\]/, 'controllers: [AppController, HealthController]'));
  }
  if (!read(mod).includes('HealthController]')) console.warn(`⚠ Daftarkan HealthController di ${mod} secara manual`);
  editJson('src/api/package.json', (p) => { p.name = `${name}-api`; });
  addPrisma('src/api');
  addSupabaseClient('src/api', '', { browser: false });
}

if (stack === 'django') {
  overlay('base'); // project template: manage.py, config/ (env-driven settings), core/ (health), tests/
  const dbDeps = { postgres: ['psycopg[binary]>=3.2'], supabase: ['psycopg[binary]>=3.2', 'supabase>=2'], mysql: ['mysqlclient>=2.2'], mariadb: ['mysqlclient>=2.2'] }[db] ?? [];
  const deps = ['django>=5.2', 'django-environ>=0.12', 'whitenoise>=6.9', 'gunicorn>=23', ...dbDeps];
  write('src/pyproject.toml', `[project]
name = "${name}"
version = "0.1.0"
requires-python = ">=3.12"
dependencies = [
${deps.map((d) => `    "${d}",`).join('\n')}
]

[dependency-groups]
dev = ["pytest>=8", "pytest-django>=4.9", "ruff>=0.11"]

[tool.uv]
package = false

[tool.pytest.ini_options]
DJANGO_SETTINGS_MODULE = "config.settings"
python_files = ["test_*.py", "*_test.py"]
# WhiteNoise warns when collectstatic hasn't run yet (normal in tests)
filterwarnings = ["ignore:No directory at:UserWarning"]

[tool.ruff]
line-length = 120
extend-exclude = ["**/migrations/**"]

[tool.ruff.lint]
select = ["E", "F", "I", "B", "UP", "DJ"]
`);
  if (D) appendEnv('src', `\n# Database${db === 'supabase' ? ' — Supabase: Project Settings → Database → Connection string (Session pooler)' : ''}\nDATABASE_URL=${D.url}\n`);
  if (db === 'supabase') appendEnv('src', '\n# Supabase (Project Settings → API), server-only\nSUPABASE_URL=https://PROJECT_REF.supabase.co\nSUPABASE_SECRET_KEY=CHANGE_ME\n');
  if (!skipInstall) {
    run('uv sync', 'src'); // creates .venv (installs Python if needed) + uv.lock
  }
}

if (stack === 'nuxt') {
  run(`npx --yes nuxi@latest init src --template minimal --packageManager=npm --no-gitInit --force -M @nuxt/eslint${skipInstall ? ' --no-install' : ''}`);
  overlay('base');
  editJson('src/package.json', (p) => { p.name = name; p.scripts.lint = 'eslint .'; p.scripts.test = 'vitest run'; });
  if (!skipInstall) run('npm install -D vitest', 'src');
  addPrisma('src');
  addSupabaseClient('src', 'NUXT_PUBLIC_');
}

if (stack === 'sveltekit') {
  // adapter-node for servers (docker-vps, vps-ssh); adapter-auto picks Vercel/Netlify/Cloudflare on PaaS
  const adapter = deploy === 'paas' ? 'auto' : 'node';
  run(`npx --yes sv@latest create src --template minimal --types ts --add eslint vitest="usages:unit" sveltekit-adapter="adapter:${adapter}" ${skipInstall ? '--no-install --package-manager npm' : '--install npm'} --no-dir-check`);
  overlay('base');
  // `svelte-kit sync` generates node_modules/$app (tsconfig + types). Every `npm install <pkg>` deletes it,
  // so lint syncs first, and init syncs again after the last install.
  editJson('src/package.json', (p) => { p.name = name; p.scripts.lint = 'svelte-kit sync && eslint .'; });
  addPrisma('src');
  addSupabaseClient('src', 'PUBLIC_');
  if (!skipInstall) run('npx svelte-kit sync', 'src');
}

if (stack === 'laravel') {
  run(`composer create-project laravel/laravel src --no-interaction${skipInstall ? ' --no-install --no-scripts' : ''}`);
  overlay('base');
  if (D) {
    const supa = db === 'supabase';
    for (const f of ['src/.env.example', 'src/.env'].filter(exists)) {
      let s = read(f)
        .replace(/^DB_CONNECTION=.*$/m, `DB_CONNECTION=${D.laravel}`)
        .replace(/^#\s*(DB_(HOST|PORT|DATABASE|USERNAME|PASSWORD)=)/gm, '$1')
        .replace(/^DB_HOST=.*$/m, `DB_HOST=${supa ? 'aws-0-REGION.pooler.supabase.com' : '127.0.0.1'}`)
        .replace(/^DB_PORT=.*$/m, `DB_PORT=${D.port}`)
        .replace(/^DB_DATABASE=.*$/m, `DB_DATABASE=${supa ? 'postgres' : 'app'}`)
        .replace(/^DB_USERNAME=.*$/m, `DB_USERNAME=${supa ? 'postgres.PROJECT_REF' : 'app'}`)
        .replace(/^DB_PASSWORD=.*$/m, f.endsWith('.example') ? 'DB_PASSWORD=CHANGE_ME' : 'DB_PASSWORD=');
      if (supa && !/^DB_SSLMODE=/m.test(s)) s = s.replace(/^(DB_PASSWORD=.*)$/m, '$1\nDB_SSLMODE=require');
      write(f, s);
    }
  }
  if (!skipInstall) {
    run('npm install', 'src');
    run('composer require laravel/boost --dev --no-interaction', 'src'); // provides the Laravel Boost MCP server
  }
}

// ---------- AI SDK (optional, --ai) ----------
// Server-side only: in split stacks it goes into the API, never the browser app.
const AI = !flags.ai ? null : {
  app: SPLIT ? 'src/api' : 'src',
  sdk: stack === 'laravel' ? 'laravel/ai' : stack === 'django' ? null : 'ai (Vercel AI SDK)',
};
if (AI) {
  const keys = stack === 'laravel' ? ['OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'GEMINI_API_KEY'] : ['OPENAI_API_KEY', 'ANTHROPIC_API_KEY'];
  const note = {
    laravel: 'laravel/ai: provider default di config/ai.php ("default"). Isi hanya key provider yang dipakai.',
    django: 'Belum ada SDK terpadu: pilih SDK provider (anthropic / openai) di plan task. Isi hanya key yang dipakai.',
  }[stack] ?? 'Vercel AI SDK (@ai-sdk/*): server-only, JANGAN beri prefix publik (NEXT_PUBLIC_/NUXT_PUBLIC_/PUBLIC_/VITE_).';
  appendEnv(AI.app, `\n# AI — ${note}\n${keys.map((k) => `${k}=CHANGE_ME`).join('\n')}\n`);
  // Laravel's create-project already wrote src/.env, so add the (empty) keys there too
  if (stack === 'laravel' && exists(`${AI.app}/.env`)) write(`${AI.app}/.env`, read(`${AI.app}/.env`) + `\n# AI\n${keys.map((k) => `${k}=`).join('\n')}\n`);
  if (!skipInstall && stack === 'laravel') {
    run('composer require laravel/ai --no-interaction', AI.app);
    run('php artisan vendor:publish --provider="Laravel\\Ai\\AiServiceProvider" --no-interaction', AI.app); // config/ai.php, stubs, conversations migration
  } else if (!skipInstall && stack !== 'django') {
    run('npm install ai @ai-sdk/openai @ai-sdk/anthropic', AI.app);
    if (stack === 'sveltekit') run('npx svelte-kit sync', AI.app); // npm install removes node_modules/$app
  }
  if (stack === 'django') console.warn('⚠ --ai untuk Django: hanya placeholder key; SDK provider dipilih per task.');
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
if (stack === 'nuxt') mcpServers.nuxt = { type: 'http', url: 'https://nuxt.com/mcp' }; // official Nuxt docs MCP
if (stack === 'sveltekit') mcpServers.svelte = npxServer('@sveltejs/mcp'); // official Svelte docs + autofixer MCP
if (stack === 'laravel') mcpServers['laravel-boost'] = { command: 'php', args: ['src/artisan', 'boost:mcp'] };
// Supabase MCP: read-only by default (schema, logs, docs). Remove ?read_only=true to allow writes.
if (db === 'supabase') mcpServers.supabase = { type: 'http', url: 'https://mcp.supabase.com/mcp?read_only=true' };
write('.mcp.json', JSON.stringify({ mcpServers }, null, 2) + '\n');
ok(`.mcp.json: ${Object.keys(mcpServers).join(', ')}`);

// ---------- env files ----------
let rootEnv = read('.env.example').replace(/^APP_NAME=.*$/m, `APP_NAME=${name}`);
if (db === 'mysql' || db === 'mariadb') rootEnv += 'DB_ROOT_PASSWORD=CHANGE_ME\n';
if (!hasDbContainer) rootEnv = rootEnv.replace(/^# Database[\s\S]*?DB_PASSWORD=CHANGE_ME\n/m, ''); // managed DB or none: no compose db
if (deploy === 'docker-vps') rootEnv += `\n# Docker image (diisi otomatis oleh GitHub Actions saat deploy)\nIMAGE_PREFIX=local\nIMAGE_TAG=latest\nWEB_PORT=${SPLIT ? 80 : S.apps[0].hostPort ?? S.apps[0].port}\n`;
write('.env.example', rootEnv);
for (const p of ['.', ...S.apps.map((a) => a.path)]) {
  const ex = path.join(p, '.env.example'), env = path.join(p, '.env');
  if (exists(ex)) write(ex, read(ex).replace(/^(\w*APP_NAME)=my-app$/gm, `$1=${name}`));
  if (exists(ex) && !exists(env)) { fs.copyFileSync(path.join(ROOT, ex), path.join(ROOT, env)); ok(`${env} dibuat dari .env.example (isi nilai asli!)`); }
}
// Django: a random local SECRET_KEY so dev never runs on the placeholder (value stays only in the gitignored .env)
if (stack === 'django' && exists('src/.env')) {
  write('src/.env', read('src/.env').replace(/^DJANGO_SECRET_KEY=CHANGE_ME$/m, `DJANGO_SECRET_KEY=${randomBytes(48).toString('base64url')}`));
}

// ---------- e2e (root Playwright) ----------
write('tests/e2e/playwright.config.ts', read('tests/e2e/playwright.config.ts').replace(/'http:\/\/localhost:\d+'/, `'${S.e2eBase}'`));
if (!skipInstall) run('npm install -D @playwright/test');

// ---------- CI / deploy ----------
function ciJob(app) {
  const dir = app.path;
  if (app.kind === 'python') return `
  ${app.name}:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: ${dir}
    steps:
      - uses: actions/checkout@v4
      - uses: astral-sh/setup-uv@v6${['mysql', 'mariadb'].includes(db) ? '\n      - run: sudo apt-get update && sudo apt-get install -y pkg-config default-libmysqlclient-dev' : ''}
      - run: uv sync --locked
      - run: uv run ruff check .
      - run: uv run pytest
      - run: uv run python manage.py collectstatic --noinput
`;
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
  if (stack === 'django') {
    const mysql = ['mysql', 'mariadb'].includes(db);
    write('src/Dockerfile', `FROM ghcr.io/astral-sh/uv:python3.12-bookworm-slim
WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy PYTHONUNBUFFERED=1
${mysql ? 'RUN apt-get update && apt-get install -y --no-install-recommends pkg-config default-libmysqlclient-dev build-essential \\\n  && rm -rf /var/lib/apt/lists/*\n' : ''}COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project
COPY . .
RUN .venv/bin/python manage.py collectstatic --noinput
EXPOSE 8000
# migrate on start, then serve (WhiteNoise serves static files)
CMD ["sh", "-c", ".venv/bin/python manage.py migrate --noinput && .venv/bin/gunicorn config.wsgi --bind 0.0.0.0:8000 --workers 3"]
`);
    write('src/.dockerignore', '.venv\n__pycache__\n*.pyc\nstaticfiles\ndb.sqlite3\n.env\n.env.*\n!.env.example\n');
  }
  const image = (app) => `\${IMAGE_PREFIX:-local}/${name}-${app}:\${IMAGE_TAG:-latest}`;
  const mariadbService = `
  db:
    image: mariadb:11
    restart: unless-stopped
    environment:
      MARIADB_DATABASE: \${DB_NAME}
      MARIADB_USER: \${DB_USER}
      MARIADB_PASSWORD: \${DB_PASSWORD}
      MARIADB_ROOT_PASSWORD: \${DB_ROOT_PASSWORD}
    volumes:
      - db-data:/var/lib/mysql
    healthcheck:
      test: ['CMD', 'healthcheck.sh', '--connect', '--innodb_initialized']
      interval: 10s
      retries: 5
`;
  const dbService = !hasDbContainer ? '' : db === 'mariadb' ? mariadbService : db === 'postgres' ? `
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
  const dependsDb = !hasDbContainer ? '' : `
    depends_on:
      db:
        condition: service_healthy`;
  const services = S.apps.map((app) => {
    const isPublic = app.name === 'web';
    const deps = SPLIT && app.name === 'web' ? `
    depends_on:
      - api` : (app.name === 'api' || !SPLIT ? dependsDb : '');
    return `
  ${app.name}:
    build: ./${app.path}
    image: ${image(app.name)}
    restart: unless-stopped
    env_file: .env${isPublic ? `
    ports:
      - '\${WEB_PORT:-${SPLIT ? 80 : app.hostPort ?? app.port}}:${app.containerPort}'` : ''}${deps}
`;
  }).join('');
  write('docker-compose.yml', `# Satu file untuk local, staging, production. Perbedaan environment ada di .env server.
# Server: simpan docker-compose.yml + .env di DEPLOY_PATH. Image di-pull dari GHCR.
services:${services}${dbService}${hasDbContainer ? '\nvolumes:\n  db-data:\n' : ''}`);

  const buildSteps = S.apps.map((app) => `
      - name: Build & push ${app.name}
        uses: docker/build-push-action@v6
        with:
          context: ./${app.path}
          push: true
          tags: ${gh('env.IMAGE_PREFIX')}/${name}-${app.name}:${gh('env.IMAGE_TAG')}${SPLIT && app.name === 'web' ? '\n          build-args: VITE_API_URL=/api' : ''}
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

// ---------- VPS Ubuntu via SSH (no Docker) ----------
if (deploy === 'vps-ssh') {
  const prisma = (dir) => (D && fs.existsSync(path.join(ROOT, dir, 'prisma')) ? 'npx prisma migrate deploy\n' : '');
  const health = (port, p) => `for i in 1 2 3 4 5 6 7 8 9 10; do curl -fsS http://127.0.0.1:${port}${p} >/dev/null && break; sleep 3; done
curl -fsS http://127.0.0.1:${port}${p} >/dev/null || { echo "✖ health check gagal :${port}${p}"; exit 1; }
`;
  const singleNodeApp = `cd src
npm ci
${prisma('src')}npm run build
cd ..
pm2 startOrReload deploy/ecosystem.config.cjs --update-env
pm2 save
${health(3000, '/api/health')}`;
  const steps = {
    nextjs: singleNodeApp,
    nuxt: singleNodeApp,
    sveltekit: singleNodeApp,
    'react-express': `(cd src/api && npm ci && ${prisma('src/api').trim() ? 'npx prisma migrate deploy && ' : ''}npm run build)
(cd src/web && npm ci && npm run build)   # nginx serves src/web/dist
pm2 startOrReload deploy/ecosystem.config.cjs --update-env
pm2 save
${health(4000, '/api/health')}`,
    laravel: `cd src
composer install --no-dev --optimize-autoloader --no-interaction
npm ci && npm run build
php artisan migrate --force
php artisan optimize
php artisan queue:restart || true
sudo systemctl reload "$PHP_FPM_SERVICE"   # butuh sudoers NOPASSWD, lihat docs/guide/03-deploy.md`,
    django: `cd src
uv sync --locked --no-dev
.venv/bin/python manage.py migrate --noinput
.venv/bin/python manage.py collectstatic --noinput
cd ..
pm2 startOrReload deploy/ecosystem.config.cjs --update-env   # gunicorn
pm2 save
${health(8000, '/api/health')}`,
  }[SPLIT ? 'react-express' : stack]; // react-nestjs deploys exactly like react-express
  write('deploy/deploy.sh', `#!/usr/bin/env bash
# Dijalankan DI SERVER oleh GitHub Actions setelah 'git checkout <commit>'.
# Manual / rollback:  git fetch --all --tags && git checkout -f v0.1.0 && bash deploy/deploy.sh production
set -euo pipefail
DEPLOY_ENV="$1"            # staging | production (dipakai untuk nama proses PM2)
export DEPLOY_ENV
PHP_FPM_SERVICE="php8.4-fpm"
cd "$(dirname "$0")/.."
echo "› deploy $DEPLOY_ENV @ $(git rev-parse --short HEAD)"
${steps}
echo "✔ deployed $DEPLOY_ENV @ $(git rev-parse --short HEAD)"
`);
  try { fs.chmodSync(path.join(ROOT, 'deploy', 'deploy.sh'), 0o755); } catch { /* windows */ }

  if (stack !== 'laravel') {
    // Nitro (Nuxt) & adapter-node (SvelteKit) don't load .env in production: Node loads it (--env-file-if-exists).
    const loadEnv = `node_args: '--env-file-if-exists=.env', `;
    const proc = {
      nextjs: `name: \`${name}-web-\${env}\`, cwd: 'src', script: 'node_modules/next/dist/bin/next', args: 'start -p 3000', env: { NODE_ENV: 'production' }`,
      nuxt: `name: \`${name}-web-\${env}\`, cwd: 'src', script: '.output/server/index.mjs', ${loadEnv}env: { NODE_ENV: 'production', PORT: 3000 }`,
      sveltekit: `name: \`${name}-web-\${env}\`, cwd: 'src', script: 'build/index.js', ${loadEnv}env: { NODE_ENV: 'production', PORT: 3000 }`,
      'react-express': `name: \`${name}-api-\${env}\`, cwd: 'src/api', script: 'dist/server.js', env: { NODE_ENV: 'production' }`,
      'react-nestjs': `name: \`${name}-api-\${env}\`, cwd: 'src/api', script: 'dist/main.js', env: { NODE_ENV: 'production' }`,
      // Django reads src/.env itself (django-environ); PM2 just supervises gunicorn
      django: `name: \`${name}-web-\${env}\`, cwd: 'src', script: '.venv/bin/gunicorn', args: 'config.wsgi --bind 127.0.0.1:8000 --workers 3', interpreter: 'none', env: { PYTHONUNBUFFERED: '1' }`,
    }[stack];
    write('deploy/ecosystem.config.cjs', `// PM2 process file. Satu server = satu environment (disarankan).
// Staging & production di server yang sama? Ubah port per environment.
const env = process.env.DEPLOY_ENV || 'production';
module.exports = {
  apps: [
    { ${proc}, max_memory_restart: '512M' },
  ],
};
`);
  }

  const proxy3000 = `  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }`;
  const nginx = {
    nextjs: proxy3000,
    nuxt: proxy3000,
    sveltekit: proxy3000,
    'react-express': `  root /var/www/${name}/src/web/dist;
  index index.html;
  location /api/ {
    proxy_pass http://127.0.0.1:4000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  }
  location / { try_files $uri /index.html; }`,
    laravel: `  root /var/www/${name}/src/public;
  index index.php;
  location / { try_files $uri $uri/ /index.php?$query_string; }
  location ~ \\.php$ {
    include snippets/fastcgi-php.conf;
    fastcgi_pass unix:/run/php/php8.4-fpm.sock;
  }
  location ~ /\\.(?!well-known) { deny all; }`,
    django: proxy3000.replace('127.0.0.1:3000', '127.0.0.1:8000'), // WhiteNoise serves /static via gunicorn
  }[SPLIT ? 'react-express' : stack];
  write('deploy/nginx.conf.example', `# /etc/nginx/sites-available/${name}  → ln -s ke sites-enabled, lalu: sudo certbot --nginx -d example.com
server {
  listen 80;
  server_name example.com;
${nginx}
}
`);

  const vpsWf = (envName, on) => `name: Deploy ${envName} (VPS SSH)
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
    steps:
      - name: Deploy via SSH
        uses: appleboy/ssh-action@v1
        with:
          host: ${gh('secrets.SSH_HOST')}
          username: ${gh('secrets.SSH_USER')}
          key: ${gh('secrets.SSH_KEY')}
          port: ${gh("secrets.SSH_PORT || 22")}
          command_timeout: 30m
          script: |
            set -e
            cd ${gh('secrets.DEPLOY_PATH')}
            git fetch --all --tags --prune
            git checkout -f ${gh('github.sha')}
            bash deploy/deploy.sh ${envName}
`;
  write('.github/workflows/deploy-staging.yml', vpsWf('staging', '  push:\n    branches: [develop]'));
  write('.github/workflows/deploy-production.yml', vpsWf('production', "  push:\n    tags: ['v*']"));
}

// ---------- project.config.json ----------
const apps = S.apps.map((a) => ({ name: a.name, path: a.path, port: a.port, commands: COMMANDS_BY_KIND[a.kind] }));
write('project.config.json', JSON.stringify({
  initialized: true,
  name, stack, db, deploy,
  apps,
  e2e: { command: 'npm run e2e', baseUrl: S.e2eBase },
  // mergeVia: 'local' (solo: /deploy merges locally) | 'pr' (team: merge through reviewed pull requests)
  git: cfg0.git ?? { mergeVia: 'local', reviewers: [] },
  ai: AI, // null, or { app, sdk } when initialized with --ai
  environments: { staging: { branch: 'develop', url: '' }, production: { branch: 'main', url: '' } },
}, null, 2) + '\n');
editJson('package.json', (p) => { p.name = name; });

// ---------- architecture doc ----------
const testLoc = {
  laravel: '`src/tests/Feature`, `src/tests/Unit` (Pest/PHPUnit)',
  django: '`src/tests/test_*.py` (pytest-django)',
  'react-nestjs': 'web: `*.test.tsx` (Vitest) · api: `*.spec.ts` di samping kode + `test/*.e2e-spec.ts` (Vitest)',
}[stack] ?? '`*.test.ts(x)` di samping kode (Vitest)';
write('docs/tech/architecture.md', `# Architecture

> Dibuat oleh \`tools/init.mjs\` pada ${new Date().toISOString().slice(0, 10)}. Perbarui saat struktur berubah.

## Ringkasan
| Item | Nilai |
|---|---|
| Stack | ${S.label} |
| Database | ${DBS[db]}${D && stack !== 'laravel' ? ' via Prisma 7' : D ? ` via Eloquent (driver ${D.laravel})` : ''}${db === 'supabase' ? ' + @supabase/supabase-js' : ''} |
| Deploy | ${DEPLOYS[deploy]} |
| E2E | Playwright (\`tests/e2e\`), base URL ${S.e2eBase} |
| AI | ${AI ? `${AI.sdk ?? 'SDK provider dipilih per task'} di \`${AI.app}\` (server-side, test memakai fake/mock)` : '-'} |

## Apps
| App | Path | Port dev | dev | lint | test | build |
|---|---|---|---|---|---|---|
${apps.map((a) => `| ${a.name} | \`${a.path}\` | ${a.port} | \`${a.commands.dev}\` | \`${a.commands.lint}\` | \`${a.commands.test}\` | \`${a.commands.build}\` |`).join('\n')}

Jalankan perintah dari folder app (\`cd ${apps[0].path}\`).

## Test
- Unit/integration: ${testLoc}
- E2E: \`tests/e2e/*.spec.ts\` → \`npm run e2e\` dari root (sekali: \`npx playwright install chromium\`)
- Health check: ${stack === 'laravel' ? '`GET /up`' : '`GET /api/health`'}${stack === 'django' ? '\n- Migrasi DB: `uv run python manage.py migrate` · admin: `uv run python manage.py createsuperuser` → `/admin/`' : ''}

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

// Starter-only files are useless in the new project once it is initialized.
if (flags.cleanup) {
  const removed = [];
  for (const p of ['tools/init.mjs', '.claude/skills/init-project']) {
    if (exists(p)) { fs.rmSync(path.join(ROOT, p), { recursive: true, force: true }); removed.push(p); }
  }
  editJson('package.json', (p) => { delete p.scripts.init; });
  if (exists('README.md')) write('README.md', read('README.md').replace(/\n## Mengembangkan starter ini[\s\S]*$/, '\n'));
  ok(`cleanup: ${[...removed, 'script npm "init"', 'README §Mengembangkan starter ini'].join(', ')}`);
}

// ---------- git (mandatory) ----------
if (flags['fresh-git'] && exists('.git')) {
  fs.rmSync(path.join(ROOT, '.git'), { recursive: true, force: true });
  ok('history git starter dihapus, repo baru dibuat untuk project ini');
}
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
