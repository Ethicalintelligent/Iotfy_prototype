// Vite dev-server endpoint for the `neon-dev` connection.
// The browser POSTs SQL to /__sql; it runs here, in Node, with DATABASE_URL from .env.local.
// Dev server only (`apply: 'serve'`): builds never contain it. No security layer yet, by design
// (docs/ARCHITECTURE.md), but it only answers this app's own pages:
//   - the request must carry the `x-iotify-sql: 1` header (a cross-site page can't send it without
//     a CORS preflight, which this endpoint never approves), and
//   - any Origin must be this dev server's own localhost address.
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { loadEnv } from 'vite';
import { DEV_ROLE, createRunner, errorBody } from './runner.js';
import { handleBranchDb } from './branch-db.js';
import { migrationStatus } from './migrations.js';

// Node tries each of Neon's addresses for only 250 ms by default. On a slow link (≈0.5 s to
// connect) every attempt is cut off and all SQL fails with "fetch failed". Give each 2 s.
setDefaultAutoSelectFamilyAttemptTimeout(2000);

const MAX_BODY = 5 * 1024 * 1024;

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) reject(new Error('Request too large'));
      else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(body));
}

const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/**
 * @param {{ databaseKey?: string }} [options] Which .env.local key holds the connection string
 *   (DATABASE_URL; tests use TEST_DATABASE_URL and never fall back).
 * @returns {import('vite').Plugin}
 */
export function neonDevSql({ databaseKey = 'DATABASE_URL' } = {}) {
  let runner = null;
  let runnerUrl = '';
  // Neon Database app only, after the owner label matched (branch-db.js).
  let devRunner = null;
  let devRunnerUrl = '';
  return {
    name: 'iotify-neon-dev-sql',
    apply: 'serve',
    configureServer(server) {
      const projectRoot = server.config.envDir || process.cwd();
      const dbUrl = () => (loadEnv(server.config.mode, projectRoot, '')[databaseKey] || '').trim();
      /** ok | migrations_pending | not_connected | unreachable, plus the files still to run. */
      const health = async () => {
        const url = dbUrl();
        if (!url) return { db: 'not_connected', pending: [] };
        if (!runner || url !== runnerUrl) {
          runner = createRunner(url);
          runnerUrl = url;
        }
        try {
          const { pending } = await migrationStatus(projectRoot, (text) => runner.query(text));
          return { db: pending.length ? 'migrations_pending' : 'ok', pending };
        } catch (err) {
          return { db: 'unreachable', pending: [], error: String(err?.message ?? err) };
        }
      };

      // Start-up check: say clearly, in the terminal, when the database is behind the code.
      void health().then((h) => {
        if (h.db === 'migrations_pending')
          server.config.logger.warn(
            `\n  Database is missing ${h.pending.length} migration(s) (${h.pending[0]}…). ` +
              'Screens that need them will fail. Run: pnpm db:migrate (or pnpm db:status).\n',
          );
      });

      // GET /__health → { db, pending }: is the database up to date with db/migrations?
      server.middlewares.use('/__health', async (req, res) => {
        const origin = req.headers.origin;
        if (origin && !LOCAL_ORIGIN.test(origin))
          return send(res, 403, { error: 'Not allowed from ' + origin });
        const h = await health();
        return send(res, h.db === 'ok' ? 200 : 503, h);
      });

      server.middlewares.use('/__sql', async (req, res) => {
        if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
        if (req.headers['x-iotify-sql'] !== '1')
          return send(res, 403, { error: 'Missing x-iotify-sql header' });
        const origin = req.headers.origin;
        if (origin && !LOCAL_ORIGIN.test(origin))
          return send(res, 403, { error: 'Not allowed from ' + origin });

        // Read .env.local on every request, so pasting the connection string needs no restart.
        const env = loadEnv(server.config.mode, server.config.envDir || process.cwd(), '');
        const url = (env[databaseKey] || '').trim();
        if (!url) {
          return send(res, 503, {
            error: `Not connected: ${databaseKey} is empty in .env.local (project folder).`,
            code: 'no_database_url',
          });
        }
        if (!runner || url !== runnerUrl) {
          runner = createRunner(url);
          runnerUrl = url;
        }

        let body;
        try {
          body = JSON.parse(await readBody(req));
        } catch (e) {
          return send(res, 400, { error: 'Bad request: ' + e.message });
        }
        try {
          if (Array.isArray(body.statements)) {
            const results = await runner.transaction(body.statements);
            return send(res, 200, { results });
          }
          if (typeof body.sql === 'string') {
            const rows = await runner.query(body.sql, body.params ?? []);
            return send(res, 200, { rows });
          }
          return send(res, 400, { error: 'Send { sql, params } or { statements }' });
        } catch (err) {
          return send(res, 400, errorBody(err));
        }
      });

      // Neon Database app: the developer's own branch database, view-only (branch-db.js).
      server.middlewares.use('/__branchdb', async (req, res) => {
        if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
        if (req.headers['x-iotify-sql'] !== '1')
          return send(res, 403, { error: 'Missing x-iotify-sql header' });
        const origin = req.headers.origin;
        if (origin && !LOCAL_ORIGIN.test(origin))
          return send(res, 403, { error: 'Not allowed from ' + origin });
        const env = loadEnv(server.config.mode, server.config.envDir || process.cwd(), '');
        const url = (env[databaseKey] || '').trim();
        let body;
        try {
          body = JSON.parse((await readBody(req)) || '{}');
        } catch (e) {
          return send(res, 400, { error: 'Bad request: ' + e.message });
        }
        try {
          const reply = await handleBranchDb(body, {
            cwd: server.config.root,
            url,
            getRunner: () => {
              if (!runner || url !== runnerUrl) {
                runner = createRunner(url);
                runnerUrl = url;
              }
              return runner;
            },
            getDevRunner: () => {
              if (!devRunner || url !== devRunnerUrl) {
                devRunner = createRunner(url, DEV_ROLE);
                devRunnerUrl = url;
              }
              return devRunner;
            },
          });
          return send(res, 200, reply);
        } catch (err) {
          return send(res, 400, errorBody(err));
        }
      });
    },
  };
}
