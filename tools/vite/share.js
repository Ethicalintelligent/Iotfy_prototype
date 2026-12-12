// Password gate for `pnpm share` (ngrok public links, docs/SHARING.md).
//
// The dev server runs SQL for the page (/__sql), so a public link must never be open to anyone.
// Every request that comes through a tunnel (not from this laptop's own browser) needs the
// password SHARE_PASSWORD from .env.local: the browser asks for it once (any user name), then a
// cookie keeps the visitor signed in. Without SHARE_PASSWORD, tunnel requests are refused.
// Requests from http://localhost:… are not touched: daily work stays exactly as before.
//
// The SQL endpoints only accept the dev server's own localhost origin. A visitor's page has the
// tunnel's origin (https://….ngrok-free.app); once the password is checked and the origin is the
// tunnel's own address (same site, not another web page), the gate drops that Origin header so
// the request is treated like the laptop's own page.
import crypto from 'node:crypto';
import { loadEnv } from 'vite';

/** ngrok's public domains (Vite refuses unknown Host names otherwise). */
export const SHARE_HOSTS = [
  '.ngrok-free.app',
  '.ngrok-free.dev',
  '.ngrok.app',
  '.ngrok.dev',
  '.ngrok.io',
];

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
const LOOPBACK = /^(::1|127\.\d+\.\d+\.\d+|::ffff:127\.\d+\.\d+\.\d+)$/;
const COOKIE = 'iotify_share';
const SAME_ORIGIN_PATHS = /^\/(__sql|__health|__branchdb)(\/|\?|$)/;

/** A tunnel request: forwarded by a proxy, a public Host name, or not from this machine. */
function fromTunnel(req) {
  return Boolean(
    req.headers['x-forwarded-for'] ||
    req.headers['x-forwarded-host'] ||
    !LOCAL_HOST.test(req.headers.host || '') ||
    !LOOPBACK.test(req.socket?.remoteAddress || ''),
  );
}

const digest = (s) => crypto.createHash('sha256').update(s).digest();
const sameSecret = (a, b) => crypto.timingSafeEqual(digest(a), digest(b));
const cookieFor = (password) =>
  crypto.createHmac('sha256', password).update('iotify-share-v1').digest('hex');

function readCookie(req) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return v.join('=');
  }
  return '';
}

function basicPassword(req) {
  const m = /^Basic\s+(.+)$/i.exec(req.headers.authorization || '');
  if (!m) return null;
  const text = Buffer.from(m[1], 'base64').toString('utf8');
  const i = text.indexOf(':');
  return i < 0 ? null : text.slice(i + 1);
}

/** @returns {import('vite').Plugin} */
export function shareGate() {
  return {
    name: 'iotify-share-gate',
    apply: 'serve',
    configureServer(server) {
      const root = server.config.envDir || process.cwd();
      // .env.local is re-read at most every 3 s, so setting the password needs no restart.
      let cached = { at: 0, password: '' };
      const password = () => {
        if (Date.now() - cached.at > 3000)
          cached = {
            at: Date.now(),
            password: (loadEnv(server.config.mode, root, '').SHARE_PASSWORD || '').trim(),
          };
        return cached.password;
      };

      server.middlewares.use((req, res, next) => {
        if (!fromTunnel(req)) return next();
        const secret = password();
        if (!secret) {
          res.statusCode = 403;
          res.setHeader('content-type', 'text/plain; charset=utf-8');
          return res.end('Sharing is off: SHARE_PASSWORD is not set in .env.local (pnpm share).');
        }

        const token = cookieFor(secret);
        let ok = sameSecret(readCookie(req), token);
        if (!ok) {
          const given = basicPassword(req);
          ok = given !== null && sameSecret(given, secret);
          if (ok)
            res.setHeader(
              'set-cookie',
              `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=43200`,
            );
        }
        if (!ok) {
          res.statusCode = 401;
          res.setHeader('www-authenticate', 'Basic realm="IoTIFY prototype", charset="UTF-8"');
          res.setHeader('content-type', 'text/plain; charset=utf-8');
          return res.end('Password needed. Any user name; ask the person who shared this link.');
        }

        // The page's own calls to the dev SQL endpoints: same site, so drop the tunnel Origin.
        const origin = req.headers.origin;
        if (origin && SAME_ORIGIN_PATHS.test(req.url || '')) {
          const proto = String(req.headers['x-forwarded-proto'] || 'https')
            .split(',')[0]
            .trim();
          const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
          if (origin === `${proto}://${host}`) delete req.headers.origin;
        }
        return next();
      });
    },
  };
}
