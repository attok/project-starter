#!/usr/bin/env node
// Task CLI — deterministic bookkeeping for the vibe coding framework. No dependencies.
// Usage: node tools/task.mjs <command> [...args]   (run `node tools/task.mjs help`)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TASKS = path.join(ROOT, 'tasks');
const ARCHIVE = path.join(TASKS, 'archive');
const TEMPLATE = path.join(TASKS, '_template.md');
const BOARD = path.join(TASKS, 'BOARD.md');
const LOG = path.join(TASKS, 'LOG.md');

const STATUSES = ['draft', 'detailed', 'planned', 'in-progress', 'testing', 'review', 'done', 'staging', 'shipped', 'blocked'];
const TYPES = ['feature', 'bug', 'chore'];
const BRANCH_PREFIX = { feature: 'feat', bug: 'fix', chore: 'chore' };
const NEXT_CMD = {
  draft: '/task-detail', detailed: '/task-plan', planned: '/task-implement (= approve plan)',
  'in-progress': '/task-implement (lanjutkan)', testing: '/task-test', review: '/task-accept',
  done: '/deploy staging', staging: '/deploy production', shipped: '-', blocked: 'jawab blocker di task',
};

// ---------- helpers ----------
const pad = (n) => String(n).padStart(2, '0');
const now = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const today = () => now().slice(0, 10);
const die = (msg) => { console.error(`✖ ${msg}`); process.exit(1); };
const rel = (p) => path.relative(ROOT, p).replaceAll('\\', '/');
const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 40).replace(/-$/, '') || 'task';

function parseArgs(argv) {
  const pos = [], flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split('=');
      flags[k] = v ?? (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true);
    } else pos.push(a);
  }
  return { pos, flags };
}

function taskFiles(includeArchive = true) {
  const list = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^T-\d+.*\.md$/.test(f)).map((f) => path.join(dir, f)) : []);
  return [...list(TASKS), ...(includeArchive ? list(ARCHIVE) : [])];
}

