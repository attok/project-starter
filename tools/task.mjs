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
  const subject = `chore(${id}): ${msg}`;
  msg = subject.length > 72 ? msg.slice(0, 72 - subject.length - 1).trimEnd() + '…' : msg; // commit-msg hook: ≤ 72 chars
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
  const type = flags.hotfix ? 'bug' : flags.type || 'feature'; // --hotfix: urgent production fix, branch from main
  if (flags.hotfix) flags.priority = 'P1';
  if (!TYPES.includes(type)) die(`type harus salah satu: ${TYPES.join(', ')}`);
  const max = taskFiles().reduce((m, f) => Math.max(m, Number(path.basename(f).match(/^T-(\d+)/)[1])), 0);
  const id = `T-${String(max + 1).padStart(3, '0')}`;
  const slug = slugify(title);
  const feature = flags.feature ? slugify(String(flags.feature)) : 'tbd';
  const vars = {
    ID: id, TITLE: title, TYPE: type, PRIORITY: flags.priority || 'P2', SIZE: flags.size || 'M',
    FEATURE: feature, BRANCH: `${flags.hotfix ? 'hotfix' : BRANCH_PREFIX[type]}/${id}-${slug}`, DATE: today(),
    ASSIGNEE: flags.assignee && flags.assignee !== true ? String(flags.assignee) : '-',
    PHASE: flags.phase && flags.phase !== true ? findPhase(readRoadmap(), flags.phase).id : '-',
  };
  let text = fs.readFileSync(TEMPLATE, 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? `{{${k}}}`);
  if (flags.request) text = text.replace(/(## 1\. Request\n(?:<!--.*-->\n)?)_pending_/, `$1${flags.request}`);
  const file = path.join(TASKS, `${id}-${slug}.md`);
  fs.writeFileSync(file, text);
  appendLog(id, 'draft', `created: ${title}`);
  writeBoard();
  console.log(`✔ ${id} dibuat → ${rel(file)}`);
  autoCommit(id, `create task: ${title}`, flags);
  return id;
}

// ---------- findings inbox (tasks/FINDINGS.md) ----------
// Out-of-scope discoveries are recorded here, never fixed in passing. The user promotes or dismisses them.
// Line format: - [open] F-xxxxxx | type | severity | from | where | summary | date
const FINDINGS = path.join(TASKS, 'FINDINGS.md');
const F_TYPES = ['bug', 'security', 'tech-debt', 'improvement', 'docs'];
const F_SEV = ['high', 'medium', 'low'];
const F_RE = /^- \[([^\]]+)\] (F-[a-z0-9]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \| (.+) \| (\d{4}-\d{2}-\d{2})$/;

function readFindings() {
  if (!fs.existsSync(FINDINGS)) return [];
  return fs.readFileSync(FINDINGS, 'utf8').split(/\r?\n/).map((line) => {
    const m = line.match(F_RE);
    return m && { line, state: m[1], id: m[2], type: m[3].trim(), severity: m[4].trim(), from: m[5].trim(), where: m[6].trim(), summary: m[7].trim(), date: m[8] };
  }).filter(Boolean);
}
const isOpen = (f) => f.state === 'open';
const sevRank = (s) => F_SEV.indexOf(s);

function setFindingState(f, state) {
  const text = fs.readFileSync(FINDINGS, 'utf8');
  fs.writeFileSync(FINDINGS, text.replace(f.line, f.line.replace(`[${f.state}]`, `[${state.replaceAll(']', ')')}]`)));
}

function findFinding(id) {
  const f = readFindings().find((x) => x.id.toLowerCase() === String(id || '').toLowerCase());
  if (!f) die(`Temuan ${id} tidak ditemukan`);
  return f;
}

function cmdFinding({ pos, flags }) {
  const summary = pos.join(' ').replace(/\|/g, '/').trim();
  if (!summary) die('Ringkasan wajib: node tools/task.mjs finding "<ringkasan>" --type bug --severity medium --from T-001 --where src/x.ts:12');
  const type = flags.type || 'bug', severity = flags.severity || 'medium';
  if (!F_TYPES.includes(type)) die(`type harus salah satu: ${F_TYPES.join(', ')}`);
  if (!F_SEV.includes(severity)) die(`severity harus salah satu: ${F_SEV.join(', ')}`);
  const from = flags.from && flags.from !== true ? normalizeId(flags.from) : '-';
  const where = flags.where && flags.where !== true ? String(flags.where).replace(/\|/g, '/') : '-';
  const id = `F-${Date.now().toString(36).slice(-6)}`; // time-based: no ID collisions across branches
  if (!fs.existsSync(FINDINGS)) fs.writeFileSync(FINDINGS, '# Findings (temuan)\n\nDitulis oleh `node tools/task.mjs finding`. Tinjau dengan `/findings`.\nStatus: `open` → `promoted → T-xxx` | `dismissed: alasan`.\n\n');
  fs.appendFileSync(FINDINGS, `- [open] ${id} | ${type} | ${severity} | ${from} | ${where} | ${summary} | ${today()}\n`);
  appendLog(from, 'finding', `${id} ${type}/${severity}: ${summary}`);
  writeBoard();
  console.log(`✔ ${id} dicatat (${type}/${severity})${severity === 'high' ? ' — HIGH: laporkan ke user sekarang' : ''}`);
  autoCommit(from !== '-' ? from : 'findings', `record finding ${id}`, flags);
}

function cmdFindings({ flags }) {
  const list = readFindings().filter((f) => flags.all || isOpen(f)).sort((a, b) => sevRank(a.severity) - sevRank(b.severity));
  if (!list.length) return console.log(flags.all ? '(belum ada temuan)' : '(tidak ada temuan terbuka)');
  for (const f of list) console.log(`${f.id} [${f.state}] ${f.severity.toUpperCase()} ${f.type} — ${f.summary}${f.where !== '-' ? ` (${f.where})` : ''}${f.from !== '-' ? ` ← ${f.from}` : ''}`);
}

function cmdPromote({ pos, flags }) {
  const f = findFinding(pos[0]);
  if (!isOpen(f)) die(`${f.id} sudah ${f.state}`);
  const type = ['bug', 'security'].includes(f.type) ? 'bug' : f.type === 'improvement' ? 'feature' : 'chore';
  const priority = { high: 'P1', medium: 'P2', low: 'P3' }[f.severity];
  const title = f.summary.length > 60 ? f.summary.slice(0, 59).trimEnd() + '…' : f.summary;
  const id = cmdNew({
    pos: [title],
    flags: { ...flags, type, priority, size: flags.size || 'S', 'no-commit': true,
      request: `Dari temuan ${f.id} (${f.type}/${f.severity})${f.from !== '-' ? `, ditemukan saat ${f.from}` : ''}${f.where !== '-' ? `, lokasi \`${f.where}\`` : ''}: ${f.summary}` },
  });
  setFindingState(f, `promoted → ${id}`);
  appendLog(id, 'draft', `promoted from ${f.id}`);
  writeBoard();
  console.log(`✔ ${f.id} → ${id}`);
  autoCommit(id, `promote finding ${f.id}`, flags);
}

function cmdDismiss({ pos, flags }) {
  const [fid, ...reason] = pos;
  const f = findFinding(fid);
  if (!isOpen(f)) die(`${f.id} sudah ${f.state}`);
  const why = reason.join(' ').replace(/\|/g, '/').trim();
  if (!why) die('Alasan wajib: node tools/task.mjs dismiss F-xxx "<alasan>"');
  setFindingState(f, `dismissed: ${why}`);
  appendLog('-', 'finding', `${f.id} dismissed: ${why}`);
  writeBoard();
  console.log(`✔ ${f.id} dismissed`);
  autoCommit('findings', `dismiss finding ${f.id}`, flags);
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
  const isHotfix = String(t.fm.branch || '').startsWith('hotfix/');
  if (status === 'shipped' && prevStatus !== 'staging' && !(isHotfix && prevStatus === 'done')) {
    die(`Gate: hanya task berstatus staging (atau hotfix berstatus done) yang bisa ke shipped (sekarang: ${prevStatus}).`);
  }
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

// Claim a task. Without a name, uses `git config user.name`. Refuses to steal a claimed task without --force.
function cmdAssign({ pos, flags }) {
  const [id, ...nameParts] = pos;
  const t = findTask(id);
  const name = nameParts.join(' ').trim() || git('config', 'user.name').stdout?.trim();
  if (!name) die('Nama wajib: node tools/task.mjs assign T-001 "<nama>" (atau set git config user.name)');
  const current = t.fm.assignee && t.fm.assignee !== '-' ? t.fm.assignee : '';
  if (current && current !== name && !flags.force) die(`${t.fm.id} sudah diambil oleh ${current}. Koordinasi dulu, atau pakai --force.`);
  let text = setFm(t.text, 'assignee', name);
  text = setFm(text, 'updated', today());
  fs.writeFileSync(t.file, text);
  appendLog(t.fm.id, t.fm.status, `assigned: ${current || '-'} → ${name}`);
  writeBoard();
  console.log(`✔ ${t.fm.id} → @${name}`);
  autoCommit(t.fm.id, `assign to ${name}`, flags);
}

function cmdList({ pos }) {
  const filter = pos[0];
  const tasks = taskFiles(false).map(parse).filter((t) => !filter || t.fm.status === filter);
  if (!tasks.length) return console.log('(tidak ada task)');
  for (const t of tasks) console.log(`${t.fm.id} [${t.fm.status}] ${t.fm.priority}/${t.fm.size} @${t.fm.assignee || '-'} ${t.fm.title}`);
}

function writeBoard() {
  const active = taskFiles(false).map(parse);
  const archived = taskFiles(true).length - active.length;
  const lines = [
    '# Task Board', '',
    '> GENERATED oleh `node tools/task.mjs` — jangan edit manual.', '',
    `Updated: ${now()} · Aktif: ${active.length} · Archived: ${archived}`, '',
    ...(() => {
      const open = readFindings().filter(isOpen);
      if (!open.length) return [];
      const high = open.filter((f) => f.severity === 'high').length;
      return [`**Temuan terbuka: ${open.length}**${high ? ` (⚠ high: ${high})` : ''} → [FINDINGS.md](FINDINGS.md), tinjau dengan \`/findings\``, ''];
    })(),
    '| Status | Jumlah | Next command |', '|---|---|---|',
    ...STATUSES.map((s) => `| ${s} | ${active.filter((t) => t.fm.status === s).length} | ${NEXT_CMD[s]} |`), '',
  ];
  for (const s of STATUSES) {
    const group = active.filter((t) => t.fm.status === s);
    if (!group.length) continue;
    lines.push(`## ${s}`, '', '| ID | Title | Type | Priority | Size | Feature | Assignee | Updated |', '|---|---|---|---|---|---|---|---|');
    for (const t of group) lines.push(`| [${t.fm.id}](${path.basename(t.file)}) | ${t.fm.title} | ${t.fm.type} | ${t.fm.priority} | ${t.fm.size} | ${t.fm.feature} | ${t.fm.assignee || '-'} | ${t.fm.updated} |`);
    lines.push('');
  }
  const prog = computeProgress();
  if (prog.phases.length) lines.splice(6, 0, `**Progress project: ${bar(prog.overall)}** → [ROADMAP.md](ROADMAP.md)`, '');
  fs.writeFileSync(BOARD, lines.join('\n'));
  writeRoadmap(prog);
}

