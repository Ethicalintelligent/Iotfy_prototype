// MVTS - Configuration (28): the "Manage Module" picker of the customer's application (the design's
// .modpick, shown at the start of each Manage page's bar inside View as Customer). The company-context
// screens render <BarPick /> in their bars; outside View as Customer the context is empty.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Ic } from './ui';

export const PickCtx = createContext<{ pick: ReactNode; ca: boolean; go?: (mod: string) => void }>({
  pick: null,
  ca: false,
});
/** The picker, when the page is shown inside the customer's application. */
export function BarPick() {
  return <>{useContext(PickCtx).pick}</>;
}
/** True inside View as Customer (the design's CMR.r === 'ca'). */
export const useCa = () => useContext(PickCtx).ca;
/** Opens another Manage module (inside View as Customer). */
export const useGoMod = () => useContext(PickCtx).go;

export const MANAGE_MODS: [id: string, label: string, icon: string][] = [
  ['vehicle', 'Vehicle', 'truck'],
  ['device', 'Device', 'cpu'],
  ['sim', 'SIM Card', 'sim'],
  ['operator', 'Operator', 'idcard'],
  ['user', 'User', 'user'],
  ['geoconfig', 'Geo Configuration', 'fence'],
  ['geoassoc', 'Geo Association', 'link'],
  ['alertconfig', 'Alert Configuration', 'bell'],
  ['requests', 'Alert Requests', 'inbox'],
  ['csupport', 'Help and support', 'headset'],
  ['csub', 'My subscription', 'layers'],
  ['cops', 'Company settings', 'sliders'],
];

export function ModPick({
  cur,
  mods,
  onPick,
}: {
  cur: string;
  mods: string[];
  onPick: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const off = () => setOpen(false);
    const t = setTimeout(() => document.addEventListener('click', off, { once: true }));
    return () => {
      clearTimeout(t);
      document.removeEventListener('click', off);
    };
  }, [open]);
  const list = MANAGE_MODS.filter((m) => mods.includes(m[0]));
  const cm = MANAGE_MODS.find((m) => m[0] === cur) || MANAGE_MODS[0]!;
  return (
    <div className="modpick">
      <span className="mplbl">Manage Module</span>
      <div className="mpwrap">
        <button
          type="button"
          className="mptrig"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Ic n={cm[2]} s={16} />
          <span>{cm[1]}</span>
          <Ic n="chevd" s={14} />
        </button>
        <div className="mppop" role="listbox" hidden={!open}>
          {list.map(([id, label, icon]) => (
            <button
              type="button"
              role="option"
              key={id}
              className={'mpopt' + (id === cur ? ' on' : '')}
              aria-selected={id === cur}
              onClick={() => {
                setOpen(false);
                onPick(id);
              }}
            >
              <Ic n={icon} s={16} />
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
