-- 041 (dev/heeba): Support Centre Email Support (Heeba, 15 Dec 2026; schema gps as decided by the developer).
--   gps.support_emails (new): one row per email a company user sends to the EIT Support Team from the
--     Support Centre. The prototype has no mail server: the row IS the sent email (status 'Sent');
--     EIT staff read them on their side later (status 'Read', read_at). Attachments are kept in the row
--     (jsonb list of {name, size, type, data}; at most 3 files of 1 MB each, checked by the screen).
-- Run as the database owner (iotify_core_admin) on a fresh copy of main. Safe to run again.
-- Reaches main through core change request 026 (docs/core-change-requests/026_support_emails.md).

BEGIN;

CREATE TABLE IF NOT EXISTS gps.support_emails (
    id           text PRIMARY KEY,
    company_id   bigint NOT NULL
                 REFERENCES core.company(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
    user_id      bigint NOT NULL
                 REFERENCES core.app_user(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
    author_name  text NOT NULL,
    from_email   text,
    subject      text NOT NULL CHECK (char_length(btrim(subject)) BETWEEN 1 AND 200),
    body         text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 5000),
    attachments  jsonb NOT NULL DEFAULT '[]'::jsonb,
    status       text NOT NULL DEFAULT 'Sent' CHECK (status IN ('Sent', 'Read')),
    read_at      timestamptz,
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS support_emails_user_idx
    ON gps.support_emails (company_id, user_id, created_at);
COMMENT ON TABLE gps.support_emails IS
    'Support Centre Email Support: emails a company user sent to the support team.';

-- The same rights as gps.ticket_reads for every role that has them (the apps' iotify_prototyper).
DO $$
DECLARE
    r    record;
    priv text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' LOOP
        FOREACH priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
            IF has_table_privilege(r.rolname, 'gps.ticket_reads', priv) THEN
                EXECUTE format('GRANT %s ON gps.support_emails TO %I', priv, r.rolname);
            END IF;
        END LOOP;
    END LOOP;
END $$;

COMMIT;
