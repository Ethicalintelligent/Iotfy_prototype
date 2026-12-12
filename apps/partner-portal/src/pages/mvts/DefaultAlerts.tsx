// Partner Portal › Setup › Default alerts (developer's request, 12 Dec 2026; not in the MVTS design,
// added on purpose, see CLAUDE.md): the alerts created automatically for EVERY new vehicle of EVERY
// company, one list for the whole platform (gps.alert_rule_templates, product N004). Only the
// platform-staff partner (PARTNER === '') can change it; other partners see it read-only.
// Alert types and their fields come from GPS Vehicle Tracking's Alert Configuration (no second list).
// Only vehicles created after a change get it; existing vehicles and their alerts are untouched.
// Changes are recorded in telemetry.product_activity and shown as the change history.
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { useEffect, useMemo, useState } from 'react';
import {
  useAlertRuleTemplates,
  useProductActivity,
  useSaveBatch,
  type AlertRuleTemplatesRow,
} from '@iotify/data';
import {
  defaultAlertChanges,
  defaultAlertTemplateRow,
  templateParams,
  type DefaultAlertSeverity,
} from '@iotify/core';
import { useAuth } from '@iotify/auth';
import {
  DEFAULT_ALERT_PRODUCT,
  loadDefaultAlertTypes,
  type DefaultAlertType,
} from '@iotify-products/gps-vehicle-tracking';
import { PARTNER, audit, update } from './data/store';
import { Ic, fmtT } from './ui';

const SEVS: DefaultAlertSeverity[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const SEV_TXT: Record<string, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  CRITICAL: 'Critical',
};
const SEV_PILL: Record<string, string> = {
  LOW: 'neu',
  MEDIUM: 'warn',
  HIGH: 'bad',
  CRITICAL: 'bad',
};
const REF = 'gps.alert_rule_templates';

interface Draft {
  on: boolean;
  severity: string;
  fields: Record<string, string>;
}

/** The saved setting of each alert type, or its Alert Configuration starting values. */
function savedDrafts(
  types: DefaultAlertType[],
  rows: AlertRuleTemplatesRow[],
): Record<string, Draft> {
  const out: Record<string, Draft> = {};
  for (const t of types) {
    const row = rows.find((r) => r.event_type === t.code);
    const p = row ? templateParams(row) : { fields: {} as Record<string, string> };
    out[t.code] = {
      on: row?.enabled_default === true,
      severity: p.severity ?? t.severity,
      fields: Object.fromEntries(t.fields.map((f) => [f.key, p.fields[f.key] ?? f.def])),
    };
  }
  return out;
}

const numeric = (kind: string) => kind === 'num' || kind === 'dur';

