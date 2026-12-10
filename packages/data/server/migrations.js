// Which numbered migrations (db/migrations/core, db/migrations/telemetry) a database still lacks.
// Node only: `pnpm db:status`, `pnpm db:migrate` and the dev server's start-up check.
//
// There is no tracking table (a new table would need a schema decision, docs/TABLE_CREATION.md).
// Instead each file is checked by what it leaves behind, read from the file itself:
//   CREATE TABLE IF NOT EXISTS s.t               → the table exists
//   ALTER TABLE s.t ADD COLUMN IF NOT EXISTS c   → the column exists
//   -- applied-when: <one SQL expression>        → written in the file, for anything else
// Names that a later file drops, moves or renames are not checked. Core files up to the baseline
// (011, the three-schema reshuffle of 26 Nov 2026) are in every branch made from main since then
// and are not checked: their tables were moved and renamed afterwards. A file with nothing to check
// (data only) counts as applied unless an earlier file is missing. Every file is safe to run again
// (CORE_RULES rule 7), so "pending" = the first missing file and every file after it.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const FOLDERS = ['core', 'telemetry'];
/** Files up to and including this number are part of every branch (see above). */
const BASELINE = { core: 11, telemetry: 0 };
const NAME = '([a-z_][a-z0-9_]*)\\.([a-z_][a-z0-9_]*)';

/** @param {string} root project folder */
export function readMigrations(root) {
  const files = [];
  for (const folder of FOLDERS) {
    const dir = join(root, 'db', 'migrations', folder);
    let names;
    try {
      names = readdirSync(dir).filter((n) => /^\d+_.+\.sql$/.test(n));
    } catch {
      continue;
    }
    for (const name of names.sort()) {
      if (parseInt(name, 10) <= BASELINE[folder]) continue;
      files.push({
        id: `${folder}/${name}`,
        folder,
        name,
        text: readFileSync(join(dir, name), 'utf8'),
      });
    }
  }
  // core first, then telemetry, each in number order
  return files;
}

function stripComments(text) {
  return text.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Tables a file drops, moves to another schema or renames: never checked. */
function volatileNames(text) {
  const sql = stripComments(text).toLowerCase();
  const out = new Set();
  for (const m of sql.matchAll(new RegExp(`drop table (?:if exists )?${NAME}`, 'g')))
    out.add(`${m[1]}.${m[2]}`);
  for (const m of sql.matchAll(
    new RegExp(`alter table (?:if exists )?${NAME}\\s+(?:set schema|rename to)`, 'g'),
  ))
    out.add(`${m[1]}.${m[2]}`);
  return out;
}

/** What to look for in the database after this file ran. */
export function checksFor(text, skip = new Set()) {
  const checks = [];
  for (const m of text.matchAll(/^[ \t]*--\s*applied-when:\s*(.+)$/gim))
    checks.push({ label: 'its own check', sql: m[1].trim().replace(/;$/, '') });
  const sql = stripComments(text).toLowerCase();
  for (const m of sql.matchAll(new RegExp(`create table if not exists ${NAME}`, 'g'))) {
    const t = `${m[1]}.${m[2]}`;
    if (!skip.has(t)) checks.push({ label: `table ${t}`, sql: `to_regclass('${t}') IS NOT NULL` });
  }
  for (const m of sql.matchAll(new RegExp(`alter table (?:if exists )?${NAME}([^;]*)`, 'g'))) {
    const t = `${m[1]}.${m[2]}`;
    if (skip.has(t)) continue;
    for (const c of m[3].matchAll(/add column if not exists ([a-z_][a-z0-9_]*)/g))
      checks.push({
        label: `column ${t}.${c[1]}`,
        // pg_attribute, not information_schema: the app's locked role sees every column there
        sql:
          `EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = to_regclass('${t}') ` +
          `AND attname = '${c[1]}' AND NOT attisdropped)`,
      });
  }
  return checks;
}

/**
 * @param {string} root project folder
 * @param {(sql: string) => Promise<Record<string, unknown>[]>} query read-only query on the database
 * @returns {Promise<{ files: { id: string, state: 'applied' | 'missing' | 'pending', missing: string[] }[], pending: string[] }>}
 */
export async function migrationStatus(root, query) {
  const files = readMigrations(root);
  const skip = new Set();
  for (const f of files) for (const n of volatileNames(f.text)) skip.add(n);

  const all = files.map((f) => ({ f, checks: checksFor(f.text, skip) }));
  const flat = all.flatMap((x) => x.checks);
  // one round trip: every check as one column
  const row = flat.length
    ? ((await query(`SELECT ${flat.map((c, i) => `(${c.sql}) AS c${i}`).join(', ')}`))[0] ?? {})
    : {};
  let i = 0;
  let behind = false;
  const out = [];
  for (const { f, checks } of all) {
    const missing = checks.filter(() => row[`c${i++}`] !== true).map((c) => c.label);
    if (missing.length) behind = true;
    out.push({
      id: f.id,
      state: missing.length ? 'missing' : behind ? 'pending' : 'applied',
      missing,
    });
  }
  // core and telemetry are separate sequences
  for (const folder of FOLDERS) {
    const list = out.filter((x) => x.id.startsWith(folder + '/'));
    const first = list.findIndex((x) => x.state === 'missing');
    list.forEach((x, n) => {
      if (first < 0 || n < first) x.state = x.state === 'missing' ? 'missing' : 'applied';
      else if (x.state !== 'missing') x.state = 'pending';
    });
  }
  return { files: out, pending: out.filter((x) => x.state !== 'applied').map((x) => x.id) };
}

/** user:****@endpoint/database: what a connection string points at, without its password. */
export function maskUrl(url) {
  try {
    const u = new URL(url);
    return `${decodeURIComponent(u.username)}:****@${u.hostname}${u.pathname}`;
  } catch {
    return '(not a valid connection string)';
  }
}

/** Neon endpoint id of a host (pooled or direct), e.g. ep-quiet-credit-bddgppg5. */
export function endpointOf(url) {
  try {
    return new URL(url).hostname.split('.')[0].replace(/-pooler$/, '');
  } catch {
    return '';
  }
}

/** Neon's direct (non-pooled) host for the same endpoint. */
export function directUrl(url) {
  const u = new URL(url);
  u.hostname = u.hostname.replace(/^([^.]+)-pooler\./, '$1.');
  return u.toString();
}
