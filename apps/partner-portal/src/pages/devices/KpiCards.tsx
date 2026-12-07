// Clickable summary cards (same markup and look as the Admin Console's Inventory cards, app-kit's
// ak-hwkpi styles). A click filters the device list; a second click, or the first card, clears it.
// The Admin Console has its own copy (apps cannot import each other); moving this to
// @iotify/app-kit needs the core owner's approval.
import { Icon, IconTile, type Hue, type IconName } from '@iotify/ui';

export interface Kpi {
  /** The filter the card sets ('' = no filter). */
  key: string;
  label: string;
  value: number | string;
  icon: IconName;
  hue: Hue;
}

export function KpiCards({
  cards,
  active,
  onPick,
}: {
  cards: Kpi[];
  active: string;
  onPick: (key: string) => void;
}) {
  return (
    <div className="ak-hwkpis">
      {cards.map((k) => {
        const on = k.key ? active === k.key : !active;
        return (
          <button
            key={k.label}
            type="button"
            className={`ui-card ak-hwkpi${on ? ' is-on' : ''}`}
            aria-pressed={on}
            title={k.key ? `Show only: ${k.label}` : 'Show all'}
            onClick={() => onPick(on ? '' : k.key)}
          >
            <IconTile icon={k.icon} hue={k.hue} size="lg" />
            <span className="ak-hwkpi__text">
              <span className="ak-hwkpi__label">{k.label}</span>
              <b className="ak-hwkpi__value">{k.value}</b>
            </span>
            <Icon name="filter" size={16} />
          </button>
        );
      })}
    </div>
  );
}