// ---------- roadmap: goal → phases → features → tasks (tasks/roadmap.json → generated tasks/ROADMAP.md) ----------
const ROADMAP_JSON = path.join(TASKS, 'roadmap.json');
const ROADMAP_MD = path.join(TASKS, 'ROADMAP.md');
// How far along a task is, per status. blocked counts as in-progress.
const STATUS_PCT = { draft: 0, detailed: 10, planned: 20, 'in-progress': 40, blocked: 40, testing: 60, review: 75, done: 90, staging: 95, shipped: 100 };
const SIZE_WEIGHT = { S: 1, M: 2, L: 3 };

function readRoadmap() {
  if (!fs.existsSync(ROADMAP_JSON)) return { goal: '', phases: [] };
  return JSON.parse(fs.readFileSync(ROADMAP_JSON, 'utf8'));
}
function saveRoadmap(r) { fs.writeFileSync(ROADMAP_JSON, JSON.stringify(r, null, 2) + '\n'); }
function findPhase(r, id) {
  const norm = String(id || '').toUpperCase().replace(/^PH-?/, '');
  const p = r.phases.find((x) => x.id === `PH-${norm}`);
  if (!p) die(`Fase ${id} tidak ditemukan. Lihat: node tools/task.mjs phase list`);
  return p;
}
// "auth:Login & register, invoice" → [{slug:'auth', name:'Login & register'}, {slug:'invoice', name:'invoice'}]
const parseFeatures = (s) => (s && s !== true ? String(s).split(',').map((x) => x.trim()).filter(Boolean).map((x) => {
  const [a, ...b] = x.split(':');
  return b.length ? { slug: slugify(a), name: b.join(':').trim() } : { slug: slugify(a), name: a.trim() };
}) : []);
const bar = (pct, w = 10) => `${'█'.repeat(Math.round((pct / 100) * w))}${'░'.repeat(w - Math.round((pct / 100) * w))} ${pct}%`;

