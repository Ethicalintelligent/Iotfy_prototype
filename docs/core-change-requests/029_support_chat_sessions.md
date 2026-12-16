# Core change request 029: Support Centre Live Chat sessions

- **What** (migration `db/migrations/core/044_support_chat_sessions.sql`): `gps.support_chat_messages`
  gets `session_id` (text, 1–80 characters, empty for earlier messages) and an index on
  `company_id, user_id, session_id`. No existing row changes.
- **Schema:** `gps` (the table's schema since 024).
- **Why:** Heeba (16 Dec 2026) asked that every opening of Live Chat starts a new session and that a
  History button lists all sessions, so each conversation stays on record and can be read again.
- **Shared code:** `packages/data` type `SupportChatMessagesRow` gets `session_id` (edited by hand).
  Needs the core owner's approval, like every `packages/*` change.
- **Affects:** only Support Centre › Live Chat (`screens/tickets/LiveChat.tsx`).
