// MVTS - Configuration (28) › Alert Configuration › Escalation and Review views (the design's
// acEscView, acRevView, acTemplate and the escalation handlers), as React.
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { useState } from 'react';
import {
  AC_CH,
  AC_DEF,
  AC_SEV,
  AC_UNIT,
  fmtD,
  fmtYmd,
  igL,
  ivOf,
  needRc,
  person,
  pool,
  schText,
  sevOf,
  tillEnd,
  tkOn,
  trLabel,
  validate,
  pName,
} from './data/alertcfg';
import { Ic, PhSelect } from './ui';

const lv = (tr: any[], rc: string[], ch?: any) => ({
  en: true,
  tr,
  rc,
  ch: ch || { pu: 1, em: 1, sm: 0 },
});
/** The design's escalation templates (acTemplate). */
export function template(A: any, c: any, k: string, ext: any[]) {
  const e = c.esc;
  const b = validate(A, c, ext, false).base;
  const has = (t: string) => A.t.includes(t);
  const P = (n: number) =>
    A.p && b != null && b > 0
      ? {
          type: 'param',
          value:
            A.p.dir === 'up'
              ? b + n * Math.max(1, Math.round(b / 3))
              : Math.max(0, Math.round(b * (1 - [0, 0.33, 0.66, 0.85][n]!))),
        }
      : null;
  const L = (tr: any[], rc: string[], ch?: any) => lv(tr.filter(Boolean), rc, ch);
  if (k === 'std')
    e.lv = [
      L(
        [
          P(1) || { type: has('noack') ? 'noack' : A.t[0], value: 15 },
          has('active') ? { type: 'active', value: 20 } : null,
        ],
        ['sup'],
      ),
      L(
        [
          P(2) || { type: 'unres', value: 60 },
          has('active') ? { type: 'active', value: 40 } : null,
        ],
        ['rm'],
        { pu: 0, em: 1, sm: 1 },
      ),
      L(
        [
          P(3) || { type: 'unres', value: 120 },
          has('active') ? { type: 'active', value: 60 } : null,
        ],
        ['crt'],
        { pu: 1, em: 1, sm: 1 },
      ),
    ];
  else if (k === 'crit')
    e.lv = [
      L([{ type: 'now', value: 0 }], ['crt'], { pu: 1, em: 1, sm: 1 }),
      L([{ type: 'noack', value: 10 }], ['rm'], { pu: 1, em: 1, sm: 1 }),
    ];
  else if (k === 'low')
    e.lv = [L([{ type: 'unres', value: 120 }], ['sup'], { pu: 0, em: 1, sm: 0 })];
  e.tpl = k;
  if (k) e.on = true;
}
const pu = (A: any, c: any) => {
  const f = A.p ? A.f.find((x: any) => x.k === A.p.k) : null;
  return f ? (f.u === 'L or %' ? c.v[f.k + '_u'] || 'L' : f.u || '') : '';
};
export const shortT = (A: any, c: any, t: any) =>
  t.type === 'param'
    ? (A.p.dir === 'up' ? '≥ ' : '≤ ') + t.value + ' ' + pu(A, c)
    : t.type === 'active'
      ? 'active ' + t.value + ' min'
      : t.type === 'occurs'
        ? t.value + '× in ' + c.esc.occ + ' h'
        : t.type === 'noack'
          ? 'not acknowledged ' + t.value + ' min'
          : t.type === 'unres'
            ? 'unresolved ' + t.value + ' min'
            : 'immediately';
const trigText = (A: any, c: any) => {
  const pf = A.p ? A.f.find((f: any) => f.k === A.p.k) : null;
  if (!A.p) return 'Fires on ' + A.cl.toLowerCase();
  const v = c.v[pf.k];
  return v === '' || v == null
    ? pf.l + ' not set'
    : 'Fires when ' +
        pName(A).toLowerCase() +
        (A.p.dir === 'up' ? ' > ' : ' < ') +
        v +
        ' ' +
        pu(A, c);
};

