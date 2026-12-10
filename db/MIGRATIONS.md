# Migrations: create, run, check

Every database change is a numbered, re-runnable SQL file (`docs/CORE_RULES.md` rule 7):
`db/migrations/core/NNN_<what>.sql` (schemas `core` and `gps`) or `db/migrations/telemetry/`.

## Check: `pnpm db:status`
Lists, for the app's database (`DATABASE_URL`), which files have run and which are missing. It
exits with 1 when something is missing. There is no tracking table: each file is recognised by what
it leaves behind (its `CREATE TABLE IF NOT EXISTS` tables and `ADD COLUMN IF NOT EXISTS` columns). A
file that only changes data or a rule adds a line such as

```sql
-- applied-when: EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'my_check')
```

Core files up to 011 (the three-schema change of 26 Nov 2026) are part of every branch and are not
checked. The dev server runs the same check when it starts (a warning in the terminal) and answers
`GET /__health` with `{ "db": "ok" | "migrations_pending" | "not_connected" | "unreachable", "pending": [...] }`.

## Run: `pnpm db:migrate`
Runs the missing files in number order, each in its own transaction, then checks again.
`pnpm db:migrate --dry-run` shows the plan only.

- **Connection:** `MIGRATION_DATABASE_URL` in `.env.local` if set, otherwise `DATABASE_URL`.
  Neon's direct host (without `-pooler`) is always used. The address must be the **same Neon
  endpoint** as `DATABASE_URL`; anything else is refused, so it never runs on `main`, staging or
  another developer's branch.
- **Who:** files that create tables in schema `gps`, or change tables owned by `neondb_owner`
  (`core.device`, `core.sim_card`), need the database owner. Put the owner's (`neondb_owner`)
  connection string of **your own branch** in `.env.local` as `MIGRATION_DATABASE_URL`
  (Neon console → your branch → Connect → role `neondb_owner`). Never paste it into the chat.
- Connection strings are never printed: only `user:****@host/database`.

## `main` and staging
Not run from here. A change reaches `main` through a core change request
(`docs/core-change-requests/`); the admin runs the file there as the owner, then on staging.
Checklist for the admin:
1. `pnpm db:migrate --dry-run` with that branch's owner address, to see the plan.
2. Run it, then `pnpm db:status` shows "Up to date".
3. `pnpm db:types` if columns changed, and commit the types.

## Create a new migration
1. Ask which schema a new table goes in (`docs/TABLE_CREATION.md`).
2. Next free number, `BEGIN; … COMMIT;`, `IF NOT EXISTS` everywhere, schema names written out.
3. Run `pnpm db:migrate` on your branch, then `pnpm db:status`.
