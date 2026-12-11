# Developer branches and databases

Every developer gets **one branch** and **one database**, used by the developer and their Claude Code alike. Nobody's work touches anyone else's. There is no shared development branch, and nobody works on `main` directly.

## What each developer gets

Example for **Nadim**:

| What | Name | Created from | Who uses it |
|---|---|---|---|
| Branch | `dev/nadim` | latest `main` | Nadim and Nadim's Claude Code |
| Database | `iotfy_nadim` (a Neon branch), with only the `neondb` database | Neon `main`: the core schema, roles and demo data | Nadim and Nadim's Claude Code |

To see who is set up, look at the branches named `dev/…` on GitHub.

## How work moves

```
dev/nadim ──pull request──▶ main
 (Nadim and Claude Code work here)   (reviewed, then merged)
```

- Claude Code makes the change and shows it in the live preview, but does **not** commit on its own. Nadim checks it, asks for corrections, and says "Commit this" when happy. Claude then tests once and commits to `dev/nadim` only.
- Nobody pushes to `main` directly. Nadim opens a pull request, and it's reviewed.
- To get everyone else's latest work: merge `main` into `dev/nadim`.

## Rules (for people and for Claude Code)

1. Commit and push **only** to your own branch, `dev/<you>`.
2. Never commit or push to another developer's branch or to `main`. Only the admin works directly on `main` (no branch, no pull request).
3. Use only your own database (`iotfy_<you>`). Never connect to another developer's database or to Neon `main` (see `docs/CORE_RULES.md`).
4. **Full rights on your own database.** Your login `iotify_dev` has every permission on `iotfy_<you>` only: change data, create schemas and tables anywhere, and even alter `core` tables. These rights exist on your Neon branch alone, never on `main` or anyone else's database. Claude Code starts SQL on your database with `SET ROLE iotify_dev;` and makes the change when you ask, with no core change request needed. Every change is a numbered file in `db/migrations/core/` (or `telemetry/`), and there are no prototype schemas. `core` changes made only on your database do not reach `main` when your pull request is merged, so write a core change request (`docs/core-change-requests/`) with your pull request, or screens that rely on them break for everyone else.

**This is enforced, not just written down.** Every copy of the project checks each commit and push (`tools/git-hooks`). A wrong branch is refused with a plain message, for example: *Push to "dev/irfan" refused. You are assigned to "dev/nadim" and may push only there.*

## On the developer's computer

One project folder, `iotify-prototype`, on `dev/<you>`. The developer and Claude Code both work in it, and it uses the developer's own database.

### Everyday phrases

| You want to… | Tell Claude Code |
|---|---|
| Get set up the first time | "Start my session, I'm Nadim", then paste the `DATABASE_URL` line the admin sent you **privately** into `.env.local` (never into the chat) |
| Save a step | "Commit this" |
| Share finished work | "Send my work to main" (pull request `dev/…` → `main`) |
| Get others' latest work | "Update from main" |

---

## Instructions for Claude Code

### Setting up a developer (admin, on the admin's computer)

When the admin says "set up developer <Name>":

1. `pnpm dev:setup <Name> --check`. If it reports the branch as already existing, **stop**, show the warning and change nothing.
2. Neon project `iotify-prototypes` (`empty-sea-69531006`): list the branches. If `iotfy_<name>` already exists, **skip steps 3 to 6**: don't create, change, reset or delete anything in it, say "database already there, kept as is", and go on to step 7.
3. Create the Neon branch `iotfy_<name>` from parent `main`, with a compute endpoint.
4. **Only `neondb` stays.** A new Neon branch copies every database of `main` (for example `GPS`). List the databases of the new `iotfy_<name>` and delete every one except `neondb`, only on that new branch, never on `main` or any other branch.
5. **Own password.** A new Neon branch also copies the roles and their passwords from `main`, so `iotify_dev` would have the same password everywhere. Reset the `iotify_dev` password **on the new `iotfy_<name>` only**, never on `main` or another developer's branch. Test that the new address logs in and can read `core` (for example, count `core.companies`).
   **Full rights on the new branch.** On `iotfy_<name>` only (never on `main` or another branch), as the database owner, run in one transaction: `GRANT iotify_core_admin TO iotify_dev; GRANT CREATE, TEMPORARY ON DATABASE neondb TO iotify_dev; GRANT USAGE, CREATE ON SCHEMA public TO iotify_dev; ALTER ROLE iotify_dev CREATEDB;`. Then check on `main` that `iotify_dev` is still only a member of `iotify_prototyper`.
   **Owner label (Neon Database app).** On `iotfy_<name>` only, as the database owner: run `db/migrations/devtools/001_branch_owner.sql`, then `INSERT INTO devtools.branch_owner (owner) VALUES ('<name>') ON CONFLICT (one_row) DO NOTHING;`. The **Neon Database** app (`apps/neon-database`, port 5176) opens a developer's database only when this label equals the name in their branch `dev/<name>`; without it the app stays locked. Never put a label on `main`.
6. **Hand the address over privately.** Write the line `DATABASE_URL=<address>` (pooled host of `iotfy_<name>`, role `iotify_dev`, database `neondb`) into a file in Claude's scratchpad directory, outside the project, and give the admin the file's full path. Tell the admin to send that line to the developer only, privately, and then delete the file. **Never** show the address or password in the chat, and never put it in Git, a document or a shared channel. If an address is ever shown or shared by mistake, reset the password on that branch again.
7. `pnpm dev:setup <Name>`: creates `dev/<name>` from the latest `main` on GitHub.
8. Give the admin a short hand-over message to send to the developer: the branch name, the database name, the rules above, and "open the project and tell Claude: Start my session, I'm <Name>, then paste the `DATABASE_URL` line you received into `.env.local`". **Never include a connection string in this message.**

Neon allows about 10 branches on the current plan. If creating one fails for that reason, say so plainly.

Developers set up before this change may also have a `neno/<name>` branch and an `iotify-prototype-neno` folder. They are no longer used.

### Start of every session (developer's computer)

1. Read `git config iotify.branch`.
   - **Empty, first time:** ask the developer's name if it isn't given, then run `pnpm dev:join <Name>`. Then the database address:
     - **The developer received a `DATABASE_URL` line from the admin** (the usual case): create `.env.local` from `.env.example` if it's missing, and ask the developer to paste the line into it themselves and save. Tell them **not** to paste it into the chat. Then restart the dev server and check that a screen loads data.
     - **The developer has a Neon account with access to the project:** get the connection string for Neon branch `iotfy_<name>` (role `iotify_dev`, database `neondb`) through the Neon connection and write it as `DATABASE_URL` into `.env.local`. Never print it or show it on screen.
     - **Neither:** the Neon connection asks to sign in and they have no account. Don't work around it. Tell them to ask the admin for their `DATABASE_URL` line.
   - **`dev/<name>`:** this is the developer's folder. Work here.
2. Check that `git branch --show-current` equals `iotify.branch`. If it doesn't, switch back before doing anything.
3. Commit and push only to that branch. Never use `--no-verify` or otherwise get around the branch check. If a request needs another branch, stop and explain.
4. **Is the database up to date with the code?** Run `pnpm db:status` (the dev server also warns at start-up, and `/__health` answers `{ db: "ok" | "migrations_pending" }`). If migrations are pending, tell the developer in one line and run `pnpm db:migrate` on their own branch (see `db/MIGRATIONS.md`). Files that touch schema `gps` or tables owned by `neondb_owner` need `MIGRATION_DATABASE_URL` (the owner's address of the same branch) in `.env.local`; never print it.