export function AlertEscalation({
  A,
  c,
  V,
  ext,
  edit,
  goTo,
}: {
  A: any;
  c: any;
  V: any;
  ext: any[];
  edit: (fn: (x: any) => void) => void;
  goTo: (v: string) => void;
}) {
  const e = c.esc;
  const [trCf, setTrCf] = useState('');
  const opts: [string, string][] = A.t.map((v: string) => [v, trLabel(A, v)]);
  const P = (id: string) => person(ext, id);
  const chips = (
    <>
      <div className="aclv">
        <b>Level 0</b>Initial alert ·{' '}
        {needRc(c) ? `${c.rc.length} recipient${c.rc.length === 1 ? '' : 's'}` : 'push only'}
      </div>
      {e.lv.map((L: any, i: number) => (
        <span key={i} style={{ display: 'contents' }}>
          <span className="aclvarr">
            <Ic n="chev" s={14} />
          </span>
          <div
            className={
              'aclv' +
              (L.en ? '' : ' off') +
              (V.lv[i].tr.some(Boolean) || V.lv[i].msgs.length ? ' bad' : '')
            }
          >
            <b>Level {i + 1}</b>
            {L.tr.map((t: any) => shortT(A, c, t)).join(' · ') || 'no condition'}
          </div>
        </span>
      ))}
    </>
  );
  const levels = e.lv.map((L: any, i: number) => {
    const used = new Set(L.rc);
    return (
      <section className="sec" style={L.en ? undefined : { opacity: 0.6 }} key={i}>
        <h4>
          Level {i + 1}
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 10, alignItems: 'center' }}>
            <label className="acu" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              On{' '}
              <button
                type="button"
                className={'switch' + (L.en ? ' on' : '')}
                aria-label={`Level ${i + 1} on`}
                onClick={() => edit((x) => (x.esc.lv[i].en = !x.esc.lv[i].en))}
              />
            </label>
            <button
              type="button"
              className="acx"
              aria-label={`Remove level ${i + 1}`}
              onClick={() =>
                edit((x) => {
                  x.esc.lv.splice(i, 1);
                  x.esc.tpl = '';
                })
              }
            >
              <Ic n="close" s={13} />
            </button>
          </span>
        </h4>
        <div className="ack">
          Escalation conditions<span className="acks">Any one condition reaches this level</span>
        </div>
        <ul className="actrl" aria-label={`Level ${i + 1} escalation conditions`}>
          {L.tr.map((t: any, j: number) => {
            const cf = trCf === i + '|' + j;
            const er = V.lv[i].tr[j];
            return (
              <li className={'actrc' + (er ? ' bad' : '')} key={j}>
                <span className="actrb" aria-hidden="true" />
                <div className="actrf">
                  <select
                    className="in"
                    aria-label={`Condition ${j + 1} type`}
                    value={t.type}
                    onChange={(ev) =>
                      edit((x) => {
                        const ty = ev.target.value;
                        x.esc.lv[i].tr[j] = {
                          type: ty,
                          value:
                            ty === 'param'
                              ? A.p.dir === 'up'
                                ? (V.base || 0) + 20
                                : Math.max(0, (V.base || 0) - 10)
                              : AC_DEF[ty],
                        };
                        x.esc.tpl = '';
                      })
                    }
                  >
                    {opts.map((o) => (
                      <option value={o[0]} key={o[0]}>
                        {o[1]}
                      </option>
                    ))}
                  </select>
                  {t.type !== 'now' ? (
                    <>
                      <input
                        className="in"
                        type="number"
                        aria-label={`Condition ${j + 1} value`}
                        value={t.value}
                        style={
                          er
                            ? {
                                boxShadow: 'inset 0 0 0 1.5px var(--danger)',
                                background: '#FEF3F2',
                              }
                            : undefined
                        }
                        onChange={(ev) =>
                          edit((x) => {
                            x.esc.lv[i].tr[j].value =
                              ev.target.value === '' ? '' : +ev.target.value;
                            x.esc.tpl = '';
                          })
                        }
                      />
                      <span className="acu">
                        {t.type === 'param' ? V.pu : t.type === 'occurs' ? 'times' : 'minutes'}
                      </span>
                    </>
                  ) : null}
                  <span className="hint">
                    {t.type === 'param' && V.base != null
                      ? A.p.dir === 'up'
                        ? '(+' + (t.value - V.base) + ' over the ' + V.base + ' trigger)'
                        : '(' + (V.base - t.value) + ' below the ' + V.base + ' trigger)'
                      : t.type === 'occurs'
                        ? 'in ' + e.occ + ' h'
                        : t.value >= 60 && t.type !== 'now'
                          ? '= ' + (t.value / 60).toFixed(t.value % 60 ? 1 : 0) + ' h'
                          : ''}
                  </span>
                </div>
                <div className="actra">
                  {L.tr.length > 1 ? (
                    <button
                      type="button"
                      className={'actrx' + (cf ? ' on' : '')}
                      title="Remove this condition"
                      aria-label={`Remove condition ${j + 1}: ${shortT(A, c, t)}`}
                      onClick={() => setTrCf(i + '|' + j)}
                    >
                      <Ic n="trash" s={14} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="actrx"
                      disabled
                      title="A level needs at least one condition"
                      aria-label="The only condition cannot be removed"
                    >
                      <Ic n="trash" s={14} />
                    </button>
                  )}
                </div>
                {cf ? (
                  <div
                    className="actrcf"
                    role="group"
                    aria-label={`Confirm removing condition ${j + 1}`}
                  >
                    <span>Remove this condition? Other conditions in Level {i + 1} stay.</span>
                    <button
                      type="button"
                      className="actrok"
                      onClick={() => {
                        setTrCf('');
                        edit(
                          (x) =>
                            x.esc.lv[i] && x.esc.lv[i].tr.length > 1 && x.esc.lv[i].tr.splice(j, 1),
                        );
                      }}
                    >
                      Remove
                    </button>
                    <button type="button" className="actrno" onClick={() => setTrCf('')}>
                      Cancel
                    </button>
                  </div>
                ) : null}
                {er ? <div className="acerr actre">{er}</div> : null}
              </li>
            );
          })}
        </ul>
        {L.tr.length < 3 ? (
          <button
            type="button"
            className="acb"
            style={{ marginTop: 8 }}
            onClick={() =>
              edit((x) => {
                const ty = A.t.includes('noack') ? 'noack' : A.t[0];
                x.esc.lv[i].tr.push({
                  type: ty,
                  value: ty === 'param' ? (V.base || 0) + 20 : AC_DEF[ty],
                });
              })
            }
          >
            + Add condition
          </button>
        ) : null}
        <div className="ack">Notify</div>
        <div>
          {L.rc.map((id: string) => (
            <span className="acchip" key={id}>
              {P(id).n} · {P(id).k}
              <button
                type="button"
                aria-label={'Remove ' + P(id).n}
                onClick={() =>
                  edit((x) => (x.esc.lv[i].rc = x.esc.lv[i].rc.filter((r: string) => r !== id)))
                }
              >
                <Ic n="close" s={11} />
              </button>
            </span>
          ))}
          <PhSelect
            className="in"
            value=""
            onChange={(v) => v && edit((x) => x.esc.lv[i].rc.push(v))}
            empty="+ Add recipients"
            ariaLabel="Add recipients"
            style={{ width: 200, display: 'inline-block' }}
            opts={pool(ext)
              .filter((q) => q.a && !used.has(q.id))
              .map((q): [string, string] => [q.id, q.n + ' · ' + (q.r || q.k)])}
          />
        </div>
        <div className="ack">Channels</div>
        <div className="checks">
          {['pu', 'em', 'sm'].map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={!!L.ch[k]}
                onChange={(ev) => edit((x) => (x.esc.lv[i].ch[k] = ev.target.checked ? 1 : 0))}
              />
              {AC_CH[k]}
            </label>
          ))}
        </div>
        {V.lv[i].msgs.map((m: string) => (
          <div className="acerr" key={m}>
            {m}
          </div>
        ))}
      </section>
    );
  });
  const sev = sevOf(A, c);
  return (
    <>
      <div className="acbanner">
        <b>{A.n}</b>
        <span className={'pill ' + AC_SEV[sev]![0]}>Severity: {sev}</span>
        <span>
          {c.veh.length} vehicle{c.veh.length === 1 ? '' : 's'}
        </span>
        <span>{trigText(A, c)}</span>
        <span>Ticket: {tkOn(A, c) ? 'on' : 'off'}</span>
        <button type="button" className="aclink" data-acgo="cfg" onClick={() => goTo('cfg')}>
          Edit trigger
        </button>
      </div>
      <div className="aclvls">{chips}</div>
      <div className="acinfo" role="note">
        <svg
          viewBox="0 0 24 24"
          width={14}
          height={14}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4" />
          <path d="M12 8h.01" />
        </svg>
        <span>
          Escalation notifications follow the alert&apos;s Notification Period. Safety alerts and
          Critical alerts always notify immediately. When a schedule is set, notifications triggered
          outside it remain pending until the next available time slot, subject to alert validity.
        </span>
      </div>
      <div className="acesc">
        <div className="acescL">
          {e.on ? (
            <>
              {levels}
              <div style={{ display: 'flex', gap: 8 }}>
                {e.lv.length < 5 ? (
                  <button
                    type="button"
                    className="acb"
                    onClick={() =>
                      edit((x) => {
                        const ty = A.t.includes('unres') ? 'unres' : A.t[0];
                        const last = x.esc.lv[x.esc.lv.length - 1];
                        const prev = last
                          ? Math.max(
                              ...last.tr
                                .filter((t: any) => t.type === ty)
                                .map((t: any) => +t.value),
                              0,
                            )
                          : 0;
                        x.esc.lv.push(
                          lv(
                            [
                              {
                                type: ty,
                                value:
                                  ty === 'param'
                                    ? (V.base || 0) + 20
                                    : prev
                                      ? prev * 2
                                      : AC_DEF[ty],
                              },
                            ],
                            [],
                          ),
                        );
                        x.esc.tpl = '';
                      })
                    }
                  >
                    + Add level ({e.lv.length} of 5)
                  </button>
                ) : null}
                <button
                  type="button"
                  className="acb"
                  onClick={() =>
                    edit((x) => {
                      x._escShow = true;
                      x.esc.on = !x.esc.on;
                    })
                  }
                >
                  Turn off escalation
                </button>
              </div>
            </>
          ) : (
            <section className="sec">
              <h4>
                <Ic n="layers" s={16} />
                Escalation is off
              </h4>
              <div className="hint" style={{ fontSize: 11 }}>
                Only the Level 0 recipients are notified. Turn escalation on, or start from a
                template, to notify more people when this alert is not handled.
              </div>
              <button
                type="button"
                className="addrow"
                style={{ alignSelf: 'flex-start', marginTop: 12 }}
                onClick={() =>
                  edit((x) => {
                    x._escShow = true;
                    x.esc.on = true;
                    if (!x.esc.lv.length)
                      template(A, x, sevOf(A, x) === 'Critical' ? 'crit' : 'std', ext);
                  })
                }
              >
                Turn on escalation
              </button>
            </section>
          )}
        </div>
        <div className="acescR">
          <section className="sec acchk">
            <h4>Checks</h4>
            {e.on ? (
              V.checks.map((x: any) => (
                <div className={x.cls} key={x.t}>
                  {x.t}
                </div>
              ))
            ) : (
              <div className="ok">✔ Escalation is off (allowed)</div>
            )}
          </section>
          <section className="sec">
            <h4>What happens</h4>
            <div className="hint" style={{ fontSize: 11, lineHeight: 1.6 }}>
              1 · <b>Triggered</b>: Level 0 is notified and the incident opens.
              <br />2 · <b>Not acknowledged</b>: levels with a “not acknowledged” trigger fire at
              their time. Acknowledging stops only those.
              <br />3 · <b>Acknowledged ≠ resolved</b>: “unresolved” and threshold or duration
              levels keep running.
              <br />4 · <b>Recovered</b>: when the condition clears, the incident closes and pending
              levels are cancelled, including Email/SMS held for the next time slot.
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

const fmtVal = (f: any, c: any) => {
  const v = c.v[f.k];
  if (f.c === 'info') return v || f.d;
  if (f.c === 'tog') return (v == null ? f.d : v) ? 'Enabled' : 'Disabled';
  if (Array.isArray(v)) return v.length ? v.join(', ') : '—';
  if (v === '' || v == null) return '—';
  const u =
    f.k === 'drop_amount'
      ? c.v.drop_unit === 'Percentage'
        ? '%'
        : 'L'
      : f.u === 'L or %'
        ? c.v[f.k + '_u'] || ''
        : AC_UNIT[f.u] || f.u || '';
  return String(v) + (u ? ' ' + u : '');
};

export function AlertReview({
  A,
  c,
  V,
  ext,
}: {
  A: any;
  c: any;
  V: any;
  ext: any[];
  goTo?: (v: string) => void;
}) {
  const P = (id: string) => person(ext, id);
  const items: [string, React.ReactNode][] = [
    ['Alert', `${A.n} · ${A.c}`],
    ['Severity', sevOf(A, c)],
    ['Alert On/Off', c.com.sub ? 'On' : 'Off'],
    [
      'Vehicles',
      c.veh.length ? (
        c.veh.join(', ')
      ) : (
        <span style={{ color: 'var(--danger)' }}>None selected</span>
      ),
    ],
    ...(A.desc ? ([['Description', A.desc]] as [string, string][]) : []),
    ...A.f.map((f: any): [string, string] => [f.l, fmtVal(f, c)]),
    ...(A.noig ? [] : ([[igL(A)[0]!, c.com.ig + ' ' + igL(A)[1]]] as [string, string][])),
    ...(A.noiv
      ? []
      : ([['Interval', ivOf(c) + ' ' + (c.com.ivu === 'Hours' ? 'hours' : 'minutes')]] as [
          string,
          string,
        ][])),
    [
      'Effective till',
      c.com.till === 'Custom Date Range'
        ? c.com.tillS && c.com.tillE
          ? fmtYmd(c.com.tillS) + ' – ' + fmtYmd(c.com.tillE)
          : 'Custom date range not set'
        : /^One /.test(c.com.till)
          ? c.com.till + ' (until ' + fmtD(tillEnd(c)!, true) + ')'
          : c.com.till,
    ],
    ['Notification period', schText(A, c)],
    [
      'Notification mode',
      ['pu', 'em', 'sm', 'bz']
        .filter((k) => c.com.mode[k])
        .map((k) => AC_CH[k])
        .join(', ') || '—',
    ],
    ['Ticket Management', tkOn(A, c) ? 'Yes' : 'No'],
    [
      'Initial recipients',
      needRc(c)
        ? c.rc.length
          ? c.rc.map((r: any, i: number) => {
              const pp = P(r.id);
              return (
                <span key={i}>
                  {i ? <br /> : null}→ {pp.n} ({pp.r || pp.k}) ·{' '}
                  {['pu', 'em', 'sm']
                    .filter((k) => r.ch[k])
                    .map((k) => AC_CH[k])
                    .join(', ') || 'no channel'}
                </span>
              );
            })
          : '—'
        : 'Not needed (push notification only)',
    ],
    [
      'Escalation',
      c.esc.on
        ? c.esc.lv
            .map((L: any, i: number) =>
              L.en
                ? `Level ${i + 1}: ${L.tr.map((t: any) => '• ' + shortT(A, c, t)).join(' ')} → ${L.rc.map((id: string) => P(id).n).join(', ') || 'nobody'} (${[
                    'pu',
                    'em',
                    'sm',
                  ]
                    .filter((k) => L.ch[k])
                    .map((k) => AC_CH[k])
                    .join(', ')})`
                : '',
            )
            .filter(Boolean)
            .map((x: string, i: number) => (
              <span key={i}>
                {i ? <br /> : null}
                {x}
              </span>
            ))
        : 'Off',
    ],
  ];
  return (
    <>
      <section className="sec">
        <h4>
          <Ic n="check" s={16} />
          Review · {A.n}
        </h4>
        <dl className="acrv">
          {items.map(([k, v]) => (
            <span key={k} style={{ display: 'contents' }}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </span>
          ))}
        </dl>
      </section>
      <section className="sec acchk">
        <h4>Validation</h4>
        {V.all.map((x: any) => (
          <div className={x.cls} key={x.t}>
            {x.t}
          </div>
        ))}
        {V.cant ? (
          <div className="hint" style={{ marginTop: 6 }}>
            Fix the items marked ✖ to save.
          </div>
        ) : null}
      </section>
    </>
  );
}
