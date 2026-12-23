// Grid View card (approved design): front (picture, name · plate, status, operator, 10 indicators,
// Speed / Odometer / Location, date tab, actions, Sensors button) and back (IT-0055: the vehicle's
// eligible sensors as tiles by category, flip-back button). Sizes and colours are the design's own, inline.
import type { CSSProperties, ReactNode } from 'react';
import { activeLanguage, useT } from '@iotify/ui';
import { Icon, Indicator, OperatorIcon, type IconName } from './icons';
import { cardLook, type CardLook } from './cardLook';
import { operatorText, statusText, type GridVehicle } from './model';
import { ActionIcon, type PopupKind } from './popups/Frame';
import { BACK_CATEGORIES, backTiles, type BackCategory } from './cardBack';
import { fuelFg, fuelText } from './fuel';
import { useFuelMonitoring } from '../shared/fuelAccess';
import './card-back.css';
import './rtl.fix.css';
import { gt, NS, unitText, valueText } from './locales';

/** Card actions: each opens its popup on the Grid View page (IT-0055; was: the matching page). */
export interface CardAction {
  /** the English name (also the React key); shown through `actionText` */
  label: string;
  icon: IconName;
  /** the popup (tab) to open; 'history' = the vehicle popup on its Track History tab */
  kind: PopupKind;
  danger?: boolean;
}
/** `fuel` = the company has Fuel Monitoring (N005); without it there is no Fuel details action. */
export function actionsOf(v: GridVehicle, fuel = true): CardAction[] {
  const list: CardAction[] = [
    { label: 'Vehicle details', icon: 'details', kind: 'details' },
    // design of 10 Dec 2026: Fuel details, second, right after Vehicle details
    { label: 'Fuel details', icon: 'fuel', kind: 'fuel' },
    // temperature add-on (11 Dec 2026): Temperature details, right after Fuel details
    { label: 'Temperature details', icon: 'temp', kind: 'temp' },
    { label: 'Live monitor', icon: 'live', kind: 'live' },
    // IT-0055 (30 Nov): Track History has its own card icon, right after Live Monitor
    { label: 'Track history', icon: 'history', kind: 'history' },
    { label: 'Nearby vehicles', icon: 'nearby', kind: 'nearby' },
    { label: 'Vehicle report', icon: 'report', kind: 'report' },
  ];
  if (!fuel) list.splice(1, 1);
  if (v.immobilizer) list.push({ label: 'Immobilizer', icon: 'immob', kind: 'immob', danger: true });
  list.push({ label: 'Settings', icon: 'settings', kind: 'settings' });
  return list;
}
/** A card action's name in the language shown (render time). */
export const actionText = (a: Pick<CardAction, 'kind' | 'label'>) => gt('actions.' + a.kind, { defaultValue: a.label });

const LIGHT: CSSProperties = { fontWeight: 500, color: 'var(--stx-fg-6b7685, #6B7685)' };

/**
 * P-0079: the plate first, dark and bold; the operator's Tag ID (`name`) after it, light. No Tag ID: only
 * the plate, no "·" left over. No plate: "—". The call sign is never shown.
 */
export function NamePlate({ v }: { v: Pick<GridVehicle, 'name' | 'plate'> }) {
  return (
    <>
      <bdi>{v.plate || '—'}</bdi>
      {v.name ? (
        <>
          {' '}
          <span style={LIGHT}>· <bdi>{v.name}</bdi></span>
        </>
      ) : null}
    </>
  );
}

const FLIP_BUTTON: CSSProperties = {
  border: 'none',
  borderRadius: 8,
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: 11.5,
  fontWeight: 700,
  color: 'var(--stx-fg-0b7a55, #0B7A55)',
  whiteSpace: 'nowrap',
  background: 'linear-gradient(180deg,var(--stx-bg-e3f6ec, #E3F6EC) 0%,var(--stx-bg-cdefdf, #CDEFDF) 100%)',
  boxShadow: 'inset 0 0 0 1px var(--stx-ln-9ed8bf, #9ED8BF),0 1px 4px rgba(3,173,134,.16)',
};

