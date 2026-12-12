// Partner Portal › Customers: "Roles available to this company" (developer's request, 12 Dec 2026,
// core change request 021). Not in the MVTS design: added on purpose (see CLAUDE.md).
// The roles come from the Role Master (core.roles, customer levels only), never from a list here.
// Saved in core.company_roles for a design company with a real company (realIdOf), and
// on the design company itself (c.roles, browser demo data), so the wizard and Overview agree.
// Company User Management (GPS Vehicle Tracking › Manage › User, Users, Team) then offers only these.
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { useMemo, useState } from 'react';
import { useAppUser, useCompanyRoles, useRoles, useSaveBatch, type RolesRow } from '@iotify/data';
import {
  activeUsersByRole,
  checkCompanyRoles,
  companyRoleIds,
  companyRoleRows,
  customerRoles,
  isMandatoryRole,
} from '@iotify/core';
import { audit, realIdOf, update, type Company } from './data/store';
import { Ic } from './ui';

/** The searchable role picker (the same look as the design's alert and report picker). */
export function RolePicker(p: {
  roles: RolesRow[];
  sel: string[];
  setSel?: (ids: string[]) => void;
  /** Active users per role id: shown on the card ("2 active users"). */
  inUse?: Record<string, number>;
}) {
  const { roles, sel } = p;
  const [q, setQ] = useState('');
  const ro = !p.setSel;
  const ql = q.trim().toLowerCase();
  const visible = (r: RolesRow) =>
    !ql || `${r.name ?? ''} ${r.permissions ?? ''}`.toLowerCase().includes(ql);
  const shown = roles.filter(visible);
  const n = roles.filter((r) => isMandatoryRole(r) || sel.includes(r.id)).length;
  const setMany = (ids: string[], on: boolean) => {
    const next = sel.filter((x) => on || !ids.includes(x));
    if (on) ids.forEach((id) => !next.includes(id) && next.push(id));
    p.setSel?.(next);
  };
  if (!roles.length) return <div className="note">No customer roles in the Role Master yet.</div>;
  return (
    <div className="cdsel">
      <div className="cdselh">
        <input
          className="cmin"
          placeholder="Search roles by name or permission"
          aria-label="Search roles"
          style={{ flex: 1, minWidth: 200 }}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <span className="cdselcnt">
          <b>{n}</b> of {roles.length} selected
        </span>
        {ro ? null : (
          <>
            <button
              type="button"
              className="btn2"
              onClick={() =>
                setMany(
                  shown.map((r) => r.id),
                  true,
                )
              }
            >
              Select all
            </button>
            <button
              type="button"
              className="btn2"
              onClick={() =>
                setMany(
                  shown.filter((r) => !isMandatoryRole(r)).map((r) => r.id),
                  false,
                )
              }
            >
              Deselect all
            </button>
          </>
        )}
      </div>
      <div className="cdcat open">
        <div className="cdcatb">
          {roles.map((r) => {
            const must = isMandatoryRole(r);
            const on = must || sel.includes(r.id);
            const users = p.inUse?.[r.id] ?? 0;
            return (
              <label className={'cdcard' + (on ? ' on' : '')} key={r.id} hidden={!visible(r)}>
                <input
                  type="checkbox"
                  className="cdcardck"
                  checked={on}
                  disabled={ro || must}
                  onChange={(e) => setMany([r.id], e.target.checked)}
                />
                <span className="cdtick">
                  <Ic n="check" s={12} />
                </span>
                <span className="cdrtile">
                  <Ic n="users" s={14} />
                </span>
                <span className="cdcardb">
                  <b>{r.name ?? r.id}</b>
                  <small>
                    {r.permissions ||
                      (r.level === 'Company' ? 'Company administration' : 'Company user')}
                  </small>
                  <span className="cdcardm">
                    {must ? <span className="pill neu">Always included</span> : null}
                    {users ? (
                      <span className="cdsolc">
                        {users} active user{users === 1 ? '' : 's'}
                      </span>
                    ) : null}
                  </span>
                </span>
              </label>
            );
          })}
          {!shown.length ? <div className="hint">No role matches “{q}”.</div> : null}
        </div>
      </div>
    </div>
  );
}

/**
 * The customer roles, and a design company's current selection: the real company's rows when it is
 * paired, otherwise its own demo list, otherwise every customer role (as before).
 */
