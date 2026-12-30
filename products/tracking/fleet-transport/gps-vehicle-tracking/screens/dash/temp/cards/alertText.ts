// Temperature alert wording shared by the Dashboard's Temperature Alerts card and Grid View's Temperature
// Details popup (17 Dec 2026, the developer's request: the popup's Alerts list like the Dashboard's).
// The reading is in the heading ("Low temperature (−2.8°C)") and the line is the Fuel tab's alert line
// (21 Dec 2026): "KSA 4077 - Decreased to −2.8°C (min threshold 0.0°C)".
import { register, tt } from '../locales';
import { rtRow } from '../locales/rtRow';
import { locTime } from '../../fuel/locales';
import { fmtT, type Profile, type TempAlert } from '../../../shared/temp';

register('rtRow', rtRow);
const T = (k: string, o?: Record<string, unknown>) => tt('rtRow.' + k, o as never);

/** Keeps a number / plate in its own direction inside Arabic text. */
const isoT = (x: string) => String.fromCharCode(0x2066) + x + String.fromCharCode(0x2069);
const ampm12 = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  if (h == null || Number.isNaN(h)) return t;
  return String(h % 12 || 12).padStart(2, '0') + ':' + String(m || 0).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM');
};
/** "14:05" → "02:05 PM" in the language shown. */
export const alertTime = (t: string) => locTime(ampm12(t));

/** Heading and sentence of one temperature alert; `prof` / `hum` are the vehicle's own limits. */
export function alertView(a: TempAlert, prof: Profile, hum: { min: number; max: number }): { head: string; line: string } {
  const ev = a.ev;
  const pk = ev.peak;
  const name = tt('common.alert.' + a.type);
  // P-0031: a probe's alert names the probe after the plate ("KSA 4077 · Probe 3 (Rear)")
  const plate = a.probe
    ? isoT(a.plate) + ' · ' + T(a.probe.name ? 'alerts.probeNamed' : 'alerts.probe', { n: a.probe.n, name: a.probe.name })
    : isoT(a.plate);
  const head = (v: string | null) => (v == null ? name : T('alerts.head', { name, v: isoT(v) }));
  switch (a.type) {
    case 'High Temperature':
    case 'Low Temperature': {
      const lim = fmtT(ev.limit ?? (a.type === 'High Temperature' ? prof.max : prof.min));
      if (pk == null) return { head: name, line: plate + ' - ' + T(a.type === 'High Temperature' ? 'alerts.text.highT0' : 'alerts.text.lowT0', { lim }) };
      return { head: head(fmtT(pk)), line: T(a.type === 'High Temperature' ? 'alerts.line.tHigh' : 'alerts.line.tLow', { plate, v: isoT(fmtT(pk)), lim: isoT(lim) }) };
    }
    case 'High Humidity':
    case 'Low Humidity': {
      const lim = a.type === 'High Humidity' ? hum.max : hum.min;
      if (pk == null) return { head: name, line: plate + ' - ' + T(a.type === 'High Humidity' ? 'alerts.text.highH0' : 'alerts.text.lowH0', { lim }) };
      const v = Math.round(pk);
      return { head: head(v + '%'), line: T(a.type === 'High Humidity' ? 'alerts.line.hHigh' : 'alerts.line.hLow', { plate, v: isoT(String(v)), lim: isoT(String(lim)) }) };
    }
    case 'Cooling Off':
      return { head: name, line: T('alerts.line.cool', { plate }) };
    case 'Condensation Risk': {
      const g = pk != null ? fmtT(pk) : '—';
      return { head: head(pk != null ? g : null), line: T('alerts.line.dew', { plate, g: isoT(g) }) };
    }
    default:
      return { head: name, line: T('alerts.line.off', { plate, t: isoT(alertTime(a.time)) }) };
  }
}