// Status dates per task from LOG.md (first time each status was reached).
function taskHistory() {
  const hist = {};
  const events = [];
  if (!fs.existsSync(LOG)) return { hist, events };
  for (const line of fs.readFileSync(LOG, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^- (\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) \| (T-\d+) \| ([\w-]+) \| (.*)$/);
    if (!m) continue;
    const [, date, time, id, status, note] = m;
    (hist[id] ??= {});
    hist[id][status] ??= date;
    if (status === 'shipped') hist[id].version = (note.match(/v\d+\.\d+\.\d+/) || [])[0] || hist[id].version;
    events.push({ date, time, id, status, note });
  }
  return { hist, events };
}

function computeProgress() {
  const r = readRoadmap();
  const tasks = taskFiles(true).map(parse);
  const { hist, events } = taskHistory();
  // Weighted average of {w: weight, p: percent}. A feature without any task counts as one M-sized
  // task at 0%, so a phase/project can't reach 100% while planned features are still untouched.
  const items = (list) => list.map((t) => ({ w: SIZE_WEIGHT[t.fm.size] || 2, p: STATUS_PCT[t.fm.status] ?? 0 }));
  const PLACEHOLDER = { w: SIZE_WEIGHT.M, p: 0 };
  const avg = (xs) => { const w = xs.reduce((s, x) => s + x.w, 0); return w ? Math.round(xs.reduce((s, x) => s + x.w * x.p, 0) / w) : 0; };
  const score = (list) => avg(items(list));
  let allItems = [];
  const phases = r.phases.map((p) => {
    const pt = tasks.filter((t) => t.fm.phase === p.id).sort((a, b) => a.fm.id.localeCompare(b.fm.id));
    const features = [...p.features, ...[...new Set(pt.map((t) => t.fm.feature))].filter((s) => !p.features.some((f) => f.slug === s)).map((s) => ({ slug: s, name: s, extra: true }))]
      .map((f) => { const ft = pt.filter((t) => t.fm.feature === f.slug); return { ...f, tasks: ft, pct: score(ft) }; });
    const phaseItems = [...items(pt), ...features.filter((f) => !f.tasks.length).map(() => PLACEHOLDER)];
    allItems = allItems.concat(phaseItems);
    const pct = avg(phaseItems);
    const started = pt.map((t) => hist[t.fm.id]?.['in-progress']).filter(Boolean).sort()[0];
    const finished = pt.length && pct === 100 ? pt.map((t) => hist[t.fm.id]?.shipped).filter(Boolean).sort().at(-1) : undefined;
    let state = !pt.length ? 'belum ada task' : pct === 100 ? 'selesai' : started ? 'berjalan' : 'belum mulai';
    if (p.target && pct < 100 && today() > p.target) state = '⚠ terlambat';
    const emptyFeatures = features.filter((f) => !f.tasks.length).length;
    return { ...p, tasks: pt, features, pct, started, finished, state, emptyFeatures };
  });
  const linked = tasks.filter((t) => r.phases.some((p) => p.id === t.fm.phase));
  return { goal: r.goal, phases, overall: avg(allItems), unlinked: tasks.filter((t) => !linked.includes(t) && t.fm.status !== 'shipped'), hist, events, total: linked.length, shipped: linked.filter((t) => t.fm.status === 'shipped').length };
}

