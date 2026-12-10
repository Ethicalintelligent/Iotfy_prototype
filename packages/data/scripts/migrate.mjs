// pnpm db:status   which numbered migrations the app's database (DATABASE_URL) still lacks.
// pnpm db:migrate  runs them, in number order, on that same database.
//                  --dry-run shows the plan and runs nothing.
//
// Migrations that create tables in schema gps, or change tables owned by neondb_owner, need the
// database owner. Put the owner's connection string for YOUR branch in .env.local as
// MIGRATION_DATABASE_URL (pooled or direct; Neon's direct host is used either way). Without it,
// DATABASE_URL (iotify_dev) is used. Safety: the migration connection must be the same Neon
// endpoint as DATABASE_URL, so this never runs on main, staging or another developer's branch.
// Connection strings are never printed (user:****@host/db only).
import fs from 'node:fs';
import path from 'node:path';
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { neon, Pool } from '@neondatabase/serverless';
import {
  directUrl,
  endpointOf,
  maskUrl,
  migrationStatus,
  readMigrations,
} from '../server/migrations.js';

setDefaultAutoSelectFamilyAttemptTimeout(2000);

const root = path.resolve(import.meta.dirname, '..', '..', '..');
const envFile = path.join(root, '.env.local');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const command = process.argv[2] === 'migrate' ? 'migrate' : 'status';
const dryRun = process.argv.includes('--dry-run');
const appUrl = (process.env.DATABASE_URL || '').trim();
if (!appUrl) {
  console.error('DATABASE_URL is empty in .env.local, so there is no database to check.');
  process.exit(2);
}

const appSql = neon(appUrl);
const status = () => migrationStatus(root, (text) => appSql.query(text));

function print(result) {
  for (const f of result.files) {
    const mark = f.state === 'applied' ? 'ok     ' : f.state === 'missing' ? 'MISSING' : 'pending';
    console.log(`  ${mark} ${f.id}${f.missing.length ? '  (' + f.missing.join(', ') + ')' : ''}`);
  }
}

console.log(`Database: ${maskUrl(appUrl)}`);
const before = await status();

if (command === 'status') {
  print(before);
  if (before.pending.length) {
    console.log(`\n${before.pending.length} migration(s) to run. Run: pnpm db:migrate`);
    process.exit(1);
  }
  console.log('\nUp to date: no migrations to run.');
  process.exit(0);
}

// ---- migrate ----
if (!before.pending.length) {
  print(before);
  console.log('\nUp to date: nothing to run.');
  process.exit(0);
}
const migrationUrl = (process.env.MIGRATION_DATABASE_URL || '').trim() || appUrl;
if (endpointOf(migrationUrl) !== endpointOf(appUrl)) {
  console.error(
    `MIGRATION_DATABASE_URL points at ${maskUrl(migrationUrl)}, not the app's database ` +
      `(${maskUrl(appUrl)}). Nothing was run. Use your own branch's address; main and staging ` +
      `get migrations from the admin through a core change request.`,
  );
  process.exit(2);
}
const target = directUrl(migrationUrl);
const byId = new Map(readMigrations(root).map((f) => [f.id, f]));
console.log(`Runs as: ${maskUrl(target)} (direct connection)`);
console.log('Plan, in this order:');
for (const id of before.pending) console.log(`  ${id}`);
if (dryRun) {
  console.log('\n--dry-run: nothing was run.');
  process.exit(0);
}

const pool = new Pool({ connectionString: target });
let failed = false;
try {
  for (const id of before.pending) {
    process.stdout.write(`  running ${id} … `);
    try {
      // each file is its own transaction (BEGIN … COMMIT inside); one simple query, so DO blocks work
      await pool.query(byId.get(id).text);
      console.log('done');
    } catch (e) {
      console.log('FAILED');
      console.error(`\nNeon: ${e.message}${e.code ? ` (code ${e.code})` : ''}`);
      if (e.code === '42501')
        console.error(
          'This file needs the database owner. Put the owner (neondb_owner) connection string ' +
            'of YOUR branch in .env.local as MIGRATION_DATABASE_URL, then run pnpm db:migrate again.',
        );
      failed = true;
      break;
    }
  }
} finally {
  await pool.end();
}

const after = await status();
console.log('\nNow:');
print(after);
if (failed || after.pending.length) {
  console.log(`\n${after.pending.length} migration(s) still to run.`);
  process.exit(1);
}
console.log('\nUp to date: every migration has run.');
