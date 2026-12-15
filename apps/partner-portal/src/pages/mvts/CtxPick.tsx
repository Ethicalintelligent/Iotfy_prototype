// MVTS - Configuration (28): the header company picker ("All companies" ▾, the design's cdCtxPick).
// The design puts it in its own top bar on every Partner page except the Dashboard; here the IoTIFY
// header stays (shell rule), so it sits at the top right of the page content.
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { COMPANY_STATUS_TONE, scope, solName, useMvts } from './data/store';
import { CTX_MODS, coColor, ctxMenuOf, initials } from './CompanyContext';
import { Ic } from './ui';

/** Companies opened recently, newest first (kept while the portal is open, as in the design). */
let recent: string[] = [];
export function noteRecent(cid: string) {
  recent = [cid, ...recent.filter((x) => x !== cid)].slice(0, 5);
}

export function CtxPick() {
  const s = useMvts();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const m = pathname.match(/^\/mvts-co\/([^/]+)(?:\/([^/]+))?/);
  const all = scope(s);
  const co = m ? all.find((c) => c.id === m[1]) : undefined;
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const inp = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    inp.current?.focus();
    const off = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('click', off);
    return () => document.removeEventListener('click', off);
  }, [open]);
  const rec = recent.filter((id) => all.some((c) => c.id === id));
  const list = all
    .filter((c) => c.status !== 'Draft')
    .sort((a, b) => {
      const ra = rec.indexOf(a.id),
        rb = rec.indexOf(b.id);
      return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb) || a.n.localeCompare(b.n);
    });
  const qq = q.trim().toLowerCase();
  const hit = (txt: string) => !qq || txt.includes(qq);
  const pick = (cid: string) => {
    setOpen(false);
    setQ('');
    if (!cid) return navigate('/mvts-dashboard');
    noteRecent(cid);
    // from the Reports page a company opens on its own Reports (15 Dec 2026)
    const mod = pathname.startsWith('/mvts-reports')
      ? 'reports'
      : m && CTX_MODS.some((x) => x[0] === ctxMenuOf(m[2] || 'manage'))
        ? ctxMenuOf(m[2] || 'manage')
        : 'manage';
    navigate('/mvts-co/' + cid + '/' + mod);
  };
  return (
    <span className="cptctx">
      <div className="cdctx" ref={box}>
        <button
          type="button"
          className={'cdctxb' + (co ? ' on' : '')}
          aria-haspopup="listbox"
          aria-expanded={open}
          title="Company you are managing"
          onClick={() => setOpen(!open)}
        >
          {co ? (
            <span className="cdctxchip" style={{ background: coColor(co) }}>
              {initials(co.n)}
            </span>
          ) : (
            <Ic n="building" s={14} />
          )}
          <span>{co ? co.n : 'All companies'}</span>
          <Ic n="chevd" s={13} />
        </button>
        {open ? (
          <div className="cdctxpop" role="listbox">
            <input
              ref={inp}
              className="cmin"
              placeholder="Search name, code or city"
              aria-label="Search companies"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button
              type="button"
              className={'cdctxo' + (co ? '' : ' on')}
              hidden={!hit('all companies portfolio')}
              onClick={() => pick('')}
            >
              <Ic n="building" s={14} />
              <span>
                <b>All companies</b>
                <small>Dashboard, customers, subscriptions, support</small>
              </span>
            </button>
            {list.map((c) => (
              <button
                type="button"
                key={c.id}
                className={'cdctxo' + (co && co.id === c.id ? ' on' : '')}
                hidden={!hit((c.n + ' ' + (c.code || '') + ' ' + (c.city || '')).toLowerCase())}
                onClick={() => pick(c.id)}
              >
                <span className="cdctxchip" style={{ background: coColor(c) }}>
                  {initials(c.n)}
                </span>
                <span>
                  <b>{c.n}</b>
                  <small>
                    {c.code || ''} · {c.city || c.cty} ·{' '}
                    {c.sol.map((k) => solName(s, k)).join(', ') || 'No solution'}
                  </small>
                </span>
                <span className={'pill ' + COMPANY_STATUS_TONE[c.status]}>{c.status}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </span>
  );
}
