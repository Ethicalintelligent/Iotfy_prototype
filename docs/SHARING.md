# Share the running prototype with a public link (ngrok)

Use this when someone who is not on your laptop (a client, QA, a colleague at home) needs to try the prototype **as it runs right now**. `pnpm share` gives each app a public `https://…ngrok-free.dev` link. Every change you make shows up for them too, because the link points at your running dev server.

## One-time setup (per laptop)
1. Install ngrok: `winget install ngrok.ngrok` on Windows, or `brew install ngrok` on Mac.
2. Create a free account at dashboard.ngrok.com, copy your authtoken and run once:
   `ngrok config add-authtoken <your token>`

## Share
| Command | Shares |
|---|---|
| `pnpm share` | Customer apps (default) |
| `pnpm share partner` | Partner portal |
| `pnpm share admin` | Admin console |
| `pnpm share customer partner` | Several apps at once |
| `pnpm share all` | All three apps |

The command:
- uses the dev server that is already running (`pnpm dev`), or starts it if it isn't;
- prints the public link(s) and the **password**;
- keeps the links open until you press **Ctrl+C** in that window (or close it).

Send the link and the password to the tester. The browser asks for a user name (anything works) and the password once. Visitors on the free ngrok plan may first see an ngrok notice page: they click **Visit Site**.

## Password and safety
- The dev server runs database SQL for the page, so **every shared link is password-protected**. The password is `SHARE_PASSWORD` in `.env.local`. `pnpm share` creates it on first use. To change it, edit that line; the new password works within a few seconds and needs no restart. Old visitors must then enter the new one.
- Your own browser on `http://localhost:…` never needs the password.
- Visitors use **your** Neon database (`DATABASE_URL`), exactly like you do on localhost. What they save is saved there. Share only demo data (CORE_RULES).
- Never post the link and the password together in a public place. Close the links (Ctrl+C) when the session is over.

## Limits
- The links only work while your laptop is on and the command is running.
- On the free ngrok plan the address changes each time you run `pnpm share`, and only one ngrok can run per account at a time.
- Links that jump to another app (for example support sessions from the Admin console into the customer apps) still point at `localhost`, so they only work on your own laptop. Share both apps and open the second link directly.
- For a stable link that doesn't depend on your laptop, use staging instead (`docs/STAGING.md`).

## How it works (for developers)
- `tools/share/share.js`: the `pnpm share` command. It starts one ngrok agent with one endpoint per app.
- `tools/vite/share.js`: the password gate, added to every app's dev server in `tools/vite/app-config.js`. Requests from a tunnel need the password, and a cookie keeps the visitor signed in for 12 hours. After the password check, the page's own calls to `/__sql` are treated as same-site. Calls from any other website are still refused. `allowedHosts` lets Vite answer ngrok's domains.