export function DefaultAlerts({ toast }: { toast: (m: string) => void }) {
  const canEdit = PARTNER === '';
  // Alert Configuration's alert types, loaded on demand (it is a large module)
  const [types, setTypes] = useState<DefaultAlertType[]>([]);
  const [typesErr, setTypesErr] = useState('');
  useEffect(() => {
    let live = true;
    loadDefaultAlertTypes().then(
      (t) => live && setTypes(t),
      (e) => live && setTypesErr(e instanceof Error ? e.message : String(e)),
    );
    return () => {
      live = false;
    };
  }, []);
  const rows = useAlertRuleTemplates({ product_id: DEFAULT_ALERT_PRODUCT });
  const history = useProductActivity({ product_id: DEFAULT_ALERT_PRODUCT, ref_table: REF });
  const save = useSaveBatch();
  const auth = useAuth();
  const saved = useMemo(() => savedDrafts(types, rows.data ?? []), [types, rows.data]);
  const [draft, setDraft] = useState<Record<string, Draft> | null>(null);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [err, setErr] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const ed = draft != null;
  const cur = draft ?? saved;

  const ql = q.trim().toLowerCase();
  const visible = (t: DefaultAlertType) =>
    !ql || `${t.name} ${t.desc} ${t.category}`.toLowerCase().includes(ql);
  const cats = [...new Set(types.map((t) => t.category))];
  const n = types.filter((t) => cur[t.code]?.on).length;
  const setOne = (code: string, patch: Partial<Draft>) =>
    setDraft((d) => ({ ...(d ?? saved), [code]: { ...(d ?? saved)[code]!, ...patch } }));
  const setMany = (codes: string[], on: boolean) =>
    setDraft((d) => {
      const next = { ...(d ?? saved) };
      codes.forEach((c) => (next[c] = { ...next[c]!, on }));
      return next;
    });

  /** Checks the switched-on alerts: number fields need a number of 0 or more. */
  const problems = () =>
    types.flatMap((t) => {
      const d = cur[t.code]!;
      if (!d.on) return [];
      return t.fields
        .filter((f) => numeric(f.kind))
        .filter((f) => !/^\d+(\.\d+)?$/.test((d.fields[f.key] ?? '').trim()))
        .map((f) => `${t.name}: enter ${f.label.toLowerCase()} (a number of 0 or more)`);
    });

  const doSave = async () => {
    setBusy(true);
    setErr('');
    const before = rows.data ?? [];
    const after = types
      .filter((t) => {
        const a = draft![t.code]!;
        const b = saved[t.code]!;
        const stored = before.some((r) => r.event_type === t.code);
        return stored || a.on || JSON.stringify(a) !== JSON.stringify(b);
      })
      .map((t) => {
        const d = draft![t.code]!;
        return defaultAlertTemplateRow(DEFAULT_ALERT_PRODUCT, t.code, t.name, d.on, {
          fields: d.fields,
          severity: d.severity as DefaultAlertSeverity,
        });
      });
    const changes = defaultAlertChanges(before, after).map((c) => {
      const f = types.find((t) => t.code === c.code)?.fields.find((x) => x.key === c.field);
      return { ...c, field: f ? f.label : c.field };
    });
    if (!changes.length) {
      setBusy(false);
      setConfirm(false);
      setDraft(null);
      return toast('No changes to save');
    }
    const now = new Date().toISOString();
    const who = auth.user;
    try {
      await save.mutateAsync({
        upserts: [
          { table: 'alert_rule_templates', rows: after.map((r) => ({ ...r, updated_at: now })) },
          {
            table: 'product_activity',
            rows: changes.map((c) => ({
              id: `PA-${crypto.randomUUID()}`,
              product_id: DEFAULT_ALERT_PRODUCT,
              action: 'Default alert changed',
              field: `${c.name} · ${c.field}`,
              old_value: c.old,
              new_value: c.new,
              ref_table: REF,
              ref_id: `ART-${DEFAULT_ALERT_PRODUCT}-${c.code}`,
              user_id: typeof who?.id === 'number' ? who.id : null,
              user_name: who?.name ?? null,
            })),
          },
        ],
      });
    } catch (e) {
      setBusy(false);
      setConfirm(false);
      return setErr(e instanceof Error ? e.message : String(e));
    }
    update((st) =>
      audit(
        st,
        '',
        'Setup',
        'Default alerts changed',
        '',
        changes.map((c) => `${c.name} · ${c.field}: ${c.new}`).join('; '),
      ),
    );
    setBusy(false);
    setConfirm(false);
    setDraft(null);
    toast('Default alerts saved. They apply to vehicles created from now on.');
  };

  const onSave = () => {
    const p = problems();
    if (p.length) return setErr(p.join(' · '));
    setErr('');
    setConfirm(true);
  };

  if (rows.error)
    return <div className="err">{String((rows.error as any).message ?? rows.error)}</div>;
  if (typesErr) return <div className="err">{typesErr}</div>;
  if (rows.isLoading || !types.length) return <div className="hint">Loading default alerts…</div>;

  return (
    <div className="sgrid">
      <div className="sec">
        <h4>
          <Ic n="bell" s={16} />
          Default alerts for every new vehicle
          <span className="sp" />
          {!canEdit ? null : ed ? (
            <>
              <button
                type="button"
                className="btn2"
                disabled={busy}
                onClick={() => (setDraft(null), setErr(''), setConfirm(false))}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn2"
                disabled={busy}
                onClick={() => (setDraft({ ...saved }), setErr(''), setConfirm(false))}
              >
                Reset
              </button>
              <button type="button" className="cta" disabled={busy} onClick={onSave}>
                Save default alerts
              </button>
            </>
          ) : (
            <button type="button" className="btn2" onClick={() => setDraft({ ...saved })}>
              <Ic n="edit" s={13} />
              Edit
            </button>
          )}
        </h4>
        <div className="hint">
          One list for the whole platform: these alerts are created automatically for every new
          vehicle of every company, under every partner, with the values below. A company only gets
          the alerts its plan includes; fuel alerts only for vehicles with a fuel sensor. Existing
          vehicles and their alerts are not changed.
        </div>
        {!canEdit ? (
          <div className="note">
            Set by the platform and inherited by your customers. Only the platform can change it.
          </div>
        ) : null}
        {confirm ? (
          <div className="note warn">
            Save the default alerts? Vehicles created from now on get them; existing vehicles keep
            their alerts. <span className="sp" />
            <button
              type="button"
              className="btn2"
              disabled={busy}
              onClick={() => setConfirm(false)}
            >
              Keep editing
            </button>
            <button type="button" className="cta" disabled={busy} onClick={() => void doSave()}>
              {busy ? 'Saving…' : 'Confirm'}
            </button>
          </div>
        ) : null}
        {err ? <div className="err">{err}</div> : null}
        <div className="cdsel">
          <div className="cdselh">
            <input
              className="cmin"
              placeholder="Search alerts by name, description or group"
              aria-label="Search alerts"
              style={{ flex: 1, minWidth: 200 }}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <span className="cdselcnt">
              <b>{n}</b> of {types.length} selected
            </span>
            {ed ? (
              <>
                <button
                  type="button"
                  className="btn2"
                  onClick={() =>
                    setMany(
                      types.filter(visible).map((t) => t.code),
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
                      types.filter(visible).map((t) => t.code),
                      false,
                    )
                  }
                >
                  Deselect all
                </button>
              </>
            ) : null}
          </div>
          {cats.map((c, ci) => {
            const list = types.filter((t) => t.category === c);
            const shown = list.filter(visible);
            const isOpen = (ql && shown.length > 0) || (open[c] != null ? open[c] : ci === 0);
            return (
              <div className={'cdcat' + (isOpen ? ' open' : '')} key={c} hidden={!shown.length}>
                <div className="cdcath">
                  <button
                    type="button"
                    className="cdcattog"
                    aria-expanded={!!isOpen}
                    onClick={() => setOpen({ ...open, [c]: !isOpen })}
                  >
                    <Ic n="chev" s={13} />
                    <b>{c}</b>
                    <span className="cdcatn">
                      {list.filter((t) => cur[t.code]?.on).length} of {list.length}
                    </span>
                  </button>
                </div>
                <div className="cdcatb">
                  {list.map((t) => {
                    const d = cur[t.code]!;
                    return (
                      <div key={t.code} hidden={!visible(t)}>
                        <label className={'cdcard' + (d.on ? ' on' : '')}>
                          <input
                            type="checkbox"
                            className="cdcardck"
                            checked={d.on}
                            disabled={!ed}
                            aria-label={`Create ${t.name} automatically`}
                            onChange={(e) => setOne(t.code, { on: e.target.checked })}
                          />
                          <span className="cdtick">
                            <Ic n="check" s={12} />
                          </span>
                          <span className="cdrtile">
                            <Ic n="bell" s={14} />
                          </span>
                          <span className="cdcardb">
                            <b>{t.name}</b>
                            <small>{t.desc}</small>
                            <span className="cdcardm">
                              <span className={'pill ' + (SEV_PILL[d.severity] ?? 'neu')}>
                                {SEV_TXT[d.severity] ?? d.severity}
                              </span>
                              <span className="cdsolc">
                                {d.on ? 'Created automatically' : 'Not created'}
                              </span>
                            </span>
                          </span>
                        </label>
                        {d.on && (ed || t.fields.length) ? (
                          <div className="cmform" style={{ margin: '4px 0 10px 36px' }}>
                            <label className="cmf">
                              <span>Severity</span>
                              {ed ? (
                                <select
                                  className="cmin"
                                  value={d.severity}
                                  onChange={(e) => setOne(t.code, { severity: e.target.value })}
                                >
                                  {SEVS.map((s) => (
                                    <option key={s} value={s}>
                                      {SEV_TXT[s]}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <b>{SEV_TXT[d.severity] ?? d.severity}</b>
                              )}
                            </label>
                            {t.fields.map((f) => (
                              <label className="cmf" key={f.key} title={f.help}>
                                <span>
                                  {f.label}
                                  {f.unit ? ` (${f.unit})` : ''}
                                </span>
                                {!ed ? (
                                  <b>{d.fields[f.key] || '—'}</b>
                                ) : f.options?.length ? (
                                  <select
                                    className="cmin"
                                    value={d.fields[f.key] ?? ''}
                                    onChange={(e) =>
                                      setOne(t.code, {
                                        fields: { ...d.fields, [f.key]: e.target.value },
                                      })
                                    }
                                  >
                                    <option value="">Select</option>
                                    {f.options.map((o) => (
                                      <option key={o}>{o}</option>
                                    ))}
                                  </select>
                                ) : (
                                  <input
                                    className="cmin"
                                    inputMode={numeric(f.kind) ? 'decimal' : undefined}
                                    value={d.fields[f.key] ?? ''}
                                    onChange={(e) =>
                                      setOne(t.code, {
                                        fields: { ...d.fields, [f.key]: e.target.value },
                                      })
                                    }
                                  />
                                )}
                              </label>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="sec">
        <h4>
          <Ic n="hist" s={16} />
          Change history
        </h4>
        {(history.data ?? []).length ? (
          (history.data ?? [])
            .slice()
            .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
            .slice(0, 50)
            .map((h) => (
              <div className="cdfeed" key={h.id}>
                <span className="hint">
                  {fmtT(h.created_at ? Date.parse(h.created_at) : 0)} · {h.user_name || 'Platform'}
                </span>
                <span>
                  {h.field}: {h.old_value || '—'} → {h.new_value || '—'}
                </span>
              </div>
            ))
        ) : (
          <div className="hint">No changes yet</div>
        )}
      </div>
    </div>
  );
}