function parse(file) {
  const text = fs.readFileSync(file, 'utf8');
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  const fm = {};
  if (m) for (const line of m[1].split(/\r?\n/)) { const i = line.indexOf(':'); if (i > 0) fm[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
  return { file, text, fm, body: m ? text.slice(m[0].length) : text };
}

function findTask(id) {
  const norm = normalizeId(id);
  const f = taskFiles().find((p) => path.basename(p).startsWith(norm + '-') || path.basename(p) === norm + '.md');
  if (!f) die(`Task ${norm} tidak ditemukan`);
  return parse(f);
}

function normalizeId(id) {
  if (!id) die('ID task wajib, contoh: T-001');
  const n = String(id).toUpperCase().replace(/^T-?/, '');
  if (!/^\d+$/.test(n)) die(`ID tidak valid: ${id}`);
  return `T-${n.padStart(3, '0')}`;
}

function setFm(text, key, value) {
  const re = new RegExp(`^(${key}:).*$`, 'm');
  return re.test(text) ? text.replace(re, `$1 ${value}`) : text.replace(/^---\r?\n/, `---\n${key}: ${value}\n`);
}

// Returns map: section number ("1".."7") or heading name -> content (HTML comments stripped)
function sections(body) {
  const out = {};
  const parts = body.split(/^## /m).slice(1);
  for (const p of parts) {
    const nl = p.indexOf('\n');
    const head = (nl < 0 ? p : p.slice(0, nl)).trim();
    const content = (nl < 0 ? '' : p.slice(nl + 1)).replace(/<!--[\s\S]*?-->/g, '').trim();
    const num = head.match(/^(\d+)\./);
    out[num ? num[1] : head] = content;
  }
  return out;
}
const isPending = (c) => !c || c === '_pending_' || /^_pending_\s*$/.test(c);

// ---------- git ----------
const git = (...args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });
const inGit = () => git('rev-parse', '--is-inside-work-tree').stdout?.trim() === 'true';

// Every bookkeeping change is committed (only tasks/), so progress is always in git history.
function autoCommit(id, msg, flags = {}) {
  if (flags['no-commit'] || !inGit()) return;
  git('add', '--', 'tasks');
  const r = git('commit', '-q', '-m', `chore(${id}): ${msg}`, '--', 'tasks');
  const out = `${r.stdout}${r.stderr}`;
  if (r.status === 0) console.log(`  ↳ committed: chore(${id}): ${msg}`);
  else if (!/nothing (added )?to commit|no changes added|nothing to commit/.test(out)) console.warn(`⚠ auto-commit gagal:\n${out.trim()}`);
}

function appendLog(id, status, note = '') {
  if (!fs.existsSync(LOG)) fs.writeFileSync(LOG, '# Progress Log\n\n');
  fs.appendFileSync(LOG, `- ${now()} | ${id} | ${status} | ${note}\n`);
}

// ---------- commands ----------
function cmdNew({ pos, flags }) {
  const title = pos.join(' ').trim();
  if (!title) die('Judul wajib: node tools/task.mjs new "Judul task" --type feature --feature auth');
  const type = flags.type || 'feature';
  if (!TYPES.includes(type)) die(`type harus salah satu: ${TYPES.join(', ')}`);
  const max = taskFiles().reduce((m, f) => Math.max(m, Number(path.basename(f).match(/^T-(\d+)/)[1])), 0);
  const id = `T-${String(max + 1).padStart(3, '0')}`;
  const slug = slugify(title);
  const feature = flags.feature ? slugify(String(flags.feature)) : 'tbd';
  const vars = {
    ID: id, TITLE: title, TYPE: type, PRIORITY: flags.priority || 'P2', SIZE: flags.size || 'M',
    FEATURE: feature, BRANCH: `${BRANCH_PREFIX[type]}/${id}-${slug}`, DATE: today(),
  };
  let text = fs.readFileSync(TEMPLATE, 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? `{{${k}}}`);
  if (flags.request) text = text.replace(/(## 1\. Request\n(?:<!--.*-->\n)?)_pending_/, `$1${flags.request}`);
  const file = path.join(TASKS, `${id}-${slug}.md`);
  fs.writeFileSync(file, text);
  appendLog(id, 'draft', `created: ${title}`);
  writeBoard();
  console.log(`✔ ${id} dibuat → ${rel(file)}`);
  autoCommit(id, `create task: ${title}`, flags);
}

function cmdStatus({ pos, flags }) {
  const [id, status, ...noteParts] = pos;
  const t = findTask(id);
  if (!STATUSES.includes(status)) die(`status harus salah satu: ${STATUSES.join(', ')}`);
  const sec = sections(t.body);
  // Gates
  const prevStatus = t.fm.status;
  if (status === 'in-progress' && isPending(sec['3'])) die('Gate: §3 Plan belum diisi. Jalankan /task-plan dulu.');
  if (status === 'staging' && prevStatus !== 'done') die(`Gate: hanya task berstatus done yang bisa ke staging (sekarang: ${prevStatus}).`);
  if (status === 'shipped' && prevStatus !== 'staging') die(`Gate: hanya task berstatus staging yang bisa ke shipped (sekarang: ${prevStatus}).`);
  if (status === 'done' && !flags.force) {
    const res = runCheck(t);
    if (!res.ok) { printCheck(t, res); die('Gate: Definition of Done belum terpenuhi.'); }
  }
  const prev = t.fm.status;
  let text = setFm(t.text, 'status', status);
  text = setFm(text, 'updated', today());
  fs.writeFileSync(t.file, text);
  const note = noteParts.join(' ');
  appendLog(t.fm.id, status, `${prev} → ${status}${note ? ': ' + note : ''}`);
  writeBoard();
  console.log(`✔ ${t.fm.id}: ${prev} → ${status}. Next: ${NEXT_CMD[status]}`);
  autoCommit(t.fm.id, `status ${prev} -> ${status}`, flags);
}

function runCheck(t) {
  const id = t.fm.id, feature = t.fm.feature, sec = sections(t.body);
  const items = [];
  const add = (ok, label) => items.push({ ok: !!ok, label });
  for (const [n, name] of [['2', 'Detail'], ['3', 'Plan'], ['4', 'Implementation Log'], ['5', 'Test Result']]) add(!isPending(sec[n]), `§${n} ${name} terisi`);
  const acc = sec['6'] || '';
  add(!isPending(acc) && /- \[x\]/i.test(acc) && !/- \[ \]/.test(acc), '§6 Acceptance Checklist semua [x]');
  add(feature && feature !== 'tbd', 'frontmatter feature diisi (bukan tbd)');
  const featDoc = path.join(ROOT, 'docs', 'features', `${feature}.md`);
  add(fs.existsSync(featDoc), `feature doc ada: docs/features/${feature}.md`);
  const caseDoc = path.join(ROOT, 'tests', 'cases', `${feature}.md`);
  add(fs.existsSync(caseDoc) && fs.readFileSync(caseDoc, 'utf8').includes(id), `test case doc menyebut ${id}: tests/cases/${feature}.md`);
  const reports = fs.existsSync(path.join(ROOT, 'tests', 'reports')) ? fs.readdirSync(path.join(ROOT, 'tests', 'reports')).filter((f) => f.includes(id)) : [];
  add(reports.length > 0, `test report ada: tests/reports/*-${id}.md`);
  const changelog = path.join(ROOT, 'CHANGELOG.md');
  add(fs.existsSync(changelog) && new RegExp(`^\\s*- .*\\b${id}\\b`, 'm').test(fs.readFileSync(changelog, 'utf8')), `CHANGELOG.md punya entri dengan ${id}`);
  // Git (mandatory)
  const repo = inGit();
  add(repo, 'project berada di repo git');
  if (repo) {
    const branch = t.fm.branch;
    const branchOk = git('show-ref', '--verify', '--quiet', `refs/heads/${branch}`).status === 0;
    add(branchOk, `branch task ada: ${branch}`);
    if (branchOk && git('show-ref', '--verify', '--quiet', 'refs/heads/develop').status === 0) {
      const ahead = Number(git('rev-list', '--count', `develop..${branch}`).stdout.trim() || 0);
      add(ahead > 0, `branch punya commit di atas develop (${ahead})`);
    }
    const dirty = git('status', '--porcelain', '--', '.', ':(exclude)tasks').stdout.trim();
    add(!dirty, 'semua perubahan sudah di-commit (di luar tasks/)');
  }
  return { ok: items.every((i) => i.ok), items };
}

function printCheck(t, res) {
  console.log(`Definition of Done — ${t.fm.id} ${t.fm.title}`);
  for (const i of res.items) console.log(`  ${i.ok ? '✅' : '❌'} ${i.label}`);
}

function cmdCheck({ pos }) {
  const t = findTask(pos[0]);
  const res = runCheck(t);
  printCheck(t, res);
  console.log(res.ok ? '✔ LULUS' : '✖ BELUM LULUS');
  process.exit(res.ok ? 0 : 1);
}

function cmdShow({ pos }) {
  const t = findTask(pos[0]);
  const sec = sections(t.body);
  console.log(rel(t.file));
  for (const [k, v] of Object.entries(t.fm)) console.log(`  ${k}: ${v}`);
  console.log('  sections: ' + ['1', '2', '3', '4', '5', '6', '7'].map((n) => `§${n}${isPending(sec[n]) ? '·' : '✓'}`).join(' '));
  console.log(`  next: ${NEXT_CMD[t.fm.status] ?? '-'}`);
}

function cmdList({ pos }) {
  const filter = pos[0];
  const tasks = taskFiles(false).map(parse).filter((t) => !filter || t.fm.status === filter);
  if (!tasks.length) return console.log('(tidak ada task)');
  for (const t of tasks) console.log(`${t.fm.id} [${t.fm.status}] ${t.fm.priority}/${t.fm.size} ${t.fm.title}`);
}

function writeBoard() {
  const active = taskFiles(false).map(parse);
  const archived = taskFiles(true).length - active.length;
  const lines = [
    '# Task Board', '',
    '> GENERATED oleh `node tools/task.mjs` — jangan edit manual.', '',
    `Updated: ${now()} · Aktif: ${active.length} · Archived: ${archived}`, '',
    '| Status | Jumlah | Next command |', '|---|---|---|',
    ...STATUSES.map((s) => `| ${s} | ${active.filter((t) => t.fm.status === s).length} | ${NEXT_CMD[s]} |`), '',
  ];
  for (const s of STATUSES) {
    const group = active.filter((t) => t.fm.status === s);
    if (!group.length) continue;
    lines.push(`## ${s}`, '', '| ID | Title | Type | Priority | Size | Feature | Updated |', '|---|---|---|---|---|---|---|');
    for (const t of group) lines.push(`| [${t.fm.id}](${path.basename(t.file)}) | ${t.fm.title} | ${t.fm.type} | ${t.fm.priority} | ${t.fm.size} | ${t.fm.feature} | ${t.fm.updated} |`);
    lines.push('');
  }
  fs.writeFileSync(BOARD, lines.join('\n'));
}

function cmdArchive({ pos }) {
  const t = findTask(pos[0]);
  if (path.dirname(t.file) === ARCHIVE) die(`${t.fm.id} sudah di-archive`);
  if (t.fm.status !== 'shipped') die(`Hanya task berstatus shipped yang bisa di-archive (sekarang: ${t.fm.status})`);
  fs.mkdirSync(ARCHIVE, { recursive: true });
  const dest = path.join(ARCHIVE, path.basename(t.file));
  fs.renameSync(t.file, dest);
  appendLog(t.fm.id, 'archived', rel(dest));
  writeBoard();
  console.log(`✔ ${t.fm.id} → ${rel(dest)}`);
  autoCommit(t.fm.id, 'archive task', {});
}

function cmdLog({ pos }) {
  const msg = pos.join(' ');
  if (!msg) die('Pesan wajib');
  appendLog('-', 'note', msg);
  console.log('✔ log ditambahkan');
}

const HELP = `Task CLI
  new "<title>" [--type feature|bug|chore] [--feature <slug>] [--priority P1|P2|P3] [--size S|M|L] [--request "<text>"]
  status <ID> <status> ["note"]     status: ${STATUSES.join(' | ')}
  check <ID>                        Definition of Done gate (exit 1 jika gagal)
  show <ID>                         ringkas: path, frontmatter, section terisi, next
  list [status]                     daftar task aktif
  board                             regenerate tasks/BOARD.md
  log "<msg>"                       catatan bebas ke tasks/LOG.md
  archive <ID>                      pindahkan task shipped ke tasks/archive/
Setiap new/status/archive otomatis commit folder tasks/ (chore(<ID>): ...). Lewati dengan --no-commit.`;

const [cmd, ...rest] = process.argv.slice(2);
const args = parseArgs(rest);
const COMMANDS = { new: cmdNew, status: cmdStatus, check: cmdCheck, show: cmdShow, list: cmdList, board: () => { writeBoard(); console.log(`✔ ${rel(BOARD)} diperbarui`); }, archive: cmdArchive, log: cmdLog };
if (!cmd || cmd === 'help' || !COMMANDS[cmd]) { console.log(HELP); process.exit(cmd && cmd !== 'help' ? 1 : 0); }
COMMANDS[cmd](args);