export function StatusPill({ look, style }: { look: CardLook; style: CSSProperties }) {
  const status = look.vehicle.status;
  return (
    <span
      title={gt('card.status', { status: statusText(status) })}
      style={{
        ...style,
        height: 18,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: '0 7px',
        borderRadius: 999,
        background: look.pillSoft,
        fontSize: 10.5,
        fontWeight: 600,
        color: look.pillColor,
        whiteSpace: 'nowrap',
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: look.pillColor }} />
      {statusText(status)}
    </span>
  );
}

/** The last-update tab in the bottom-left corner (in the action row on the front). */
function DateTab({ look, inRow }: { look: CardLook; inRow?: boolean }) {
  const place: CSSProperties = inRow
    ? { alignSelf: 'flex-end', flexShrink: 0, marginInlineEnd: 2 }
    : { position: 'absolute', insetInlineStart: 0, bottom: 0 };
  return (
    <div
      title={gt('card.lastUpdate', { when: valueText(look.vehicle.lastReport) })}
      style={{
        ...place,
        height: 16,
        paddingBlock: 0,
        paddingInline: '13px 12px',
        boxSizing: 'border-box',
        // logical corner: the top corner away from the card edge (top-right in English)
        borderRadius: 0,
        borderStartEndRadius: 8,
        background: look.grad,
        display: 'flex',
        alignItems: 'center',
        gap: 5,
        fontSize: 11,
        color: '#fff',
        whiteSpace: 'nowrap',
        textShadow: '0 1px 2px rgba(1,29,50,.35)',
      }}
    >
      <b style={{ fontWeight: 700 }}>{look.dateShort || gt('card.noUpdate')}</b>
      <bdi>{look.timeShort}</bdi>
    </div>
  );
}

/** Speed / Odometer / Fuel / Location box. `fit` = sized to its content, never cut off. */
function Metric({
  title,
  icon,
  label,
  value,
  fit,
  fg = 'var(--stx-fg-0b1b2b, #0B1B2B)',
}: {
  title: string;
  icon: IconName;
  label: string;
  value: string;
  fit?: boolean;
  /** the value's colour (the fuel design colours the fuel level by its tone) */
  fg?: string;
}) {
  return (
    <div
      title={title}
      style={{
        minWidth: 0,
        boxSizing: 'border-box',
        height: 38,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: 2,
        // fuel design: four boxes, 8px inside (was 9px with three)
        padding: '0 8px',
        borderRadius: 8,
        background: 'var(--stx-bg-f5f7f9, #F5F7F9)',
        boxShadow: 'inset 0 0 0 1px var(--stx-ln-edf0f3, #EDF0F3)',
      }}
    >
      <span
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          fontSize: 10.5,
          fontWeight: 500,
          color: 'var(--stx-fg-6b7685, #6B7685)',
          lineHeight: '14px',
          whiteSpace: 'nowrap',
        }}
      >
        <span style={{ display: 'grid', placeItems: 'center', color: 'var(--stx-fg-12955f, #12955F)' }}>
          <Icon name={icon} size={12} />
        </span>
        {label}
      </span>
      <span
        style={{
          fontSize: 12,
          fontWeight: 600,
          color: fg,
          lineHeight: '16px',
          whiteSpace: 'nowrap',
          ...(fit ? {} : { overflow: 'hidden', textOverflow: 'ellipsis' }),
          // Arabic: a Latin address keeps its own direction, so it is cut at its end
          unicodeBidi: 'plaintext',
          textAlign: activeLanguage() === 'ar' ? 'right' : undefined,
        }}
      >
        {value}
      </span>
    </div>
  );
}

