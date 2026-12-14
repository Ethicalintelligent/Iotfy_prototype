-- 039 (dev/heeba): Support Centre Live Chat (Heeba, 14 Dec 2026; schema gps as decided by the developer).
--   gps.support_chat_messages (new): one row per chat message. A conversation is one customer user's
--     chat with the support team inside their company (company_id + user_id). from_support marks the
--     support team's replies; read_at is when the other side opened the message (shown as "Seen").
-- Run as the database owner (iotify_core_admin) on a fresh copy of main. Safe to run again.
-- Reaches main through core change request 024 (docs/core-change-requests/024_support_chat.md).

BEGIN;

CREATE TABLE IF NOT EXISTS gps.support_chat_messages (
    id           text PRIMARY KEY,
    company_id   bigint NOT NULL
                 REFERENCES core.company(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
    user_id      bigint NOT NULL
                 REFERENCES core.app_user(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
    author_id    bigint
                 REFERENCES core.app_user(id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED,
    author_name  text NOT NULL,
    from_support boolean NOT NULL DEFAULT false,
    body         text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000),
    read_at      timestamptz,
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS support_chat_messages_conversation_idx
    ON gps.support_chat_messages (company_id, user_id, created_at);
COMMENT ON TABLE gps.support_chat_messages IS
    'Support Centre Live Chat: messages between a company user and the support team.';

-- The same rights as gps.ticket_reads for every role that has them (the apps' iotify_prototyper).
DO $$
DECLARE
    r    record;
    priv text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' LOOP
        FOREACH priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
            IF has_table_privilege(r.rolname, 'gps.ticket_reads', priv) THEN
                EXECUTE format('GRANT %s ON gps.support_chat_messages TO %I', priv, r.rolname);
            END IF;
        END LOOP;
    END LOOP;
END $$;

COMMIT;
