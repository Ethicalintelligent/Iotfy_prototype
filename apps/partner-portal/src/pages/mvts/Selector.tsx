// MVTS - Configuration (28): the design's unified alert / report picker (cdSelTabs + cdSelector).
// Used by Customers › Plan and solutions ("Edit alerts and reports") and by the onboarding wizard.
// Alerts are grouped by the design's alert groups, reports by their category; an item shared by
// several solutions appears once and lists every solution it belongs to.
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { useState } from 'react';
import { CAT, alertName, solName, type State } from './data/store';
import { repIds, repName, solIds } from './data/company';
import { Ic } from './ui';

type Kind = 'a' | 'r';
const DESC0: Record<number, string> = {
  26: 'Triggered when the device stops sending data for longer than the configured time.',
  27: 'Triggered when the vehicle is operated by a driver who is not authorized for it.',
};

export function SelTabs(p: {
  s: State;
  sols: string[];
  selA: number[];
  selR: string[];
  setSelA: (v: number[]) => void;
  setSelR: (v: string[]) => void;
}) {
  const [tab, setTab] = useState<Kind>('a');
  const ia = items(p.s, 'a', p.sols);
  const ir = items(p.s, 'r', p.sols);
  return (
    <>
      <div className="tabs cdseltabs">
        <button
          type="button"
          className={'tab' + (tab === 'a' ? ' on' : '')}
          onClick={() => setTab('a')}
        >
          Alerts{' '}
          <b>
            {[...ia.keys()].filter((i) => p.selA.includes(i as number)).length}/{ia.size}
          </b>
        </button>
        <button
          type="button"
          className={'tab' + (tab === 'r' ? ' on' : '')}
          onClick={() => setTab('r')}
        >
          Reports{' '}
          <b>
            {[...ir.keys()].filter((i) => p.selR.includes(i as string)).length}/{ir.size}
          </b>
        </button>
      </div>
      {tab === 'a' ? (
        <Selector
          key="a"
          s={p.s}
          kind="a"
          sols={p.sols}
          sel={p.selA}
          setSel={(v) => p.setSelA(v as number[])}
        />
      ) : (
        <Selector
          key="r"
          s={p.s}
          kind="r"
          sols={p.sols}
          sel={p.selR}
          setSel={(v) => p.setSelR(v as string[])}
        />
      )}
    </>
  );
}

/** id → solutions it belongs to, in the design's order (solution by solution). */
function items(s: State, kind: Kind, sols: string[]): Map<number | string, string[]> {
  const m = new Map<number | string, string[]>();
  sols.forEach((k) =>
    (kind === 'a' ? solIds(s, k) : repIds(s, k)).forEach((id: number | string) => {
      if (!m.has(id)) m.set(id, []);
      m.get(id)!.push(k);
    }),
  );
  return m;
}
const catOf = (s: State, kind: Kind, id: any) => {
  if (kind === 'r') return (s.CM.pub.rep[id] || {}).cat || 'Other';
  const g = CAT.sect.find(([, ids]) => ids.includes(id));
  return g ? g[0] : 'Other';
};
const nameOf = (s: State, kind: Kind, id: any) =>
  kind === 'a' ? alertName(s, id) : repName(s, id);
const descOf = (s: State, kind: Kind, id: any) =>
  kind === 'a'
    ? (s.CM.pub.al[id] || {}).desc ||
      (s.alerts.find((a) => a.id === id) || ({} as any)).desc ||
      DESC0[id] ||
      ''
    : (s.CM.pub.rep[id] || {}).desc || '';

