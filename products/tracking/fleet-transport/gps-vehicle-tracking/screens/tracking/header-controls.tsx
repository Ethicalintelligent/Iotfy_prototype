// IT-0053 (Heeba's approved prototype IT-0046): Tracking's controls in the IoTIFY header row (the
// product's recorded header exception, CLAUDE.md): the status pills after the title, and the
// Live Track / Track History switch between the header search and the bell.
import { HeaderSlot } from '@iotify/app-kit';
import { StatusPills, type PillKey } from '../shared/StatusPills';
import { Icon } from './icon';
import { T } from './locales';
import { stTheme } from '../smart-track/kit';

const SCOPE = 'st-tracking';
const GRAD = 'linear-gradient(90deg,var(--st-a-green, #009863) 0%,var(--st-a-teal, #005965) 100%)';

/** The page's status ids → the pill keys. */
export const PILL_OF: Record<string, PillKey> = {
  moving: 'running',
  stopped: 'stopped',
  idle: 'idle',
  offline: 'notrans',
  overspeed: 'over',
  towed: 'towed',
  never: 'ytt',
};

// The header controls carry the page's style scope (as Grid View's); the scope's page rules
// (height, background, overflow) must not apply to them.
// read at each render: the theme can change while the page is open (Application Settings)
const headerScope = () => ({ className: SCOPE, 'data-st': '', 'data-theme': stTheme() });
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

const TABS = [
  { id: 'live', key: 'tabs.live', icon: 'Navigation' },
  { id: 'history', key: 'tabs.history', icon: 'Route' },
] as const;

export function TrackingHeader({
  active,
  counts,
  onPick,
  tab,
  onTab,
}: {
  active: PillKey;
  counts: Partial<Record<PillKey, number>>;
  onPick: (k: PillKey) => void;
  tab: 'live' | 'history';
  onTab: (t: 'live' | 'history') => void;
}) {
  return (
    <>
      {/* IT-0055: in Track History the history timeline (ported/timeline.tsx) takes their place */}
      {tab === 'live' && (
        <HeaderSlot side="left">
          <section aria-label={T('tabs.statusFilter')} {...headerScope()} style={{ ...headerBox, display: 'flex' }}>
            <StatusPills page="tracking" active={active} counts={counts} onPick={onPick} />
          </section>
        </HeaderSlot>
      )}
      <HeaderSlot side="right">
        <section
          aria-label={T('tabs.view')}
          {...headerScope()}
          style={{ ...headerBox, display: 'flex', marginInlineEnd: 6 }}
        >
          <div
            role="group"
            aria-label={T('tabs.view')}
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
              const on = tab === t.id,
                label = T(t.key);
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={on}
                  title={label}
                  onClick={() => onTab(t.id)}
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
                  <Icon name={t.icon} size={11} style={{ display: 'block' }} />
                  {label}
                </button>
              );
            })}
          </div>
        </section>
      </HeaderSlot>
    </>
  );
}