function writeRoadmap(prog = computeProgress()) {
  const L = [
    '# Roadmap & Progress', '',
    '> GENERATED oleh `node tools/task.mjs` dari `tasks/roadmap.json` + task + `LOG.md`. Jangan edit manual.',
    '> Ubah lewat `/progress` atau `node tools/task.mjs goal | phase | link`.', '',
    '## Goal', '', prog.goal || '_Belum diisi. Jalankan `/progress` untuk menentukan goal & tahapan._', '',
  ];
  if (!prog.phases.length) { fs.writeFileSync(ROADMAP_MD, L.join('\n')); return; }
  const active = prog.phases.find((p) => p.pct < 100 && p.tasks.length);
  L.push('## Ringkasan', '',
    `**Progress project: ${bar(prog.overall, 20)}** · ${prog.total} task di fase (${prog.shipped} shipped)${active ? ` · fase aktif: ${active.id}` : ''}`, '',
    '| Fase | Target | Status | Progress | Task | Fitur tanpa task |', '|---|---|---|---|---|---|',
    ...prog.phases.map((p) => `| [${p.id} — ${p.name}](#${p.id.toLowerCase()}--${slugify(p.name)}) | ${p.target || '-'} | ${p.state} | ${bar(p.pct)} | ${p.tasks.filter((t) => t.fm.status === 'shipped').length}/${p.tasks.length} shipped | ${p.emptyFeatures || '-'} |`), '');
  for (const p of prog.phases) {
    L.push(`## ${p.id} — ${p.name}`, '',
      `- **Tujuan:** ${p.goal || '-'}`,
      `- **Periode:** dibuat ${p.created || '-'} · mulai ${p.started || '-'} · target ${p.target || '-'} · selesai ${p.finished || '-'}`,
      `- **Status:** ${p.state} · **Progress:** ${bar(p.pct)}`, '',
      '### Fitur', '', '| Fitur | Progress | Task |', '|---|---|---|',
      ...p.features.map((f) => `| \`${f.slug}\` — ${f.name}${f.extra ? ' _(tidak terdaftar di fase)_' : ''} | ${f.tasks.length ? bar(f.pct) : '—'} | ${f.tasks.length ? f.tasks.map((t) => t.fm.id).join(', ') : '_belum ada task_'} |`), '');
    if (p.tasks.length) {
      L.push('### Task & timeline', '', '| Task | Fitur | Size | Status | Dibuat | Mulai | Done | Staging | Shipped |', '|---|---|---|---|---|---|---|---|---|');
      for (const t of p.tasks) {
        const h = prog.hist[t.fm.id] || {};
        const link = t.file.includes(`${path.sep}archive${path.sep}`) ? `archive/${path.basename(t.file)}` : path.basename(t.file);
        L.push(`| [${t.fm.id}](${link}) ${t.fm.title} | ${t.fm.feature} | ${t.fm.size} | ${t.fm.status} | ${t.fm.created || h.draft || '-'} | ${h['in-progress'] || '-'} | ${h.done || '-'} | ${h.staging || '-'} | ${h.shipped ? `${h.shipped}${h.version ? ` (${h.version})` : ''}` : '-'} |`);
      }
      const ids = new Set(p.tasks.map((t) => t.fm.id));
      const ev = prog.events.filter((e) => ids.has(e.id)).slice(-15).reverse();
      L.push('', '### Riwayat (15 terakhir)', '', ...ev.map((e) => `- ${e.date} ${e.time} · ${e.id} · **${e.status}** · ${e.note}`), '');
    }
  }
  if (prog.unlinked.length) {
    L.push('## Task belum masuk fase', '', 'Sambungkan: `node tools/task.mjs link <T-id> <PH-n>`', '',
      ...prog.unlinked.map((t) => `- ${t.fm.id} [${t.fm.status}] ${t.fm.title} (\`${t.fm.feature}\`)`), '');
  }
  L.push('## Cara hitung', '', `Progress task berdasarkan status: ${Object.entries(STATUS_PCT).map(([k, v]) => `${k} ${v}%`).join(' · ')}.`,
    'Progress fitur/fase/project = rata-rata tertimbang ukuran task (S=1, M=2, L=3). Fitur yang belum punya task dihitung sebagai 1 task ukuran M bernilai 0%, sehingga fase baru 100% bila semua fiturnya selesai.', '');
  fs.writeFileSync(ROADMAP_MD, L.join('\n'));
}