function Selector(p: {
  s: State;
  kind: Kind;
  sols: string[];
  sel: (number | string)[];
  setSel: (v: (number | string)[]) => void;
}) {
  const { s, kind, sols, sel } = p;
  const [q, setQ] = useState('');
  const [solF, setSolF] = useState('');
  const [only, setOnly] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const its = items(s, kind, sols);
  const N = its.size;
  const word = kind === 'a' ? 'alerts' : 'reports';
  if (!N) return <div className="note">No {word} are mapped to the selected solutions yet.</div>;
  const cats: string[] = [];
  its.forEach((_, id) => {
    const c = catOf(s, kind, id);
    if (!cats.includes(c)) cats.push(c);
  });
  const order = kind === 'a' ? CAT.sect.map((g) => g[0]) : cats.slice().sort();
  cats.sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  const n = [...its.keys()].filter((id) => sel.includes(id)).length;
  const ql = q.trim().toLowerCase();
  const visible = (id: any) =>
    (!ql || (nameOf(s, kind, id) + ' ' + descOf(s, kind, id)).toLowerCase().includes(ql)) &&
    (!solF || its.get(id)!.includes(solF)) &&
    (!only || sel.includes(id));
  const setMany = (ids: any[], on: boolean) => {
    const next = sel.slice();
    ids.forEach((id) => {
      const i = next.indexOf(id);
      if (on && i < 0) next.push(id);
      if (!on && i >= 0) next.splice(i, 1);
    });
    p.setSel(next);
  };
  const filtering = !!(ql || only || solF);
  let any = 0;
  const groups = cats.map((c, ci) => {
    const ids = [...its.keys()].filter((id) => catOf(s, kind, id) === c);
    const shown = ids.filter(visible);
    any += shown.length;
    const gn = ids.filter((id) => sel.includes(id)).length;
    const key = kind + '|' + c;
    const isOpen = (filtering && shown.length > 0) || (open[key] != null ? open[key] : ci === 0);
    return (
      <div className={'cdcat' + (isOpen ? ' open' : '')} key={c} hidden={!shown.length}>
        <div className="cdcath">
          <button
            type="button"
            className="cdcattog"
            aria-expanded={isOpen}
            onClick={() => setOpen({ ...open, [key]: !isOpen })}
          >
            <Ic n="chev" s={13} />
            <b>{c}</b>
            <span className="cdcatn">
              {gn} of {ids.length}
            </span>
          </button>
          <span className="sp" />
          <button type="button" className="aclink" onClick={() => setMany(shown, true)}>
            Select group
          </button>
          <button type="button" className="aclink" onClick={() => setMany(shown, false)}>
            Clear group
          </button>
        </div>
        <div className="cdcatb">
          {ids.map((id) => {
            const on = sel.includes(id);
            const nm = nameOf(s, kind, id);
            const sv = kind === 'a' ? (s.CM.pub.al[id as number] || {}).sev : '';
            return (
              <label
                className={'cdcard' + (on ? ' on' : '')}
                key={String(id)}
                hidden={!visible(id)}
              >
                <input
                  type="checkbox"
                  className="cdcardck"
                  checked={on}
                  onChange={(e) => setMany([id], e.target.checked)}
                />
                <span className="cdtick">
                  <Ic n="check" s={12} />
                </span>
                {kind === 'a' ? (
                  <span
                    style={{ display: 'contents' }}
                    dangerouslySetInnerHTML={{ __html: CAT.tiles[nm] || '' }}
                  />
                ) : (
                  <span className="cdrtile">
                    <Ic n="reports" s={14} />
                  </span>
                )}
                <span className="cdcardb">
                  <b>{nm}</b>
                  <small>{descOf(s, kind, id)}</small>
                  <span className="cdcardm">
                    {kind === 'a' && sv ? (
                      <span className={'pill ' + (CAT.sev[sv] || ['neu'])[0]}>{sv}</span>
                    ) : null}
                    {its.get(id)!.map((k) => (
                      <span className="cdsolc" key={k}>
                        {solName(s, k).replace(/^GPS /, '')}
                      </span>
                    ))}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </div>
    );
  });
  const sum = cats
    .map((c) => {
      const gn = [...its.keys()].filter(
        (id) => catOf(s, kind, id) === c && sel.includes(id),
      ).length;
      return gn ? (
        <span className="cdsumc" key={c}>
          {c} <b>{gn}</b>
        </span>
      ) : null;
    })
    .filter(Boolean);
  return (
    <div className="cdsel">
      <div className="cdselh">
        <input
          className="cmin"
          placeholder={`Search ${word} by name or description`}
          aria-label="Search"
          style={{ flex: 1, minWidth: 200 }}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <span className="cdselcnt">
          <b>{n}</b> of {N} selected
        </span>
        <button
          type="button"
          className="btn2"
          onClick={() => setMany([...its.keys()].filter(visible), true)}
        >
          Select all
        </button>
        <button
          type="button"
          className="btn2"
          onClick={() => setMany([...its.keys()].filter(visible), false)}
        >
          Deselect all
        </button>
        <label className="cmck">
          <input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} />
          Selected only
        </label>
      </div>
      {sols.length > 1 ? (
        <div className="cdsolf">
          <span className="hint">Solution</span>
          <button
            type="button"
            className={'cdfchip' + (!solF ? ' on' : '')}
            onClick={() => setSolF('')}
          >
            All
          </button>
          {sols.map((k) => (
            <button
              type="button"
              key={k}
              className={'cdfchip' + (solF === k ? ' on' : '')}
              onClick={() => setSolF(k)}
            >
              {solName(s, k)} <small>{(kind === 'a' ? solIds(s, k) : repIds(s, k)).length}</small>
            </button>
          ))}
          <span className="hint">
            Shared {word} appear once and keep every solution they belong to.
          </span>
        </div>
      ) : null}
      <div className="cdselb">
        {groups}
        <div className="hint cdnores" hidden={!!any}>
          No {word} match.
        </div>
      </div>
      <div className="cdselsum">
        <span className="hint">Selected:</span>
        {sum.length ? sum : <span className="hint">none</span>}
      </div>
      <div className="note warn" hidden={!!n}>
        No {word} selected.
      </div>
    </div>
  );
}
