// IT-0055. Vehicle Settings popup (prototype openSettings, final approved layout, 2 Dec 2026): Odometer
// and Hours cards side by side, each with its own value + Push; then Watch Mode (left half) with its
// toggles and Eco Driving Configuration (right half) with a Push per event; then the I/O note. Pushes are
// demo: nothing is sent to a device.
import { useState } from 'react';
import { Frame, type PopupKind } from './Frame';
import { I, IC, useToast, type PV } from './kit';
import './popups-settings.css';
import { pt } from './locales';

const wName = (n: string) => pt('settings.w.' + n, { defaultValue: n });
const eName = (n: string) => pt('settings.e.' + n, { defaultValue: n });

const WATCH = ['Power cut', 'Engine turned on', 'SOS'];
const ECO = ['Harsh acceleration', 'Harsh braking', 'Harsh cornering'];

function Head({ ic, t }: { ic: string; t: string }) {
  return (
    <div className="pp-ch">
      <span className="ps2-ic">
        <I d={ic} />
      </span>
      <b style={{ fontSize: 13.5 }}>{t}</b>
    </div>
  );
}

export function SettingsPopup({ v, onNav, onClose }: { v: PV; onNav: (k: PopupKind, v: PV) => void; onClose: () => void }) {
  const toast = useToast();
  const odo = parseInt(String(v.odometer).replace(/\D/g, ''), 10) || 10;
  const [vals, setVals] = useState({ odo: String(odo), hrs: '0' });
  const [watch, setWatch] = useState(true);
  const [sw, setSw] = useState<Record<string, boolean>>({});
  const [eco, setEco] = useState(() => ECO.map(() => '0.0'));
  const bad = (x: string) => x === '' || +x < 0 || +x > 10;
  const valCard = (k: 'odo' | 'hrs', ic: string, t: string, unit: string) => (
    <div className="pp-card ps2-val">
      <Head ic={ic} t={t} />
      <span className="pp-lbl" style={{ fontWeight: 600, color: 'var(--stx-fg-8a94a6, #8A94A6)' }}>
        {pt('settings.value', { unit })}
      </span>
      <div style={{ display: 'flex', gap: 10 }}>
        <input
          className="pp-in"
          type="number"
          min="0"
          value={vals[k]}
          aria-label={pt('settings.valueAria', { t, unit })}
          onChange={(e) => setVals({ ...vals, [k]: e.target.value })}
          style={{ flex: 1, height: 30 }}
        />
        <button
          type="button"
          className="pp-btn pri"
          data-push={k}
          onClick={() => {
            const x = vals[k];
            if (x === '' || +x < 0) return toast(pt('settings.enterValue'));
            toast(pt(k === 'odo' ? 'settings.odoSent' : 'settings.hoursSent', { x }));
          }}
        >
          {pt('settings.push')}
        </button>
      </div>
    </div>
  );
  return (
    <Frame kind="settings" head={v} icon={<I d={IC.sliders} size={14} />} title={pt('settings.title')} onNav={onNav} onClose={onClose}>
      <div className="ps2-top">
        {valCard('odo', IC.gauge, pt('settings.odometer'), pt('settings.km'))}
        {valCard('hrs', IC.clock, pt('settings.hours'), pt('settings.hoursUnit'))}
      </div>
      <div className="ps2-row">
        <div className="pp-card ps2-watch">
          <div className="pp-swrow" style={{ borderBottom: '1px solid var(--stx-ln-eef0f2, #EEF0F2)', paddingBottom: 6, marginBottom: 4 }}>
            <b style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
              <span className="ps2-ic">
                <I d={IC.eye} />
              </span>
              {pt('settings.watchMode')}
            </b>
            <button
              type="button"
              className={'pp-sw pp-watch' + (watch ? ' on' : '')}
              aria-label={pt('settings.watchModeAria')}
              onClick={() => {
                setWatch(!watch);
                toast(pt(!watch ? 'settings.watchOn' : 'settings.watchOff'));
              }}
            />
          </div>
          <div className="pp-watchrows" style={{ opacity: watch ? 1 : 0.45 }}>
            {WATCH.map((n) => (
              <div key={n} className="pp-swrow">
                <span>{wName(n)}</span>
                <button
                  type="button"
                  className={'pp-sw' + (sw[n] ? ' on' : '')}
                  aria-label={wName(n)}
                  onClick={() => {
                    setSw({ ...sw, [n]: !sw[n] });
                    toast(pt(!sw[n] ? 'settings.nameOn' : 'settings.nameOff', { n: wName(n) }));
                  }}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="pp-card ps2-eco">
          <Head ic={IC.sliders} t={pt('settings.eco')} />
          <table className="pp-eco" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ borderStartStartRadius: 8, borderEndStartRadius: 8 }}>{pt('settings.event')}</th>
                <th style={{ width: '58%' }}>{pt('settings.level')}</th>
                <th style={{ borderStartEndRadius: 8, borderEndEndRadius: 8, width: '1%' }} />
              </tr>
            </thead>
            <tbody>
              {ECO.map((n, i) => (
                <tr key={n}>
                  <td style={{ fontWeight: 600 }}>{eName(n)}</td>
                  <td>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="10"
                      value={eco[i]}
                      aria-label={pt('settings.levelAria', { n: eName(n) })}
                      className={bad(eco[i]!) ? 'bad' : undefined}
                      onChange={(e) => setEco(eco.map((x, j) => (j === i ? e.target.value : x)))}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="pp-btn pri"
                      data-eco={n}
                      onClick={() =>
                        toast(bad(eco[i]!) ? pt('settings.levelBad', { n: eName(n) }) : pt('settings.levelSent', { n: eName(n), x: (+eco[i]!).toFixed(1) }))
                      }
                    >
                      {pt('settings.push')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div style={{ color: 'var(--stx-fg-6b7685, #6B7685)', marginTop: 6, padding: '0 4px' }}>
        {pt('settings.ioNote')}
      </div>
    </Frame>
  );
}
