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

---

## P-0019 · Manage › Vehicle · Fuel price per vehicle (overrides Fuel Pricing)
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (18 Dec 2026)
- **Status in the prototype:** Done (type-checked and compiled 18 Dec 2026; click-through in the browser still to do)

### Prompt
**Where:** GPS Vehicle Tracking › Manage › Vehicle › Add Vehicle / Edit Vehicle (and View) › **Fuel** section.

**Now:** the Fuel section has Type of fuel (Diesel, greyed), Fuel tank capacity (litre), Mileage (km/L) and
Oil capacity (litre). A vehicle can only get its own fuel price from the fuel price pop-ups (Grid View,
Alerts, Dashboard); otherwise every page uses the Fuel Pricing menu's price.

**After the change:**
1. Add a field **"Fuel Price (SAR/L)"** as the **last field of the Fuel section** (after Oil capacity).
   The code in brackets is the **currency code of the company's country**, as the platform admin or
   partner set it on the company (Admin Console / Partner Portal › company › Country; prototype
   `core.company.country_code`): Saudi Arabia (SA) → **"Fuel Price (SAR/L)"**, India (IN) →
   **"Fuel Price (INR/L)"**; a company with no country or another country → SAR (the app's default
   market). Always the 3-letter code, never a symbol (not "₹", not "ر.س"). Arabic: "سعر الوقود (SAR/لتر)"
   / "سعر الوقود (INR/لتر)". The country is read when the page opens; if the admin changes it, the
   label changes on the next visit. Number box, decimals allowed, placeholder "0.00". Under the field the hint:
   "Used for this vehicle only. Leave empty to use the Fuel Pricing price." (Arabic: "يُستخدم لهذه المركبة
   فقط. اتركه فارغًا لاستخدام سعر قائمة تسعير الوقود.").
2. **Optional.** Empty is allowed and saves no price (null). If a value is typed it must be more than 0;
   otherwise show on the field: "Fuel Price must be more than 0." and do not save.
3. **Stored** in the vehicle's own fuel price column (prototype: `gps.vehicle_details.cost_per_l`, the same
   column the fuel price pop-ups already write). Edit shows the saved price; clearing the field and
   saving removes it. Read-only until Edit; Save writes, Cancel reverts; a failed save shows the
   database's exact error text.
4. **Not in Multi-Edit** (the whole Fuel section is hidden in Multi-Edit); a Multi-Edit save keeps each
   vehicle's own price unchanged.
5. **Price rule, everywhere one price per litre is needed for a vehicle** (one shared function, no copy
   per page):
   1. the vehicle's own Fuel price, when set and more than 0, **always wins**;
   2. otherwise the **Fuel Pricing** menu: the price of the vehicle's city whose Date + Time has
      already started (the latest one if several);
   3. otherwise Fuel Pricing's **Default price**, if set;
   4. otherwise no price (cost figures show "not set" / are left out, as today).
