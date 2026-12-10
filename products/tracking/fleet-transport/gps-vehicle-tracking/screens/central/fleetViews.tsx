// IT-0036. The "1 Map" layout: every vehicle on one map, live (original: rJ) and replay (original: sJ).
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../smart-track/kit';
import {
  analyse,
  clock12,
  isoDay,
  longDay,
  playedPath,
  positionAt,
  replayWindow,
  type Day,
} from './analysis';
import { historyPoints, type Profile, type Telemetry } from './demo';
import type { Row } from './fleet';
import { dayRecord, fuelBadge, fuelPins, fuelTitle, levelAt, progressOf, trayFuel } from './fuel';
import { FleetMap, type MapLine, type MapPin } from './map';
import { statusMarks } from './marks';
import { Empty, Img, Share } from './parts';
import { liveChip, type Item, type Play } from './tiles';
import { TrackingCard } from './trackingCard';

/** Below this many vehicles the plate labels always show; above, only from zoom 13. */
const LABELS_UP_TO = 60;
const cardTime = (ms: number) =>
  new Date(ms)
    .toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: true })
    .toUpperCase();
const cardDay = (ms: number) =>
  new Date(ms).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

/** The live map's message when the picked status chip has no vehicle (bug sheet 4 Dec 2026, #24). */
const NO_VEHICLE_IN: Record<string, string> = {
  moving: 'No vehicle is running right now.',
  stopped: 'No vehicle is stopped right now.',
  idle: 'No vehicle is idle right now.',
  overspeed: 'No vehicle is overspeeding right now.',
  towed: 'No vehicle is being towed right now.',
  offline: 'No vehicle is in No Transmit right now.',
  never: 'Every vehicle has sent a position.',
};