function cmdGoal({ pos, flags }) {
  const r = readRoadmap();
  const goal = pos.join(' ').trim();
  if (!goal) return console.log(r.goal || '(goal belum diisi)');
  r.goal = goal;
  saveRoadmap(r);
  appendLog('-', 'roadmap', `goal: ${goal}`);
  writeBoard();
  console.log('✔ goal disimpan');
  autoCommit('roadmap', 'set project goal', flags);
}

function cmdPhase({ pos, flags }) {
  const [sub, ...rest] = pos;
  const r = readRoadmap();
  if (sub === 'add') {
    const name = rest.join(' ').trim();
    if (!name) die('Nama fase wajib: node tools/task.mjs phase add "MVP" --goal "..." --target 2026-12-31 --features "auth:Login, invoice:Invoice"');
    if (flags.target && !/^\d{4}-\d{2}-\d{2}$/.test(flags.target)) die('--target format YYYY-MM-DD');
    const id = `PH-${r.phases.reduce((m, p) => Math.max(m, Number(p.id.slice(3))), 0) + 1}`;
    r.phases.push({ id, name, goal: flags.goal && flags.goal !== true ? flags.goal : '', target: flags.target || '', created: today(), features: parseFeatures(flags.features) });
    saveRoadmap(r);
    appendLog('-', 'roadmap', `phase ${id} added: ${name}`);
    writeBoard();
    console.log(`✔ ${id} — ${name}`);
    return autoCommit('roadmap', `add phase ${id}`, flags);
  }
  if (sub === 'edit') {
    const p = findPhase(r, rest[0]);
    for (const k of ['name', 'goal', 'target']) if (flags[k] && flags[k] !== true) p[k] = flags[k];
    if (flags.target && !/^\d{4}-\d{2}-\d{2}$/.test(flags.target)) die('--target format YYYY-MM-DD');
    for (const f of parseFeatures(flags['add-features'])) if (!p.features.some((x) => x.slug === f.slug)) p.features.push(f);
    const drop = parseFeatures(flags['remove-features']).map((f) => f.slug);
    p.features = p.features.filter((f) => !drop.includes(f.slug));
    saveRoadmap(r);
    appendLog('-', 'roadmap', `phase ${p.id} edited`);
    writeBoard();
    console.log(`✔ ${p.id} diperbarui`);
    return autoCommit('roadmap', `edit phase ${p.id}`, flags);
  }
  if (sub === 'list' || !sub) {
    const prog = computeProgress();
    if (!prog.phases.length) return console.log('(belum ada fase) → node tools/task.mjs phase add "<nama>" ...');
    for (const p of prog.phases) console.log(`${p.id} ${p.name} — ${bar(p.pct)} · ${p.state} · target ${p.target || '-'} · ${p.tasks.length} task · fitur: ${p.features.map((f) => f.slug).join(', ') || '-'}`);
    return;
  }
  die('Subcommand: phase add | edit | list');
}

