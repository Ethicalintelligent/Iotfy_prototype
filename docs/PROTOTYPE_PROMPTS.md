# Prototype change prompts (for the QA application)

The QA application is **no longer updated by merging the prototype code**. Every change made in this
prototype is written here as a **prompt**: a self-contained instruction that the QA application's team
(or their Claude) can apply in the QA application's own code, without opening the prototype.

## How to use this file (QA application team)

1. Work through the entries **in order** (oldest first). Each entry has an ID (`P-0001`, `P-0002`, …) and a
   status line you can tick in your own tracker.
2. For each entry, copy the **Prompt** block into your session in the QA application. It says what the
   user sees today, what they must see after the change, and the exact rules (calculations, texts,
   colours, edge cases).
3. Check the change with the **Acceptance checks**. They are written as steps a tester can follow.
4. **Prototype reference** lists the prototype files that hold the same change. Use it only if something
   in the prompt is unclear; the prompt is the specification.
5. **Data / backend** says what the QA application needs from its own data or backend. Where the
   prototype used demo data, the QA application must use its real data instead (and the entry says
   which field).

Texts in quotes ("Not configured", "Total odometer") are the exact English texts to show. The Arabic
texts used by the prototype are given where a new text was added.

## How to add an entry (prototype developers and their Claude)

Every piece of work done in the prototype gets an entry here, **in the same change** (bugs, new screens,
layout or text changes, data changes, new tables or columns). Rules:

- Add new entries at the end, with the next free ID. Never renumber or delete an entry; if a later
  change undoes one, add a new entry that says so and names the earlier ID.
- Write for someone who cannot see the prototype: name the page, the card or popup, the exact
  behaviour before and after, every rule and number, every text, and what happens in edge cases
  (no data, one vehicle, Arabic / right-to-left, dark theme).
- Keep the sections of the template below. "Prototype reference" is a hint, not the specification.
- Say when the prototype used demo data and which real field or table the QA application should use.

```
## P-XXXX · <page> · <short title>
- **Date / by:** <date> · <developer> (<branch>)
- **Source:** <bug sheet name and row / the developer's request>
- **Status in the prototype:** Done (checked in the browser on <date>)

### Prompt
<what the user sees now, what they must see after the change, every rule>

### Acceptance checks
1. …

### Prototype reference
- `<file>`: <what is there>

### Data / backend
<real fields to use, backend work needed, or "None">
```

---

## P-0001 · Alerts · Geofence alerts show the zone type (Preferred / Restricted)
- **Date / by:** 15 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "New Application Bug", tab "UMAR 09-12-26", S.No 12
- **Status in the prototype:** Done (checked in the browser on 15 Dec 2026)

### Prompt
On the **Alerts** page, "Geofence entry" and "Geofence exit" alerts must say which geofence they belong
to **and that geofence's zone type** (Preferred, Restricted or General, the "Geozone type" set in
Manage › Geo Configuration).