export function LiveFleet({
  rows,
  chip = 'all',
  focusId,
  onFocus,
  fitKey,
  telemetryOf,
  onPin,
  toneOf,
}: {
  rows: Row[];
  /** The status chip the rows were picked by ("all": none). */
  chip?: string;
  focusId: string | null;
  onFocus: (id: string | null) => void;
  fitKey: string;
  telemetryOf: (id: string) => Telemetry | undefined;
  /** IT-0077: a click on a vehicle pin opens Grid View's vehicle popup (Live Tracking). */
  onPin?: (id: string) => void;
  /** IT-0082: each picked vehicle's own colour (its route on the single map) */
  toneOf?: (id: string) => string | undefined;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [minimized, setMinimized] = useState(false);
  // IT-0082: a pin click opens the info card again, even when it is minimised
  const [openKey, setOpenKey] = useState(0);
  const [cards, setCards] = useState(false);
  // IT-0082 (7 Dec 2026, Heeba): the info card is open by default: with no vehicle picked on the
  // map, the first vehicle on the map is the selected one
  const focused =
    (focusId ? rows.find((r) => r.id === focusId) : undefined) ??
    rows.find((r) => r.position) ??
    null;
  const today = isoDay(new Date());
  const day = useMemo(() => {
    if (!focused) return null;
    const w = replayWindow(today);
    return analyse(historyPoints(focused.id, w.from.getTime(), w.to.getTime()), {
      rangeEnd: w.to.getTime(),
      profile: focused.vehicle.profile,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused?.id, today]);
  const pick = (id: string) => {
    onFocus(id);
    setMinimized(false);
    setCards(false);
  };
  const placed = rows.filter((r) => r.position);
  const pins: MapPin[] = placed.map((r) => {
    const p = r.position!;
    const name = r.vehicle.code || r.name;
    return {
      id: r.id,
      at: [p.lat, p.lng],
      tone: r.status.tone,
      heading: p.heading ?? null,
      moving: r.status.id === 'moving' || r.status.id === 'overspeed' || r.status.id === 'towed',
      selected: r.id === focused?.id,
      title: name,
      sub: [`${r.status.label} · ${Math.round(p.speed ?? 0)} km/h`, fuelTitle(r.fuel)]
        .filter(Boolean)
        .join(' · '),
      label: name,
      image: r.vehicle.image,
      // Fuel design (8 Dec 2026): the tank level badge after the plate
      fuel: fuelBadge(r.fuel),
      // IT-0082: a pin click only selects the vehicle; its card's button opens the full view
      onClick: () => {
        pick(r.id);
        setOpenKey((k) => k + 1);
      },
    };
  });
  const lines: MapLine[] =
    focused && day
      ? day.trips.map((t) => ({
          id: `trail-${t.id}`,
          // IT-0082: today's route solid (white edge, glow) in the vehicle's own colour, as the
          // History single map (the mini maps draw it grey)
          tone: toneOf?.(focused.id) ?? 'slate',
          variant: 'route',
          points: t.points.map((x) => x.at),
        }))
      : [];
  const fp = focused?.position;
  const showCard = !!focused && !minimized;

  if (!placed.length)
    return (
      <div className="mt-fleet">
        {!rows.length && chip !== 'all' ? (
          <Empty
            icon="MapPinOff"
            title="No vehicle in this status"
            text={NO_VEHICLE_IN[chip] ?? 'No vehicle is in this status right now.'}
          />
        ) : (
          <Empty
            icon="MapPinOff"
            title="No vehicle on the map"
            text="None of the vehicles in view has reported a position yet."
          />
        )}
      </div>
    );
  return (
    <div ref={box} className="mt-fleet">
      <FleetMap
        fitKey={fitKey}
        lines={lines}
        pins={pins}
        follow={fp ? [fp.lat, fp.lng] : null}
        labels={placed.length <= LABELS_UP_TO ? 'always' : 'zoom'}
        fullscreenOf={box}
        clustered
        clusterTitle={(n) => `${n.toLocaleString()} vehicles`}
        // IT-0082: the map's expand button opens the selected vehicle's full view (Live Tracking)
        onExpand={onPin && focused ? () => onPin(focused.id) : undefined}
        expandTitle={
          focused ? `Open full view · ${focused.vehicle.code || focused.name}` : undefined
        }
        overlay={
          focused && (
            // IT-0082: Share for the selected vehicle on the map's bottom-right, as on History
            <span className="mt-tile__share">
              <Share subject={focused.vehicle.code || focused.name} mode="live" float />
            </span>
          )
        }
      />
      {cards && !showCard && (
        <div className="mt-vstrip" role="list" aria-label="Vehicles on the map">
          {placed.map((r) => {
            const p = r.position!;
            return (
              <button
                key={r.id}
                type="button"
                role="listitem"
                className={`mt-vcard tone-${r.status.tone}`}
                onClick={() => pick(r.id)}
              >
                <Img
                  src={r.vehicle.image}
                  alt=""
                  width={52}
                  height={38}
                  className="mt-vcard__img"
                  fallback={
                    <span className="mt-vcard__img mt-vcard__img--ph">
                      <Icon name="Truck" size={18} />
                    </span>
                  }
                />
                <span className="mt-vcard__text">
                  <strong>
                    <bdi>{r.vehicle.code || r.name}</bdi>
                  </strong>
                  <span>
                    <b>Speed:</b> {Math.round(p.speed ?? 0)} km/h
                  </span>
                  {/* Fuel design (8 Dec 2026): the tank level, coloured by its state */}
                  <span className="mt-vcard__fuel" style={{ color: trayFuel(r.fuel).color }}>
                    <b>Fuel:</b> {trayFuel(r.fuel).text}
                  </span>
                  <span className="mt-vcard__status">{r.status.label}</span>
                </span>
                <span className="mt-vcard__strip">
                  {cardDay(Date.parse(p.ts))} <small>{cardTime(Date.parse(p.ts))}</small>
                </span>
              </button>
            );
          })}
        </div>
      )}
      {showCard && focused && (
        // IT-0082: Tracking's own vehicle info card
        <TrackingCard
          mode="live"
          row={focused}
          status={focused.status.id}
          speed={Math.round(fp?.speed ?? 0)}
          at={fp ? Date.parse(fp.ts) : null}
          location={fp ? [fp.lat, fp.lng] : null}
          ignition={fp?.ignition ?? null}
          odometerKm={telemetryOf(focused.id)?.odometerKm ?? focused.vehicle.odometerKm}
          telemetry={telemetryOf(focused.id)}
          summary={day?.summary ?? null}
          fuelPct={focused.fuel?.hasSensor && !focused.fuel.noData ? focused.fuel.levelPct : undefined}
          fuel={focused.fuel}
          openKey={openKey}
        />
      )}
      {!showCard && (
        <button
          type="button"
          className={`mt-bottom-toggle ${cards && !focused ? 'is-open' : ''}`}
          onClick={() => (focused ? setMinimized(false) : setCards((c) => !c))}
          aria-expanded={focused ? false : cards}
          aria-label={
            focused ? 'Show vehicle info' : cards ? 'Hide vehicle cards' : 'Show vehicle cards'
          }
          title={
            focused ? 'Show vehicle info' : cards ? 'Hide vehicle cards' : 'Show vehicle cards'
          }
        >
          <Icon name="ChevronUp" size={16} />
        </button>
      )}
      {/* live connection chip: the original shows "Reconnecting…" only while offline */}
    </div>
  );
}

export function HistoryFleet({
  items,
  days,
  date,
  playOf,
  focusId,
  onFocus,
  statuses,
  stopLimit,
  telemetryOf,
  onPin,
  tools,
  share,
}: {
  items: Item[];
  days: Map<string, Day | null>;
  date: string;
  playOf: (id: string) => Play | null;
  focusId: string | null;
  onFocus: (id: string) => void;
  statuses: string[];
  stopLimit: number;
  telemetryOf: (id: string) => Telemetry | undefined;
  /** IT-0077: a click on a vehicle pin also opens Grid View's vehicle popup (Track History). */
  onPin?: (id: string) => void;
  /** IT-0082: as the mini maps: tools on the map's top-right (Distance & Duration, Alerts) */
  tools?: ReactNode;
  /** IT-0082: as the mini maps: Share on the map's bottom-right */
  share?: ReactNode;
}) {
  const [minimized, setMinimized] = useState(false);
  // IT-0082: a pin click opens the info card again, even when it is minimised
  const [openKey, setOpenKey] = useState(0);
  const moved = items.filter((i) => (days.get(i.row.id)?.trips.length ?? 0) > 0);
  if (!moved.length)
    return (
      <div className="mt-fleet">
        <Empty
          icon="Route"
          title="No trips on this day"
          text={`None of the selected vehicles moved on ${longDay(date)}.`}
        />
      </div>
    );
  const lines: MapLine[] = [];
  const pins: MapPin[] = [];
  for (const it of moved) {
    const day = days.get(it.row.id)!;
    const t = playOf(it.row.id)?.t ?? day.trips[0]!.start;
    const at = positionAt(day, t);
    const name = it.code || it.row.name;
    // Fuel design (8 Dec 2026): the day's fuel record, its level at the replay moment
    const rec = dayRecord(it.row.fuel, it.row.fuelYesterday, date);
    const level = levelAt(rec, day, t);
    day.trips.forEach((tr) =>
      lines.push({
        id: `${it.row.id}-${tr.id}`,
        tone: it.tone,
        variant: 'route',
        points: tr.points.map((x) => x.at),
      }),
    );
    lines.push({
      id: `${it.row.id}-played`,
      tone: it.tone,
      variant: 'done',
      points: playedPath(day.trips, t, at.at),
    });
    // IT-0077: Vehicle Status marks shared with the History mini maps (Running and Towed added)
    const marks = statusMarks(day, { key: it.row.id, name, statuses, stopLimit, tone: it.tone });
    lines.unshift(...marks.lines);
    pins.push(...marks.pins);
    if (it.row.id === focusId) {
      // Fuel design: refuel / theft / leakage pins along the selected vehicle's route
      for (const f of fuelPins(rec, day, t))
        pins.push({
          id: `${it.row.id}-${f.id}`,
          at: f.at,
          heading: null,
          title: f.title,
          fuelDrop: { color: f.color, done: f.done },
        });
      const first = day.trips[0]!;
      const last = day.trips[day.trips.length - 1]!;
      pins.push({
        id: `${it.row.id}-start`,
        at: first.points[0]!.at,
        tone: 'green',
        heading: null,
        moving: false,
        glyph: 'flag',
        size: 22,
        title: `${name} · Start`,
        sub: clock12(first.start),
      });
      if (!last.ongoing)
        pins.push({
          id: `${it.row.id}-end`,
          at: last.points[last.points.length - 1]!.at,
          tone: 'dark',
          heading: null,
          moving: false,
          glyph: 'flag',
          size: 22,
          title: `${name} · End`,
          sub: clock12(last.end),
        });
    }
    pins.push({
      id: `${it.row.id}-vehicle`,
      at: at.at,
      tone: it.tone,
      heading: at.heading,
      moving: at.moving,
      selected: it.row.id === focusId,
      title: name,
      sub: [
        at.moving ? `${at.speed} km/h` : 'Stopped',
        rec && level != null ? `Fuel ${Math.round((rec.capacity * level) / 100)} L · ${level}%` : '',
      ]
        .filter(Boolean)
        .join(' · '),
      // IT-0082: the vehicle's picture and plate chip in its pin, as on the Live single map
      image: it.image,
      label: name,
      fuel: rec ? fuelBadge(rec, level) : undefined,
      onClick: () => {
        // IT-0082: a pin click only selects the vehicle; its card's button opens the full view
        onFocus(it.row.id);
        setMinimized(false);
        setOpenKey((k) => k + 1);
      },
    });
  }
  const focused = moved.find((i) => i.row.id === focusId) ?? null;
  const fday = focused ? days.get(focused.row.id)! : null;
  const play = focused ? playOf(focused.row.id) : null;
  const t = play?.t ?? fday?.trips[0]?.start ?? 0;
  const at = fday ? positionAt(fday, t) : null;
  const profile: Profile | null = focused ? focused.row.vehicle.profile : null;
  const limit = profile?.overspeedKmh ?? 120;
  return (
    <div className="mt-fleet is-hist">
      <FleetMap
        fitKey={`hist:${moved.map((i) => i.row.id).join(',')}:${date}`}
        lines={lines}
        pins={pins}
        // IT-0082: an expand button under the map controls (as on Live) opens the selected
        // vehicle's full view (Track History); no speed chip on the map
        onExpand={onPin && focused ? () => onPin(focused.row.id) : undefined}
        expandTitle={focused ? `Open full view · ${focused.code || focused.row.name}` : undefined}
        overlay={
          <>
            {/* IT-0082: no "Replay · date" chip (the date is in the vehicle bar); tools and Share
                where the mini maps have them */}
            {tools && <span className="mt-mtools">{tools}</span>}
            {/* IT-0082: Share always shows (also while the replay plays) */}
            {share && <span className="mt-tile__share">{share}</span>}
            {!focused && (
              <p className="mt-fleet__hint">
                <Icon name="MousePointerClick" size={14} />
                Select a vehicle on the map to see its replay details
              </p>
            )}
          </>
        }
      />
      {/* IT-0082: the playback is in the page header (after the title), as on Tracking */}
      {focused &&
        fday &&
        at &&
        (minimized ? (
          <button
            type="button"
            className="mt-tcard-restore"
            onClick={() => setMinimized(false)}
            aria-label="Show vehicle info"
            title="Show vehicle info"
          >
            <Icon name="ChevronUp" size={16} />
          </button>
        ) : (
          // IT-0082: Tracking's own vehicle info card
          <TrackingCard
            mode="history"
            row={focused.row}
            status={at.moving ? (at.speed > limit ? 'overspeed' : 'moving') : 'stopped'}
            speed={at.moving ? at.speed : 0}
            at={t}
            location={at.at}
            ignition={null}
            odometerKm={telemetryOf(focused.row.id)?.odometerKm ?? focused.row.vehicle.odometerKm}
            telemetry={telemetryOf(focused.row.id)}
            summary={fday.summary}
            fuelPct={levelAt(dayRecord(focused.row.fuel, focused.row.fuelYesterday, date), fday, t)}
            fuel={
              dayRecord(focused.row.fuel, focused.row.fuelYesterday, date) ??
              (focused.row.fuel && !focused.row.fuel.hasSensor ? focused.row.fuel : undefined)
            }
            fuelProgress={progressOf(fday, t)}
            openKey={openKey}
          />
        ))}
    </div>
  );
}

export { liveChip };
