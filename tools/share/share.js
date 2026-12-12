// `pnpm share [customer] [partner] [admin] | all`: public https links (ngrok) to the dev apps on
// this laptop, so someone elsewhere can try the prototype. Default: customer. docs/SHARING.md.
//
// - Starts the app's dev server if it is not running yet (else uses the running one: hot reload
//   keeps working, visitors see every change).
// - Every link is password-protected (SHARE_PASSWORD in .env.local, made here on first use;
//   tools/vite/share.js checks it). Data is your own Neon database, as on localhost.
// - Ctrl+C closes the links (and the dev servers this command started).
import { execFileSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { PORTS } from '../vite/app-config.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const ENV_FILE = path.join(ROOT, '.env.local');
const APPS = {
  customer: { pkg: '@iotify/customer-apps', label: 'Customer apps' },
  partner: { pkg: '@iotify/partner-portal', label: 'Partner portal' },
  admin: { pkg: '@iotify/admin-console', label: 'Admin console' },
};
const isWin = process.platform === 'win32';

function fail(msg) {
  console.error(`\n  ${msg}\n`);
  process.exit(1);
}

// 1. Which apps.
const args = process.argv.slice(2).map((a) => a.toLowerCase());
const wanted = args.includes('all') ? Object.keys(APPS) : args.length ? args : ['customer'];
for (const a of wanted)
  if (!APPS[a]) fail(`Unknown app "${a}". Use: customer, partner, admin or all.`);
const apps = [...new Set(wanted)];

// 2. ngrok installed and signed in.
let ngrokConfig = '';
try {
  execFileSync('ngrok', ['version'], { stdio: 'ignore' });
} catch {
  fail(
    'ngrok is not installed. Install it once:\n' +
      '    winget install ngrok.ngrok      (Windows)   or   brew install ngrok   (Mac)\n' +
      '  then sign in once: ngrok config add-authtoken <token from dashboard.ngrok.com>',
  );
}
try {
  const out = execFileSync('ngrok', ['config', 'check'], { encoding: 'utf8' });
  ngrokConfig = /configuration file at (.+)$/im.exec(out)?.[1]?.trim() ?? '';
} catch {
  /* handled below */
}
if (!ngrokConfig)
  fail(
    'ngrok has no sign-in yet. Run once: ngrok config add-authtoken <token from dashboard.ngrok.com>',
  );

// 3. The password (made once, kept in .env.local, which git ignores).
const envText = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, 'utf8') : '';
let password = /^SHARE_PASSWORD=(.*)$/m
  .exec(envText)?.[1]
  ?.trim()
  .replace(/^["']|["']$/g, '');
if (!password) {
  password = crypto.randomBytes(9).toString('base64url');
  const sep = envText && !envText.endsWith('\n') ? '\n' : '';
  fs.appendFileSync(
    ENV_FILE,
    `${sep}# pnpm share: password for the public ngrok links (docs/SHARING.md)\nSHARE_PASSWORD=${password}\n`,
  );
  console.log('  Made a share password and saved it in .env.local (SHARE_PASSWORD).');
}

// 4. Dev servers: use the running ones, start the missing ones.
const portOpen = (port) =>
  new Promise((resolve) => {
    const s = net.connect({ host: 'localhost', port });
    s.once('connect', () => (s.destroy(), resolve(true)));
    s.once('error', () => resolve(false));
  });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const children = [];

for (const app of apps) {
  if (await portOpen(PORTS[app])) continue;
  console.log(`  Starting the ${APPS[app].label} dev server (port ${PORTS[app]})…`);
  children.push(
    spawn('pnpm', ['--filter', APPS[app].pkg, 'dev'], {
      cwd: ROOT,
      stdio: ['ignore', 'ignore', 'inherit'],
      shell: isWin,
    }),
  );
}
for (const app of apps) {
  let up = false;
  for (let i = 0; i < 120 && !(up = await portOpen(PORTS[app])); i++) await wait(500);
  if (!up) stop(`The ${APPS[app].label} dev server did not start on port ${PORTS[app]}.`);
}

// 5. One ngrok agent with one link per app (the free plan allows one agent at a time).
const tunnels = path.join(os.tmpdir(), `iotify-share-${process.pid}.yml`);
fs.writeFileSync(
  tunnels,
  'version: 3\nendpoints:\n' +
    apps
      .map((a) => `  - name: ${a}\n    upstream:\n      url: http://localhost:${PORTS[a]}\n`)
      .join(''),
);
let ngrokLog = '';
const ngrok = spawn(
  'ngrok',
  ['start', '--all', '--config', ngrokConfig, '--config', tunnels, '--log', 'stdout'],
  { stdio: ['ignore', 'pipe', 'pipe'] },
);
ngrok.stdout.on('data', (d) => (ngrokLog = (ngrokLog + d).slice(-4000)));
ngrok.stderr.on('data', (d) => (ngrokLog = (ngrokLog + d).slice(-4000)));
ngrok.on('exit', () => {
  const err = /err="?([^"\n]+)/.exec(ngrokLog)?.[1] || ngrokLog.trim().split('\n').pop();
  stop(`ngrok stopped. ${err || ''}`.trim() + hint(ngrokLog));
});

function hint(log) {
  if (/ERR_NGROK_108|simultaneous ngrok agent/i.test(log))
    return '\n  Another ngrok is already running (free plan: one at a time). Close it, then retry.';
  if (/ERR_NGROK_4018|authtoken/i.test(log))
    return '\n  Sign in once: ngrok config add-authtoken <token from dashboard.ngrok.com>';
  return '';
}

function stop(msg) {
  if (msg) console.error(`\n  ${msg}\n`);
  if (!ngrok?.killed) ngrok?.kill();
  for (const c of children) {
    if (isWin && c.pid) {
      try {
        execFileSync('taskkill', ['/pid', String(c.pid), '/t', '/f'], { stdio: 'ignore' });
      } catch {
        /* already gone */
      }
    } else c.kill();
  }
  fs.rmSync(tunnels, { force: true });
  process.exit(msg ? 1 : 0);
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());

// 6. Read the public addresses from ngrok's local inspector API.
async function publicUrls() {
  for (const port of [4040, 4041, 4042]) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/api/endpoints`);
      if (!r.ok) continue;
      const list = (await r.json()).endpoints ?? [];
      const urls = {};
      for (const e of list) {
        const app = apps.find((a) => String(e.upstream?.url ?? '').endsWith(`:${PORTS[a]}`));
        if (app && e.url) urls[app] = e.url;
      }
      if (Object.keys(urls).length === apps.length) return urls;
    } catch {
      /* not up yet */
    }
  }
  return null;
}

let urls = null;
for (let i = 0; i < 60 && !(urls = await publicUrls()); i++) await wait(500);
if (!urls) stop('ngrok did not report the public links.' + hint(ngrokLog));

console.log('\n  Public links (send these, with the password, to the people testing):\n');
for (const a of apps) console.log(`    ${APPS[a].label.padEnd(15)} ${urls[a]}`);
console.log(`\n    User name: anything      Password: ${password}`);
console.log(
  '\n  Visitors may first see an ngrok notice page: click "Visit Site".' +
    '\n  Data is your own Neon database (as on localhost). Edits by visitors are saved there.' +
    '\n  Keep this window open. Ctrl+C closes the links.\n',
);
