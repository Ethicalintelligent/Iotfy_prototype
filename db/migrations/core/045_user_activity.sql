-- 045: User activity log, dev/irfan, 15 Dec 2026.
-- Bug sheet (Report #3): actions in GPS Vehicle Tracking › Manage (add, edit, delete in every
-- module) and My Profile edits were not recorded, so the User Activity Report showed only demo
-- rows. Schema chosen by the developer: core.
-- Core change request: docs/core-change-requests/030_user_activity.md
--
--   core.user_activity  one row per thing a user did (one row per changed field on an edit)
--     company_id  → core.company   the company the change belongs to (null: a person without a
--                                  company, e.g. EIT staff editing their own profile)
--     module      'Manage' | 'Profile' (the report's Module filter)
--     section     the Manage module (Vehicle, Device, Operator, SIM card, User, Alert configuration,
--                 Geo configuration, Geo association) or the profile part
--     action      RECORD_ADDED | RECORD_EDITED | RECORD_DELETED | RECORDS_IMPORTED |
--                 PROFILE_CHANGED | PASSWORD_CHANGED
--     record_table / record_id / record_name   what was changed (the name is copied in, so the log
--                 still reads well after the record is deleted)
--     field, old_value, new_value               the changed field and its values
--     user_id     → core.app_user  who did it (name copied in user_name)
--     ip_address, device            the browser and device; IP stays empty until a backend adds it
-- Written in the same transaction as the change itself, so a failed save logs nothing.
--
-- Run as iotify_dev on the developer's own branch, after 044. Safe to run again.

BEGIN;

CREATE TABLE IF NOT EXISTS core.user_activity (
    id           text PRIMARY KEY,
    company_id   bigint REFERENCES core.company (id) ON DELETE CASCADE,
    module       text   NOT NULL,
    section      text,
    action       text   NOT NULL,
    record_table text,
    record_id    text,
    record_name  text,
    field        text,
    old_value    text,
    new_value    text,
    user_id      bigint REFERENCES core.app_user (id) ON DELETE SET NULL,
    user_name    text,
    ip_address   text,
    device       text,
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS user_activity_company_idx ON core.user_activity (company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS user_activity_user_idx ON core.user_activity (user_id);

-- Same privileges as core.company has today, for every role.
DO $$
DECLARE
    r    record;
    priv text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' LOOP
        FOREACH priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
            IF has_table_privilege(r.rolname, 'core.company', priv) THEN
                EXECUTE format('GRANT %s ON core.user_activity TO %I', priv, r.rolname);
            END IF;
        END LOOP;
    END LOOP;
END $$;

COMMIT;
