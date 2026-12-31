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
import { litres2 } from '../shared/fuel';
import { tempBadge, tempLine, tempWords } from '../map/temp';
import { FleetMap, type MapLine, type MapPin } from './map';
import { statusMarks } from './marks';
import { Empty, Img, Share } from './parts';
import { keyOf, liveChip, type Item, type Play } from './tiles';
import { FuelUsedChip, TrackingCard } from './trackingCard';
import { fmtLocalDate } from '../shared/time';
import { ampm, ct, kmhText, kmText, statusText } from './locales';

/** Below this many vehicles the plate labels always show; above, only from zoom 13. */
const LABELS_UP_TO = 60;
const cardTime = (ms: number) =>
  ampm(
    new Date(ms)
      .toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: true })
      .toUpperCase(),
  );
const cardDay = (ms: number) => fmtLocalDate(new Date(ms));

/** The live view's message when the picked status chip has no vehicle (bug sheet 4 Dec 2026, #24):
 *  the "1 Map" layout and, since 11 Dec 2026, the 2 / 4 / 6 map layouts (`noVehicleIn`). Texts in
 *  locales (`fleet.noVehicleIn.<chip>`, English and Arabic). */
export const noVehicleIn = (chip: string) =>
  ct(`fleet.noVehicleIn.${chip}`, { defaultValue: ct('fleet.noVehicleInStatusText') });

