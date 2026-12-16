# Core change request 026: Support Centre Email Support

- **What** (migration `db/migrations/core/041_support_emails.sql`): new table `gps.support_emails`
  (`id` text primary key, `company_id` → `core.company`, `user_id` → `core.app_user` (the sender),
  `author_name`, `from_email`, `subject` (1–200 characters), `body` (1–5000 characters), `attachments`
  (jsonb list, default empty), `status` ('Sent' / 'Read'), `read_at`, `created_at`, `updated_at`; index on
  `company_id, user_id, created_at`). Same rights as `gps.ticket_reads`. No existing table, column or row
  changes.
- **Schema:** `gps` (decided by the developer, 15 Dec 2026, dev/heeba).
- **Why:** GPS Vehicle Tracking › Support Centre's Email support button showed a "Not configured" dialog.
  Heeba asked for a form to write the email from the page itself, like Live Chat. The prototype has no
  mail server, so the stored row is the sent email; the user sees their sent emails and whether support
  has read them.
- **Shared code:** `packages/data` types: `SupportEmailsRow`, its `TABLES` entry and `useSupportEmails`
  (added by hand). Needs the core owner's approval, like every `packages/*` change.
- **Affects:** only Support Centre (`screens/tickets/EmailSupport.tsx`). Without the table the window
  shows Neon's error.
- **Known limits:** no real email is sent (no mail server yet); the EIT Support Team's side (Admin
  Console) is not built, so status stays 'Sent' for now.
