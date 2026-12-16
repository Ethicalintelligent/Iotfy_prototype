-- 044 (dev/heeba): Support Centre Live Chat sessions (Heeba, 16 Dec 2026).
--   Every opening of Live Chat is a new session; its messages carry the session's id, so the chat's
--   History can list every session and show each one again. Messages from before this column have no
--   session (shown together as "Earlier messages").
-- Run as the database owner (iotify_core_admin) on a fresh copy of main. Safe to run again.
-- Reaches main through core change request 029 (docs/core-change-requests/029_support_chat_sessions.md).

BEGIN;

ALTER TABLE gps.support_chat_messages ADD COLUMN IF NOT EXISTS session_id text;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'support_chat_messages_session_check') THEN
        ALTER TABLE gps.support_chat_messages ADD CONSTRAINT support_chat_messages_session_check
            CHECK (session_id IS NULL OR char_length(session_id) BETWEEN 1 AND 80);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS support_chat_messages_session_idx
    ON gps.support_chat_messages (company_id, user_id, session_id);

COMMIT;
