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