export function LiveFleet({
  rows,
  chip = 'all',
  focusId,
  onFocus,
  fitKey,
  telemetryOf,
  onPin,
  toneOf,
  shareLink,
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
  /** P-0087: the link Share gives for the selected vehicle (opens Live with that vehicle) */
  shareLink?: (id: string) => string;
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
      sub: [`${statusText(r.status.id, r.status.label)} · ${kmhText(Math.round(p.speed ?? 0))}`, fuelTitle(r.fuel), tempWords(r.temp).replace(/^ · /, '')]
        .filter(Boolean)
        .join(' · '),
      label: name,
      image: r.vehicle.image,
      // Fuel design (8 Dec 2026): the tank level badge after the plate
      fuel: fuelBadge(r.fuel),
      // Temperature Monitoring (22 Dec 2026): the reading badge after the fuel badge
      temp: tempBadge(r.temp),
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
            title={ct('fleet.noVehicleInStatus')}
            text={noVehicleIn(chip)}
          />
        ) : (
          <Empty
            icon="MapPinOff"
            title={ct('fleet.noVehicleOnMap')}
            text={ct('fleet.noVehicleOnMapText')}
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
        clusterTitle={(n) => ct('fleet.clusterTitle', { n: n.toLocaleString() })}
        // IT-0082: the map's expand button opens the selected vehicle's full view (Live Tracking)
        onExpand={onPin && focused ? () => onPin(focused.id) : undefined}
        expandTitle={
          focused ? ct('common.openFullViewOf', { name: focused.vehicle.code || focused.name }) : undefined
        }
        overlay={
          focused && (
            // IT-0082: Share for the selected vehicle on the map's bottom-right, as on History
            <span className="mt-tile__share">
              <Share subject={focused.vehicle.code || focused.name} mode="live" float link={shareLink?.(focused.id)} />
            </span>
          )
        }
      />
      {cards && !showCard && (
        <div className="mt-vstrip" role="list" aria-label={ct('fleet.vehiclesOnMap')}>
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
                    <b>{ct('fleet.speedLabel')}</b> {kmhText(Math.round(p.speed ?? 0))}
                  </span>
                  {/* Fuel design (8 Dec 2026): the tank level, coloured by its state */}
                  {r.fuel && (
                    <span className="mt-vcard__fuel" style={{ color: trayFuel(r.fuel).color }}>
                      <b>{ct('fleet.fuelLabel')}</b> {trayFuel(r.fuel).text}
                    </span>
                  )}
                  {/* Temperature Monitoring (22 Dec 2026): the reading and its state, coloured by the state */}
                  {tempLine(r.temp) && (
                    <span className="mt-vcard__fuel" style={{ color: tempLine(r.temp)!.color }} title={tempLine(r.temp)!.title}>
                      <b>{ct('fleet.tempLabel')}</b> <bdi>{tempLine(r.temp)!.text}</bdi>
                    </span>
                  )}
                  <span className="mt-vcard__status">{statusText(r.status.id, r.status.label)}</span>
                </span>
                <span className="mt-vcard__strip">
                  {cardDay(Date.parse(p.ts))} <small>{cardTime(Date.parse(p.ts))}</small>
                </span>
              </button>
            );
          })}
        </div>
      )}
      {focused && <FuelUsedChip fuel={focused.fuel} day={day} />}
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
            focused ? ct('common.showVehicleInfo') : cards ? ct('fleet.hideCards') : ct('fleet.showCards')
          }
          title={
            focused ? ct('common.showVehicleInfo') : cards ? ct('fleet.hideCards') : ct('fleet.showCards')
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
  timeOf,
  cardDates,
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
  /** 9 Dec 2026 (Split, Heeba): the items are ONE vehicle's days (keys `${id}|${day}`, tones
   *  sd0…sd7), all drawn alike in their colours with their own flags, marks and pin; no day is
   *  selected. `timeOf` gives each day's moment on the shared header clock (same time of day). */
  timeOf?: (key: string) => number | undefined;
  /** 9 Dec 2026 (Heeba): Split off, several days: Tracking › Track History's own "Selected History
   *  Dates" in the card (each day's time range; a click picks the day) */
  cardDates?: {
    dates: { day: string; range: string; noData: boolean }[];
    active: number;
    onDate: (i: number) => void;
  };
}) {
  const [minimized, setMinimized] = useState(false);
  // IT-0082: a pin click opens the info card again, even when it is minimised
  const [openKey, setOpenKey] = useState(0);
  const split = items.some((i) => i.day);
  const moved = items.filter((i) => (days.get(keyOf(i))?.trips.length ?? 0) > 0);
  const timeAt = (k: string, day: Day) => timeOf?.(k) ?? playOf(k)?.t ?? day.trips[0]!.start;
  if (!moved.length)
    return (
      <div className="mt-fleet">
        <Empty
          icon="Route"
          title={ct('common.noTripsOnDay')}
          text={ct('fleet.noneMoved', { date: longDay(date) })}
        />
      </div>
    );
  const lines: MapLine[] = [];
  const pins: MapPin[] = [];
  for (const it of moved) {
    const k = keyOf(it);
    const day = days.get(k)!;
    const t = timeAt(k, day);
    const at = positionAt(day, t);
    // Split: each day's pin and flags carry its date
    const name = it.day ? `${it.code || it.row.name} · ${longDay(it.day)}` : it.code || it.row.name;
    // Fuel design (8 Dec 2026): the day's fuel record, its level at the replay moment
    const rec = dayRecord(it.row.fuel, it.row.fuelYesterday, it.day ?? date);
    const level = levelAt(rec, day, t);
    day.trips.forEach((tr) =>
      lines.push({
        id: `${k}-${tr.id}`,
        tone: it.tone,
        variant: 'route',
        points: tr.points.map((x) => x.at),
      }),
    );
    lines.push({
      id: `${k}-played`,
      tone: it.tone,
      variant: 'done',
      points: playedPath(day.trips, t, at.at),
    });
    // IT-0077: Vehicle Status marks shared with the History mini maps (Running and Towed added)
    const marks = statusMarks(day, {
      key: k,
      name,
      statuses,
      stopLimit,
      tone: it.tone,
      overspeedKmh: it.row.vehicle.profile?.overspeedKmh,
    });
    lines.unshift(...marks.lines);
    pins.push(...marks.pins);
    if (split || k === focusId) {
      // Fuel design: refuel / theft / leakage pins along the selected vehicle's route
      for (const f of fuelPins(rec, day, t))
        pins.push({
          id: `${k}-${f.id}`,
          at: f.at,
          heading: null,
          title: f.title,
          fuelDrop: { color: f.color, done: f.done },
        });
      const first = day.trips[0]!;
      const last = day.trips[day.trips.length - 1]!;
      pins.push({
        id: `${k}-start`,
        at: first.points[0]!.at,
        tone: 'green',
        heading: null,
        moving: false,
        glyph: 'flag',
        size: 22,
        title: ct('fleet.start', { name }),
        sub: clock12(first.start),
      });
      if (!last.ongoing)
        pins.push({
          id: `${k}-end`,
          at: last.points[last.points.length - 1]!.at,
          tone: 'dark',
          heading: null,
          moving: false,
          glyph: 'flag',
          size: 22,
          title: ct('fleet.end', { name }),
          sub: clock12(last.end),
        });
    }
    pins.push({
      id: `${k}-vehicle`,
      at: at.at,
      tone: it.tone,
      heading: at.heading,
      moving: at.moving,
      selected: !split && k === focusId,
      title: name,
      sub: [
        at.moving ? kmhText(at.speed) : statusText('stopped'),
        rec && level != null ? ct('fleet.fuelAt', { l: litres2((rec.capacity * level) / 100), pct: level }) : '',
      ]
        .filter(Boolean)
        .join(' · '),
      // IT-0082: the vehicle's picture and plate chip in its pin, as on the Live single map
      image: it.image,
      // 9 Dec 2026 (Heeba): Split (Grouped) pins carry no plate chip, only the picture ring
      label: split ? '' : it.code || it.row.name,
      fuel: rec ? fuelBadge(rec, level) : undefined,
      onClick: () => {
        // IT-0082: a pin click only selects the vehicle; its card's button opens the full view
        // (Split: no day is selected, the click only opens the card again)
        if (!split) onFocus(k);
        setMinimized(false);
        setOpenKey((k) => k + 1);
      },
    });
  }
  // Split: the card shows the vehicle at the first day with trips on the shared clock
  const focused = (split ? moved[0] : moved.find((i) => keyOf(i) === focusId)) ?? null;
  const fday = focused ? days.get(keyOf(focused))! : null;
  // Split: the card's "Selected History Dates" is a legend only (colour dot, date, distance; no
  // selection) and its Running / Stopped / Idle are the days together
  const splitDates = split
    ? items.map((i) => {
        const d = days.get(keyOf(i));
        return {
          day: longDay(i.day!),
          range: d?.trips.length ? kmText(d.summary.distanceKm) : ct('fleet.noTrips'),
          noData: !d?.trips.length,
        };
      })
    : undefined;
  const sum = (f: (d: Day) => number) =>
    moved.reduce((n, i) => n + f(days.get(keyOf(i))!), 0);
  const summary =
    fday && split
      ? {
          ...fday.summary,
          runningMin: sum((d) => d.summary.runningMin),
          stopMin: sum((d) => d.summary.stopMin),
          idleMin: sum((d) => d.summary.idleMin),
        }
      : fday?.summary;
  const t = focused && fday ? timeAt(keyOf(focused), fday) : 0;
  const at = fday ? positionAt(fday, t) : null;
  const profile: Profile | null = focused ? focused.row.vehicle.profile : null;
  const limit = profile?.overspeedKmh ?? 120;
  return (
    <div className="mt-fleet is-hist">
      <FleetMap
        fitKey={`hist:${moved.map(keyOf).join(',')}:${date}`}
        lines={lines}
        pins={pins}
        // IT-0082: an expand button under the map controls (as on Live) opens the selected
        // vehicle's full view (Track History); no speed chip on the map
        onExpand={onPin && focused ? () => onPin(keyOf(focused)) : undefined}
        expandTitle={focused ? ct('common.openFullViewOf', { name: focused.code || focused.row.name }) : undefined}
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
                {ct('fleet.selectHint')}
              </p>
            )}
          </>
        }
      />
      {focused && fday && at && (
        <FuelUsedChip
          fuel={dayRecord(focused.row.fuel, focused.row.fuelYesterday, focused.day ?? date)}
          progress={progressOf(fday, t)}
          day={fday}
          stopLimit={stopLimit}
        />
      )}
      {/* IT-0082: the playback is in the page header (after the title), as on Tracking */}
      {focused &&
        fday &&
        at &&
        (minimized ? (
          <button
            type="button"
            className="mt-tcard-restore"
            onClick={() => setMinimized(false)}
            aria-label={ct('common.showVehicleInfo')}
            title={ct('common.showVehicleInfo')}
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
            summary={summary ?? null}
            fuelPct={levelAt(dayRecord(focused.row.fuel, focused.row.fuelYesterday, focused.day ?? date), fday, t)}
            fuel={
              dayRecord(focused.row.fuel, focused.row.fuelYesterday, focused.day ?? date) ??
              (focused.row.fuel && !focused.row.fuel.hasSensor ? focused.row.fuel : undefined)
            }
            fuelProgress={progressOf(fday, t)}
            openKey={openKey}
            dates={splitDates ?? cardDates?.dates}
            legend={split}
            activeDate={split ? undefined : cardDates?.active}
            onDate={split ? undefined : cardDates?.onDate}
          />
        ))}
    </div>
  );
}

export { liveChip };