function cmdLink({ pos, flags }) {
  const [tid, phid] = pos;
  const t = findTask(tid);
  const r = readRoadmap();
  const phase = phid === 'none' ? '-' : findPhase(r, phid).id;
  let text = setFm(t.text, 'phase', phase);
  text = setFm(text, 'updated', today());
  fs.writeFileSync(t.file, text);
  appendLog(t.fm.id, t.fm.status, `phase: ${t.fm.phase || '-'} → ${phase}`);
  writeBoard();
  console.log(`✔ ${t.fm.id} → ${phase}`);
  autoCommit(t.fm.id, `link to ${phase}`, flags);
}

function cmdProgress({ pos }) {
  const prog = computeProgress();
  writeRoadmap(prog);
  console.log(`Goal: ${prog.goal || '(belum diisi)'}`);
  if (!prog.phases.length) return console.log('(belum ada fase) → /progress untuk setup');
  console.log(`Project: ${bar(prog.overall, 20)} · ${prog.shipped}/${prog.total} shipped`);
  for (const p of prog.phases.filter((x) => !pos[0] || x.id === findPhase(readRoadmap(), pos[0]).id)) {
    console.log(`\n${p.id} ${p.name} — ${bar(p.pct)} · ${p.state} · target ${p.target || '-'}`);
    for (const f of p.features) console.log(`  ${f.slug.padEnd(18)} ${f.tasks.length ? bar(f.pct) : '— belum ada task'}${f.tasks.length ? '  ' + f.tasks.map((t) => `${t.fm.id}:${t.fm.status}`).join(' ') : ''}`);
  }
  if (prog.unlinked.length) console.log(`\nBelum masuk fase: ${prog.unlinked.map((t) => t.fm.id).join(', ')}`);
  console.log(`\n→ ${rel(ROADMAP_MD)}`);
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
                [--assignee "<nama>"] [--phase PH-n] [--hotfix]   (--hotfix: bug P1, branch hotfix/<ID>-<slug> dari main)
  status <ID> <status> ["note"]     status: ${STATUSES.join(' | ')}
  check <ID>                        Definition of Done gate (exit 1 jika gagal)
  show <ID>                         ringkas: path, frontmatter, section terisi, next
  list [status]                     daftar task aktif
  board                             regenerate tasks/BOARD.md
  assign <ID> ["<nama>"] [--force]  ambil task (default: git user.name); tolak jika sudah diambil orang lain
  log "<msg>"                       catatan bebas ke tasks/LOG.md
  finding "<ringkasan>" [--type ${F_TYPES.join('|')}] [--severity ${F_SEV.join('|')}] [--from T-xxx] [--where path:line]
                                    catat temuan di luar scope ke tasks/FINDINGS.md (jangan langsung diperbaiki)
  findings [--all]                  daftar temuan terbuka, urut severity
  promote <F-id> [--size S|M|L]     jadikan temuan sebagai task draft baru
  dismiss <F-id> "<alasan>"         tutup temuan yang tidak akan dikerjakan
  archive <ID>                      pindahkan task shipped ke tasks/archive/
Roadmap & progress (tasks/roadmap.json → tasks/ROADMAP.md):
  goal ["<goal utama sistem>"]      tampilkan / set goal project
  phase add "<nama>" [--goal "<tujuan>"] [--target YYYY-MM-DD] [--features "slug:Nama, slug2:Nama 2"]
  phase edit <PH-n> [--name] [--goal] [--target] [--add-features "..."] [--remove-features "slug"]
  phase list                        fase + progress
  link <T-id> <PH-n|none>           sambungkan task ke fase
  progress [PH-n]                   progress project/fase/fitur + regenerate ROADMAP.md
Setiap new/status/archive otomatis commit folder tasks/ (chore(<ID>): ...). Lewati dengan --no-commit.`;

const [cmd, ...rest] = process.argv.slice(2);
const args = parseArgs(rest);
const COMMANDS = { new: cmdNew, status: cmdStatus, check: cmdCheck, show: cmdShow, list: cmdList, board: () => { writeBoard(); console.log(`✔ ${rel(BOARD)} diperbarui`); }, archive: cmdArchive, log: cmdLog, assign: cmdAssign, finding: cmdFinding, findings: cmdFindings, promote: cmdPromote, dismiss: cmdDismiss, goal: cmdGoal, phase: cmdPhase, link: cmdLink, progress: cmdProgress };
if (!cmd || cmd === 'help' || !COMMANDS[cmd]) { console.log(HELP); process.exit(cmd && cmd !== 'help' ? 1 : 0); }
COMMANDS[cmd](args);
