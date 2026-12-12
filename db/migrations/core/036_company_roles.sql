-- 036: Roles available to each company, dev/aravind, 12 Dec 2026.
-- The developer asked that each customer company gets its own set of available roles, picked when
-- the company is created (Partner Portal › Customers › Onboard customer) and when it is edited
-- (Customers › <company> › Overview). User Management of that company then offers only these
-- roles. Schema chosen with the developer: core (a link between two core tables).
-- Core change request: docs/core-change-requests/021_company_roles.md
--
--   core.company_roles  one row per company and role it may use
--     company_id  → core.company   the customer company
--     role_id     → core.roles     a customer-level role (level Company or User); the Role Master
--                                  stays the only place roles are defined
--   The id is 'CR-<company id>-<role id>', so saving the same choice twice changes nothing.
--
-- Existing companies keep what they have today: every customer-level role is added for them, so
-- nothing changes until someone edits a company's list.
--
-- Run as iotify_dev on the developer's own branch, after 035. Safe to run again.

BEGIN;

CREATE TABLE IF NOT EXISTS core.company_roles (
    id         text   PRIMARY KEY,
    company_id bigint NOT NULL REFERENCES core.company (id) ON DELETE CASCADE,
    role_id    text   NOT NULL REFERENCES core.roles (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT company_roles_once UNIQUE (company_id, role_id)
);
CREATE INDEX IF NOT EXISTS company_roles_role_idx ON core.company_roles (role_id);

-- Same privileges as core.company has today, for every role.
DO $$
DECLARE
    r    record;
    priv text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' LOOP
        FOREACH priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
            IF has_table_privilege(r.rolname, 'core.company', priv) THEN
                EXECUTE format('GRANT %s ON core.company_roles TO %I', priv, r.rolname);
            END IF;
        END LOOP;
    END LOOP;
END $$;

-- Existing companies: every customer-level role, as today.
INSERT INTO core.company_roles (id, company_id, role_id)
SELECT 'CR-' || c.id || '-' || r.id, c.id, r.id
FROM core.company c
CROSS JOIN core.roles r
WHERE r.level IN ('Company', 'User')
ON CONFLICT DO NOTHING;

COMMIT;