1. **Which zone an alert belongs to:** use the geofence ID the alert carries. (The prototype's demo alerts
   carry none, so it picks one of the active geofences the vehicle is associated with in Manage › Geo
   Association, always the same one for the same alert; the Dashboard's Geofence Monitoring card uses the
   same rule. The QA application must use the alert's own geofence ID.)
2. **Description column of the alert list:** "Entered <zone name> (<type> zone)" for an entry and
   "Left <zone name> (<type> zone)" for an exit, e.g. "Entered Industrial Area 2 (Restricted zone)".
   The search box and the column filter find these words too (searching "Restricted" lists the
   restricted-zone alerts).
3. **Selected alert card** (right side, above the alert's map): under the alert's line ("Entered a
   geofence" / "Left a geofence") add one line with a small pill and the zone name:
   - pill text "Restricted zone" in red tone, "Preferred zone" in green tone, "General zone" in blue tone
     (same pill style as the page's other pills, 10.5px text, 1px 8px padding);
   - then the zone name in semibold, 6px after the pill, 4px under the line above.
4. Alerts that are not geofence alerts are unchanged. A geofence alert whose zone cannot be found keeps
   its previous text and shows no pill.
5. **Arabic:** "دخل {name} ({zone})", "غادر {name} ({zone})"; pills "منطقة مفضلة" (Preferred),
   "منطقة محظورة" (Restricted), "منطقة عامة" (General).

### Acceptance checks
1. Alerts page, search "geofence": every row's description ends with "(Preferred zone)",
   "(Restricted zone)" or "(General zone)".
2. Click a geofence row: the card on the right shows the coloured zone-type pill and the zone name.
3. Change the zone's type in Manage › Geo Configuration, reopen Alerts: the pill and text follow.
4. Switch to Arabic: the description and the pill are translated, the zone name is not.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/alerts/Screen.tsx`: `zoneOfAlert`, the description text.
- `.../screens/alerts/side.tsx`: `AlertZone`, the pill in `AlertCard`; `.../alerts/alerts.fix.css`: `.td-avd__zone`.
- `.../screens/alerts/locales/en.ts`, `ar.ts`, `index.ts`: texts.

### Data / backend
Geofence entry / exit alerts need the geofence ID (and the QA application reads the zone's name and
`zone_type` from the geofence). If the backend does not send the geofence ID on **entry** alerts, that is a
backend fix (the Dashboard's Geofence Monitoring, sheet row 9, needs the same).

---

## P-0002 · Dashboard · Real-Time Vehicle Tracking follows a single tracked vehicle
- **Date / by:** 15 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 13
- **Status in the prototype:** Done (checked in the browser on 15 Dec 2026)

### Prompt
In the Dashboard's **Real-Time Vehicle Tracking** card (map view), when the vehicle filter or the status
choice leaves **exactly one vehicle** on the map:

1. When that filter / status is applied, the map centres on the vehicle at zoom 15 (several vehicles: the
   map fits them all, max zoom 15, as before).
2. **New:** while it stays the only vehicle, the map **keeps it in the centre as it moves** (live
   updates): on each new position the map pans to it (animated), keeping the user's zoom.
3. Following stops as soon as the user **drags** the map (zooming with the wheel or the + / − buttons does
   not stop it). The **Recenter** button (target icon) centres on the vehicle again and starts following
   again. Applying another filter or status also starts again.
4. With two or more vehicles, nothing follows (the map stays where the user left it).

### Acceptance checks
1. Dashboard › Real-Time Vehicle Tracking › filter: untick "Select all", tick one running vehicle, Submit.
   The map zooms to it.
2. Wait 30 seconds: the vehicle's pin stays in the centre of the map while its position updates.
3. Drag the map away: the map no longer moves by itself. Click Recenter: centred and following again.

### Prototype reference
- `.../screens/dash/tracking.tsx`: `MarkerMap` (`dragged`, the single-vehicle `panTo`, `fit`).

### Data / backend
None (uses the live positions the card already receives).

---

## P-0003 · Dashboard · Vehicle Activity Overview tooltip is readable (no see-through overlap)
- **Date / by:** 15 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 14
- **Status in the prototype:** Done (checked in the browser on 15 Dec 2026)

### Prompt
In the Dashboard's **Vehicle Activity Overview** chart, the hover tooltip of a bar part (e.g.
"Stopped · 50m (08:48 – 09:38)") had the card's own background colour. In the dark theme that is the same
colour as the card, so the tooltip looked transparent and its text ran over the hour labels and the bars
of the row above. Make the tooltip a solid, clearly separate box:

1. Background = the theme's main text colour and text = the theme's page background colour (inverted:
   a dark box with light text in the light theme, a light box with dark text in the dark theme).
2. Shadow `0 4px 14px rgba(1,29,50,.28)`, padding 6px 10px, line height 1.2, bold small text as before.
3. A small arrow (5px triangle in the box colour) under the box pointing at the hovered bar part; it sits
   12px from the left edge when the tooltip is aligned left (bar near the start of the day) and 12px from
   the right edge when aligned right (bar near the end of the day), otherwise centred.
4. The status colour dot keeps its colour, with a 1.5px ring in the box's text colour.
5. The tooltip is drawn above every other chart element (z-index above the rows, axis and pager).
6. It still appears at once on hover (no browser title tooltip) and still sits above the hovered row.

### Acceptance checks
1. Dashboard (dark theme), hover a bar part in the first row: the tooltip is a solid light box with dark
   text and an arrow; the hour labels behind it are hidden, not mixed with its text.
2. Hover a bar in the second row: the box covers the first row's bar cleanly; the text is fully readable.
3. Light theme: the same tooltip is a dark box with light text.

### Prototype reference
- `.../screens/dash/dash.fix.css`: rules after the comment "UMAR sheet 09-12-26, #14".
- `.../screens/dash/widgets.tsx`: the tooltip markup (`td-tl__tip`, unchanged).

### Data / backend
None.

---

## P-0004 · Dashboard · Today Alerts strip shows each alert once when they all fit
- **Date / by:** 15 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 15
- **Status in the prototype:** Done (checked in the browser on 15 Dec 2026)

### Prompt
The **Today Alerts** strip at the top of the Dashboard is a scrolling ticker. To loop without a gap it
copied its chips as many times as needed to fill its width. With few alert types (e.g. only one
"Wake-up: 1" chip) the same chip appeared again and again, as if there were duplicate alerts.

1. Measure the width of one full set of chips against the strip's visible width.
2. **All chips fit:** show each chip **once**, standing still (no copies, no scrolling animation).
3. **They do not fit:** scroll as before (the copies needed for a seamless loop are allowed, since the
   chips are moving and the strip is full).
4. Re-check whenever the strip or the chips change size (window resize, a new alert type, a count that
   changes the chip width, language switch).
5. Pause on hover / keyboard focus and the click action (opens Alerts) stay as they are.

### Acceptance checks
1. With one alert type today (e.g. one Wake-up alert): the strip shows "Wake-up: 1" once and does not move.
2. With many alert types on a normal screen: the strip scrolls as before.
3. Make the window wider until all chips fit: they stop and each is shown once; narrower again: it
   scrolls again.

### Prototype reference
- `.../screens/dash/widgets.tsx`: `Ticker` (`fits`, `copies`, the animation effect).

### Data / backend
None.

---

## P-0005 · Map View · Map focuses on the vehicles shown after a search, filter or status
- **Date / by:** 15 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 16
- **Status in the prototype:** Done (checked in the browser on 15 Dec 2026)

### Prompt
On **Map View**, the map fitted the vehicles only once, when the page opened. After a search, a Vehicle
Filters choice, a status pill (header) or the "Low fuel" chip, it stayed where it was, so a single result
could be off screen.

1. Whenever the **search text, the applied Vehicle Filters (incl. the added Grid options), the status
   pill or the Low fuel chip** change, focus the map again on the vehicles now shown:
   - **one vehicle:** centre on it at street level (zoom 17);
   - **several:** fit them all (padding 20%, max zoom 15), as on opening.
2. While **one** vehicle is shown and **no vehicle is picked** (no chip / details card), the map keeps it
   in the centre as it moves (pan, same zoom) until the user drags the map.
3. **Recenter** (target icon): one vehicle → centre on it (zoom at least 15) and follow again; several →
   fit them.
4. Picking a vehicle (list or pin) keeps its existing behaviour (zoom 17 on it); live position updates
   alone never re-fit the map.

### Acceptance checks
1. Map View, type a plate in the list search: the map centres on that vehicle at street level.
2. Click a status pill that has 1 vehicle: centred on it. Click "All": fits every vehicle.
3. Apply a Vehicle Filters choice that leaves one vehicle: centred on it; it stays centred while it moves.

### Prototype reference
- `.../screens/map/LiveMap.tsx`: `fitKey` prop, `dragged`, `recenter`.
- `.../screens/map/Screen.tsx`: `fitKey={JSON.stringify([q, status, applied, extras, lowFuel])}`.

### Data / backend
None.

---

## P-0006 · Map View · Vehicle card shows "Total odometer"
- **Date / by:** 15 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 17
- **Status in the prototype:** Done (checked in the browser on 15 Dec 2026)

### Prompt
On **Map View**, clicking a vehicle's icon on the map opens the small details card at the top right
(plate · name, status, Address, Ignition, Odometer, Fuel, Last update, Driver).

1. Label the odometer row **"Total odometer"** (Arabic "إجمالي عداد المسافات"), the same name the Alerts
   page's Vehicle info uses.
2. Value: the vehicle's **total odometer reading** in km, formatted with thousands separators and " km"
   (e.g. "1,19,128 km"); the **same field and value** that Grid View's card ("Odometer") and the Alerts
   page's Vehicle info ("Total odometer") show for that vehicle.
3. A vehicle with no reading shows **"No reading yet"** (Arabic "لا توجد قراءة بعد") instead of a dash.

### Acceptance checks
1. Map View, click a vehicle icon: the card shows "Total odometer" with the same km as the vehicle's Grid
   View card and its Alerts page Vehicle info.
2. A vehicle without an odometer reading shows "No reading yet".
3. Check with **two different logins / companies** (the sheet says it is right for one login and not for
   another): both show the vehicle's total odometer.

### Prototype reference
- `.../screens/map/Screen.tsx`: `pickedInfo.odometer`; `.../screens/map/PickedCard.tsx`; `.../map/locales/en.ts`, `ar.ts` (`picked.odometer`, `picked.noOdometer`).

### Data / backend
The prototype stores the reading in `gps.vehicle_details.odometer_km` (only "Sample Company A" has
readings in the demo database; all other demo companies have none, so they show "No reading yet"). The
QA application must use the device's **total odometer** field for every company; if it is empty for a
login's vehicles, the device data is missing (backend fix).

---

## P-0007 · Grid View · Card icon tooltips say "Not configured" for sensors that are not set up
- **Date / by:** 15 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 18
- **Status in the prototype:** Done (checked in the browser on 15 Dec 2026)

### Prompt
On Grid View's vehicle cards, the indicator icons **AC, Seat belt, Front door and Back door** have
tooltips ("AC: On", "Seat belt: Unfastened"…). For a vehicle that has **not got that sensor set up**,
the tooltip said "No data" (e.g. a vehicle that has not transmitted yet).

1. Decide "set up" from the vehicle's configuration in **Manage › Vehicle › Tracking › Digital inputs**:
   - **AC** is set up when a digital input is "A/C" (or AC / air conditioning);
   - **Seat belt** when a digital input is "Seatbelt" (seat belt);
   - **Front door** and **Back door** when a digital input is "Door Sensor" (any input containing "door").
2. Not set up → the value is **"Not configured"**: tooltip "AC: Not configured" etc., the icon grey, the
   short text "N/C" where the card shows short values.
3. Set up but nothing received (e.g. Yet to transmit) → "No data" (unchanged).
4. Set up and reporting → the live value (On / Off, Fastened / Unfastened, Open / Closed), unchanged.
5. Use the same values everywhere the Grid record is shown: card front and back, list view, Map View marker
   tooltips, Centralized Tracking, the Grid popups (Vehicle Details › Device & Health, see P-0009).
6. (Prototype only: a vehicle with **no** digital inputs set up at all keeps its demo values, because most
   demo vehicles have no setup. The QA application uses the real configuration for every vehicle.)

### Acceptance checks
1. A vehicle whose digital inputs are only "Engine": hover AC, Seat belt, Front door, Back door on its
   card → each says "Not configured".
2. Add "A/C" as a digital input in Manage › Vehicle, reopen Grid View: AC shows its value (or "No data" if
   the vehicle has not reported), the others still "Not configured".
3. Same results in list view and Map View marker tooltips.

### Prototype reference
- `.../screens/grid/demo.ts`: `withInputs`, `withDemoActivity(…, inputsOf)`.
- `.../screens/grid/useFleetData.ts`: `inputsOf` from `gps.vehicle_io` (kind "Digital input").
- `.../screens/grid/Screen.tsx`, `.../screens/shared/gridExtras.ts`: pass `inputsOf`.

### Data / backend
Digital inputs are saved in `gps.vehicle_io` (`kind` = 'Digital input', `signal` = 'A/C', 'Seatbelt',
'Door Sensor', 'Engine', 'Panic Button'). The QA application uses its own vehicle I/O configuration.

---

## P-0008 · Grid View · Vehicle Details › Trip summary: First start / Last stop from the day's activity
- **Date / by:** 15 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 19
- **Status in the prototype:** Done (checked in the browser on 15 Dec 2026)

### Prompt
In Grid View's **Vehicle Details** popup, Vehicle Info › Trip summary shows "First start: …" and
"Last stop: …". They were random times, unrelated to the vehicle's day, so they did not match the
**Activity Timeline** in the same popup.

Take both from **today's activity of the vehicle** (the same data the Activity Timeline draws):
1. **Engine-on stretches** = Running, Idle and Overspeed parts of today.
2. **First start** = start time of the **first** engine-on stretch of today.
3. **Last stop** = end time of the **last** engine-on stretch, **only if it has ended**; if the vehicle is
   still in that stretch now (it reaches the current time), show "—".
4. No engine-on stretch today (or the vehicle has not transmitted): both "—", the place line says
   "No trip yet" and Today's distance / Max speed are 0, as before.
5. Times in the page's 12-hour format with seconds ("07:33:00 AM"), company time zone.
6. Today's distance stays the distance of today's activity (unchanged).

### Acceptance checks
1. Grid View › a vehicle › Vehicle details: hover the first Running part of the Activity Timeline
   ("Running 32m 07:33 AM – 08:05 AM"): First start = 07:33:00 AM.
2. Last stop = the end of the last Running / Idle / Overspeed part (08:05:00 AM in that example).
3. A vehicle running right now: Last stop shows "—".

### Prototype reference
- `.../screens/grid/popups/Details.tsx`: the Trip summary values (`vtDay(v, 0)`, `firstOn`, `lastOn`).
- `.../screens/grid/popups/dash.tsx`: `vtDay` (the day's activity, demo).

### Data / backend
The QA application uses the vehicle's real trips / ignition events for today (first ignition-on and last
ignition-off of the day), the same source its Activity Timeline uses.

---

## P-0009 · Grid View popups · Map layer button offers every map layer
- **Date / by:** 15 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 20 (also covers S.No 25, Track History)
- **Status in the prototype:** Done (checked in the browser on 15 Dec 2026)

### Prompt
In Grid View's popups, the map's **layers** button only switched between two layers (Street ↔
Satellite). It must offer the **same full list as Map View's layer picker**. This applies to every popup
map: Vehicle Details › Live Location, Live Tracking, Track History, Nearby Vehicles, Immobilizer (and the
same popups opened from Map View and Centralized Tracking).

1. The layers button (in the map's control column) opens a **menu** titled "Map layers" beside the button
   (8px to its right, top aligned 10px above the button, kept inside the window), floating above the popup
   so the small map never cuts it off.
2. The menu lists, 3 per row, each with a thumbnail of that layer at the map's current centre and zoom
   and its name under it: Street, Satellite, Hybrid, Humanitarian, Cycle (CyclOSM), Topographic, Esri
   street, Esri topographic, Esri light gray, National Geographic, Google Maps, Google satellite, Google
   hybrid, Google terrain, Google traffic (Map View's list and names; Voyager / Light / Dark stay removed).
3. The current layer has a 2px green outline (#03AD86) and green name; hover = light grey background.
4. A click picks the layer (hybrid layers add their labels overlay) and closes the menu. A click outside
   or Esc closes it (Esc does not close the popup while the menu is open).
5. Look: white panel, radius 12, padding 10, shadow, 316px wide; items radius 9 with a 1px light outline;
   thumbnails 52px high; texts 11–12px. The layers button shows a green ring while the menu is open.
6. Each popup map starts on Street (the "light" maps start on Esri street, as before).

### Acceptance checks
1. Grid View › Vehicle details › Live Location › layers button: the menu shows 15 layers.
2. Pick Satellite: the map shows imagery; reopen the menu: Satellite is outlined.
3. Same menu in Live Tracking and Track History popups.
4. Esc with the menu open closes only the menu.

### Prototype reference
- `.../screens/grid/popups/kit.tsx`: `PopupMap` (layer state, menu, `LAYERS`, `tileUrl`).
- `.../screens/map/leaflet.tsx`: `LAYERS` (the layer list, URLs, attributions), `tileUrl` (now exported).
- `.../screens/grid/popups/popups.css`: `.pp-lyr*` rules at the end.

### Data / backend
None.

---

## P-0010 · Grid View popups · Device & Health says "Not configured" instead of "Not available"
- **Date / by:** 15 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 21
- **Status in the prototype:** Done (checked in the browser on 15 Dec 2026)

### Prompt
In Grid View's **Vehicle Details › Device & Health**, the summary counters at the top
("5 OK · 2 Issues · 1 Warning · 1 Not available") counted sensors that are **not configured** together
with sensors that sent **no data**, under "Not available".

1. Split them into two counters:
   - **"Not configured"** (Arabic "غير مهيأ"): rows whose value is "Not configured" (sensor not set up,
     see P-0007);
   - **"No data"** (Arabic "لا توجد بيانات"): rows whose value is "No data" or empty (set up, nothing
     received).
2. Order of the counters: OK, Issues, Warnings, Off, Not configured, No data; a counter with 0 is hidden.
3. Both counters and their rows keep the grey "not available" look (grey dot and text).
4. The rows themselves show their value as before ("Back door · Not configured", "GPS · No data").
5. Not changed: GPS "Not available" (no GPS fix) still counts as an Issue.

### Acceptance checks
1. A vehicle whose Back door is not configured: the summary reads "… 1 Not configured" (no "Not available").
2. A vehicle that has not transmitted, with only Engine set up: "4 Not configured · 5 No data".

### Prototype reference
- `.../screens/grid/popups/Details.tsx`: `healthTone` (`nc` / `na`), the summary list.
- `.../screens/grid/popups/locales/en.ts`, `ar.ts`: `details.nc`, `details.na`.

### Data / backend
Same configuration source as P-0007.

---

## P-0011 · Grid View popups · Operator Performance safety score calculated for the selected day
- **Date / by:** 15 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 22
- **Status in the prototype:** Done (checked in the browser on 15 Dec 2026)

### Prompt
In Grid View's **Vehicle Details › Operator Performance** (day dropdown: Today, Yesterday, earlier days),
the **Safety score** column must be calculated for the **selected day**, not shown as a fixed or random
number.

1. **Rows:** the operators who drove this vehicle on the selected day (operator log). An operator with no
   driving time that day is not listed. No driving at all → one row "No driving on this day"
   (Arabic "لا توجد قيادة في هذا اليوم").
2. **Driving hours:** the operator's driving time on that day (running + overspeed time while signed in to
   the vehicle). The operators' hours together never exceed the vehicle's driving time that day.
3. **Harsh braking / Overspeed:** that operator's harsh braking and overspeed alerts on that vehicle that
   day (a day with no overspeed time has 0 overspeed alerts).
4. **Safety score** = **100 − (2 × harsh braking + overspeed) per day driven**, minimum 0, shown as a
   whole percent ("96%"). This is the same rule as the Dashboard's **Top Drivers** card (sheet
   "UMAR 09-12-26" row 10), so the same operator gets the same score on both for the same day.
5. **Tag** under the score: ≥ 95 "Excellent", ≥ 90 "Very good", ≥ 80 "Good", otherwise "Needs review".
6. **Ranking:** highest score first; equal scores → more driving time first; medals for ranks 1–3.
7. Each operator keeps one ID (the same operator never shows two IDs, and two operators never share one).

### Acceptance checks
1. Vehicle Details › Operator Performance › Today: the drivers' hours add up to the vehicle's Running +
   Overspeed time in the Activity Timeline (e.g. 19m + 7m + 6m = 32m).
2. A driver with 1 harsh braking and 1 overspeed shows 97%; with 0 and 0 shows 100%.
3. Pick Yesterday: rows, hours, counts and scores change to yesterday's.
4. Compare with the Dashboard's Top Drivers for the same day: the same driver has the same score.

### Prototype reference
- `.../screens/grid/popups/dash.tsx`: `DriversCard`, `dashDrivers` (formula, `poolId`).
- `.../screens/dash/Screen.tsx`: the Dashboard's Top Drivers formula (`score: 100 - (2 * (harsh + acc) + over) / days`).

### Data / backend
The prototype splits the vehicle's demo driving time among demo operators. The QA application uses the
real operator log (who was signed in to the vehicle when), the day's trips and the day's harsh braking /
overspeed alerts per operator.

---

## P-0012 · Grid View popups · Live Tracking "Share location" really copies the link
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 23
- **Status in the prototype:** Done (checked in the browser on 16 Dec 2026)

### Prompt
In Grid View's vehicle popup › **Live Tracking**, the map's **Share location** button (share icon, last
button in the map's left control column) showed the toast "Location link copied (demo)" but copied
nothing, so nothing could be pasted.

1. A click copies this text to the clipboard (three lines):
   ```
   EIT Track · <plate>
   Live location
   https://maps.google.com/?q=<lat>,<lng>
   ```
   `<lat>,<lng>` = the vehicle's **current** position as shown by the live pin (5 decimals). While the
   vehicle moves on the map, a later click copies the newer position.
2. **Copy method:** the browser's clipboard (`navigator.clipboard.writeText`) when the page is secure
   (https / localhost); if that is missing or refused, fall back to the old copy command (a hidden,
   read-only text box selected and `document.execCommand('copy')`, then removed; focus goes back where it
   was).
3. **Toast only after the result is known:**
   - copied → "Location link copied" (Arabic "تم نسخ رابط الموقع"); the "(demo)" word is removed;
   - copy failed → "Could not copy the link. Allow clipboard access and try again."
     (Arabic "تعذّر نسخ الرابط. اسمح بالوصول إلى الحافظة وحاول مرة أخرى.");
   - the vehicle has no position (Yet to Transmit) → "No position to share yet"
     (Arabic "لا يوجد موقع للمشاركة بعد"); nothing is copied.
4. Label "Live location" in Arabic: "الموقع المباشر". The plate and the link are not translated.
5. Same behaviour wherever this popup opens (Grid View card, Centralized Tracking pin / expand).

### Acceptance checks
1. Grid View › a card's Live monitor › Share: toast "Location link copied"; paste into a text editor:
   the three lines above with the vehicle's plate and coordinates; the link opens Google Maps at the pin.
2. Wait until a running vehicle moves, Share again, paste: the coordinates changed.
3. Block clipboard access for the site in the browser: Share shows the "Could not copy…" toast, never
   "copied".
4. A Yet to Transmit vehicle: "No position to share yet".

### Prototype reference
- `.../screens/grid/popups/kit.tsx`: `copyText`, `mapsLink`, `ShareLink`, `MapOpts.share`, the Share
  button in `PopupMap`.
- `.../screens/grid/popups/Live.tsx`: `opts.share` on `PopupMap`.
- `.../screens/grid/popups/locales/en.ts`, `ar.ts`: `kit.linkCopied`, `kit.copyFailed`, `kit.noShare`,
  `kit.shareLive`.

### Data / backend
None. The QA application uses the vehicle's real last position for the link.

---

## P-0013 · Grid View popups · Track History "Share location" copies the playback position
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 24
- **Status in the prototype:** Done (checked in the browser on 16 Dec 2026)

### Prompt
Same fault and same fix as P-0012, in the vehicle popup's **Track History** tab. The copied text is the
position **at the playback moment** (where the vehicle pin is on the route now, playing or paused):
```
EIT Track · <plate>
Track history · <day> <playback time>
https://maps.google.com/?q=<lat>,<lng>
```
e.g. "Track history · 16 Dec 2026 08:12 AM". The day uses the app's date look ("16 Dec 2026", Arabic
month names in Arabic), the time is the playback clock shown in the header. Arabic label:
"سجل التتبع · …". Copy method, fallback and toasts exactly as P-0012.

### Acceptance checks
1. Track History › play a little, Share, paste: the day and time match the header's playback time, the
   link opens Google Maps where the pin is.
2. Move the slider and Share again: a different time and position.
3. Failure and toast rules as P-0012.

### Prototype reference
- `.../screens/grid/popups/Live.tsx`: `opts.share` (`hist` branch, `plan.pts[idx]`, `timeAt(idx)`).
- `.../screens/grid/popups/locales/en.ts`, `ar.ts`: `kit.shareHistory`.

### Data / backend
The QA application uses the real history point at the playback moment.

---

## P-0014 · Grid View popups · Track History has every map layer; Esc closes only the layer menu
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 25
- **Status in the prototype:** Done (checked in the browser on 16 Dec 2026)

### Prompt
S.No 25 asks for the full map-layer list in **Track History**. It is the same popup map as P-0009, so
P-0009 already gives Track History the same 15 layers as Map View (apply P-0009 if not done yet).

One fix on top of P-0009: pressing **Esc** while the layer menu is open closed the **whole popup**
(the popup's own Esc handler ran first). Now Esc with the menu open closes **only the menu**; the next Esc
closes the popup as before. Rule for the popup's Esc handler: if a Map layers menu is open, leave Esc to it
(the same way an open confirm box, History Filter, calendar, dropdown or side panel already handles Esc
first).

### Acceptance checks
1. Track History › layers button: 15 layers (Street … Google traffic); pick one, the map changes.
2. Open the menu, press Esc: the menu closes, the popup stays open. Esc again: the popup closes.
3. Same in Live Tracking and Vehicle Details › Live Location.

### Prototype reference
- `.../screens/grid/popups/kit.tsx`: `PopupMap` (layer menu, from P-0009).
- `.../screens/grid/popups/Frame.tsx`: `useEscClose` (returns early while `.pp-lyr__menu` is open).

### Data / backend
None.

---

## P-0015 · Grid View popups · Track History map follows the vehicle during playback
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 26
- **Status in the prototype:** Done (checked in the browser on 16 Dec 2026)

### Prompt
In the vehicle popup's **Track History**, the map stayed on the whole-route view during playback, so the
moving vehicle was small and could leave the visible area when the user had zoomed in. The map must follow
the vehicle while it plays.

1. **Opening** Track History (or picking another day) still shows the whole route (unchanged).
2. **Play:** the map jumps (no zoom animation) to the vehicle's current playback position at street level,
   **zoom 15**, or keeps the current zoom if the user is already closer.
3. **While playing:** at every playback step the map pans so the vehicle stays in the centre (short pan
   animation: 0.4 s, or shorter at high speeds so it keeps up with 2× / 4× / 8×).
4. **Dragging the map** by hand stops the following (the user can look around while it keeps playing).
   Following starts again when the user presses **Play** again or the map's **Centre on vehicle** button.
5. **Centre on vehicle** in Track History goes to the **playback position** (before: the vehicle's live
   position) and turns following back on.
6. **Paused, moving the slider:** the pin moves to that time; the map pans only if the pin would leave the
   view (10% margin), so a small slider move does not jerk the map.
7. Back to start (⏮) and the speed buttons are unchanged; Live Tracking is unchanged.

### Acceptance checks
1. Track History › Play: the map zooms in on the vehicle; during 1× and 8× playback the pin stays in the
   middle of the map (within a few pixels).
2. Drag the map while playing: it stops following; the vehicle can drive out of view.
3. Press Centre on vehicle: the map returns to the vehicle and follows it again.
4. Pause, drag the slider far: the map pans to keep the pin visible.
5. Close and reopen Track History: it opens on the whole route as before.

### Prototype reference
- `.../screens/grid/popups/Live.tsx`: `follow` / `idxNow` refs, the three playback effects, `scrubTo`,
  `FOLLOW_ZOOM`, `opts.center` (history branch).

### Data / backend
None (the QA application uses its real history points; the rules are the same).

---

## P-0016 · Grid View popups · Vehicle Report Activity Timeline tooltip shows at once
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 27
- **Status in the prototype:** Done (checked in the browser on 16 Dec 2026)

### Prompt
In Grid View's vehicle popup › **Vehicle Report** › **Activity Timeline** (one 24-hour bar per day), the
text for a coloured stretch was the browser's own `title` tooltip, which appears only after about one
second. Show it **immediately** on hover instead, with the same look as the Dashboard's Vehicle Activity
Overview tooltip.

1. Hovering a stretch shows a tooltip at once: a status-coloured dot, then
   "<Status> · <duration> (<start> – <end>)", e.g. "Running · 1h 03m (06:47 – 07:50)" (texts and Arabic
   exactly as before; only how it shows changed).
2. Place: centred above the hovered stretch with a small arrow pointing down at it; for stretches in the
   first 20% of the day it starts at the stretch (arrow 12px from its left), in the last 20% it ends at the
   stretch (arrow 12px from its right), so it never goes past the card's edges.
3. Look: solid box in the inverted text colour (dark box with light text in the light theme, light box
   with dark text in the dark theme), radius as the Dashboard tooltip, padding 6px 10px, bold small text,
   shadow `0 4px 14px rgba(1,29,50,.28)`, above everything in the card, not clickable (the mouse goes
   through it).
4. Moving to another stretch moves the tooltip at once; leaving the bar hides it.
5. No browser `title` tooltip any more (it would show a second, delayed box); screen readers get the same
   text from `aria-label`.

### Acceptance checks
1. Vehicle Report › Activity Timeline: hover a stretch: the tooltip is there with no delay.
2. Hover a stretch near 00:00 and one near 23:00: the tooltip stays inside the card.
3. The top row (Today): the tooltip is fully visible above the bar.
4. Dark theme: the tooltip is solid and readable.

### Prototype reference
- `.../screens/grid/popups/dash.tsx`: `TlTrack` (used by `dashActivity`).
- `.../screens/dash/dash.fix.css`: `.st-dash .vs-act .td-tl__tip` rules (the Dashboard tooltip, reused).
- `.../screens/dash/widgets.tsx`: the Dashboard's own timeline tooltip (the model).

### Data / backend
None.

---

## P-0017 · Grid View · Card back: no "Other" label on the Engine and Seatbelt tiles
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 28 ("while flip the card › remove the 'Other' text")
- **Status in the prototype:** Done (checked in the browser on 16 Dec 2026)

### Prompt
On the back of a Grid View vehicle card (flip with the card's "More details" button), each sensor tile's
heading reads "<Category> · <sensor>" (e.g. "Bluetooth · BT1", "Fuel · Fuel level"). The Engine and
Seatbelt tiles (and any sensor with no category) read **"Other · Engine"**, **"Other · Seatbelt"**.

1. Remove the word "Other" (Arabic: its translation) from those tiles. Their heading is only the name:
   **"Engine"**, **"Seatbelt"** (no "· " in front), in **bold** like the category word on the other tiles.
2. The tile's icon, value, status text and colours, its hover text and the order of tiles are unchanged.
3. The other categories (Temperature, Bluetooth, Humidity, Load, Fuel) keep "<Category> · <sensor>".

### Acceptance checks
1. Flip a card: no tile shows "Other"; the Engine and Seatbelt tiles show only "Engine" / "Seatbelt" in
   bold.
2. The Bluetooth / Humidity / Fuel tiles still show "Bluetooth · BT1" and so on.
3. Same in Arabic.

### Prototype reference
- `.../screens/grid/VehicleCard.tsx`: `SensorTiles` (no `fs-cat` for category `other`, `fs-src--only`).
- `.../screens/grid/card-back.css`: `.fs-src--only` rules at the end.
- `.../screens/grid/cardBack.ts`: categories (`BACK_CATEGORIES`, unchanged).

### Data / backend
None.

## P-0018 · Manage › Vehicle · No automatic temperature alerts for a new vehicle
- **Date / by:** 18 Dec 2026 · admin (merge of dev/azeem into main)
- **Source:** merge decision: dev/azeem's Temperature Monitoring (16–18 Dec 2026) added a fixed list of
  temperature alerts for every new vehicle; main already follows the rule (15 Dec 2026, the developer's
  request) that a new vehicle's default alerts come only from the Partner Portal.
- **Status in the prototype:** Done at the merge (checked with lint, type check and tests; not checked in the browser)

### Prompt
In GPS Vehicle Tracking › Manage › Vehicle, when a user adds a **new** vehicle, the alerts created for it
together with the vehicle come **only** from the Partner Portal's Setup › Default alerts list (the same
transaction as the vehicle; never alerts the company's plan lacks; fuel alerts in that list only when the
vehicle has a fuel sensor and the company has Fuel Monitoring).

Do **not** create a fixed set of temperature alerts in the customer application when the new vehicle has a
temperature sensor (a 1-Wire "Temperature Sensor" or a Bluetooth "Temperature / Humidity" input). The
Temperature Monitoring alerts (High temperature, Low temperature, Reefer off, Temperature sensor offline and
the other Temperature Monitoring alerts) stay available in Manage › Alert Configuration, where the user adds
them like any other alert, and the Partner Portal can put them in its Default alerts list.

This is the same rule that removed the fixed Fuel Filling / Fuel Theft / Fuel Drain alerts for new vehicles.
Editing an existing vehicle never creates or removes alerts.

### Acceptance checks
1. With an empty Partner Portal Default alerts list, add a new vehicle with a 1-Wire "Temperature Sensor":
   Manage › Alert Configuration shows no alert for it.
2. Put "High temperature" in the Partner Portal's Default alerts list, add another new vehicle: Alert
   Configuration shows High temperature for it (and nothing else that the list does not hold).
3. Alert Configuration › Add Alert still offers the Temperature Monitoring category and saves its alerts.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/modules/source.ts`: `saveVehicle`
  adds only `useNewVehicleAlerts(...).rowsFor(...)` rows (`screens/manage/alerts/vehicleDefaults.ts`).
- `screens/manage/alerts/AlertConfigModule.tsx`: `defaultTempAlertRows` is kept but not called.

### Data / backend
Partner Portal default alerts (`gps.alert_rule_templates`); no new table or column.

## P-0019 · Manage › Vehicle and Temperature Setup · Temperature sensor Yes / No, reefer mileage, cargo door input
- **Date / by:** 22 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer's request: "when adding a vehicle, ask whether it has a temperature sensor; when
  yes it shows in Temperature Setup to configure; Temperature Setup has no field for the mileage with the
  reefer on and off; check that every Dashboard / Grid View feature has its fields".
- **Status in the prototype:** Done (checked in the browser on 22 Dec 2026, English and Arabic)

### Prompt
GPS Vehicle Tracking (Temperature Monitoring add-on).

**1. Manage › Vehicle (Add / Edit vehicle form).** A new section **"Temperature Monitoring"** (thermometer
icon; Arabic "مراقبة الحرارة") sits between the Fuel section and Tracking Options, also in the form's step bar.
It has one field, **"Temperature sensor installed"** (Arabic "حساس الحرارة مركّب"), two radio buttons
**Yes** / **No** (Arabic "نعم" / "لا"), help text "Yes: the vehicle carries temperature-controlled cargo. It is
then listed in Manage › Temperature Setup, where its range, sensor and reefer are set." (Arabic "نعم: المركبة
تنقل حمولة مبرّدة. تظهر عندها في الإدارة › إعداد الحرارة لضبط النطاق والحساس ووحدة التبريد."). A new
vehicle starts at **No**. The field is also in Multi-Edit. Saved with the vehicle.
- A vehicle saved before this field existed shows **Yes** when it already has a temperature setup or a
  temperature input on its tracker (1-Wire "Temperature Sensor" or Bluetooth "Temperature / Humidity"),
  otherwise **No**.
- The answer replaces the tracker-input rule for the Partner Portal default temperature alerts of a new
  vehicle: temperature alerts from that list are added only when the answer is Yes (and Tracking type is
  not Dashcam).

**2. Every temperature screen follows the answer.** No → the vehicle has no temperature sensor on the
Dashboard Temperature tab, Grid View, Map View, Tracking, Centralized Tracking and the temperature
reports ("No sensor", not counted in "With sensors"); Yes → it is a sensor vehicle.

**3. Manage › Temperature Setup lists only the vehicles with "Temperature sensor installed: Yes"** (with the
same fallback as above for vehicles saved before). Empty list text: "No vehicle has a temperature sensor
yet. In Manage › Vehicle, set “Temperature sensor installed” to Yes." (Arabic "لا توجد مركبة بحساس حرارة
بعد. في الإدارة › المركبة اختر «نعم» في «حساس الحرارة مركّب».").

**4. Temperature Setup › Edit, Reefer Unit section**, fields in this order (two columns): Reefer make / model ·
Reefer on / off read from · Reefer input · **Cargo door input** (new on screen; text, placeholder "e.g.
Digital input 2", help "Shows when the cargo door was opened.", Arabic "مدخل باب الحمولة" / "يُظهر وقت فتح
باب الحمولة.") · **Mileage with reefer on (km/L)** · **Mileage with reefer off (km/L)** (new, both optional,
placeholder "Optional"; help under the first: "Fill both to count the reefer’s fuel while driving: km ÷ mileage
on − km ÷ mileage off.") · Reefer fuel use (L/h) (required, help now "Fuel the reefer uses per hour while
standing (with the vehicle’s fuel price: the reefer cost).").
- Checks: each mileage more than 0 and at most 100, else "Use more than 0 and up to 100 km/L."; when both are
  filled, on must be lower than off, else "Mileage with the reefer on must be lower than with it off." (on the
  "off" field).
- Arabic labels: "المسافة لكل لتر والمبرّد يعمل (كم/لتر)", "المسافة لكل لتر والمبرّد متوقف (كم/لتر)"; errors
  "استخدم قيمة أكبر من 0 وحتى 100 كم/لتر." and "يجب أن تكون المسافة لكل لتر بتشغيل المبرّد أقل منها بإيقافه.".
- New list column **"Mileage reefer on / off"**: "4.5 / 5.5 km/L", or "—" unless both are set.
- Temperature rules: "Time in range target (%)" is renamed **"Temperature in control target (%)"**, help "Days
  under this share of time with the temperature in control are flagged." (Arabic "هدف الحرارة تحت السيطرة (%)").

**5. Reefer cost with mileage.** Dashboard › Temperature › Reefer Expense Monitor (tiles and the cost-per-hour
chart) and the Reefer Running report: for a vehicle with **both** mileages set, the reefer fuel of a day =
km driven with the reefer on × (1 ÷ mileage on − 1 ÷ mileage off); cost = that × the vehicle's fuel price per
litre. Without both mileages the rule stays running hours × Reefer fuel use (L/h) × fuel price. The card's
"i" rule text adds: "· vehicles with mileage reefer on / off set in Temperature Setup: cost = (km ÷ mileage on −
km ÷ mileage off) × fuel price per litre".

Checked against the Dashboard and Grid View temperature features (range, humidity, probes, sensor and
calibration, reefer on/off source, reefer fuel, critical margin, dew risk, offline time, in-control target,
alarm delay on the cargo profile): each now has a field in Cargo Profile, Temperature Setup or Temperature rules.

### Acceptance checks
1. Add a vehicle: the Temperature Monitoring section shows "Temperature sensor installed" with No selected.
   Save with No: the vehicle is not in Temperature Setup and shows "No sensor" on the Dashboard Temperature tab.
2. Edit it, choose Yes, save: it appears in Temperature Setup and counts in "With sensors".
3. In Temperature Setup › Edit, enter mileage on 5.5 and off 4.5: the error "Mileage with the reefer on must be
   lower than with it off." shows and nothing saves. Enter 4.5 / 5.5 and save: toast "Temperature setup of
   <plate> saved.", list column shows "4.5 / 5.5 km/L"; reopening shows the values.
4. Reefer Expense Monitor: that vehicle's cost follows the km rule (compare with the formula above).
5. Edit the vehicle in Manage › Vehicle and save: the mileage values are still there.
6. Repeat 1–3 in Arabic.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/shared/tempSensor.ts`: answer, fallback, mileage.
- `screens/manage/modules/defs.tsx` (section `temperature`), `screens/manage/modules/source.ts` (read / save).
- `screens/manage/cargo/TempSetupModule.tsx`, `screens/manage/cargo/setupLocales.ts`.
- `screens/shared/tempSetup.ts`, `screens/shared/temp.ts` (`sensor`, `mileageOn/Off`, `CoolSet.mileageOwn`).
- `screens/dash/temp/cards/CoolingExpense.tsx`, `screens/reports/tempDemo.ts`.

### Data / backend
The prototype keeps the answer and both mileages in the vehicle's JSON settings
(`core.tracked_asset.asset_info.temperature = { sensor: "Yes" | "No", mileageOn, mileageOff }`), because the
app's database user cannot add columns to `gps.vehicle_temp_settings`. The QA application may store them as
real columns instead (e.g. a boolean on the vehicle and `mileage_reefer_on_km_l` / `mileage_reefer_off_km_l` on
the vehicle temperature settings). The cargo door input is the existing `door_input` column. Readings and the
km driven are demo in the prototype; the QA application uses the vehicle's real readings and GPS distance.

## P-0020 · Dashboard › Temperature · Top 10 Operator Performance with an Overall Operator Performance card
- **Date / by:** 28 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer's request: "Top Performed Operators is a top 10, label it like the Top 10 cards above;
  the Top 10 vehicle performance and Top 10 excursion cards have an overall view beside them, the same for operators".
- **Status in the prototype:** Done (checked in the browser on 28 Dec 2026, English and Arabic)

### Prompt
GPS Vehicle Tracking › Dashboard › Temperature tab, last row. Before: one full-width card "Top Performed Operators"
(subtitle "Top 10 ranked by time the cargo stayed at the allowed temperature"). After: two equal half-width cards of
the same height, sharing one date dropdown (Today / Yesterday / Last 7 days / Last 30 days, default Yesterday;
changing it in either card changes both), the same layout as the rows "Overall Temperature Excursions in Vehicles |
Top 10 Temperature Excursion Vehicles" and "Overall Vehicle Performance | Top 10 Vehicle Performance".

**Left: "Overall Operator Performance"** (Arabic "الأداء العام للمشغلين"), built exactly like Overall Vehicle
Performance: subtitle "Share of time the cargo of operated vehicles stayed in its allowed range · every 2 hours"
(one day) or "… · per day" (7 / 30 days); two boxes **Temperature in control** ("79.9%": readings inside the allowed
range ÷ all readings, only of vehicles with an assigned operator and a temperature sensor) and **Operators always in
control** ("1 / 5": operators none of whose vehicles' readings left the range ÷ operators with readings); green bar
chart, one bar per 2 hours (00:00 … 22:00) or per day, Y axis "Temperature in control (%)", X axis "Time (hours)" /
"Day", hover "<step> · Temperature in control: 93.4%" or "<step> · No readings". No operator with readings → the boxes
show "—" / "0 / 0" and the chart area says "No vehicle with an operator has temperature readings in this period."

**Right: "Top 10 Operator Performance"** (Arabic "أفضل 10 مشغلين أداءً"), subtitle "Operators who kept the cargo
temperature in control the longest" (Arabic "المشغلون الذين أبقوا حرارة الحمولة تحت السيطرة أطول وقت"). Same ranking,
medals and rows as before. Columns now: Rank · Operator details · High range · Low range · Humidity risk · Dew risk ·
Reefer off · **Temperature in control** (was "Time in range"; Arabic "الحرارة تحت السيطرة"). **Hours monitored** and
**Out of range** are removed so every column fits at half width. Smaller cells (11px headings that may wrap, 12px values).

Arabic texts of the left card: boxes "الحرارة تحت السيطرة", "مشغلون تحت السيطرة دائماً"; subtitles "نسبة الوقت الذي
بقيت فيه حمولة المركبات المُشغَّلة ضمن نطاقها المسموح · كل ساعتين" / "· يومياً"; empty "لا توجد مركبة لها مشغل وقراءات
حرارة في هذه الفترة.".

### Acceptance checks
1. The last row shows Overall Operator Performance on the left and Top 10 Operator Performance on the right, same height.
2. Change the date in one card: the other follows.
3. The table shows all 8 columns without a horizontal cut at 1440 px, in English and Arabic.
4. "Operators always in control" counts operators, not vehicles (an operator with two vehicles counts once).

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/dash/temp/cards/OverallOperators.tsx`, `locales/overallOperators.ts`
- `screens/dash/temp/cards/OverallPerformance.tsx` (`stepsOf` with `unitOf`), `cards/TopOperators.tsx`, `cards/TopOperators.css`, `locales/topOperators.ts`, `TempTab.tsx`

### Data / backend
The prototype uses demo temperature readings; the QA application uses the real readings of each vehicle and its
assigned operator. No new table or column.

## P-0021 · Dashboard › Temperature · Six Overall / Top 10 cards: same height, own date each, info line instead of captions, scroll fix
- **Date / by:** 28 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer's request: "these six cards need to be the same height; Overall Operator Performance's
  chart has too much blank space; 'Temp in control' / 'Time out of range' is repeated in every single card, show
  information there like the Fuel tab cards; with the mouse on Top 10 Operator Performance the page can't scroll;
  shorten the label to 'Temp. in control'", then "when I change the date in an Overall or Top 10 card, the card
  beside it changes too; every card needs its own date".
- **Status in the prototype:** Done (checked in the browser on 28 Dec 2026, English and Arabic)
- **Changes:** P-0020 (shared date per row, column label "Temperature in control", 380 px / stretched cards).

### Prompt
GPS Vehicle Tracking › Dashboard › Temperature tab, the three rows "Overall Temperature Excursions in Vehicles |
Top 10 Temperature Excursion Vehicles", "Overall Vehicle Performance | Top 10 Vehicle Performance" and "Overall
Operator Performance | Top 10 Operator Performance".

1. **Same height:** all six cards are exactly **416 px** tall (before: 380 px, the operator row taller). The bar charts
   of the three Overall cards grow to fill their card (chart 256 px tall; Overall Excursions 248 px when its legend
   has more than one entry), so there is no empty band under the chart (Overall Operator Performance had one).
2. **Own date per card:** each of the six cards has its own date dropdown (Today / Yesterday / Last 7 days / Last 30
   days, default Yesterday). Changing one card's date changes **only that card** (before: the Overall and Top 10 cards
   of a row shared one date). Top 10 Excursion's **All / High / Low / Reefer off** filter still also sets the Overall
   Excursions chart's filter (unchanged); only the dates are separate.
3. **Information line instead of the repeated caption (Top 10 carousels):** each vehicle card in Top 10 Temperature
   Excursion Vehicles and Top 10 Vehicle Performance no longer shows the same caption above its big figure ("Time out
   of range", "Temp in control"). It shows one line of information about that vehicle (icon + text, bold 10.5 px, one
   line, like the Fuel tab's Top 10 cards show "SAR 120"):
   - Top 10 Excursion, **All:** the excursion count by kind, e.g. "High 2 · Low 1" (Arabic "أعلى ⁦2⁩ · أدنى ⁦1⁩").
   - Top 10 Excursion, **High** / **Low:** the vehicle's limit, "Max 8°C" / "Min 2°C" (Arabic "الحد الأعلى ⁦8°C⁩" /
     "الحد الأدنى ⁦2°C⁩").
   - Top 10 Excursion, **Reefer off:** the vehicle's temperature profile name.
   - Top 10 Vehicle Performance: the ideal band, "Ideal ±1.3°C" (Arabic "المثالي ±⁦1.3°C⁩").
   The big figure, picture, plate and the footer box (Occurrences / Temp alerts) are unchanged.
4. **Scrolling:** with the mouse over Top 10 Operator Performance the mouse wheel scrolls the page (before: nothing
   moved, because the table sat in a box that blocked scrolling although it had nothing to scroll). The table never
   scrolls on its own (at most 10 rows, the card grows with them).
5. **Column label:** Top 10 Operator Performance's last column reads **"Temp. in control"** (was "Temperature in
   control"); Arabic unchanged "الحرارة تحت السيطرة".

### Acceptance checks
1. Measure the six cards: all 416 px tall, English and Arabic, at 1440 px wide.
2. Change the date of Overall Vehicle Performance to Last 7 days: Top 10 Vehicle Performance stays on Yesterday.
   Repeat for the excursion and operator rows, and the other way round (Top 10 first).
3. In Top 10 Excursion, pick High: the Overall Excursions chart shows only high-range bars, the date is unchanged.
4. No Top 10 vehicle card shows "Time out of range" or "Temp in control" above its figure; each info line fits on one line.
5. Put the mouse over the operator table and scroll up and down: the page scrolls.
6. Overall Operator Performance's bars reach close to the chart's bottom edge, no large empty space under the chart.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/dash/temp/TempTab.tsx` (one date state per card)
- `screens/dash/temp/cards/TopCarousel.tsx` (416 px, string info line), `TopExcursion.tsx`, `TopPerformance.tsx`,
  `locales/topExcursion.ts`, `locales/topPerformance.ts`, `ExcursionWave.tsx`, `OverallPerformance.tsx`,
  `OverallOperators.tsx`, `RealTimeRow.css` (`.dtt-ow` 416 px), `TopOperators.css` (scroll fix), `locales/topOperators.ts`

### Data / backend
None: layout and texts only. The prototype's readings are demo data; the QA application uses the real readings.

## P-0022 · Manage › Alert Configuration · Critical Temperature name, and temperature alerts use the company's Temperature Rules
- **Date / by:** 28 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer's request: "in Add Alert please check that the alert configuration is correct, there is still Caution required".
- **Status in the prototype:** Done (checked in the browser on 28 Dec 2026)

### Prompt
GPS Vehicle Tracking › Manage › Alert Configuration › Add Alert / Edit Alert, category **Temperature monitoring**.

1. **Name:** the alert "Caution required" is now **"Critical temperature"** (heading "Critical Temperature"; Arabic
   "حرارة حرجة"), the name the Dashboard, Alerts page and Reports already use. Default severity **Critical** (was High).
   Rules saved earlier under "Caution Required" keep working: Alert Configuration and the Alerts page read that old
   name as Critical Temperature. New saves store "Critical Temperature".
2. **One set of numbers:** Critical Temperature, Dew Risk and Temperature Sensor Offline are detected with the
   company's **Temperature Rules** (Manage › Temperature Setup › Temperature Rules), the same numbers the Dashboard,
   Grid View, Map View and Alerts page use. Before, the alert form had its own boxes for them (Margin beyond the limit,
   Gap to dew point, Minimum duration, No reading for), which nothing used. Those boxes are removed; each of the three
   alerts shows a note with the current value instead:
   - Critical Temperature: "Raised when a reading is more than 5 °C outside the allowed range. The margin is set in
     Manage › Temperature Setup › Temperature Rules (Critical margin)." Probe stays.
   - Dew Risk: "Raised when the cargo stays within 2 °C of its dew point for 30 min or more. Both are set in Manage ›
     Temperature Setup › Temperature Rules."
   - Temperature Sensor Offline: "Raised when the temperature sensor sends no reading for 30 min. The time is set in
     Manage › Temperature Setup › Temperature Rules (Sensor offline after)." Apply when stays.
   The numbers are the company's saved rules (defaults 5 °C, 2 °C, 30 min, 30 min). Arabic: "يُطلق عندما تكون القراءة
   خارج النطاق المسموح بأكثر من ⁦5⁩ °م. يُضبط الهامش في الإدارة › إعداد الحرارة › قواعد الحرارة (الهامش الحرج)." and the
   matching texts for Dew Risk and Sensor Offline.
   Interval, Effective till, Notification period / mode and Escalation are unchanged on all three.

### Acceptance checks
1. Add Alert › Temperature monitoring lists "Critical temperature", not "Caution required"; its severity is Critical.
2. Change Temperature Rules › Critical margin to 7, open Add Alert › Critical temperature: the note says 7 °C.
3. A rule saved before as "Caution Required" shows as Critical Temperature in the grid and is counted on the Alerts page.
4. Dew Risk and Temperature Sensor Offline show no own gap / duration / timeout boxes, only the note.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/alerts/tempAlerts.ts` (`rule`), `AlertConfigModule.tsx`,
  `manage/alerts/locales/en.ts`, `ar.ts`, `cat.ts`, `alerts/demo.ts` (`CONFIG_ALIASES`)

### Data / backend
No new table or column. The backend's temperature alert detection uses the company's Temperature Rules
(`gps.temp_rules`: caution_margin_c, dew_gap_c, dew_min_minutes, offline_after_min) for these three alerts, and
treats an `alert_configs.alert_type` of "Caution Required" as Critical Temperature.

## P-0023 · Manage › Temperature Setup and Cargo Profile · Forms scroll inside the drawer
- **Date / by:** 28 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer's screenshot: the Temperature Setup form ends at "Last calibrated" and cannot be scrolled, so the Reefer Unit fields (reefer fuel use, mileage with reefer on / off) cannot be reached.
- **Status in the prototype:** Done (checked in the browser on 28 Dec 2026, window 1440 × 860)

### Prompt
GPS Vehicle Tracking › Manage › Temperature Setup › edit a vehicle (also Temperature Rules) and Manage › Cargo
Profile › Add / Edit / View. Before: on a screen shorter than the form, the fields below the window edge were cut off
and the mouse wheel did nothing. After: the form area between the drawer header and the footer (Reset / Save changes)
scrolls with the mouse wheel, touch or scrollbar, as in every other Manage form (Vehicle, Device…). Header and footer
stay in place. Nothing else changes.

### Acceptance checks
1. In a window about 860 px high, open Temperature Setup for any vehicle and scroll down: the Reefer Unit section is
   reachable, with Reefer make / model, Reefer on / off read from, Reefer input, Cargo door input, Mileage with reefer
   on / off (km/L) and Reefer fuel use (L/h).
2. The same for Temperature Rules and Cargo Profile's form.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/cargo/TempSetupModule.tsx`, `CargoProfileModule.tsx` (form wrapped in `td-form__scroll`)

### Data / backend
None.

## P-0024 · Dashboard › Temperature · Real-Time Temperature Status legend colours back
- **Date / by:** 28 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer: "In range 6 High range 1 Low range 1 Sensor offline 4: here no colour sign, why?"
- **Status in the prototype:** Done (checked in the browser on 28 Dec 2026, English and Arabic)

### Prompt
GPS Vehicle Tracking › Dashboard › Temperature tab › Real-Time Temperature Status card (map view), the legend under
the map. Before: the items ran together as plain text ("In range 6High range 1Low range 1Sensor offline 4") with no
colour marks. After: each item is a 9 px round colour dot in its status colour (In range green, High range red, Low
range blue, Sensor offline grey, No sensor as on the map pins), then the label in 10.5 px grey and the count in bold,
6 px between dot and text, 12 px between items, wrapping onto a second line when needed, centred. Only statuses with
at least one vehicle are listed (unchanged).

### Acceptance checks
1. The legend shows a coloured dot before every status, matching the map pin colours.
2. Items are separated, also in Arabic (right to left).

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/dash/temp/cards/RealTimeRow.css` (`.lvlg` rules), `RealTimeRow.tsx`

### Data / backend
None.

## P-0025 · Dashboard › Temperature · Top 10 Vehicle Performance info line in plain words
- **Date / by:** 28 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer: "Ideal ±1.3°C is not understandable", then "Avg. 1.3°C / from ideal": "still can't understand".
- **Status in the prototype:** Done (checked in the browser on 28 Dec 2026, English and Arabic)
- **Changes:** P-0021 (item 3, the Top 10 Vehicle Performance line "Ideal ±1.3°C").

### Prompt
GPS Vehicle Tracking › Dashboard › Temperature tab › Top 10 Vehicle Performance, each vehicle card's information line
beside the thermometer icon. Before: "Ideal ±1.3°C" (the average distance from the ideal). After: two plain
numbers to compare, on two lines:
- **"Ideal +5.0°C"**: the temperature the cargo should be at (the cargo profile's set point).
- **"Avg. +6.4°C"**: the cargo's average temperature over the selected period (all its temperature readings).
Arabic "المثالية ⁦+5.0°C⁩" / "المتوسط ⁦+6.4°C⁩". Temperatures use the tab's format (sign, one decimal: "−18.0°C"). Each
line stays on one line. The ranking is unchanged (Temp. in control %, ties: closer to the ideal on average first).
Card height stays 416 px.

### Acceptance checks
1. Each Top 10 Vehicle Performance card shows "Ideal <set point>" over "Avg. <average>", no "±".
2. Card heights unchanged; text fits inside the card in English and Arabic.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/dash/temp/cards/TopPerformance.tsx`, `locales/topPerformance.ts` (`idealT`, `avgT`, `Row.avg`), `cards/TopCarousel.tsx` (two-line label without wrapping)

### Data / backend
None.

## P-0026 · Manage › Vehicle · Temperature Setup inside the vehicle form
- **Date / by:** 29 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer: "for temperature sensor in vehicle adding, when temperature sensor clicks there itself all temperature sensor configuration should be get, in separate also it can have, refer the fuel monitoring".
- **Status in the prototype:** Done (checked in the browser on 29 Dec 2026, English and Arabic; the save itself could not be run on the developer's database because migration 045 `core.user_activity` is missing there, which makes every vehicle save fail)
- **Changes:** extends the "Temperature sensor installed" question (P-0019).

### Prompt
GPS Vehicle Tracking › Manage › Vehicle › Add / Edit Vehicle › **Temperature Monitoring** section. Before: only the
question "Temperature sensor installed" (Yes / No); the sensor itself was set up later in Manage › Temperature Setup.
After: like Tracking › Analog › "Fuel Level Sensor (analog)" opens the Fuel monitoring block, choosing **Yes** shows
the whole Temperature Setup right under the question, with the note "The same settings as Manage › Temperature
Setup: a change here shows there, and the other way round." (Arabic "هي نفس إعدادات الإدارة › إعداد الحرارة: أي تغيير
هنا يظهر هناك والعكس."). Four sub-blocks in the Fuel monitoring block's look (icon heading, three columns), with
exactly the fields, texts, defaults and checks of the Temperature Setup drawer:
- **Cargo:** Cargo profile (Not set or an active profile; an inactive one the vehicle uses stays pickable; its
  range shown under it), Own minimum / maximum (°C), Own minimum / maximum humidity (%).
- **Probes:** Number of probes (1–4), Main probe, Probe n name / place.
- **Temperature Sensor:** Sensor model, Sensor ID, Last calibrated, Next calibration due, Reading interval (default 5 min).
- **Reefer Unit:** Reefer make / model, Reefer on / off read from (Digital input / CAN bus / Assume always on),
  Reefer input, Cargo door input, Mileage with reefer on / off (km/L), Reefer fuel use (L/h)* (default 2).
Rules:
- **No** hides the block. Values already saved are kept (not deleted). Temperature Setup lists only Yes vehicles, as before.
- **Save changes** saves the vehicle and its temperature setup together in one transaction (the setup row
  and the reefer mileage). If one fails, nothing is saved, and the database's exact error text is shown.
- Checks (same as Temperature Setup): own min / max both or neither; max above min; −50 to 60 °C; humidity 0–100 %
  with max above min; reefer fuel 0–20 L/h; mileage above 0 and up to 100 km/L, "on" lower than "off"; next
  calibration after the last one. A failed check shows its message on the field and the banner
  "Temperature Monitoring: check the marked temperature fields." (Arabic "مراقبة الحرارة: راجع حقول الحرارة المعلّمة.").
- A new vehicle with Yes gets the default setup (1 probe, 5 min, Digital input, 2 L/h) even if no field is touched.
- Not shown in **Multi-Edit** (each vehicle has its own probes, sensor and reefer), like the Fuel data configuration;
  Multi-Edit can still change the Yes / No answer.
- View Vehicle shows the block read-only.
- **Manage › Temperature Setup stays** as its own page with the same drawer (unchanged for the user); both edit the
  same saved settings.

### Acceptance checks
1. Add Vehicle › Temperature Monitoring › Yes: Cargo, Probes, Temperature Sensor and Reefer Unit appear under the question; No hides them.
2. Edit a vehicle, set Sensor ID and a cargo profile, Save: Manage › Temperature Setup › View for that vehicle shows the same values.
3. Change a value in Temperature Setup, then Edit Vehicle: the vehicle form shows the new value.
4. Fill only Own minimum and Save: the field shows "Fill both the minimum and the maximum, or neither." and nothing is saved.
5. Multi-Edit of several vehicles shows the Yes / No question without the four sub-blocks.
6. Arabic: all labels translated, layout right-to-left.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/cargo/tempSetupForm.tsx` (shared fields, checks, saved row; `VehicleTempSetup`), `cargo/TempSetupModule.tsx` (drawer now uses it), `modules/defs.tsx` (Temperature Monitoring section `render`, `tempSetup` default), `modules/source.ts` (`tempSetup` read from `gps.vehicle_temp_settings`, checked and saved in `saveVehicle`), `Screen.tsx` (cargo profiles), `cargo/setupLocales.ts` (`vehicleNote`), `locales/en.ts` / `ar.ts` (`src.tempSetup`)

### Data / backend
No new table or column: the vehicle save also upserts `gps.vehicle_temp_settings` (one row per vehicle) and writes
`mileageOn` / `mileageOff` in `core.tracked_asset.asset_info.temperature`, in the same transaction as the vehicle.
The QA application's vehicle save API must accept the temperature setup with the vehicle (or call the Temperature
Setup save right after it, in one transaction).

## P-0027 · Manage › Vehicle · Temperature sensor decided by the Tracking input (Yes / No question removed)
- **Date / by:** 29 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer: "temp installed yes or no option itself not needed, because in 1-Wire or Bluetooth if it's selected temperature then there itself can configure … how will the temperature-sensor-only vehicles show in the Temperature Setup manage module?"
- **Status in the prototype:** Done (checked in the browser on 29 Dec 2026, English and Arabic; saving could not be run on the developer's database, see P-0026)
- **Changes:** P-0019 (the "Temperature sensor installed" Yes / No question) and P-0026 (where the setup is shown).

### Prompt
GPS Vehicle Tracking › Manage › Vehicle › Add / Edit Vehicle.
- **Removed:** the **Temperature Monitoring** section with "Temperature sensor installed" (Yes / No). The form's step bar no longer has it.
- **New place of the Temperature Setup:** in the **Tracking** section's tracker pane, the same way the Fuel monitoring
  block opens under Analog I/O when "Fuel Level Sensor (analog)" is chosen. As soon as one row has **1-Wire input =
  "Temperature Sensor"** (Arabic «حساس الحرارة») or **Bluetooth sensor input = "Temperature / Humidity"** («الحرارة /
  الرطوبة»), a block appears right after the Bluetooth sensor rows: heading **"Temperature setup"** (Arabic «إعداد
  الحرارة»), the note from P-0026, then Cargo, Probes, Temperature Sensor and Reefer Unit (same fields, defaults
  and checks as P-0026). If neither input is chosen, the block is hidden. It appears once even when both inputs are chosen.
  It is shown only on the vehicle's own tracker, not on a trailer's tracker tab, and not in Multi-Edit.
- **Which vehicles have a temperature sensor (answer to the developer's question):** a vehicle has one when its tracker has a 1-Wire
  "Temperature Sensor" or a Bluetooth "Temperature / Humidity" input. On **Save changes** the app stores that answer
  with the vehicle (`asset_info.temperature.sensor` = "Yes" / "No", worked out from the inputs) and, when Yes, the
  temperature setup (P-0026), in one transaction. **Manage › Temperature Setup lists exactly the vehicles whose answer is
  Yes**, and so do the Temperature screens (Dashboard, Grid View, Map View, Alerts, Reports) and the default temperature
  alerts for a new vehicle. Removing the temperature input and saving takes the vehicle off Temperature Setup (its saved
  settings are kept, so adding the input again brings them back). A Multi-Edit that does not change the tracker keeps each vehicle's own answer.
- **Vehicles saved before this change** keep their earlier answer until they are next saved.
- Temperature Setup's empty text: "No vehicle has a temperature sensor yet. In Manage › Vehicle › Tracking, choose
  “Temperature Sensor” in a 1-Wire input or “Temperature / Humidity” in a Bluetooth input." (Arabic «لا توجد مركبة بحساس
  حرارة بعد. في الإدارة › المركبة › التتبع اختر «حساس الحرارة» في مدخل 1-Wire أو «الحرارة / الرطوبة» في حساس Bluetooth.»)

### Acceptance checks
1. Add / Edit Vehicle has no "Temperature sensor installed" question and no Temperature Monitoring step.
2. Tracking › 1-Wire input → "Temperature Sensor": the Temperature setup block appears under the Bluetooth rows; set the input back to empty: it disappears.
3. Same with Bluetooth input → "Temperature / Humidity".
4. Save a vehicle with a temperature input: it is listed in Manage › Temperature Setup with the values entered in the vehicle form.
5. Remove the input and save: the vehicle is no longer listed in Temperature Setup or on the Temperature screens.
6. Trailer tracker tabs and Multi-Edit show no Temperature setup block.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/modules/defs.tsx` (section removed, profiles passed to `TrackingOptions`), `modules/vehicleSections.tsx` (`TrackerPane` `temp`, shown when `hasTempSensor`), `modules/source.ts` (`saveVehicle`: answer from `hasTempSensor(tracker)`), `cargo/tempSetupForm.tsx` (`VehicleTempSetup` heading), `cargo/setupLocales.ts` (`vehicleTitle`, `empty`), `manage.fix.css` (`.vt-temp`)

### Data / backend
No database change. The backend works out the vehicle's temperature-sensor answer from its tracker inputs (1-Wire
"Temperature Sensor" or Bluetooth "Temperature / Humidity") when saving, and Temperature Setup / the Temperature
screens list vehicles by that answer.

## P-0028 · Manage › Temperature setup · Cargo profile fills the minimum / maximum (required, editable)
- **Date / by:** 29 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer: "when cargo selected the having value should fetch in the max and minimum fields, its required field, if user need to modify he can make it".
- **Status in the prototype:** Done (checked in the browser on 29 Dec 2026, English and Arabic)
- **Changes:** P-0026 / P-0027 (the Temperature setup's Cargo part, in Manage › Temperature Setup and in the vehicle form).

### Prompt
GPS Vehicle Tracking › Manage › Temperature Setup › Edit, and Manage › Vehicle › Tracking › Temperature setup
(the same form), **Cargo** part.
- Fields renamed: "Own minimum (°C)" → **"Minimum temperature (°C)"** *, "Own maximum (°C)" → **"Maximum temperature (°C)"** *,
  "Own minimum / maximum humidity (%)" → **"Minimum humidity (%)" / "Maximum humidity (%)"**. Arabic «أدنى حرارة (°م)»,
  «أعلى حرارة (°م)», «أدنى رطوبة (%)», «أعلى رطوبة (%)».
- **Choosing a cargo profile fills** the minimum and maximum temperature with the profile's range and the humidity
  fields with the profile's humidity (empty if the profile has none). Choosing another profile fills them again with
  that profile's values. The user can then change any of them for this vehicle.
- Minimum and maximum temperature are **required** ("This field is required." / «هذا الحقل مطلوب.»); the other checks
  stay (−50 to 60 °C, maximum above minimum; humidity 0–100 %, maximum above minimum). Humidity stays optional.
- Hint under Minimum temperature: "Filled from the cargo profile. Change it if this vehicle needs its own range."
  (Arabic «تُملأ من ملف الحمولة. غيّرها إذا احتاجت هذه المركبة نطاقًا خاصًا.»). Placeholder "e.g. 2.0".
- A vehicle saved earlier without its own range opens with its profile's values already filled in.
- Temperature Setup list: the range is now always saved with the vehicle; the purple **"Own range"** tag shows only
  when the saved range differs from the cargo profile's range (or the vehicle has no profile).

### Acceptance checks
1. Edit a vehicle's Temperature Setup, choose "TP-02 · Chilled" (2.0 to 8.0 °C, humidity 80–95 %): the fields show 2, 8, 80, 95.
2. Change the maximum to 6 and save: the list shows 2.0 to 6.0 °C with "Own range".
3. Clear the minimum and save: "This field is required." under it, nothing saved.
4. Choose a profile and save without changes: the list shows the profile's range without "Own range".

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/cargo/tempSetupForm.tsx` (`tempDraftOf` with the profile, profile `onChange`, `required`), `cargo/TempSetupModule.tsx` (`ownDiffers`), `modules/source.ts` (cargo profiles for the vehicle form), `cargo/setupLocales.ts`

### Data / backend
No database change: `gps.vehicle_temp_settings.temp_min_c` / `temp_max_c` (and humidity) are now always filled.
The QA application must require them when saving a temperature setup.

## P-0029 · Manage › Temperature setup · No range hints; vehicle-form blocks in the normal form look
- **Date / by:** 29 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer: "-25.0 to -15.0 °C · Frozen food, ice cream, Filled from the cargo profile. Change it if this vehicle needs its own range. remove this; and temp setup cards alone are in a different UI, like the thick left border; the form should be the same as other forms".
- **Status in the prototype:** Done (checked in the browser on 29 Dec 2026)
- **Changes:** P-0026, P-0027 (vehicle-form look, heading and note), P-0028 (hint text).

### Prompt
Temperature setup form (Manage › Temperature Setup › Edit, and Manage › Vehicle › Tracking):
- **Removed:** the grey line under Cargo profile with the profile's range and cargo ("−25.0 to −15.0 °C · Frozen food,
  ice cream") and the hint under Minimum temperature ("Filled from the cargo profile. Change it if this vehicle needs
  its own range."). The filling from the profile (P-0028) is unchanged.
- **Vehicle form (Tracking):** Cargo, Probes, Temperature Sensor and Reefer Unit now look like the Tracking pane's other
  sub-sections (1-Wire, Bluetooth sensor): green icon heading, three-column fields, a thin divider line between parts.
  No tinted card and no thick coloured left border. The extra heading "Temperature setup" and the note "The same settings as
  Manage › Temperature Setup…" are removed too. Fields, rules and saving are unchanged.

### Acceptance checks
1. Choose a cargo profile: no range / cargo line under it; the min / max fields fill as in P-0028; no hint under Minimum temperature.
2. Vehicle form › Tracking › 1-Wire "Temperature Sensor": the four parts follow straight after Bluetooth sensor in the same style, with no coloured left border.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/cargo/tempSetupForm.tsx` (`VehicleTempSetup` uses `vt-sub`), `cargo/setupLocales.ts`, `manage.fix.css` (`.vt-temp` rules removed)

### Data / backend
None.

## P-0030 · Manage › Vehicle › Tracking · Temperature setup under the input that chose it, heading back
- **Date / by:** 29 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer: "temperature setup label don't remove; when I choose Temperature Sensor in the 1-Wire dropdown the setup should come below that, but it comes under Bluetooth sensor, why?"
- **Status in the prototype:** Done (checked in the browser on 29 Dec 2026)
- **Changes:** P-0027 (position of the block), P-0029 (heading removed).

### Prompt
Manage › Vehicle › Add / Edit Vehicle › Tracking, the vehicle's tracker pane.
- **Position:** the Temperature setup block opens **directly under the input that chose the sensor**:
  under the **1-Wire** rows when a 1-Wire input is "Temperature Sensor" (Bluetooth sensor then follows below it);
  under the **Bluetooth sensor** rows when only a Bluetooth input is "Temperature / Humidity". When both are chosen it
  is shown once, under 1-Wire. (Before, it always came after Bluetooth sensor.)
- **Heading back:** the block starts with the heading **"Temperature setup"** (thermometer icon, Arabic «إعداد الحرارة»),
  separated from the rows above by the same thin line as the other parts, then Cargo, Probes, Temperature Sensor and
  Reefer Unit in the normal sub-section look (P-0029). The note line stays removed.

### Acceptance checks
1. 1-Wire input → "Temperature Sensor": "Temperature setup" and its four parts appear between 1-Wire and Bluetooth sensor.
2. Only Bluetooth input → "Temperature / Humidity": the block appears after Bluetooth sensor.
3. Both chosen: one block, under 1-Wire.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/modules/vehicleSections.tsx` (`tempOn1Wire` / `tempOnBt` in `TrackerPane`), `cargo/tempSetupForm.tsx` (heading), `cargo/setupLocales.ts` (`vehicleTitle`), `manage.fix.css` (`.vt-temp`)

### Data / backend
None.

## P-0031 · Temperature · Each probe its own range (Temperature Setup), every probe on Grid View, alerts per probe
- **Date / by:** 29 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer: a vehicle with 4 probes where 2 probes must alert above 5 °C and the other 2 below 5 °C (multi-compartment reefer); "Grid View should show every probe's value"; "with Any probe every probe is checked". Order agreed: Temperature Setup, then Grid View, then alerts.
- **Status in the prototype:** Done (checked in the browser on 29 Dec 2026, English and Arabic; the demo vehicle KSA 4077 was set to 4 probes: Front / Middle 0–5 °C, Rear / Door 5–12 °C)
- **Changes:** P-0026 / P-0028 (the Probes part of the Temperature setup form).

### Prompt
**1. Manage › Temperature Setup › Edit (and Manage › Vehicle › Tracking › Temperature setup, the same form), Probes part.**
With **Number of probes** 2, 3 or 4, each probe has one row: **Probe n name / place** | **Range** | **Min (°C)** | **Max (°C)**
(Arabic «النطاق», «الأدنى (°م)», «الأعلى (°م)»). Range choices:
- **Same as cargo** (default, «مثل الحمولة»): the probe uses the Cargo part's minimum / maximum; Min / Max show them greyed.
- **Own range** («نطاق خاص»): Min / Max editable (starting from the Cargo values), both required.
- **A cargo profile** ("TP-02 · Chilled"…): fills Min / Max from the profile, still editable, both required.
Checks per probe: required, −50 to 60 °C, max above min (same messages as the Cargo fields). With 1 probe the row is only
the name, and the Cargo range applies (as before). Saved with the rest of the setup.

**2. Which range counts for the vehicle.** The vehicle's own figures (cargo temperature, Temp in control %, excursions,
reports) follow the **main probe** against that probe's range. The vehicle's state is **out of range when any probe is out
of its own range** (High / Low of that probe), so it appears in the out-of-range lists.

**3. Grid View** (vehicles with 2–4 probes; one-probe vehicles unchanged):
- Card back (sensors & device): one **Temperature** tile per probe (max 4), labelled with the probe name ("Front") or
  "Probe n", its reading and **In range / Out of range** against its own range (range in the hover).
- Temperature details popup: a **Probes** section (collapsible, like the others) with one row per probe: "Probe 1 · Front ·
  Main" and "+2.3°C (0.0°C – +5.0°C)" coloured by its state (green in range, red high, blue low, grey offline).

**4. Alerts ("Any probe")**: every probe is checked against **its own range**. A High / Low Temperature of a probe that is
not the main probe names it after the plate: "KSA 4077 · Probe 3 (Rear) - Increased to +19.5°C (max threshold +12.0°C)"
(Arabic «المجس 3 (Rear)»; "Probe 3" when it has no name). The threshold shown is that probe's limit. These alerts show
in Grid View's Temperature details, the Dashboard's Temperature alerts and counts.

### Acceptance checks
1. Temperature Setup › 4 probes: four rows; probes 1–2 "Same as cargo" (greyed 0 / 5), probes 3–4 "Own range" 5 / 12; Save works and reopening shows them.
2. Own range with an empty Min: "This field is required." on that probe.
3. Grid View › KSA 4077 › Sensors & device: four Temperature tiles (Front, Middle, Rear, Door) each with its own In range / Out of range.
4. Temperature details › Probes: four rows with value and own range; the main probe marked "Main".
5. A probe 3 reading above 12 °C raises "High temperature" with "KSA 4077 · Probe 3 (Rear)" and "max threshold +12.0°C".
6. Back to 1 probe: the card and popup look as before (one Temperature reading, no Probes section).

### Prototype reference
- Form: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/cargo/tempSetupForm.tsx` (`ranges`, `ProbeDraft`, `OWN`), `cargo/setupLocales.ts`, `manage.fix.css` (`.ts-probe`), `cargo/TempSetupModule.tsx`, `modules/source.ts`
- Storage / data: `shared/tempSensor.ts` (`ProbeRange`, `probeRanges`), `shared/tempSetup.ts`, `shared/temp.ts` (`ProbeInfo`, `probeList`, per-probe series, state, alerts `probe`)
- Grid View: `grid/temp.ts` (`probeSensors`), `grid/popups/TempPopup.tsx` (Probes section), `grid/locales/*`, `grid/popups/locales/*`; alert text `dash/temp/cards/alertText.ts`, `dash/temp/locales/rtRow.ts`

### Data / backend
No new table or column: each probe's range is kept in `core.tracked_asset.asset_info.temperature.probeRanges`
(`[{ profile, min, max } | null]`, index 0 = probe 1, null = same as cargo), saved with the setup. Readings are demo
(each probe follows the vehicle's demo events around its own set point). The real backend needs per-probe readings
(probe number on each reading) and must check each probe against its own range when raising High / Low Temperature.
