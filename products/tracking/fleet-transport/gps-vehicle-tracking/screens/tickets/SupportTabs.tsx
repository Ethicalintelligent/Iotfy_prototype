// Call Support / Live Chat / Email Support as tabs at the top of each of the three pop-ups (16 Dec 2026,
// the brief #3): one look and active state in all three, outside the scrolling content, and a tab
// switches to the other pop-up without closing (SupportCentre swaps them in place, no slide-in).
// 16 Dec 2026, Heeba: icons only, in the pop-up header before the close button (name on hover).
import { useT } from '@iotify/ui';
import { channel, NS } from './locales';
import { ScIcon } from './SupportCentre';

export type SupportTab = 'call' | 'chat' | 'email';
const TABS: SupportTab[] = ['call', 'chat', 'email'];

export function SupportTabs({ active, onPick }: { active: SupportTab; onPick: (t: SupportTab) => void }) {
  const tx = useT(NS);
  return (
    <div className="sc-tabs sc-tabs--head" role="tablist" aria-label={tx('sc.contact')}>
      {TABS.map((id) => {
        const ch = channel(id);
        const on = id === active;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={on}
            className={`sc-tabs__tab${on ? ' is-on' : ''}`}
            title={ch.title}
            aria-label={ch.title}
            onClick={() => !on && onPick(id)}
          >
            <ScIcon name={ch.icon} size={15} />
          </button>
        );
      })}
    </div>
  );
}
