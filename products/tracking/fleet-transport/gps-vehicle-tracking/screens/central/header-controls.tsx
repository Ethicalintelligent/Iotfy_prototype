// IT-0069 (Heeba's approved prototype iterations/IT-0069): Centralized Tracking's controls in the
// IoTIFY header row, as on Tracking (the product's recorded header exception, CLAUDE.md): the status
// pills after the title (Live only, as on Tracking) and the Live / History switch between the header
// search and the bell, in Tracking's switch style with the labels "Live" and "History".
import { HeaderSlot } from '@iotify/app-kit';
import { StatusPills, type PillKey } from '../shared/StatusPills';
import { Icon, stTheme } from '../smart-track/kit';
import { ct } from './locales';

/** The page's status ids → the pill keys (as Tracking's PILL_OF). */
export const PILL_OF: Record<string, PillKey> = {
  moving: 'running',
  stopped: 'stopped',
  idle: 'idle',
  offline: 'notrans',
  overspeed: 'over',
  towed: 'towed',
  never: 'ytt',
};
export const CHIP_OF: Record<PillKey, string> = {
  all: 'all',
  running: 'moving',
  stopped: 'stopped',
  idle: 'idle',
  notrans: 'offline',
  over: 'overspeed',
  towed: 'towed',
  ytt: 'never',
};

// The header controls carry the page's style scope; the scope's page rules (height, background,
// overflow) must not apply to them (as Tracking's header controls).
// read at each render: the theme can change while the page is open (Application Settings)
const headerScope = () => ({ className: 'st-central', 'data-st': '', 'data-theme': stTheme() });
const headerBox = {
  lineHeight: 'normal',
  fontSize: 16,
  fontWeight: 400,
  fontVariantNumeric: 'normal',
  position: 'relative',
  height: 'auto',
  overflow: 'visible',
  background: 'transparent',
  alignItems: 'center',
  zIndex: 20,
} as const;

const GRAD = 'linear-gradient(90deg,var(--st-a-green, #009863) 0%,var(--st-a-teal, #005965) 100%)';
const TABS = [
  { id: 'live', label: 'header.live', icon: 'Navigation' },
  { id: 'history', label: 'header.history', icon: 'Route' },
] as const;

export function CentralHeader({
  mode,
  active,
  counts,
  onPick,
  onMode,
}: {
  mode: 'live' | 'history';
  active: PillKey;
  counts: Partial<Record<PillKey, number>>;
  onPick: (k: PillKey) => void;
  onMode: (m: 'live' | 'history') => void;
}) {
  return (
    <>
      {mode === 'live' && (
        <HeaderSlot side="left">
          <section
            aria-label={ct('header.statusFilter')}
            {...headerScope()}
            style={{ ...headerBox, display: 'flex' }}
          >
            <StatusPills page="central" active={active} counts={counts} onPick={onPick} />
          </section>
        </HeaderSlot>
      )}
      <HeaderSlot side="right">
        <section
          aria-label={ct('header.trackingMode')}
          {...headerScope()}
          style={{ ...headerBox, display: 'flex', margin: 0, marginInlineEnd: 6 }}
        >
          <div
            role="group"
            aria-label={ct('header.trackingMode')}
            style={{
              flexShrink: 0,
              height: 26,
              boxSizing: 'border-box',
              display: 'flex',
              gap: 2,
              padding: 2,
              borderRadius: 8,
              background: 'var(--stx-bg-ffffff, #fff)',
              boxShadow: 'inset 0 0 0 1.5px var(--stx-ln-e3e6ea, #E3E6EA)',
            }}
          >
            {TABS.map((t) => {
              const on = mode === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={on}
                  title={ct(t.label)}
                  onClick={() => onMode(t.id)}
                  style={{
                    height: 22,
                    border: 'none',
                    borderRadius: 6,
                    padding: '0 8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontSize: 11,
                    lineHeight: 'normal',
                    fontWeight: on ? 700 : 600,
                    whiteSpace: 'nowrap',
                    background: on ? GRAD : 'transparent',
                    color: on ? '#fff' : 'var(--stx-fg-3d4a5c, #3D4A5C)',
                  }}
                >
                  <Icon name={t.icon} size={11} />
                  {ct(t.label)}
                </button>
              );
            })}
          </div>
        </section>
      </HeaderSlot>
    </>
  );
}
