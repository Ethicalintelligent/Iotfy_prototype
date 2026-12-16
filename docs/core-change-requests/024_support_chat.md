# Core change request 024: Support Centre Live Chat

- **What** (migration `db/migrations/core/039_support_chat.sql`): new table `gps.support_chat_messages`
  (`id` text primary key, `company_id` → `core.company`, `user_id` → `core.app_user` (the customer whose
  conversation it is), `author_id` → `core.app_user` (set null when the author is deleted), `author_name`,
  `from_support`, `body` (1–2000 characters), `read_at`, `created_at`, `updated_at`; index on
  `company_id, user_id, created_at`). Same rights as `gps.ticket_reads`. No existing table, column or row
  changes.
- **Schema:** `gps` (decided by the developer, 14 Dec 2026, dev/heeba).
- **Why:** GPS Vehicle Tracking › Support Centre's Live chat button showed a "Not configured" dialog.
  The Ticket Management brief (14 Dec 2026) asked for a real chat with no fake replies: a company user
  writes to the EIT Support Team in their own conversation; replies are rows with `from_support` true. Messages, timestamps and "Seen"
  are stored, so the history stays on every browser and device.
- **Shared code:** `packages/data` types: `SupportChatMessagesRow`, its `TABLES` entry and
  `useSupportChatMessages` (added by hand: `pnpm db:types` on a developer database also rewrites
  unrelated tables). Needs the core owner's approval, like every `packages/*` change.
- **Affects:** only Support Centre (`screens/tickets/LiveChat.tsx`). Without the table the chat window
  shows Neon's error.
- **Known limits:** new messages are re-read every 5 seconds while the window is open (no live socket);
  no notifications or e-mail; the EIT Support Team's side (Admin Console, where staff answer) is not
  built yet, so replies cannot be written in the app for now.