export function useCompanyRoleState(co: Company | undefined) {
  const real = realIdOf(co);
  const roles = useRoles();
  const links = useCompanyRoles(real != null ? { company_id: real } : undefined, {
    enabled: real != null,
  });
  const users = useAppUser(real != null ? { company_id: real } : undefined, {
    enabled: real != null,
  });
  const all = useMemo(() => customerRoles(roles.data ?? []), [roles.data]);
  const current = useMemo(() => {
    if (real != null) return companyRoleIds(roles.data ?? [], links.data ?? [], real);
    if (co && Array.isArray(co.roles)) return co.roles as string[];
    return all.map((r) => r.id);
  }, [real, roles.data, links.data, co, all]);
  const inUse = useMemo(
    () => (real != null ? activeUsersByRole(users.data ?? [], real) : {}),
    [real, users.data],
  );
  return {
    roles: all,
    current,
    inUse,
    real,
    loading: roles.isLoading || links.isLoading,
    error: roles.error ?? null,
  };
}

/** Saves a selection: checks it, writes core.company_roles (paired company) and the demo company. */
export function useSaveCompanyRoles() {
  const save = useSaveBatch();
  const roles = useRoles();
  return async (
    co: Company,
    selected: string[],
    inUse: Record<string, number>,
    current: string[],
  ): Promise<string | null> => {
    const all = roles.data ?? [];
    const chk = checkCompanyRoles(all, selected, inUse);
    if (chk.blocked.length)
      return (
        'Can’t remove ' +
        chk.blocked
          .map((b) => `${b.role.name} (${b.users} active user${b.users === 1 ? '' : 's'})`)
          .join(', ') +
        '. Give those users another role or deactivate them first.'
      );
    const real = realIdOf(co);
    if (real != null) {
      const keep = new Set(chk.roleIds);
      try {
        await save.mutateAsync({
          upserts: [{ table: 'company_roles', rows: companyRoleRows(real, chk.roleIds) }],
          deletes: [
            {
              table: 'company_roles',
              keys: customerRoles(all)
                .filter((r) => !keep.has(r.id))
                .map((r) => ({ id: `CR-${real}-${r.id}` })),
            },
          ],
        });
      } catch (e) {
        return e instanceof Error ? e.message : String(e);
      }
    }
    const name = (ids: string[]) =>
      ids.map((id) => all.find((r) => r.id === id)?.name ?? id).join(', ');
    update((st) => {
      const c = st.CM.cos.find((x: Company) => x.id === co.id);
      if (!c) return;
      c.roles = chk.roleIds;
      audit(st, c.n, 'Customer', 'Available roles changed', name(current), name(chk.roleIds));
    });
    return null;
  };
}

/** Customers › <company> › Overview: the company's roles, read-only until Edit (Save / Cancel / Reset). */
export function CompanyRolesSection(p: { co: Company; toast: (m: string) => void }) {
  const st = useCompanyRoleState(p.co);
  const saveRoles = useSaveCompanyRoles();
  const [sel, setSel] = useState<string[] | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const ed = sel != null;
  const ro = ['Suspended', 'Deactivated'].includes(p.co.status);
  const onSave = async () => {
    setBusy(true);
    const e = await saveRoles(p.co, sel!, st.inUse, st.current);
    setBusy(false);
    if (e) return setErr(e);
    setErr('');
    setSel(null);
    p.toast('Available roles saved');
  };
  return (
    <div className="sec">
      <h4>
        <Ic n="users" s={16} />
        Roles available to this company
        <span className="sp" />
        {ed ? (
          <>
            <button type="button" className="btn2" onClick={() => (setSel(null), setErr(''))}>
              Cancel
            </button>
            <button type="button" className="btn2" onClick={() => setSel(st.current.slice())}>
              Reset
            </button>
            <button type="button" className="cta" disabled={busy} onClick={() => void onSave()}>
              {busy ? 'Saving…' : 'Save roles'}
            </button>
          </>
        ) : ro ? null : (
          <button type="button" className="btn2" onClick={() => setSel(st.current.slice())}>
            <Ic n="edit" s={13} />
            Edit roles
          </button>
        )}
      </h4>
      <div className="hint">
        Only these roles can be given to this company’s users. Roles come from the Role Master.
        {st.real == null ? ' (Demo company: saved in this browser only.)' : ''}
      </div>
      {st.error ? (
        <div className="err">{String((st.error as any).message ?? st.error)}</div>
      ) : st.loading ? (
        <div className="hint">Loading roles…</div>
      ) : (
        <RolePicker
          roles={st.roles}
          sel={sel ?? st.current}
          setSel={ed ? setSel : undefined}
          inUse={st.inUse}
        />
      )}
      {err ? <div className="err">{err}</div> : null}
    </div>
  );
}