function CardFront({
  look,
  onAction,
  onFlip,
}: {
  look: CardLook;
  onAction: (a: CardAction) => void;
  onFlip: () => void;
}) {
  const t = useT(NS);
  const v = look.vehicle;
  const fuelOn = useFuelMonitoring();
  return (
    <>
      <div style={{ position: 'relative', height: 126 }}>
        <img
          src={v.image}
          alt=""
          className="vgv-card__pic"
          style={{
            position: 'absolute',
            insetInlineStart: 10,
            top: 18,
            width: 60,
            height: 44,
            objectFit: v.imageFit,
            objectPosition: 'left center',
          }}
        />
        <StatusPill look={look} style={{ position: 'absolute', top: 10, insetInlineEnd: 10 }} />
        <div
          style={{
            position: 'absolute',
            insetInlineStart: 80,
            top: 10,
            insetInlineEnd: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <span
            style={{
              height: 17,
              lineHeight: '17px',
              paddingInlineEnd: look.pillSpace,
              fontSize: 12.5,
              fontWeight: 700,
              color: 'var(--stx-fg-0b1b2b, #0B1B2B)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            <NamePlate v={v} />
          </span>
          <span
            title={t('card.operator', { name: operatorText(v.operator) })}
            style={{
              height: 17,
              minWidth: 0,
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              color: 'var(--stx-fg-12955f, #12955F)',
            }}
          >
            <OperatorIcon />
            <span
              style={{
                minWidth: 0,
                fontSize: 12,
                fontWeight: 600,
                color: look.opFg,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {operatorText(v.operator)}
            </span>
          </span>
          <div
            aria-label={t('card.indicators')}
            style={{ height: 20, display: 'flex', alignItems: 'center', gap: 4 }}
          >
            {look.indicators.map((i) => (
              <span
                key={i.key}
                title={i.title}
                style={{
                  position: 'relative',
                  flexShrink: 0,
                  width: 20,
                  height: 20,
                  boxSizing: 'border-box',
                  borderRadius: 6,
                  background: 'var(--stx-bg-ffffff, #fff)',
                  boxShadow: 'inset 0 0 0 1px var(--stx-ln-e3e6ea, #E3E6EA)',
                  display: 'grid',
                  placeItems: 'center',
                  color: i.color,
                }}
              >
                <Indicator icon={i.icon} />
                {i.badge && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -5,
                      insetInlineEnd: -5,
                      minWidth: 12,
                      height: 12,
                      padding: '0 2px',
                      boxSizing: 'border-box',
                      borderRadius: 999,
                      background: '#F76C09',
                      color: '#fff',
                      fontSize: 8.5,
                      fontWeight: 800,
                      lineHeight: '12px',
                      textAlign: 'center',
                    }}
                  >
                    {i.badge}
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
        <div
          aria-label={t('card.metrics')}
          style={{
            position: 'absolute',
            left: 10,
            right: 10,
            top: 80,
            height: 38,
            display: 'grid',
            // fuel design: Speed, Odometer, Fuel, Location, 6px apart
            gridTemplateColumns: v.fuel
              ? 'max-content max-content max-content minmax(0, 1fr)'
              : 'max-content max-content minmax(0, 1fr)',
            gap: v.fuel ? 6 : 8,
          }}
        >
          <Metric title={`${t('card.speed')}: ${unitText(v.speed)}`} icon="speed" label={t('card.speed')} value={unitText(v.speed)} fit />
          <Metric
            title={`${t('card.odometer')}: ${unitText(v.odometer)}`}
            icon="odo"
            label={t('card.odometer')}
            value={unitText(v.odometer)}
            fit
          />
          {v.fuel && (
            <Metric
              title={`${t('card.fuel')}: ${fuelText(v.fuel)}`}
              icon="fuel"
              label={t('card.fuel')}
              value={fuelText(v.fuel)}
              fg={fuelFg(v.fuel)}
              fit
            />
          )}
          <Metric
            title={`${t('card.location')}: ${v.location}`}
            icon="pin"
            label={t('card.location')}
            value={v.location}
          />
        </div>
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 10,
            right: 10,
            bottom: 0,
            height: 1,
            background: 'var(--stx-bg-eef0f2, #EEF0F2)',
          }}
        />
        {look.maintenance && (
          <span
            title={t('card.vehicleStatus')}
            style={{
              position: 'absolute',
              top: 32,
              insetInlineEnd: 10,
              height: 18,
              lineHeight: '18px',
              padding: '0 7px',
              borderRadius: 999,
              background: 'var(--stx-bg-fff1e6, #FFF1E6)',
              color: 'var(--stx-fg-b4530a, #B4530A)',
              fontSize: 10.5,
              fontWeight: 700,
            }}
          >
            {t('card.maintenance')}
          </span>
        )}
      </div>
      <div
        className="vgv-actrow"
        style={{
          height: 42,
          boxSizing: 'border-box',
          paddingBlock: 0,
          paddingInline: '0 10px',
          display: 'flex',
          alignItems: 'center',
          // IT-0055: 3px (was 6px) so the seven action icons and Sensors fit the row
          gap: 3,
        }}
      >
        <DateTab look={look} inRow />
        {actionsOf(v, fuelOn).map((a) => (
          <button
            key={a.label}
            type="button"
            className="h-act"
            aria-label={`${actionText(a)}: ${v.plate}`}
            title={actionText(a)}
            onClick={() => onAction(a)}
            style={{
              flexShrink: 0,
              width: 26,
              height: 26,
              border: 'none',
              borderRadius: 8,
              padding: 0,
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
              background: a.danger ? 'var(--stx-bg-fdecec, #FDECEC)' : 'var(--stx-bg-ffffff, #fff)',
              boxShadow: a.danger ? 'inset 0 0 0 1px var(--stx-ln-fbd0d0, #FBD0D0)' : 'inset 0 0 0 1px var(--stx-ln-e3e6ea, #E3E6EA)',
              color: a.danger ? 'var(--stx-fg-f90507, #F90507)' : 'var(--stx-fg-3d4a5c, #3D4A5C)',
            }}
          >
            {/* IT-0055: the developer-provided Vehicle details / Nearby icons */}
            {a.kind === 'details' || a.kind === 'nearby' ? <ActionIcon kind={a.kind} /> : <Icon name={a.icon} />}
          </button>
        ))}
        <div style={{ flex: 1 }} />
        <button
          type="button"
          className="h-sens"
          aria-label={t('card.moreDetails')}
          title={t('card.sensorsDevice')}
          onClick={onFlip}
          style={{
            flexShrink: 0,
            alignSelf: 'center',
            boxSizing: 'border-box',
            height: 26,
            lineHeight: 1,
            paddingBlock: 0,
            paddingInline: '7px 9px',
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            ...FLIP_BUTTON,
          }}
        >
          <Icon name="sensor" size={14} />
          <span className="vgv-sens-label">{t('card.sensors')}</span>
        </button>
      </div>
    </>
  );
}

const CATEGORY_ICON: Record<BackCategory, ReactNode> = {
  temp: <path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z" />,
  bt: <path d="m7 7 10 10-5 5V2l5 5L7 17" />,
  hum: (
    <path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z" />
  ),
  fuel: (
    <>
      <path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18" />
      <path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5" />
    </>
  ),
  load: (
    <>
      <circle cx="12" cy="5" r="3" />
      <path d="M6.5 8a2 2 0 0 0-1.9 1.46L2.1 18.5A2 2 0 0 0 4 21h16a2 2 0 0 0 1.93-2.54L19.4 9.5A2 2 0 0 0 17.48 8Z" />
    </>
  ),
  other: (
    <>
      <path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9" />
      <path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5" />
      <circle cx="12" cy="12" r="2" />
      <path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5" />
      <path d="M19.1 4.9C23 8.8 23 15.1 19.1 19" />
    </>
  ),
};

/** IT-0055 (2 Dec 2026): the back's sensor panel (styles in card-back.css). */
function SensorTiles({ vehicle }: { vehicle: GridVehicle }) {
  const tt = useT(NS);
  const tiles = backTiles(vehicle);
  return (
    <div className="fs-back" aria-label={tt('card.sensors')}>
      {tiles.length ? (
        tiles.map((t, i) => (
          <div key={i} className={`fs-t fs-t--${t.tone}`} title={t.title}>
            <div className="fs-h">
              <span className={`fs-ic fs-ic--${t.category}`}>
                <svg
                  viewBox="0 0 24 24"
                  width={12}
                  height={12}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ display: 'block', flex: 'none' }}
                >
                  {CATEGORY_ICON[t.category]}
                </svg>
              </span>
              {/* UMAR sheet 09-12-26, #28: no "Other" word on the back; Engine / Seat belt tiles show only their name */}
              {t.category !== 'other' && (
                <span className="fs-cat">{gt('back.' + t.category, { defaultValue: BACK_CATEGORIES.find(([k]) => k === t.category)?.[1] })}</span>
              )}
              <span className={t.category === 'other' ? 'fs-src fs-src--only' : 'fs-src'}>{t.label}</span>
            </div>
            <div className="fs-v">
              <b><bdi>{t.value}</bdi></b>
              <span className="fs-st">
                <i />
                {t.status}
              </span>
            </div>
          </div>
        ))
      ) : (
        <div className="fs-none">{tt('card.noSensors')}</div>
      )}
    </div>
  );
}

function CardBack({
  look,
  animate,
  onFlip,
  onAnimationEnd,
}: {
  look: CardLook;
  animate: boolean;
  onFlip: () => void;
  onAnimationEnd: () => void;
}) {
  const v = look.vehicle;
  return (
    <div
      className={animate ? 'vgv-flip-in' : ''}
      onAnimationEnd={onAnimationEnd}
      style={{
        height: 168,
        boxSizing: 'border-box',
        padding: 10,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        overflow: 'hidden',
      }}
    >
      <div style={{ height: 24, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
        <span
          style={{
            width: 24,
            height: 24,
            borderRadius: 6,
            background: look.grad,
            color: '#fff',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
          }}
        >
          <Icon name="sensor" size={14} />
        </span>
        <span
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: 12.5,
            fontWeight: 700,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          <NamePlate v={v} />
        </span>
        <StatusPill look={look} style={{ flexShrink: 0 }} />
      </div>
      <SensorTiles vehicle={v} />
      <button
        type="button"
        className="h-sens"
        aria-label={gt('card.backToCard')}
        title={gt('card.vehicleInfo')}
        onClick={onFlip}
        style={{
          position: 'absolute',
          insetInlineEnd: 10,
          bottom: 8,
          boxSizing: 'border-box',
          width: 30,
          height: 26,
          lineHeight: 1,
          padding: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          ...FLIP_BUTTON,
        }}
      >
        <Icon name="flip" size={14} />
      </button>
      <DateTab look={look} />
    </div>
  );
}

export interface VehicleCardProps {
  vehicle: GridVehicle;
  flipped: boolean;
  justFlipped: boolean;
  onFlip: () => void;
  onFlipShown: () => void;
  onAction: (a: CardAction) => void;
  /** 11 Dec 2026: the vehicle the Track History popup was last on (green ring, as Centralized Tracking) */
  selected?: boolean;
}

export function VehicleCard({
  vehicle,
  flipped,
  justFlipped,
  onFlip,
  onFlipShown,
  onAction,
  selected,
}: VehicleCardProps) {
  const look = cardLook(vehicle);
  return (
    <article
      className={'vgv-card h-card' + (selected ? ' is-selected' : '')}
      data-vid={vehicle.id}
      aria-label={vehicle.name ? `${vehicle.plate} ${vehicle.name}` : vehicle.plate}
      style={{
        position: 'relative',
        borderRadius: 12,
        background: 'var(--stx-bg-ffffff, #fff)',
        boxShadow: selected
          ? '0 0 0 2px #03AD86,0 4px 14px rgba(3,173,134,.25)'
          : 'inset 0 0 0 1px var(--stx-ln-e1e5ea, #E1E5EA),0 1px 2px rgba(1,29,50,.06),0 4px 14px rgba(1,29,50,.06)',
        overflow: 'hidden',
        transition: 'transform .18s ease, filter .18s ease, box-shadow .6s ease',
      }}
    >
      {flipped ? (
        <CardBack look={look} animate={justFlipped} onFlip={onFlip} onAnimationEnd={onFlipShown} />
      ) : (
        <CardFront look={look} onAction={onAction} onFlip={onFlip} />
      )}
    </article>
  );
}