6. Apply the rule in every fuel module: **Dashboard** Fuel tab (KPI costs, Fuel cost by day, Consumption
   in money, Top 10 cards' costs, fuel price pop-up), **Grid View** (Fuel details › Fuel cost/litre and
   costs, Avg fuel price footer, Vehicle Report popup), **Tracking** / Map View / Centralized Tracking
   (where the vehicle's fuel record is built), **Alerts** (fuel alert card: Fuel value and price), and
   **Reports** (Fuel Cost, Fuel Summary and every report with a money column).
7. Where the price is shown with its source, a vehicle price says it is the vehicle's own ("· own rate"
   in Grid View's Fuel details), as the pop-ups already do.
8. The same price is the one the fuel price pop-ups edit as "Own rate for this vehicle": a price set in
   the form shows in the pop-up and the other way round.
9. The change log (user activity) names the column **"Fuel price"** (was "Cost per litre"), and the
   "required" / field labels for it read "Fuel price".

**Edge cases:** vehicle with no own price and no city price and no default price → no cost (as today);
changing a Fuel Pricing city price does **not** change vehicles that have their own price; clearing a
vehicle's price makes it follow Fuel Pricing again at once (after the pages re-read); Arabic shows the
field right-to-left with the Arabic label and hint; dark theme uses the form's normal field look.

### Acceptance checks
1. Manage › Vehicle › Add Vehicle for a company whose country is Saudi Arabia: the Fuel section ends
   with "Fuel Price (SAR/L)" and its hint; it is not required (save a vehicle with it empty).
2. Type 0 or -1 → "Fuel Price must be more than 0." on the field, no save. Type 2.10 → saves.
3. Edit that vehicle: the field shows 2.10. Grid View › that vehicle › Fuel details: Fuel cost/litre
   is SAR 2.10 with "· own rate". Dashboard Fuel tab, Alerts fuel card and Reports › Fuel Cost show
   costs at 2.10 per litre for that vehicle.
4. In Fuel Pricing change the vehicle's city price (e.g. 1.66 → 1.90): the vehicle from step 3 still
   uses 2.10; a vehicle without its own price uses 1.90.
5. Edit the vehicle, clear Fuel price, Save: every page now uses the Fuel Pricing price (1.90) for it.
6. Set the price from Grid View's fuel price pop-up (Own rate), then open Edit Vehicle: the form shows
   the same price.
7. Select several vehicles › Multi-Edit: no Fuel section; after saving, each vehicle keeps its own price.
8. Switch to Arabic: label "سعر الوقود (SAR/لتر)" (or INR for an India company) and the Arabic hint.
9. In the Admin Console / Partner Portal set another company's country to India and open its Manage ›
   Vehicle › Add Vehicle: the label reads "Fuel Price (INR/L)". Set it back to Saudi Arabia, reopen
   Manage: "Fuel Price (SAR/L)".

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/modules/defs.tsx`: the field
  (`costPerLiter`) in the Fuel section and the "more than 0" check in `recordChecks`.
- `.../screens/manage/modules/source.ts`: reads and saves `cost_per_l` (unchanged).
- `.../screens/manage/locales/en.ts`, `ar.ts`: `defs.f.fuelPrice` ("Fuel Price ({{cur}}/L)"),
  `defs.hint.fuelPrice`, `src.label.costPerLiter`.
- `.../screens/shared/fuelMarket.ts`: the company's country → market (`currency` "SAR" / "INR"), loaded
  before the page opens by `useCompanyMarket` in `screens/lazy.tsx`.
- `.../screens/manage/activity.ts`: change log label "Fuel price".
- `.../screens/shared/fuel.ts`: `fuelCost()`, the one price rule (vehicle → city price by date/time →
  default price → none), used by Dashboard, Grid View, Alerts, Reports; Tracking, Map View and Centralized
  Tracking pass the vehicle's price into the shared fuel record.

### Data / backend
- Uses the existing vehicle fuel price column (prototype `gps.vehicle_details.cost_per_l`, numeric, null =
  not set). No new table or column.
- The QA application must resolve the price with the same rule on the server side wherever reports or
  alerts compute fuel cost (vehicle price first, Fuel Pricing as fallback). In the prototype the Fuel
  Pricing city and default prices are a demo setting kept in the browser and the vehicle's city is a
  demo assignment; the QA application uses its real Fuel Pricing table and the vehicle's real city/region.

---

## P-0020 · Manage › Vehicle · Analog I/O row: wider Analog type and Analog input
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request with a screenshot (18 Dec 2026)
- **Status in the prototype:** Done (compiled 18 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Manage › Vehicle › Add / Edit Vehicle (and View) › Tracking section ›
**Analog I/O**, each analog row: Analog no | Analog type | Analog input | Min (Act) | Max (Act).

**Now:** the five boxes share the row as 1.2 : 1.2 : 1.2 : 0.8 : 0.8, so Analog no is as wide as the two
dropdowns and the dropdowns cut their text ("Select anal…").

**After the change:** the same five fields in the same order, only the widths change:
**Analog no 0.8 · Analog type 1.6 · Analog input 1.6 · Min (Act) 0.7 · Max (Act) 0.7** (shares of the row,
same gaps between the boxes as before). In the 640px form that is about 79px | 158px | 158px | 69px |
69px. Analog no still shows "Analog 1" in full; Analog type and Analog input show "Select analog type" /
"Select analog input" and the chosen values without cutting (or much less); Min / Max still fit their
labels and numbers. Narrow screens (under 560px) keep the stacked layout as before. Nothing else
changes (values, validation, the Fuel Monitoring block that opens under the row).

### Acceptance checks
1. Open Add Vehicle › Tracking › Analog I/O: Analog type and Analog input are the two widest boxes,
   about twice as wide as Analog no; Min (Act) and Max (Act) are the narrowest.
2. The placeholders "Select analog type" and "Select analog input" are readable; pick "Fuel Level Sensor
   (analog)" as the type: the value is readable.
3. "Analog 1", "Min (Act)", "Max (Act)" and a typed value like 4095 still show in full.
4. Arabic (right-to-left): the same widths, mirrored.
5. Every analog row (Analog 1, 2, …) has the same widths; Edit and View look the same.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/manage.fix.css` (end):
  `.vt-row--analog` grid columns (overrides the generated `manage.css`).
- `.../screens/manage/modules/vehicleSections.tsx`: the analog row (unchanged).

### Data / backend
None (layout only).

---

## P-0021 · Manage › Vehicle · Analog I/O and Fuel monitoring labels renamed
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request with a screenshot (18 Dec 2026)
- **Status in the prototype:** Done (compiled 18 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Manage › Vehicle › Add / Edit Vehicle (and View) › Tracking section ›
**Analog I/O** row and the **Fuel monitoring** block under it (shown when the analog sensor is
"Fuel Level Sensor (analog)"); also the Vehicle list's column of the same data.

Only the displayed texts change; the stored values, options, validation and behaviour stay the same.

| Place | Before | After (English) | After (Arabic) |
|---|---|---|---|
| Analog I/O, 2nd field label | Analog type | **Sensors** | الحساسات |
| its placeholder | Select analog type... | **Select sensor...** | اختر الحساس... |
| Analog I/O, 3rd field label | Analog input | **Input units** | وحدات الإدخال |
| its placeholder | Select analog input... | **Select input unit...** | اختر وحدة الإدخال... |
| Fuel monitoring, field label | Fuel sensor ID | **Device model ID** | معرّف طراز الجهاز |
| Manage › Vehicle list, column heading | Fuel sensor ID | **Device model ID** | معرّف طراز الجهاز |

The Device model ID placeholder stays "e.g. FS-10234". The field keeps saving to the same place as before
(prototype: the vehicle's fuel monitoring setting `sensorId`), so existing values show under the new name.
Analog I/O row order and widths are unchanged (P-0020).

### Acceptance checks
1. Add Vehicle › Tracking › Analog I/O: the labels read Analog no | **Sensors** | **Input units** |
   Min (Act) | Max (Act); the empty dropdowns say "Select sensor..." and "Select input unit...".
2. Pick "Fuel Level Sensor (analog)" under Sensors: the Fuel monitoring block opens; its second-row first
   field is labelled **Device model ID** with placeholder "e.g. FS-10234".
3. Edit a vehicle that already had a fuel sensor ID: the value shows under Device model ID; saving keeps it.
4. Manage › Vehicle list: the column formerly "Fuel sensor ID" is "Device model ID" with the same values
   (Columns menu, export and print use the new name).
5. Arabic: الحساسات / وحدات الإدخال / معرّف طراز الجهاز and the Arabic placeholders.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/locales/en.ts`, `ar.ts`:
  `veh.analogType`, `veh.selectAnalogType`, `veh.analogInput`, `veh.selectAnalogInput`, `veh.fuel.sensorId`,
  `defs.f.fuelSensorID` (list column).
- `.../screens/manage/modules/vehicleSections.tsx`: `FUEL_FIELDS` `sensorId` label.

### Data / backend
None (labels only; no field or stored value renamed).

---

## P-0022 · Manage › Vehicle · Fuel monitoring fields in a new order
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (18 Dec 2026)
- **Status in the prototype:** Done (type-checked 18 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Manage › Vehicle › Add / Edit Vehicle (and View) › Tracking › Analog I/O ›
**Fuel monitoring** block (shown when the analog row's Sensors is "Fuel Level Sensor (analog)"). Three
fields per row.

**Now:**
- Row 1: Fuel sensor type | Device manufacturer | Device model
- Row 2: Device model ID | Fuel tank shape / type (+ Add) | Fuel consumption source
- Row 3: Fuel level reporting interval | Fuel sensor calibration status | Calibrate fuel

**After the change:**
- Row 1: **Fuel tank shape / type (+ Add) | Fuel sensor type | Device model ID**
- Row 2: **Device manufacturer | Device model | Fuel consumption source**
- Row 3 unchanged: Fuel level reporting interval | Fuel sensor calibration status | Calibrate fuel

Only the order changes. Every field keeps its label (P-0021 names), options, placeholder, rules and saved
value: "+ Add" still adds a tank shape; Device model stays disabled ("Select manufacturer first") until a
Device manufacturer is picked, and changing the manufacturer still clears a model that does not belong to
it; Calibrate fuel's switch and Edit matrix are unchanged. The Fuel detection settings below the block
are not affected. Keyboard Tab order follows the new visual order. Arabic: same order, right-to-left.

### Acceptance checks
1. Add Vehicle › Tracking › Analog I/O › Sensors = "Fuel Level Sensor (analog)": the block shows row 1
   Fuel tank shape / type (+ Add) | Fuel sensor type | Device model ID; row 2 Device manufacturer | Device
   model | Fuel consumption source; row 3 as before.
2. Device model is disabled until Device manufacturer is chosen, then lists that manufacturer's models.
3. "+ Add" beside Fuel tank shape / type still adds and selects a new shape.
4. Fill every field, Save, reopen Edit: every value is in its field (none swapped).
5. Tab moves through the fields in the new order.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/modules/vehicleSections.tsx`:
  `FuelMonitoring` render (`byKey(...)` in the new order); `FUEL_FIELDS` unchanged.

### Data / backend
None (layout order only).

---

## P-0023 · Manage › Vehicle · Fuel Filled: one "wait before confirming" setting and the detection rule
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request with a screenshot (18 Dec 2026)
- **Status in the prototype:** Form done and rule written with unit tests (18 Dec 2026). The prototype's
  fuel data is hourly demo data, so its demo refuels are not yet produced by this rule (see Data / backend).

### Prompt
**Where:** GPS Vehicle Tracking › Manage › Vehicle › Add / Edit Vehicle (and View) › Tracking › Analog I/O ›
Fuel monitoring › **Fuel data configuration** › **Fuel Filled** group. Fuel Theft, Fuel Drain and Fuel High
Consumption groups are **not** changed.

**Now:** Fuel Filled has two fields: "Minimum fill quantity (L)" (placeholder e.g. "10 (suggested)", 10 % of
the tank) and "Wait time after filling (min)" (default 5).

**After the change (form):**
1. Remove "Minimum fill quantity (L)" and "Wait time after filling (min)" from the form.
2. Add one field: **"Fill settle time (min)"** (Arabic: "مدة استقرار التعبئة (دقيقة)"): the minutes to
   wait after the fuel level stops rising before the fill is recorded. Number box, minutes, optional; empty = **5** (shown as the greyed placeholder "5"); 0 is
   allowed (confirm as soon as the level stops rising); a negative or non-number value shows
   "Enter a number of 0 or more." and blocks Save (same check as the other detection fields).
3. No help line or description under the field (the developer's request).
4. Saved with the vehicle's other fuel detection settings (prototype: `asset_info.fuelMonitoring.fillConfirmWait`).
   Values already saved for the two removed fields are kept untouched (not shown, not deleted), also by
   Multi-Edit (which does not show Fuel data configuration).

**After the change (Fuel Filled detection, wherever Fuel Filled events/alerts/reports are produced):**
1. Detect only while the vehicle status is **Idle or Stopped**. Never in any other status (**Running,
   Overspeed, Towed, No transmit**; the developer's request, 18 Dec 2026). Never while **Running**: a rise seen while
   Running is ignored (no fill starts).
2. **Start:** the fuel level rises more than **0.5 L** (sensor jitter tolerance) above the previous Idle /
   Stopped reading. The level just before the rise is the "before" level.
3. **Gradual rise:** keep following while the level keeps rising (each reading more than 0.5 L above the
   highest level so far).
4. **Stops rising:** start the waiting timer from the last reading that rose, using the vehicle's
   "Fill settle time" (default 5 min).
5. **Rises again during the wait:** it is the same fill; follow the rise and start the timer again when
   it stops.
6. **Wait over:** read the level at that moment ("after"), litres filled = after − before. If more than
   0.5 L, create the **Fuel Filled** event now, with: time = confirmation time, before / after levels,
   litres, place. No Fuel Filled data (event, alert, refuel row, dashboard figure) exists before this point.
7. **Vehicle leaves Idle / Stopped (Running, Overspeed, Towed…) before the wait is over** (still rising, or waiting): confirm the fill **at
   once**, at the moment of the first Running reading, with "after" = the level of the **last Idle /
   Stopped reading** (before driving used any fuel); litres = after − before; same 0.5 L check. (The
   developer's decision, 18 Dec 2026: a driver who fills and leaves within the wait still gets the fill.)
8. Fuel Filled alerts, Dashboard refuel figures, Grid View / Tracking fuel events and the Refuel report
   use only confirmed fills.

**Edge cases:** wait 0 → confirmed at the first reading after the level stops rising; two fills on one
day (e.g. stop, fill, drive, idle, fill) → two events; readings end during the wait → not confirmed yet
(confirm when later readings complete the wait); small up-and-down sensor noise (≤ 0.5 L) → no event.

### Acceptance checks
1. Edit Vehicle › Fuel data configuration › Fuel Filled shows only "Fill settle time
   (min)" with placeholder 5 and no description under it; Fuel Theft, Fuel Drain, Fuel High Consumption unchanged.
2. Type -1 → "Enter a number of 0 or more."; type 10, Save, reopen → 10.
3. A vehicle saved earlier with Minimum fill quantity / Wait time after filling: open and save it → the
   old values are still in its saved settings.
4. Detection (with test readings one minute apart, wait 5): stopped 40 → 55 → 70 → 85 L, then flat →
   one Fuel Filled of 45 L, timed 5 minutes after the 85 L reading, not before.
5. Same rise while Running, Overspeed or Towed → no event. Rise while Idle → event.
6. Stopped 20 → 50 L, flat at 50.3 L, vehicle starts Running 2 minutes after the rise (wait 5) → one
   Fuel Filled of 30.3 L, timed at the first Running reading (not 5 minutes later), after = 50.3 L.
7. Idle 20 → 35 → 50 L and the vehicle starts Running at the next reading (level still rising) → one
   Fuel Filled of 30 L at that moment.
8. 40 → 60 (stopped), flat 1 min, 60 → 80, flat 5 min → one event of 40 L, timed 5 minutes after 80 L.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/shared/fuelFill.ts`: `detectFuelFills`
  (the rule above), `fillConfirmWait` (default 5), `RISE_TOLERANCE_L` (0.5 L).
- `.../screens/shared/fuelFill.test.ts`: the cases above as unit tests.
- `.../screens/manage/modules/vehicleSections.tsx`: `FUEL_DETECTION` Fuel Filled field `fillConfirmWait`,
  `RETIRED_DETECTION_KEYS`; `.../modules/defs.tsx`: Multi-Edit keeps them.
- `.../screens/manage/locales/en.ts`, `ar.ts`: `veh.fdet.fillConfirmWait` ("Fill settle time (min)").

### Data / backend
- Store the new per-vehicle setting (minutes, null = 5) with the vehicle's fuel detection settings.
- **Backend work:** Fuel Filled must be detected from the real fuel level readings together with the
  vehicle status at each reading (Running / Idle / Stopped, the app's live status rules), with the rule
  above, and only confirmed fills written as events / alerts. The prototype has no fuel readings table:
  its refuels are hourly demo data placed directly, so it does not show the waiting period on screen.

---

## P-0024 · Manage › Vehicle · Fuel Theft: second-reading baseline and one event per total drop
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (18 Dec 2026)
- **Status in the prototype:** Form done and rule written with unit tests (18 Dec 2026). The prototype's
  fuel data is hourly demo data, so its demo thefts are not yet produced by this rule (see Data / backend).

### Prompt
**Where:** GPS Vehicle Tracking › Manage › Vehicle › Add / Edit Vehicle (and View) › Tracking › Analog I/O ›
Fuel monitoring › **Fuel data configuration** › **Fuel Theft** group. Fuel Filled (P-0023), Fuel Drain and
Fuel High Consumption are **not** changed.

**Now:** Fuel Theft has "Fuel decrease threshold (L)" (e.g. "10 (suggested)"), "Detection window (min)"
(default 5) and "Apply when" (Engine OFF only (default) / Any state).

**After the change (form):**
1. Remove "Fuel decrease threshold (L)" and "Detection window (min)".
2. Keep **"Apply when"**, with **"Any state" as the new default** and first in the list (options: Any
   state, Engine OFF only; was Engine OFF only by default; the developer's choice). It decides which
   readings are watched: Any state = Idle and Stopped readings; Engine OFF only = Stopped readings only.
   Every other status (Running, Overspeed, Towed, No transmit) is never watched. A vehicle that never
   saved a choice now shows and uses Any state; a vehicle
   that saved "Engine OFF only" keeps it.
3. Values already saved for the two removed fields are kept untouched (not shown, not deleted), also by
   Multi-Edit.

**After the change (Fuel Theft detection, wherever Fuel Theft events/alerts/reports are produced):**
1. **Checked always and only while the vehicle is Idle or Stopped** (Engine OFF only: Stopped). Never in
   any other status: **Running, Overspeed, Towed, No transmit** (and any other non-Idle / non-Stopped
   status). A level that falls in those statuses is not theft.
2. **Baseline:** each time the vehicle comes into Idle / Stopped **from any other status** (Running,
   Overspeed, Towed, No transmit…; under "Engine OFF only" also from Idle; or at the start of the
   readings), **ignore the first fuel reading** (the fuel is still
   moving in the tank) and take the **second reading as the baseline**. A move between Idle and Stopped
   under "Any state" is not a new transition.
3. **Drop:** compare every following reading with the baseline. A theft starts when a reading is more than
   **0.5 L** (sensor jitter tolerance) below the baseline. Follow it while it keeps falling (each reading
   more than 0.5 L below the lowest level so far).
4. **Stable:** when the level has not fallen further for **5 minutes**, create **one Fuel Theft event**:
   litres = baseline − lowest level reached (the total, never the separate steps); before = baseline,
   after = lowest level; time = the moment it became stable; place.
5. **No duplicates:** after the event the stable level becomes the new baseline. A later drop in the same
   stop is a new event measured from that level, so the same litres are never reported twice.
6. **Vehicle leaves the watched state during a drop** (Running, Overspeed, Towed, No transmit, or starts
   idling under "Engine OFF only"): confirm the theft at once with the lowest level reached; then reset, and the next stop starts
   again at rule 2 (new baseline).
7. **Fill during the stop:** a reading more than 0.5 L above the baseline moves the baseline up to it.
8. Fuel Theft alerts, Dashboard theft figures, Grid View / Tracking fuel events and the Fuel Theft report
   use only these events.

**Example (Any state, the default):** Running → Idle 100 L (ignored) → 98 L (baseline) → 98 → 97 (1 L down) → 95 L (3 L
down) → stays 95 L for 5 min → **one** Fuel Theft of **3 L**, 98 → 95 L. Under "Engine OFF only" the same
readings while Stopped give the same result; while Idle they give no event.

**Edge cases:** first reading 100, second 98, then flat → no theft (the 2 L was the tank settling); a 5 L
drop in five 1 L steps → one event of 5 L; drops of 0.5 L or less → no event; readings end before the level
is stable → not confirmed yet.

### Acceptance checks
1. Edit Vehicle › Fuel data configuration › Fuel Theft shows only "Apply when", showing "Any state" on a
   new vehicle (list: Any state, Engine OFF only); Fuel Filled, Fuel Drain,
   Fuel High Consumption unchanged. Save and reopen: Apply when keeps its value.
2. A vehicle saved earlier with Fuel decrease threshold / Detection window: open and save → the old values
   are still in its saved settings.
3. Detection, readings one minute apart, Apply when = Any state: the example above → exactly one Fuel
   Theft event of 3 L (98 → 95 L), timed 5 minutes after the 95 L reading.
4. Stopped 80 (ignored), 79, 78, 77, 76, 75, 74, then flat → one event of 5 L, not five events of 1 L.
5. Level falls only while Running, Overspeed or Towed → no event.
6. Stopped 90 (ignored), 90, 86, 83, then the vehicle starts Running → one event of 7 L at that moment.
7. Stop 1 baseline 90 L, drive, stop 2: 79 (ignored), 78 (new baseline), flat → no event (the drop while
   driving is not theft).
8. Same stop: 60 → 56 (stable 5 min) → 52 (stable 5 min) → two events of 4 L each (60 → 56, 56 → 52).
9. Overspeed 90 → 80, then Idle 79 (ignored), 77 (baseline), 77, 74, flat 5 min → one event of 3 L
   (77 → 74); then Towed 74 → 70, then Stopped 69 (ignored), 68 (baseline), flat → no second event.
10. Stopped 60 (ignored), 60, 56, then the vehicle goes Overspeed (or is Towed) → one event of 4 L at once.
11. Apply when = Engine OFF only and the drop happens while Idle → no event; Any state → event.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/shared/fuelTheft.ts`: `detectFuelThefts`
  (the rule above), `DROP_TOLERANCE_L` (0.5 L), `THEFT_STABLE_MIN` (5 min).
- `.../screens/shared/fuelTheft.test.ts`: the cases above as unit tests.
- `.../screens/manage/modules/vehicleSections.tsx`: `FUEL_DETECTION` Fuel Theft fields (only
  `theftApplyWhen`), `RETIRED_DETECTION_KEYS` (now also `theftThreshold`, `drainWindow`).

### Data / backend
- No new setting: "Apply when" is already stored (prototype `asset_info.fuelMonitoring.theftApplyWhen`).
- **Backend work:** Fuel Theft must be detected from the real fuel level readings together with the vehicle
  status at each reading (Running / Idle / Stopped, the app's live status rules), with the rule above, and
  only these events written as Fuel Theft events / alerts. The prototype has no fuel readings table: its
  thefts are hourly demo data placed directly.

---

## P-0025 · Manage › Vehicle · Fuel High Consumption: threshold as a percentage of the vehicle's mileage
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request with a screenshot (18 Dec 2026)
- **Status in the prototype:** Done (unit tests and type-check 18 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Manage › Vehicle › Add / Edit Vehicle (and View) › Tracking › Analog I/O ›
Fuel monitoring › **Fuel data configuration** › **Fuel High Consumption** group; and everywhere Fuel High
Consumption is worked out (Alerts page, Dashboard Fuel tab, Grid View › Fuel details › Fuel Alert Summary,
the Fuel High Consumption alert).

**Now:** the group has "Minimum mileage (km/L)", a fixed km/L value (empty = 82 % of the Mileage).

**After the change (form):**
1. Replace it with **"Consumption threshold (%)"** (Arabic: "حد الاستهلاك (%)"). Number box, percent,
   optional; allowed **0 to 100**; empty = **18 %** (shown as the greyed placeholder "18").
   Below 0 → "Enter a number of 0 or more."; above 100 → "Maximum 100." (Arabic "الحد الأقصى 100.");
   both block Save.
2. Saved with the vehicle's fuel detection settings (prototype: `asset_info.fuelMonitoring.consumptionLimit`).
   A value saved earlier in "Minimum mileage (km/L)" is kept untouched but no longer used or shown.

**After the change (rule, per vehicle, worked out each time):**
- **Minimum acceptable mileage = vehicle's Mileage (km/L) × (1 − threshold % / 100).** The Mileage is the
  vehicle's own Fuel section › Mileage (km/L); the threshold is its own Consumption threshold (or 18 %).
- A day whose actual mileage (km/L) is **below** the minimum acceptable mileage is **High Fuel
  Consumption**; equal to or above it is normal. Litres over = fuel used − distance ÷ Mileage (only when
  positive, as before); severity as before (Medium over 5 L, else Low).
- Changing the vehicle's Mileage or threshold changes the minimum at once (nothing is stored as km/L).

**Example:** Mileage 10 km/L, threshold 10 % → minimum 9 km/L. Actual 8 km/L → High Fuel Consumption;
9.5 km/L → normal; exactly 9 km/L → normal. Another vehicle with Mileage 4.5 km/L and 10 % → 4.05 km/L.

**Texts changed:** the Fuel High Consumption description (Alerts page and Alert Configuration) reads
"Triggers an alert when the vehicle's mileage (km/L) falls below its Mileage less the Consumption threshold
(%) set on the vehicle." (Alert Configuration: "Triggered when …"; Arabic: "يُطلق تنبيهًا عندما ينخفض معدل
استهلاك المركبة (كم/لتر) عن معدلها مطروحًا منه حد الاستهلاك (%) المحدد للمركبة.").

**Edge cases:** threshold 0 % → any day below the Mileage is high consumption; 100 % → never; vehicle
without a Mileage → no Fuel High Consumption (as before).

### Acceptance checks
1. Edit Vehicle › Fuel data configuration › Fuel High Consumption shows "Consumption threshold (%)" with
   placeholder 18; Fuel Filled, Fuel Theft, Fuel Drain unchanged.
2. Type 101 → "Maximum 100."; -1 → "Enter a number of 0 or more."; 10 → saves; reopen → 10.
3. Vehicle with Mileage 10 km/L and threshold 10 %: a day at 8 km/L shows a Fuel High Consumption alert
   (Alerts page, Dashboard Fuel Alert Summary, Grid View Fuel Alert Summary); a day at 9.5 km/L does not.
4. Change the same vehicle's Mileage to 12 km/L (threshold still 10 %): the minimum becomes 10.8 km/L and a
   day at 10 km/L is now high consumption.
5. Clear the threshold: the vehicle uses 18 % (minimum 8.2 km/L at 10 km/L).
6. Arabic: "حد الاستهلاك (%)".

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/dash/fuel/model.ts`: `minKmplOf(mileage, %)`,
  `consPctOf` (reads the saved %), `CONS_LIMIT` (18).
- `.../screens/dash/fuel/consumption.test.ts`: the example as unit tests.
- `.../screens/manage/modules/vehicleSections.tsx`: `FUEL_DETECTION` Fuel High Consumption field
  `consumptionLimit` (0–100, `atMost`), `RETIRED_DETECTION_KEYS` (now also `minMileage`).
- Readers: `dash/fuel/data.ts`, `alerts/fuel.ts`, `grid/useFleetData.ts` → `grid/popups/FuelAlertSummary.tsx`.
- `.../screens/manage/locales/en.ts`, `ar.ts`: `veh.fdet.consumptionLimit`, `veh.fdet.atMost`.

### Data / backend
- Store the per-vehicle threshold (percent, null = 18) with the vehicle's fuel detection settings.
- Backend: the Fuel High Consumption check must compute the minimum from the vehicle's current Mileage and
  threshold each time (not a stored km/L), on the real daily distance and fuel used. The prototype's daily
  km/L figures are demo data.

## P-0026 · Manage › Vehicle · Fuel Drain: "Apply when" removed
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request with a screenshot (18 Dec 2026)
- **Status in the prototype:** Done (type-check 18 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Manage › Vehicle › Add / Edit Vehicle (and View) › Tracking › Analog I/O ›
Fuel monitoring › **Fuel data configuration** › **Fuel Drain** group (also in Manage › Fuel Configuration,
P-0027, which shows the same block).

**Now:** the group has two fields: "Minimum fuel level (L)" (placeholder 1) and "Apply when" (Any state /
Engine OFF only, default Any state).

**After the change:** the group has only **"Minimum fuel level (L)"** (unchanged: number, litres, 0 or more,
empty = 1 L). **"Apply when" is removed** from the form. Fuel Drain is checked in every vehicle state (as
"Any state" did). A value saved earlier for Apply when stays in the record untouched, is no longer shown
and is no longer used; Multi-Edit keeps it too.

**Not changed:** Fuel Theft keeps its own "Apply when" (P-0024); Fuel Filled and Fuel High Consumption are
unchanged.

### Acceptance checks
1. Edit Vehicle › Fuel data configuration › Fuel Drain shows only "Minimum fuel level (L)"; no "Apply when".
2. Fuel Theft still shows "Apply when" (default Any state).
3. A vehicle saved earlier with Fuel Drain "Engine OFF only": opens without the field, saves without an
   error, and the old value is still in the stored settings.
4. Arabic: the group shows only "الحد الأدنى لمستوى الوقود (لتر)".

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/modules/vehicleSections.tsx`:
  `FUEL_DETECTION` (Fuel Drain now only `drainMinLevel`), `RETIRED_DETECTION_KEYS` (now also `drainApplyWhen`).

### Data / backend
- No schema change. Backend: the Fuel Drain check ignores `drainApplyWhen` and runs in every vehicle state.

## P-0027 · Manage › Fuel Configuration: fuel settings for one or many vehicles, synced with the Vehicle form
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (18 Dec 2026)
- **Status in the prototype:** Done (type-check and tests 18 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › **Manage** › module picker: a new module **"Fuel Configuration"**
(Arabic "إعداد الوقود", fuel pump icon), placed **last** in the picker, after Alert Configuration (P-0030). Shown only to companies that have
Fuel Monitoring (add-on N005, the same rule as the Fuel Pricing menu); otherwise not in the picker.

**Principle:** Fuel Configuration has **no data of its own**. Each grid row is a vehicle, and the form
shows exactly the fuel parts of the Vehicle form, read from and saved to the same vehicle record. There
is one copy of the values: a save here appears at once in Manage › Vehicle › Edit Vehicle (Fuel section
and Fuel monitoring), and a save in Edit Vehicle appears at once here.

**Grid view** (the Manage grid, same toolbar: search "Search fuel configuration...", Freeze, Columns, Export,
column menus, filter row, paging, a **tick box on every row** and the **Multi-Edit** button as in Manage › Vehicle;
**no Bulk upload, no Delete**): one row per vehicle with
these columns: Plate number (bold), Call sign, Type of fuel, Fuel tank capacity (Litre), Mileage (km/L), Oil
capacity (Litre), Fuel Price (SAR/L) (currency from the company's country as P-0019), Fuel tank shape / type,
Fuel sensor type, Device model ID, Fuel sensor calibration status, Fill settle time (min), Theft apply when, Minimum
fuel level (L), Consumption threshold (%). The four detection columns show the value in use: the vehicle's
own, else the default (5 · Any state · 1 · 18). Row actions: **View** and **Edit**. Button **"Add fuel
configuration"**.

**Form (drawer, the Manage drawer look), title from the module, subtitle "Set the fuel settings of one or
more vehicles", button "Save":**
1. **Vehicles** section: **Vehicles** (required, multi-select with search, Select all, "N selected", Done;
   all the company's vehicles as a tree by fleet group, each vehicle shown by its plate: see P-0030). The box is **one column wide**, the width of
   one Fuel section field (not across the whole form), and its list opens from the box's start edge (left in
   English, right in Arabic) when the box is narrower than the list. The picked vehicles are listed under the field as chips (the plate with × to
   remove one). Nothing picked → "Select at least one vehicle." and no save.
2. **Fuel** section: exactly the Vehicle form's Fuel section fields (Type of fuel fixed Diesel greyed, Fuel
   tank capacity, Mileage (km/L), Oil capacity, Fuel Price (SAR/L)) with the same placeholders, hints and
   checks (a typed tank capacity, mileage or price must be more than 0).
3. **Fuel monitoring** section: exactly the Vehicle form's Fuel monitoring block (the P-0022 order: tank
   shape, sensor type, Device model ID; device manufacturer, device model, consumption source; reporting interval,
   calibration status; Calibrate fuel with the calibration matrix), and its **Fuel data configuration**
   (Fuel Filled: Fill settle time; Fuel Theft: Apply when; Fuel Drain: Minimum fuel level; Fuel High
   Consumption: Consumption threshold (%)), with the same defaults, limits and messages (P-0023 to P-0026).
   The calibration matrix reads in the fuel sensor input unit of the first picked vehicle.
   No field is added that the Vehicle form does not have.

**Multi-Edit (as Manage › Vehicle):** tick rows (or the header tick box) in the grid, click Multi-Edit: the
drawer "Edit N …" opens with the Fuel and Fuel monitoring sections empty (no Vehicles section: the ticked
rows are the vehicles). Change at least one field (none → the usual "change at least one field" message);
Save applies **only the changed fields** to every ticked vehicle (a changed Fuel section field set empty
clears it, as in the Vehicle module's Multi-Edit). In Fuel monitoring and its Fuel data configuration only
the values typed are applied; every other fuel monitoring value stays each vehicle's own. Partial failure:
the usual "Saved for X, failed for Y" banner with each plate's error, the failed rows stay selected for a
retry. Toast "N fuel configurations updated." Rows hidden by search / filter leave the selection.

**Saving rules:**
- **Edit** on a row opens that vehicle's current values with the vehicle already picked. Saving with only
  that vehicle picked saves its fuel settings exactly as shown (a field emptied is cleared, as in Edit
  Vehicle).
- **Add**, or Edit with more vehicles added: the **filled** fields are applied to **every** picked vehicle;
  a field left empty **keeps each vehicle's own value** (no vehicle loses a setting). Fuel monitoring values
  are applied field by field the same way; Calibrate fuel is applied only when switched on.
- Each picked vehicle is saved through the normal vehicle save (same checks as Edit Vehicle, e.g. the
  calibration matrix against the tank capacity). Toast: "Fuel configuration added / updated" plus "· Fuel
  settings saved for N vehicles." when N > 1.
- If some vehicles fail, the others stay saved and the form shows "Saved for X vehicles, failed for Y:"
  followed by "PLATE: <exact database / check error>" (up to 5).
- Only the fuel fields are written; every other vehicle field stays as it is.

**Texts (English / Arabic):** Fuel Configuration / إعداد الوقود; Add fuel configuration / إضافة إعداد وقود;
Set the fuel settings of one or more vehicles / اضبط إعدادات الوقود لمركبة واحدة أو أكثر; Vehicles /
المركبات; Select vehicles... / اختر المركبات...; Select at least one vehicle. / اختر مركبة واحدة على الأقل.;
Fuel settings saved for {n} vehicles. / تم حفظ إعدادات الوقود لـ {n} مركبات.; Saved for {saved} vehicles,
failed for {failed}: / تم الحفظ لـ {saved} مركبات، وفشل لـ {failed}:; Theft apply when / تطبيق السرقة عند;
Search fuel configuration... / ابحث في إعداد الوقود....

**Edge cases:** a company without vehicles → empty grid, Add can't be saved; a vehicle deleted in Manage ›
Vehicle disappears from the grid and the list; read-only users (fleet roles, support sessions) get View only.

### Acceptance checks
1. A company with Fuel Monitoring sees "Fuel Configuration" right after Vehicle in the Manage picker; a
   company without it does not.
2. The grid lists every vehicle with the columns above and a tick box per row; no Delete or Bulk upload.
3. Edit vehicle A here, set Mileage 9 and Fill settle time 7, Save → Manage › Vehicle › Edit A shows
   Mileage 9 and Fill settle time 7.
4. In Manage › Vehicle › Edit A set Fuel Price 2.10, Save → Fuel Configuration's row A shows 2.10, and
   Edit opens with 2.10.
5. Add fuel configuration, pick A, B and C, type only Fuel tank capacity 200, Save → all three show 200;
   their Mileage, price and fuel monitoring values are unchanged.
6. Same with Consumption threshold 12 → all three show 12; the other detection values unchanged.
7. Edit A, clear Mileage, Save → A's Mileage is empty (in both modules).
8. Remove a vehicle with the chip × → it is no longer saved. Save with no vehicle → "Select at least one
   vehicle."
9. Type tank capacity 0 → "… must be more than 0."; a calibration matrix above the tank capacity → the
   vehicle save's own message.
10. Arabic: module name, section, texts above.
11. Tick vehicles A and B, Multi-Edit, set Oil capacity 12 and Fill settle time 8, Save → both show 12 and 8;
    their other values (mileage, price, theft / drain / consumption settings) are unchanged.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/modules/fuelConfig.tsx`:
  `fuelConfigModule` (grid columns, sections reusing the vehicle module's `fuel` section and the exported
  `FuelMonitoring`), `withFuelConfig` (rows, get, options, check and the per-vehicle save through the
  vehicle save).
- `.../screens/manage/Screen.tsx`: placement after Vehicle, Fuel Monitoring check, no Bulk upload.
- `.../screens/manage/form/types.ts` (`ModuleDef.noDelete`), `.../modules/ListModule.tsx` (hides Delete).
- `.../screens/manage/locales/en.ts`, `ar.ts`: `fcfg.*`.

### Data / backend
- No new table: the values are the vehicle's own (prototype: `gps.vehicle_details` fuel_type,
  tank_capacity_l, mileage_km_l, oil_capacity_l, cost_per_l; `core.tracked_asset.asset_info.fuelMonitoring`).
- Backend: one endpoint that applies a fuel settings patch to a list of vehicles (only the given fields;
  empty = keep), returning a result per vehicle; or the client calls the existing vehicle update once per
  vehicle as the prototype does.

## P-0028 · Manage › Fuel Pricing · Add / Edit Fuel Price: Fuel Type field removed
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request with a screenshot (18 Dec 2026)
- **Status in the prototype:** Done (type-check 18 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Manage › Fuel Pricing › **Add Fuel Price** drawer (also Edit and View of a
price).

**Now:** the Fuel Price section shows Date * | Time * | Country (greyed), City * | **Fuel Type (greyed,
"Fuel")** | Price per Litre (SAR) *, then Notes across.

**After the change:** the **Fuel Type** field is removed. The section is Date * | Time * | Country (greyed),
City * | Price per Litre (SAR) *, then Notes across (the third place of the second row stays empty). Nothing
else changes: same checks, messages and saving. A new price is still saved with the one fuel type, so the
grid's **Fuel Type column stays** and shows "Fuel" as before.

**Not changed:** the Default Fuel Price drawer (opened from the "Default price" chip) keeps its greyed Fuel
Type field; the grid keeps its Fuel Type column.

### Acceptance checks
1. Add Fuel Price: no Fuel Type field; Date, Time, Country, City, Price per Litre and Notes shown.
2. Save a price → it appears in the grid with Fuel Type "Fuel".
3. Edit and View of an existing price: no Fuel Type field.
4. Default price drawer unchanged.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/fuelpricing/Screen.tsx`: the price drawer's
  form (Fuel Type `Fx` removed; the saved row still sets `fuel: FUEL_TYPE`).

### Data / backend
- None (the saved price keeps its fuel type value).

## P-0029 · Manage › Vehicle · Fuel data configuration in two rows
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request with a screenshot (18 Dec 2026)
- **Status in the prototype:** Done (type-check 18 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Manage › Vehicle › Add / Edit Vehicle (and View) › Tracking › Analog I/O ›
Fuel monitoring › **Fuel data configuration** (also in Manage › Fuel Configuration, which shows the same
block).

**Now:** the four groups (Fuel Filled, Fuel Theft, Fuel Drain, Fuel High Consumption) are stacked one under
the other, each with its one field about a third of the width wide.

**After the change:** the groups sit **two per row**, in two equal columns with 16px between the columns
and 12px between the rows:
- Row 1: **Fuel Filled** (Fill settle time (min)) | **Fuel Theft** (Apply when)
- Row 2: **Fuel Drain** (Minimum fuel level (L)) | **Fuel High Consumption** (Consumption threshold (%))

Each group keeps its icon and heading above its field; each field fills its column. Fields, defaults,
checks, messages and saving are unchanged. In Arabic the columns run right to left.

### Acceptance checks
1. The Fuel data configuration shows two rows of two groups, in the order above.
2. Each field fills its half of the width; an error message (e.g. "Maximum 100.") shows under its field
   without moving the other column.
3. Saving and the values are unchanged.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/modules/vehicleSections.tsx`:
  `FuelDetection` (groups in `.vt-fdet__grid`, one column per group).
- `.../screens/manage/manage.fix.css`: `.vt-fdet__grid` (two columns).

### Data / backend
- None (layout only).

## P-0030 · Manage › Fuel Configuration: vehicle tree in the Vehicles dropdown, module last in the picker
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's requests with screenshots (18 Dec 2026)
- **Status in the prototype:** Done (type-check 18 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Manage › module picker, and Manage › Fuel Configuration › Add / Edit ›
**Vehicles** field (P-0027).

**1. Module picker order.** **Now:** Fuel Configuration is second, right after Vehicle. **After:** it is
**last**, after Alert Configuration (Vehicle, Device, SIM Card, Operator, User, Geo Configuration, Geo
Association, Alert Configuration, Fuel Configuration). Still shown only to companies with Fuel Monitoring.

**2. Vehicles dropdown as the vehicle tree** (the look of the Alerts and Tracking vehicle filters).
**Now:** a flat list "PLATE · Call sign" with Select all. **After:** the open list shows:
- a search box (searches plates and group names; a group whose name matches shows all its vehicles);
- **Select all** (bold, grey row) with "**ticked / total**" on the right (e.g. "12 / 12"); it ticks or
  unticks every vehicle shown by the search;
- one row per **fleet group** (A–Z; a sub-group as "Parent › Child"; vehicles without a group under
  **"Ungrouped"** (Arabic "بدون مجموعة"), last): an **arrow** (down = open, right = folded; click to fold or
  open; all open while searching), a **tick box** that ticks or unticks all the group's vehicles (a minus
  when only some are ticked), the group name in bold and "ticked / total" on the right (e.g. "4 / 4");
- under each open group, its vehicles indented, each shown by its **plate** only, with a tick box;
- the foot as before: "N selected" and **Done**.
The chips under the field show the plates. Everything else (required, saving rules) is unchanged.

### Acceptance checks
1. The Manage picker lists Fuel Configuration last.
2. Open Add fuel configuration › Vehicles: groups with arrows, counts "x / y", plates indented, Ungrouped
   last.
3. Tick a group → all its vehicles ticked, count "4 / 4", Select all shows e.g. "4 / 12" with a minus.
4. Untick one vehicle of the group → the group's box shows a minus, "3 / 4".
5. Click a group's arrow → its vehicles fold away; again → back.
6. Search "RSJ" → only matching plates under their groups; search a group name → all its vehicles.
7. Done → chips show the ticked plates; Save works as in P-0027.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/Screen.tsx`: `choices` (Fuel
  Configuration last).
- `.../screens/manage/ui.tsx`: `MultiSelect` `groups` (the tree mode); styles `.td-msel__grp*`,
  `.td-msel__twist`, `.td-msel__count`, `.td-msel__leaf` at the end of `manage.fix.css`.
- `.../screens/manage/form/types.ts` (`FieldDef.grouped`), `.../form/ModuleForm.tsx` (`groupsOf`).
- `.../screens/manage/modules/fuelConfig.tsx`: `vehicleList` (plate, parent = group path).

### Data / backend
- The vehicle's fleet group (and the group's parent) from the existing group data; no change.

## P-0031 · Manage: wider forms (except Alert Configuration)
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (18 Dec 2026)
- **Status in the prototype:** Done (18 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Manage: every add / edit / view / Multi-Edit side drawer (Vehicle, Device,
SIM Card, Operator, User, Geo Configuration's Add / Edit Zone, Fuel Configuration) and the Fuel Pricing
drawers (Add / Edit / View Fuel Price, Default Fuel Price).

**Now:** these drawers are **640px** wide.

**After the change:** they are **760px** wide (never wider than the window). A drawer opened from inside
another one (nested "+ Add" forms) stays 40px narrower per level, as before. Fields, columns and
everything inside keep their sizes; the columns simply get wider.

**Not changed:** **Add / Edit Alert** (Alert Configuration) keeps its own width (75% of the window, at least
840px); **Associate Geofence / Edit Association** keeps 1000px; delete and discard confirmations unchanged.

### Acceptance checks
1. Add Vehicle, Add Device, Add SIM Card, Add Operator, Add User, Add Zone, Add fuel configuration and Add
   Fuel Price open 760px wide (on a window wider than 760px).
2. Add Alert keeps its width (75% of the window).
3. On a narrow window the drawer fits the window.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/manage.fix.css`: `--drawer-w: 760px`
  on `.st-manage .td-drawerx` (Alert Configuration's own width rule below it is unchanged).

### Data / backend
- None (layout only).

---

## P-0032 · Dashboard · Fuel tab: "Avg fuel price" chip removed
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (18 Dec 2026, screenshot of the chip)
- **Status in the prototype:** Done (18 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Dashboard, Fuel tab. The Overview / Fuel / Temperature tabs and the "Demo data"
note sit in the page header row after "Dashboard".

**Now:** when a Company Admin opens the Fuel tab, a chip at the right of that row reads
"Avg fuel price SAR 1.68 – 1.69 / L" (lowest – highest fuel price) with a green **Edit** button that opens the
"Fuel Price per Litre" pop-up. Fleet users and support sessions never saw it.

**After the change:** the chip is gone for **everyone**, on every tab. Nothing takes its place; the tabs and the
"Demo data" note stay where they are.

**Not changed:** fuel prices can still be set in Grid View's footer ("Avg fuel price … Edit"), in Manage › Fuel
Pricing, and from the vehicle price pop-ups (Grid View Fuel Details, Alerts fuel card, Dashboard vehicle
drill-down). Every Dashboard Fuel figure that uses the price (costs in SAR) is unchanged.

### Acceptance checks
1. Sign in as a Company Admin, open Dashboard › Fuel: no "Avg fuel price" chip and no Edit button in the header row.
2. Same as a fleet user and in a support session: no chip (as before).
3. Overview and Temperature tabs: no chip (as before).
4. Grid View still shows the "Avg fuel price … Edit" footer and its Edit still opens the price pop-up.
5. Arabic and dark theme: the header row shows only the tabs and the note.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/dash/Screen.tsx`: the `FuelTabRight` chip and its
  Company Admin check were removed from the tab row.

### Data / backend
- None (display only).

## P-0033 · Dashboard · Fuel tab: "Today … vs Yesterday …" line removed
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (18 Dec 2026, screenshot of the line)
- **Status in the prototype:** Done (18 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Dashboard › Fuel tab, the line directly above the four KPI tiles (Vehicles with
fuel sensors, Total fuel consumed, Total fuel filled, Total fuel lost).

**Now:** the line shows a green calendar icon, then "**Today** 18 Dec 2026 · so far", "VS",
"**Yesterday** 17 Dec 2026 · full day" (today's and yesterday's dates in the company's date format; Arabic:
"حتى الآن" / "يوم كامل").

**After the change:** the line is gone; the KPI tiles start where the line was. The tiles keep their today and
yesterday figures and comparisons exactly as before.

**Edge case:** if the company ever has two or more fuel types, the fuel type dropdown that sat at the end of
that line still shows in its own row above the tiles (without the date text). With one fuel type (the normal
case) no row is drawn at all.

### Acceptance checks
1. Open Dashboard › Fuel: no "Today … so far VS Yesterday … full day" text and no calendar icon above the KPI tiles.
2. The four KPI tiles show the same values as before the change.
3. Arabic and dark theme: the same, no leftover empty row or gap.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/dash/fuel/view.tsx`: `kpis` (the `.kph` row now
  holds only the fuel type dropdown, drawn only when it shows).

### Data / backend
- None (display only).

---

## P-0034 · Dashboard › Fuel tab · loss card heading names High Consumption
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request with a screenshot (18 Dec 2026)
- **Status in the prototype:** Done (18 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Dashboard › **Fuel** tab › the loss card (pie of litres lost with the
rows Fuel theft, Idle fuel, High consumption, Fuel drain); the same card in Grid View › Fuel Details popup
(it uses the same heading text).

**Now:** the heading reads **"Fuel Theft, Idle & Drain"** although the card also shows a High consumption
row.

**After the change:** the heading reads **"Fuel Theft, Idle, High Consumption & Drain"** (Title Case, the
order of the rows). Arabic: **"سرقة الوقود والخمول والاستهلاك المرتفع والاستنزاف"**. Subtitle, rows,
figures and the period dropdown are unchanged. If the heading does not fit on one line beside the period
dropdown, it wraps; it is never cut off.

### Acceptance checks
1. Dashboard › Fuel tab: the card heading is "Fuel Theft, Idle, High Consumption & Drain".
2. Grid View › a vehicle › Fuel Details: the same card shows the same heading.
3. Arabic: the Arabic heading above.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/dash/fuel/locales/en.ts`, `ar.ts`:
  `loss.title` (also read by `grid/popups/FuelLoss.tsx`).

### Data / backend
- None (text only).

---

## P-0035 · Dashboard · Fuel tab · Fuel vs Odometer: no hover text on the Vehicles box
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request with a screenshot (18 Dec 2026)
- **Status in the prototype:** Done (18 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Dashboard › Fuel tab › **Fuel vs Odometer** card, the three boxes above the
chart (Fuel consumed, Odometer distance, Vehicles "9 / 9").

**Now:** hovering the **Vehicles** box shows the browser tooltip "Vehicles with fuel consumed or odometer distance
in the period, of all vehicles with a fuel sensor".

**After the change:** no tooltip appears on hover. The box's label and value ("Vehicles", "9 / 9") are unchanged.
The other two boxes had no tooltip and stay as they are. The chart's own bar tooltip is not changed.

### Acceptance checks
1. Open Dashboard › Fuel, hover the Vehicles box in Fuel vs Odometer: no tooltip.
2. The box still shows the vehicle count and "/ total".
3. Same in Arabic.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/dash/fuel/view.tsx`: the Fuel vs Odometer `.odtt`
  boxes (the `title` on the Vehicles box was removed; the text `odo.vehiclesTip` is no longer used).

### Data / backend
- None (display only).

---

## P-0036 · Grid View · Fuel Details popup · Mileage vs Target: plain subtitle
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request with a screenshot (18 Dec 2026)
- **Status in the prototype:** Done (18 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Grid View › a vehicle's **Fuel Details** popup › **Mileage vs Target** card,
the grey line under the title.

**Now:** "Daily mileage against this vehicle's target · 2 of 7 days on target" (the count of days at or above
the target in the chosen period).

**After the change:** only a description, with no count: **"Daily mileage (km/L) compared with this vehicle's
mileage target"**. Arabic: **"الكفاءة اليومية (كم/لتر) مقارنةً بالكفاءة المستهدفة لهذه المركبة"**. The text is the
same for every period (Last 7 days, Last 30 days, …). The chart, its bars, the target line, the boxes and the
period dropdown are unchanged.

### Acceptance checks
1. Open Grid View › Fuel Details for a vehicle with a fuel sensor: the Mileage vs Target subtitle reads exactly
   "Daily mileage (km/L) compared with this vehicle's mileage target".
2. Change the period: the subtitle stays the same, no "N of N days on target".
3. Switch to Arabic: the Arabic text above shows.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelMileage.tsx`: `SectionHead sub`.
- `.../screens/grid/popups/locales/en.ts` and `ar.ts`: `fuel.mvtSub`.

### Data / backend
- None (text only).

---

## P-0037 · Grid View · Fuel Details popup · Fuel Expenses vs Idling Losses: plain subtitle
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request with a screenshot (18 Dec 2026)
- **Status in the prototype:** Done (18 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Grid View › a vehicle's **Fuel Details** popup › **Fuel Expenses vs Idling
Losses** card, the grey line under the title.

**Now:** the line repeats the period chosen in the card's dropdown: "Refuel spend and idling cost per day, last
7 days" (Last 7 days), "… per week, last 30 days" (Last 30 days), "… per week, last month" (Last month).

**After the change:** one description for every period, without the period: **"Money spent on refuelling
compared with the cost of fuel lost while idling"**. Arabic: **"المبالغ المنفقة على التعبئة مقارنةً بتكلفة الوقود
المهدر أثناء التباطؤ"**. The period stays visible in the dropdown on the right. The chart (a column per day for
Last 7 days, per week for the longer periods), the boxes and the dropdown are unchanged.

### Acceptance checks
1. Open Grid View › Fuel Details: the card's subtitle reads exactly "Money spent on refuelling compared with the
   cost of fuel lost while idling".
2. Pick Last 30 days and Last month: the subtitle does not change; the chart still switches to weekly columns.
3. Arabic: the Arabic text above shows.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelExpenses.tsx`: `SectionHead sub`.
- `.../screens/grid/popups/locales/en.ts` and `ar.ts`: `fuel.expSub` (`expSub7` and `expSubMonth` removed).

### Data / backend
- None (text only).

## P-0038 · Grid View · Fuel Details popup · Alerts card titled "Today Alerts"
- **Date / by:** 21 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request with a screenshot (21 Dec 2026)
- **Status in the prototype:** Done (type-check 21 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Grid View › a vehicle's **Fuel Details** popup › the alerts card in the top
row (red bell tile, count badge, "View all" button, today's fuel alerts of this vehicle).

**Now:** the card is titled **"Today Fuel Alerts"**.

**After the change:** the card is titled **"Today Alerts"** (Arabic: **"تنبيهات اليوم"**). Only the title
changes: the count badge, "View all", the rows (Fuel Filling, Fuel Theft … with their times and texts) and the
empty text "No fuel alerts today" stay as they are.

**Not changed:** the Dashboard › Fuel tab card keeps its title "Today Fuel Alerts".

### Acceptance checks
1. Grid View › a vehicle › Fuel Details: the alerts card reads "Today Alerts".
2. Dashboard › Fuel tab: its card still reads "Today Fuel Alerts".
3. Arabic: "تنبيهات اليوم" in the popup.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelDetails.tsx`: `alertsTitle`
  now `fuel.todayAlerts` (was the Dashboard's `fa.title`).
- `.../screens/grid/popups/locales/en.ts`, `ar.ts`: `fuel.todayAlerts`.

### Data / backend
- None (text only).

## P-0039 · Manage › Vehicle · Fuel data configuration: three groups in the first row
- **Date / by:** 21 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request with a screenshot (21 Dec 2026)
- **Status in the prototype:** Done (21 Dec 2026; check in the browser)
- **Changes:** P-0029 (two groups per row)

### Prompt
**Where:** GPS Vehicle Tracking › Manage › Vehicle › Add / Edit Vehicle (and View) › Tracking › Analog I/O ›
Fuel monitoring › **Fuel data configuration** (also in Manage › Fuel Configuration, which shows the same
block).

**Now (P-0029):** two groups per row: Fuel Filled | Fuel Theft, then Fuel Drain | Fuel High Consumption.

**After the change:** **three equal columns** (16px between columns, 12px between rows):
- Row 1: **Fuel Filled** (Fill settle time (min)) | **Fuel Theft** (Apply when) | **Fuel Drain** (Minimum fuel
  level (L))
- Row 2: **Fuel High Consumption** (Consumption threshold (%)) in the first column; the rest of the row empty.

Each group keeps its icon and heading above its field; each field fills its column. Fields, defaults, checks,
messages and saving are unchanged. In Arabic the columns run right to left.

### Acceptance checks
1. The Fuel data configuration shows Fuel Filled, Fuel Theft and Fuel Drain side by side, and Fuel High
   Consumption under Fuel Filled.
2. An error message (e.g. "Maximum 100.") shows under its field without moving the other columns.
3. Saving and the values are unchanged.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/manage.fix.css`: `.vt-fdet__grid`
  (three columns).
- `.../screens/manage/modules/vehicleSections.tsx`: `FuelDetection` (groups in `.vt-fdet__grid`).

### Data / backend
- None (layout only).

## P-0040 · Manage › Fuel Configuration: no Call sign column in the grid
- **Date / by:** 21 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request with a screenshot (21 Dec 2026)
- **Status in the prototype:** Done (21 Dec 2026; check in the browser)
- **Changes:** P-0027 (grid columns)

### Prompt
**Where:** GPS Vehicle Tracking › Manage › module picker › **Fuel Configuration** › grid.

**Now (P-0027):** the columns are Plate number, Call sign, Type of fuel, Fuel tank capacity (Litre), Mileage
(km/L), Oil capacity (Litre), Fuel Price (SAR/L), Fuel tank shape / type, … .

**After the change:** the **Call sign** column is removed. The grid starts Plate number (bold), Type of fuel,
Fuel tank capacity (Litre), Mileage (km/L), Oil capacity (Litre), Fuel Price (SAR/L), and the rest as before.
It is not offered in the Columns menu, the filter row, Export or Print, and the grid search no longer matches
a call sign. The call sign itself is unchanged (still shown and edited in Manage › Vehicle). Nothing else
changes (form, Multi-Edit, saving).

### Acceptance checks
1. Manage › Fuel Configuration: no Call sign column; Type of fuel follows Plate number.
2. The Columns menu and Export have no Call sign.
3. Manage › Vehicle still shows each vehicle's call sign.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/modules/fuelConfig.tsx`:
  `fuelConfigModule` `columns` and `withFuelConfig` `rowOf` (no `callSign`).

### Data / backend
- None (the Fuel Configuration list endpoint no longer needs to return the call sign).

## P-0041 · Reports › Fuel Reports: Fuel Efficiency Report removed
- **Date / by:** 21 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (21 Dec 2026)
- **Status in the prototype:** Done (21 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › **Reports** › Select report › Fuel Reports, and Grid View › vehicle card ›
**Vehicle Report** popup › Report type (fuel reports, shown only with Fuel Monitoring).

**Now:** both lists offer the **Fuel Efficiency Report** ("Each vehicle's mileage over the period against its
Mileage target, best first"; Arabic "تقرير كفاءة الوقود"), with the columns Rank, Plate no, Group, Vehicle type,
Distance, Fuel used, Mileage (km/L), Mileage target (km/L), Difference (km/L), Extra fuel used, Extra cost,
Status (On target / Below target / Excessive / No data).

**After the change:** the Fuel Efficiency Report is **removed** from both lists (English and Arabic). The other
fuel reports keep their order (… Fuel Cost Report, then High Fuel Consumption Report, …), names, columns,
filters and figures. The report's texts and its calculation are removed too.

### Acceptance checks
1. Reports › Select report: no Fuel Efficiency Report under Fuel Reports; High Fuel Consumption Report follows
   Fuel Cost Report.
2. Grid View › Vehicle Report popup › Report type: no Fuel efficiency.
3. Switch the app to Arabic: no "تقرير كفاءة الوقود".
4. Every other fuel report still generates as before.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/reports/definitions.tsx` (definition removed),
  `reports/fuelDemo.ts` (`efficiencyRows` removed), `reports/locales/en.ts` / `ar.ts`,
  `grid/popups/Report.tsx` (`FUEL_ICON`).

### Data / backend
- Remove the Fuel Efficiency report from the reports list / endpoint; no table change.

## P-0042 · Manage › Vehicle and Fuel Configuration · Fuel Theft: Fuel decrease threshold back, Apply when removed
- **Date / by:** 21 Dec 2026 · Irfan (dev/irfan); entry written at the merge to main, 22 Dec 2026
- **Source:** the developer's request with a screenshot (21 Dec 2026)
- **Status in the prototype:** Done (21 Dec 2026; check in the browser)
- **Changes:** P-0024 (Fuel Theft fields)

### Prompt
**Where:** GPS Vehicle Tracking › Manage › Vehicle › Add / Edit / View › Tracking › Fuel monitoring › **Fuel data
configuration** › **Fuel Theft**, and Manage › **Fuel Configuration** (its form and its grid).

**Now (P-0024):** Fuel Theft shows only **Apply when** (Any state / Engine OFF only). The grid column is "Theft apply
when" (Arabic "تطبيق السرقة عند"). A theft is raised for any drop of more than 0.5 L.

**After the change:**
- Fuel Theft shows only **Fuel decrease threshold (L)** (Arabic "حد انخفاض الوقود (لتر)"): a number, 0 or more.
  Left empty, it shows **5** greyed out and 5 L is used.
- **Apply when is removed** from the form and the grid. Every vehicle is watched in Idle and Stopped (the former
  "Any state"); a value saved earlier for Apply when is kept in the data but no longer shown or used.
- In the Fuel Configuration grid, the **Fuel decrease threshold (L)** column replaces "Theft apply when" (a vehicle
  with no value shows 5).
- Rule: the theft detection itself is unchanged (watched only while Idle or Stopped; first reading after entering
  that state ignored, second is the baseline; a fall of more than 0.5 L starts a theft; level stable 5 minutes or
  leaving Idle / Stopped ends it), but a theft is **raised only when its total drop is at least the vehicle's
  threshold**. A smaller drop raises nothing; the stable level still becomes the new baseline.
- Vehicles that saved a threshold before 18 Dec 2026 show that value again.
- Not shown in Multi-Edit (as before).

### Acceptance checks
1. Edit a vehicle with Fuel monitoring: Fuel Theft has one field, Fuel decrease threshold (L), showing 5 greyed
   when empty; no Apply when.
2. Type -1: it is refused (0 or more). Type 8 and Save: the value is kept after reopening.
3. Manage › Fuel Configuration: the grid has a Fuel decrease threshold (L) column, no Theft apply when column;
   the same field is in its form.
4. With threshold 8 L: a 6 L drop while Stopped raises no theft; a 10 L drop raises one theft of 10 L.
5. Switch to Arabic: the field reads "حد انخفاض الوقود (لتر)".

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/modules/vehicleSections.tsx`: Fuel Theft
  fields, `theftApplyWhen` in `RETIRED_DETECTION_KEYS`.
- `.../screens/manage/modules/fuelConfig.tsx`: grid column and form.
- `.../screens/shared/fuelTheft.ts`: `DEFAULT_THEFT_THRESHOLD_L` (5), `theftThresholdOf`, `detectFuelThefts(readings,
  thresholdL)`; tests in `fuelTheft.test.ts`.

### Data / backend
- The vehicle's fuel detection settings keep `theftThreshold` (litres, empty = 5). The theft detection on the
  backend must apply the threshold to the total drop and ignore `theftApplyWhen`. No new table or column.

## P-0043 · Reports › Fuel Reports · Fuel Level Threshold Report removed
- **Date / by:** 22 Dec 2026 · Irfan (dev/irfan); entry written at the merge to main, 22 Dec 2026
- **Source:** the developer's request (22 Dec 2026)
- **Status in the prototype:** Done (22 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › **Reports** › Select report › Fuel Reports, and Grid View › vehicle card ›
**Vehicle Report** popup › Report type (fuel reports, shown only with Fuel Monitoring).

**Now:** both lists offer the **Fuel Level Threshold Report** ("Each time the tank level went below the Min or
reached the Max threshold, and for how long"; Arabic "تقرير حدود مستوى الوقود"), with an Event filter (Below Min /
Above Max) and the columns Plate no, Date & time, Event, Fuel level (%), Fuel level (L), Min threshold (%), Max
threshold (%), Duration, Location, Operator.

**After the change:** the Fuel Level Threshold Report is **removed** from both lists (English and Arabic), with its
texts and its calculation. The other fuel reports keep their order, names, filters and figures (columns as in
P-0044).

### Acceptance checks
1. Reports › Select report › Fuel Reports: no Fuel Level Threshold Report.
2. Grid View › Vehicle Report popup › Report type: no Fuel level threshold.
3. Switch to Arabic: no "تقرير حدود مستوى الوقود".
4. Every other fuel report still generates.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/reports/definitions.tsx` (definition removed),
  `reports/fuelDemo.ts` (its rows removed), `reports/locales/en.ts` / `ar.ts`, `grid/popups/Report.tsx`.

### Data / backend
- Remove the Fuel Level Threshold report from the reports list / endpoint; no table change.

## P-0044 · Reports › Fuel Reports · Fuel Cost, High Fuel Consumption and Fuel Event Log columns
- **Date / by:** 22 Dec 2026 · Irfan (dev/irfan); entry written at the merge to main, 22 Dec 2026
- **Source:** the developer's list of columns (22 Dec 2026)
- **Status in the prototype:** Done (22 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › **Reports** › Fuel Reports, and the same reports in Grid View › **Vehicle
Report** popup.

**Fuel Cost Report**
- **Now:** Plate no, Date, Group, Distance, Fuel used, Price per litre, Fuel cost, Idle fuel, Idle cost, Theft,
  Theft cost, Total loss cost, Total cost.
- **After:** Plate no, Date, **Distance (km)**, **Fuel consumed (L)**, Price per litre, **Fuel consumed cost**,
  **Idle fuel consumed**, **Idle fuel consumed cost**, Theft, Theft cost, Total loss cost. **No Group** and **no
  Total cost** column.
- **Total loss cost = Theft cost only** (it was idle cost + theft cost).
- Arabic: Fuel consumed (L) "الوقود المستهلك (لتر)", Fuel consumed cost "تكلفة الوقود المستهلك", Idle fuel
  consumed "وقود التباطؤ المستهلك", Idle fuel consumed cost "تكلفة وقود التباطؤ المستهلك".

**High Fuel Consumption Report**
- **Now:** Plate no, Date, Distance, Fuel used, Expected fuel, Excess fuel, Excess %, Excess cost, Idle fuel,
  Operator.
- **After:** Plate no, **Operator**, Date, Distance, **Fuel consumed** (Arabic "الوقود المستهلك"), Expected fuel,
  Excess fuel, Excess %, Excess cost, Idle fuel.

**Fuel Event Log Report**
- **Now:** Plate no, Date & time, Event, Litres, Level before (L), Level after (L), Level before (%), Level after
  (%), Duration, Location, Operator.
- **After:** Plate no, **Operator**, Date & time, Event, Litres, Level before (L), Level after (L), Level before
  (%), Level after (%), Location. **No Duration** column.

Filters, figures and the other reports are unchanged. Export and Print follow the new columns.

### Acceptance checks
1. Fuel Cost Report: the columns are exactly the list above; no Group, no Total cost.
2. A day with idle cost 20 and theft cost 30: Total loss cost shows 30.
3. High Fuel Consumption Report: Operator is the second column; the column reads "Fuel consumed".
4. Fuel Event Log Report: Operator is second; no Duration column.
5. Arabic: the new headings above are shown; Export to Excel has the same columns.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/reports/definitions.tsx`: `fuel_cost_report`,
  `fuel_high_consumption_report`, `fuel_events_report`.
- `.../screens/reports/fuelDemo.ts`: `lossCost: theftCost`; `reports/locales/en.ts` / `ar.ts` (`frC35`–`frC39`).

### Data / backend
- The prototype's rows are demo data. The real report endpoints return the same columns; total loss cost = theft
  cost. No table change.

## P-0045 · Reports › Fuel Pricing Change Report · vehicle price changes listed
- **Date / by:** 22 Dec 2026 · Irfan (dev/irfan); entry written at the merge to main, 22 Dec 2026
- **Source:** the developer's request (22 Dec 2026)
- **Status in the prototype:** Done (22 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › **Reports** › Fuel Reports › **Fuel Pricing Change Report**.

**Now:** the report lists only region price changes (from Fuel Pricing and the Fuel price pop-up); "Changed in"
offers Fuel Pricing and Fuel price pop-up.

**After the change:**
- The report also lists every change to a **vehicle's own Fuel price** saved in Manage › Vehicle (Edit,
  Multi-Edit) and in Manage › Fuel Configuration.
- New column **Vehicle** (Arabic "المركبة") after Region: the plate for a vehicle price, "—" for a region price.
  For a vehicle price, Region shows "—".
- Action from the old and new value: empty → value = **Added**, value → other value = **Edited**, value → empty =
  **Deleted**. Old price / New price show the two values.
- Changed by, E-mail and Role come from the company's user who saved it.
- **Changed in** shows **Vehicle form** (Arabic "نموذج المركبة"), also a new choice in the Changed in filter.
- Not listed: a price typed when **adding** a vehicle, and a vehicle price set from the Fuel price pop-up.

### Acceptance checks
1. Edit a vehicle, set Fuel Price 2.10 (was empty), Save. The report for today shows Added, Vehicle = that plate,
   Region "—", New price 2.10, Changed in "Vehicle form", your e-mail and role.
2. Change it to 2.30: an Edited row (old 2.10, new 2.30). Clear it: a Deleted row.
3. Filter Changed in = Vehicle form: only vehicle rows. Region rows still show Vehicle "—".
4. Add a new vehicle with a price: no row for it.
5. Arabic: the column "المركبة" and "نموذج المركبة" are shown.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/reports/priceLog.ts`: `vehiclePriceRows`
  (reads the activity log); tests `priceLog.test.ts`.
- `.../screens/reports/definitions.tsx`: `fuel_price_change_report` (Vehicle column, filter choice).

### Data / backend
- Vehicle price changes come from `core.user_activity` (module Manage, field "Fuel price", old and new value,
  user). The real backend returns them in the same report, joined with the company's users for e-mail and role.
  No new table or column.

## P-0046 · Manage › Vehicle and Fuel Configuration · Fuel data configuration: two new fields, six mandatory fields
- **Date / by:** 22 Dec 2026 · Irfan (dev/irfan); entry written at the merge to main, 22 Dec 2026
- **Source:** the developer's screenshot (22 Dec 2026)
- **Status in the prototype:** Done (22 Dec 2026; check in the browser)
- **Changes:** P-0042 (Fuel Theft fields)

### Prompt
**Where:** GPS Vehicle Tracking › Manage › Vehicle › Add / Edit › Tracking › Fuel monitoring › **Fuel data
configuration**, and Manage › **Fuel Configuration** (form and grid).

**Now:** four fields: Fuel Filled › Fill settle time (min); Fuel Theft › Fuel decrease threshold (L); Fuel Drain ›
Minimum fuel level (L); Fuel High Consumption › Consumption threshold (%). All optional, an empty box shows its
default greyed out.

**After the change:**
- **Fuel Theft** gets a second field, **Theft settle time (min)** (Arabic "مدة استقرار السرقة (دقيقة)"), default
  5: how long the level must stay stable before a theft is confirmed (it replaces the fixed 5 minutes).
- **Fuel Drain** gets a second field, **Detection window (min)** (Arabic "نافذة الاكتشاف (دقيقة)"), default 60: the
  level must stay at or below the Minimum fuel level this long before a Fuel Drain is raised.
- Theft and Drain show their two fields side by side.
- **All six fields are mandatory** (red * after the label, no greyed default inside the box): Fill settle time,
  Fuel decrease threshold, Theft settle time, Minimum fuel level, Detection window, Consumption threshold. Numbers,
  0 or more, as before.
- Mandatory only when the block is shown: Fuel monitoring is bought, the tracking type is not Dashcam, and an Analog
  I/O row is "Fuel Level Sensor (analog)". Save with an empty one is refused with "Tracking: <group> › <field>:
  Required." (Arabic for "Required.": "مطلوب.").
- Vehicles saved before keep working with the defaults (5 / 60) until they are next saved.
- The Fuel Configuration grid gets two new columns, **Theft settle time (min)** and **Detection window (min)**
  (the vehicle's value, else the default).

### Acceptance checks
1. Edit a vehicle with Fuel monitoring and a Fuel Level Sensor (analog) row: six fields with a red *, Theft and
   Drain each with two fields.
2. Clear Theft settle time and Save: refused with "Tracking: Fuel Theft › Theft settle time (min): Required.".
3. Fill all six and Save: saved; values kept after reopening.
4. A Dashcam vehicle, or one without a Fuel Level Sensor (analog) row: the block is not shown and Save is not
   blocked.
5. Manage › Fuel Configuration: the two new columns show 5 and 60 for a vehicle that never set them.
6. Arabic: the two new labels above are shown.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/modules/vehicleSections.tsx`: the fields,
  `detectionError(fuel, required)`.
- `.../screens/manage/modules/source.ts`: `saveVehicle` required check (`detRequired`).
- `.../screens/manage/modules/fuelConfig.tsx`: grid columns.
- `.../screens/shared/fuelTheft.ts`: `theftSettleOf` (default `THEFT_STABLE_MIN` = 5); `dash/fuel/model.ts`:
  `DRAIN_WINDOW_MIN` = 60.

### Data / backend
- Two new keys in the vehicle's fuel detection settings: `theftSettleTime` (minutes, default 5) and
  `drainDetectWindow` (minutes, default 60). The backend validates the six values as required under the same
  condition, and its theft and drain detection use them. The prototype's demo fuel events are hourly and do not run
  through these rules. No new table or column.

## P-0047 · Manage › Vehicle · Fuel data configuration: red * and label alignment
- **Date / by:** 22 Dec 2026 · Irfan (dev/irfan); entry written at the merge to main, 22 Dec 2026
- **Source:** the developer's request (22 Dec 2026)
- **Status in the prototype:** Done (22 Dec 2026; check in the browser)
- **Changes:** P-0046

### Prompt
**Where:** the Fuel data configuration block (Manage › Vehicle form and Manage › Fuel Configuration form).

**After the change:** each mandatory field's red * sits right after the last word of its label (not on its own
line), and all the input boxes in a row start on the same line even when one label is longer. (A two-line label
height used for this was dropped again by P-0048, where every label fits on one line.)

### Acceptance checks
1. The red * follows the label text on the same line.
2. The input boxes in each row line up.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/manage.fix.css`: `.vt-fdet` rules.

### Data / backend
- None.

## P-0048 · Manage › Vehicle · Fuel data configuration: three fields per row
- **Date / by:** 22 Dec 2026 · Irfan (dev/irfan); entry written at the merge to main, 22 Dec 2026
- **Source:** the developer's request (22 Dec 2026)
- **Status in the prototype:** Done (22 Dec 2026; check in the browser)
- **Changes:** P-0039 (three groups in the first row)

### Prompt
**Where:** the Fuel data configuration block (Manage › Vehicle form and Manage › Fuel Configuration form).

**Now (P-0039):** three groups in the first row.

**After the change:** **three fields per row**, all six boxes the same width:
- Row 1: Fuel Filled (Fill settle time) + Fuel Theft (Fuel decrease threshold, Theft settle time).
- Row 2: Fuel Drain (Minimum fuel level, Detection window) + Fuel High Consumption (Consumption threshold).
A two-field group spans two columns. Each label fits on one line.

### Acceptance checks
1. Two rows of three boxes, in the order above, equal widths.
2. Group headings sit above their own fields; no label wraps.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/manage.fix.css` (`.vt-fdet__grp--2`),
  `screens/manage/modules/vehicleSections.tsx`.

### Data / backend
- None.

## P-0049 · Grid View › Fuel Details popup · Widgets start on Yesterday
- **Date / by:** 23 Dec 2026 · Irfan (dev/irfan); entry written at the merge to main, 23 Dec 2026
- **Source:** the developer's request (23 Dec 2026)
- **Status in the prototype:** Done (23 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Grid View › a vehicle card › **Fuel Details** popup, the period dropdowns of five
widgets.

**Now:** the widgets open on **Last 7 days**. Fuel vs Odometer, Fuel Theft / Idle / High Consumption & Drain (the
loss widget) and Fuel Consumption vs Cost offer Today, Last 7 days, Last 30 days, Last month; Fuel Expenses vs Idling
Losses and Mileage vs Target offer Last 7 days, Last 30 days, Last month.

**After the change:**
- A new choice **Yesterday** (Arabic "أمس") comes right after Today:
  - Fuel vs Odometer, the loss widget (Fuel Theft, Idle, High Consumption & Drain) and Fuel Consumption vs Cost:
    **Today · Yesterday · Last 7 days · Last 30 days · Last month**.
  - Fuel Expenses vs Idling Losses and Mileage vs Target: **Yesterday · Last 7 days · Last 30 days · Last month**
    (no Today).
- All five widgets **open on Yesterday** each time the popup opens.
- Yesterday shows the one completed day before today (shown by day, like Last 7 days). In the loss widget the
  comparison reads against the **Day before** (the day before yesterday).
- The **Fuel History** table keeps its own choices (no Today, no Yesterday) and its default.

### Acceptance checks
1. Open Fuel Details: all five widgets show "Yesterday" selected, with yesterday's figures.
2. Fuel vs Odometer's dropdown lists Today, Yesterday, Last 7 days, Last 30 days, Last month.
3. Mileage vs Target's dropdown lists Yesterday, Last 7 days, Last 30 days, Last month (no Today).
4. The loss widget on Yesterday compares with "Day before".
5. Fuel History's dropdown has no Yesterday. Arabic shows "أمس".

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelTrends.tsx` (`OPTS`, `DAY_OPTS`,
  `HIST_OPTS`, defaults), `FuelLoss.tsx`, `FuelExpenses.tsx`, `FuelMileage.tsx`; texts `grid/popups/locales`
  (`pYesterday`).

### Data / backend
- The widgets' data requests need a "yesterday" period (one completed day). No table change.

## P-0050 · Grid View › Fuel Details popup · Fuel Activity Timeline day tabs show only the date
- **Date / by:** 23 Dec 2026 · Irfan (dev/irfan); entry written at the merge to main, 23 Dec 2026
- **Source:** the developer's screenshot (23 Dec 2026)
- **Status in the prototype:** Done (23 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Grid View › **Fuel Details** popup › **Fuel Activity Timeline**, the row of day
tabs.

**Now:** each tab shows a name above the date: "Today", "Yesterday", or the short weekday ("Mon") for older days;
the hover text starts "Yesterday, 22 Dec 2026: …".

**After the change:** each tab shows **only the date** (for example "23 Dec"); no Today, Yesterday or weekday. The
hover text starts with the date ("20 Dec 2026: …"), followed by the same figures and price as before. Tab order,
selection and the timeline itself are unchanged. Same in Arabic (the date in Arabic, no day name).

### Acceptance checks
1. The day tabs read only dates, e.g. "23 Dec", "22 Dec", …; no "Today" or "Yesterday".
2. Hovering a tab shows "<date>: <figures>" without a day name.
3. Clicking a tab still shows that day's timeline.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelActivity.tsx`: `DayTabs`.

### Data / backend
- None.

## P-0051 · Dashboard › Fuel tab · Top 10 Fuel Theft Vehicles: coordinates when there is no place name
- **Date / by:** 23 Dec 2026 · Irfan (dev/irfan); entry written at the merge to main, 23 Dec 2026
- **Source:** the developer's request (23 Dec 2026)
- **Status in the prototype:** Done (23 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Dashboard › **Fuel** tab › **Top 10 Fuel Theft Vehicles** card: the footer line
under the bars (one-day periods) and each bar's hover text.

**Now:** the place of the theft shows its place name, or "Location not reported" (Arabic "الموقع غير متوفر") when
there is none, even when the vehicle's position is known.

**After the change:** the place is chosen in this order:
1. the theft's **place name**; "Last known position" (Arabic "آخر موقع معروف") counts as no name;
2. else the vehicle's latest **coordinates**, latitude and longitude with 5 decimals, comma-separated (for example
   "24.61079, 46.75818"; same format in Arabic);
3. "Location not reported" only when there is neither a name nor coordinates.

The same text is used in the footer and in the hover ("<time> · <litres> L (<drop>) · <place>"). Nothing else on
the card changes.

### Acceptance checks
1. A theft with a place name: the name is shown.
2. A theft without a place name on a vehicle with a known position: "24.61079, 46.75818"-style coordinates.
3. Neither: "Location not reported".
4. The bar hover shows the same place text as the footer.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/dash/fuel/view.tsx`: `thPlace`.
- `.../screens/dash/fuel/data.ts` and `model.ts`: `lat` / `lng` on the vehicle.

### Data / backend
- The card's data needs the vehicle's latest latitude / longitude (from the live state) next to the theft's place
  name. The prototype's demo thefts always carry a demo place, so the coordinates show only with real data.
  No table change.
