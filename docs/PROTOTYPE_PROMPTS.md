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

## P-0052 · Shell header · The page's "i" note must stay under the open side menu
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Abdul Razack", S.No 21 ("Fleet Report info popup overlaps the Manage sidebar")
- **Status in the prototype:** No change needed: the prototype already behaves as below (checked in the browser on 16 Dec 2026). Main application frontend fix only.

### Prompt
Every page title in the top header has a small round **"i"** button. Clicking it opens a short note under
the title (on Reports: **"Fleet reports."**). In the QA application, when this note is open and the user
opens the side menu (hovering it opens it over the page), the note is drawn **on top of** the side menu,
over the "EIT Smart Track / IoTIFY" brand and the first menu items.

1. The open side menu must always be drawn **above** the note (and above everything else in the header
   row). The note stays where it is (under the page title); it is simply covered while the menu is open
   and visible again when the menu closes.
2. Do this with the layer order only: the header row (title, note, search, bell, profile) sits one layer
   **below** the side menu. In the prototype the side menu is layer 40 and the header row 39; the note is
   inside the header row, so it can never rise above the menu, whatever its own layer.
3. Nothing else changes: the note's text, place, look and the "i" button stay as they are; on phones the
   menu (opened with the menu button) also covers the note.

### Acceptance checks
1. Reports: click "i" so "Fleet reports." shows; move the mouse onto the side menu: the menu opens and
   covers the note completely; the brand and "Dashboard" are readable.
2. Move the mouse off the menu: the menu closes and the note is visible again.
3. Same on any other page with an "i" button, in English and Arabic (menu on the right in Arabic).

### Prototype reference
- `packages/ui/src/components/layout.tsx`: `PageHeader` (the "i" button and `.ui-ph__desc` note), `Rail`.
- `packages/ui/src/styles/components.css`: `.ui-ph` (sticky header row, layer 39), `.ui-rail` (layer 40),
  `.ui-ph__desc`.

### Data / backend
None.

---

## P-0053 · Reports · Every report shows fresh data when it is opened again
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Abdul Razack", S.No 22 ("Report data not refreshed when switching between reports and tabs")
- **Status in the prototype:** No change needed: the prototype re-runs the report every time (checked on 16 Dec 2026). Main application frontend fix only.

### Prompt
In the QA application, when the user switches to another report, or leaves Reports for another menu item
and comes back, the report shows the rows it loaded earlier: the report API is not called again.

1. Each time a report is **shown** (picked in "Select report", or the Reports page opened again from the
   side menu, or the browser tab coming back to it), call its API again with the report's current filters
   and show the new answer. Never show rows kept from an earlier visit as if they were current.
2. While the new rows load, show the report's normal loading state in the table (header stays in place,
   see P-0058); do not show the old rows meanwhile.
3. If a data cache is used (for example React Query), the report's cache key must contain the report and
   every filter (period, vehicles, conditions, time format), and a report must be re-fetched when it is
   shown again (e.g. `staleTime: 0` with `refetchOnMount: 'always'`), not served from the cache.
4. Generate report with the same filters also calls the API again.
5. Each report keeps its own filters (bug sheet S.No 17); this entry changes only when data is fetched.

### Acceptance checks
1. Open Speed report (Yesterday), note the rows; open Stop report, then Speed report again: the network
   log shows a new Speed report call and the table is refreshed.
2. Go to Grid View, then back to Reports: the report is fetched again.
3. Change data (e.g. a new alert today) and come back to the Alert report for Today: the new row is there.

### Prototype reference
- `.../screens/reports/Screen.tsx`: `ReportsPage` (`result` is recomputed whenever the report, period,
  filters or data change; `run` forces a re-run on Generate). The page re-reads its data on every visit
  through the `@iotify/data` hooks.

### Data / backend
None (frontend only). The prototype's report rows are demo data.

---

## P-0054 · Reports · User Activity: "viewed" activities only when the user really viewed something
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Abdul Razack", S.No 23 ("Device SIM Numbers Viewed recorded without user interaction")
- **Status in the prototype:** Not in the prototype (its User Activity rows are demo data and it has no "Device SIM numbers viewed" activity). **Backend fix needed** in the main application.

### Prompt
The User Activity report lists **"Device SIM numbers viewed"** for a user (example on the sheet: user
aljazirah, 16 Dec 2026 08:07:56 AM) although the user did not open the SIM numbers. The activity is
written whenever the SIM-numbers API is called, and some screens call that API by themselves while
loading (for example to fill a list or a dropdown).

1. A **"… viewed"** activity (Device SIM numbers viewed, Location history viewed and any other "viewed"
   action) is recorded **only when the user opens that information on purpose**: the screen or popup that
   shows it is opened by the user's click.
2. Background calls (page load, prefetch, refresh, filling dropdowns, other pages reusing the API) must
   **not** write an activity. Backend: either a separate endpoint (or a flag such as `audit=true`) that the
   one "view" screen sends, or the audit row is written by an explicit "viewed" call from that screen.
3. One user action writes **one** activity row (no duplicates from re-renders or retries).
4. Existing wrong rows stay in the log unless the product owner decides to clean them.

### Acceptance checks
1. Sign in and open only Dashboard, Grid View and Reports: no "Device SIM numbers viewed" row appears for
   that time.
2. Open the screen that shows the device SIM numbers: exactly one "Device SIM numbers viewed" row appears,
   with the right user, time and IP.

### Prototype reference
- None (demo activity in `.../screens/reports/demo.ts`, `runUserReport`).

### Data / backend
Backend: write the audit row only for the explicit view request; frontend: send that request only from
the screen the user opens. No database change.

---

## P-0055 · Reports · User Activity: no "Auth" module and no Login success / Login failure / Logout in the filters
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Abdul Razack", S.No 24
- **Status in the prototype:** Done (checked in the browser on 16 Dec 2026)

### Prompt
Reports › **User activity report** › Report Filters › Report conditions has two dropdowns, **Module** and
**Action**. Module offers "Auth" and Action offers "Login success", "Login failure" and "Logout". Sign-ins and
sign-outs belong to the separate **User logs report**, so remove them here:

1. **Module** options become: Any, Users, Roles, Company, Profile, Devices, Reports, Tracking, Import,
   Other (no "Auth").
2. **Action** options become: Any, Password changed, User changed, User roles changed, User scope
   changed, Role changed, Company changed, Solutions changed, Profile changed, Device command, Device
   model changed, Sensor type changed, Report run, Export, Location history viewed (no "Login success",
   no "Login failure", no "Logout"; the developer confirmed Logout goes too, 16 Dec 2026).
3. The report itself no longer lists sign-in or sign-out rows (module Auth, Login success / Login failure /
   Logout); they are in the User logs report.
4. Arabic: the same options, translated as today.

### Acceptance checks
1. Open User activity report › Filters: Module has no "Auth"; Action has no "Login success" / "Login
   failure" / "Logout"; all other options are there.
2. Generate for Last 30 days: no row with module Auth, a login action or Logout.
3. User logs report still lists the sign-ins and sign-outs.

### Prototype reference
- `.../screens/reports/definitions.tsx`: `MODULES` and `ACTIONS` lists (User activity report params).
- `.../screens/reports/demo.ts`: `ACTIVITY` (demo rows, no Auth row any more).

### Data / backend
Frontend: remove the options. To hide the sign-in rows, ask the API without module Auth (or filter them out
in the frontend if the API cannot). No database change.

---

## P-0056 · Reports · User Activity: "Report run" names the report that was run
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Abdul Razack", S.No 25
- **Status in the prototype:** Done (checked in the browser on 16 Dec 2026). **Main application needs the backend** to store which report was run.

### Prompt
In Reports › **User activity report**, a report run shows only **"Report run"** in the Action column, so an
admin cannot see which report the user ran.

1. The Action column shows **"Report run · <report name>"**, for example **"Report run · Speed report"**,
   "Report run · Alert report", "Report run · Trip report" (the report's name as in "Select report";
   Arabic: "تشغيل تقرير · <Arabic report name>").
2. The column is wider (220px) so the text fits; long names end with "…" and show in full on hover.
3. The table search, column filter, CSV export and print use the same text (searching "Speed report"
   finds those rows).
4. If an old record has no report stored, it still shows just "Report run".

### Acceptance checks
1. User activity report, Last 30 days, search "Report run": every row reads "Report run · <name>".
2. Run the Stop report, then open User activity report for Today: the newest row reads "Report run · Stop
   report" with your user.
3. Export CSV: the Action column has the same text.

### Prototype reference
- `.../screens/reports/definitions.tsx`: `actionText()` and the User activity report's Action column.
- `.../screens/reports/demo.ts`: `RUN_REPORTS`, `reportCode` on demo "Report run" rows.

### Data / backend
**Backend:** when a report is run, store the report's code (e.g. `VEHICLE_SPEED`) in the activity record
(for example in its new-value or details field) and return it to the User Activity report API. The frontend
turns the code into the report's displayed name. The prototype's rows are demo data.

---

## P-0057 · Reports · User Activity: "User roles changed" shows role names, not ids
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Abdul Razack", S.No 26
- **Status in the prototype:** Done (checked in the browser on 16 Dec 2026)

### Prompt
In Reports › **User activity report**, rows with action **"User roles changed"** (module Users) show the
old and new values as role ids, e.g. `660d1a29-4eec-49f0-a0a8-a1a3c74bac99 → b3795081-5e7d-4777-b8d9-78aab8b31eb6`.

1. **Old value** and **New value** show the **role names** the company uses, e.g. Old value "Fleet
   Supervisor", New value "Company Admin".
2. Several roles in one value: names separated by ", ".
3. An id that cannot be named (the role was deleted since): show **"Deleted role"**, never the raw id.
4. Search, column filters, CSV export and print use the names.

### Acceptance checks
1. Change a user's role from Viewer to Fleet Manager in Manage › User; open User activity report (Today):
   the row reads User roles changed · Old value "Viewer" · New value "Fleet Manager".
2. No value in the report looks like an id (no long letter-number strings with dashes).

### Prototype reference
- `.../screens/reports/demo.ts`: `ACTIVITY` (`USER_ROLES_CHANGED`) and `runUserReport` (names from the
  company's roles in use).
- `.../screens/reports/Screen.tsx`: `useReportData` (`people`: role id → role name with `useRoles()`).

### Data / backend
Frontend: map the ids to names with the roles list the app already loads. For deleted roles only the
backend can give the name: store role names (not only ids) in the audit record when roles change
(recommended). No database change in the prototype.

---

## P-0058 · Reports · Table header stays still while rows load in parts (Speed report)
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Abdul Razack", S.No 27
- **Status in the prototype:** Not in the prototype (it loads a report in one go). Main application frontend fix only.

### Prompt
In the QA application the Speed report loads its rows in parts (page after page). Each time a part arrives,
the table header and columns flicker (they re-draw, jump in width or replay an animation).

1. The table header (titles, filter row, frozen columns) is drawn **once** and never re-drawn while parts
   arrive; each new part is only **added below** the rows already shown.
2. Column widths are fixed from the start (from the report's column definitions, not measured from the
   rows), so new rows never change a width.
3. No enter / fade animation on the header or on rows added by later parts; keep row keys stable
   (record id, not the position) so earlier rows are not re-created.
4. While more parts are loading, show a small "Loading more…" line under the last row (not over the
   header); the footer count updates when loading ends.
5. Apply the same to every report that loads in parts.

### Acceptance checks
1. Speed report, Last 7 days, a fleet with many vehicles: while it loads, the header and column edges do
   not move or flash; rows appear below.
2. Scroll while loading: the position does not jump.

### Prototype reference
- `.../screens/reports/grid/DataGrid.tsx` (the table; widths come from the column definitions).

### Data / backend
None (frontend only).

---

## P-0059 · Grid View · Track History popup: a pin and a details pop-up for every event on the map
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 29 ("track history every event pin & popup not shown in the map")
- **Status in the prototype:** Done (checked in the browser on 16 Dec 2026)

### Prompt
Page: Grid View › a vehicle card › **Track history** (the vehicle popup's Track History tab; the same popup opens
from Centralized Tracking's expand button on a History mini map).

**Before:** the map showed the route, a green start dot, a red end dot and only plain "Stop" pins (all amber).
Idle and Overspeed events had no pin, and hovering a pin only showed "Stop 2 · 07:34 AM". Clicking a pin did
nothing. The History Filter's Vehicle Status choices (Stopped, Idle, Running, Overspeed, Towed) did not change
the pins.

**After:** every event of the shown day has its own pin on the route, and **clicking any pin opens a small
details pop-up** (hovering still shows a one-line tooltip "<Event> · <start time>").

1. **Pins (24px circles with a white ring and a white icon):**
   - **Stopped**: red (gradient #FF8887 → #F90507), parking "P" icon.
   - **Idle**: blue (gradient #74AAFF → #0363FF), clock icon.
   - **Overspeed**: orange (gradient #F98007 → #F76C09), speedometer icon.
   - Start (green dot) and End (red dot) stay as they were, and now open a pop-up too.
2. **One pin per stop.** A stop has an idle part (engine on) and a stopped part (engine off). The pin is
   **Idle** when the idle part is at least half of the stop, otherwise **Stopped** (Tracking › Track History's
   rule). If only one of Stopped / Idle is ticked in the History Filter, the stop shows as that one (if it has
   that part).
3. **One pin per overspeed stretch**: placed at the first report over the limit (the popup's limit is
   **90 km/h**). The stretch ends at the first report at or under the limit.
4. **History Filter decides the pins** (after **Submit**, like every other filter choice):
   - Vehicle Status: Stopped / Idle / Overspeed unticked → those pins are hidden.
   - Stop limit (0 · 3 · 5 · 10 · 15 · 20 · 30 · 60 min): a stop shorter than the limit gets no pin.
   - Changing the filter redraws only the pins; the map view and the playback position do not move.
   - The map chips (Idle count, Stop count, Overspeed count) are unchanged and always show.
5. **Pop-up content** (white card, 10px corners, close ×; title with a coloured dot in the event's colour):
   - Stopped / Idle: **Start time**, **End time**, **Duration**, **Stopped (engine off)**, **Idle (engine on)**,
     **Location**.
   - Overspeed: **Start time**, **End time**, **Duration**, **Top speed** ("91 km/h"), **Speed limit**
     ("90 km/h"), **Location**.
   - Start / End: "Start · 05:56 AM" / "End · 12:39 PM" and **Location**.
   - Times use the playback clock ("09:18 AM"). Durations read "2 min 31 s" (under a minute: "45 s").
   - Location is "24.63329, 46.71001" (5 decimals) and is a link that opens Google Maps in a new tab.
   - Only one pop-up is open at a time; the map pans so the pop-up fits.
6. The pins' times match the cards in the popup's **Distance & duration** and **Alerts** side panels for the
   same day.
7. **Texts (English / Arabic):** Stopped / متوقفة · Idle / خاملة · Overspeed / تجاوز السرعة · Start time / وقت
   البداية · End time / وقت النهاية · Duration / المدة · Stopped (engine off) / متوقفة (المحرك مطفأ) · Idle (engine on)
   / خاملة (المحرك يعمل) · Top speed / أعلى سرعة · Speed limit / حد السرعة · Location / الموقع · "{n} km/h" / "{n} كم/س" ·
   "{m} min {s} s" / "{m} د {s} ث" · "{s} s" / "{s} ث".

**Edge cases:** a day with no stops or overspeeds shows only Start / End; a vehicle that never reported shows
no route and no pins; the Live Tracking tab is unchanged.

### Acceptance checks
1. Grid View › any card › Track history: red, blue and orange pins are on the route.
2. Click a red pin: a pop-up shows Start time, End time, Duration, Stopped (engine off), Idle (engine on), Location.
3. Click an orange pin: the pop-up shows Top speed above 90 km/h and Speed limit 90 km/h.
4. Click the Location link: Google Maps opens at that point in a new tab.
5. History Filter › untick Overspeed › Submit: the orange pins disappear, the map does not move.
6. History Filter › Stop limit 5 min › Submit: stops shorter than 5 min have no pin.
7. Open Distance & duration: the stop times listed equal the times in the pins' pop-ups.
8. Switch to Arabic: the pop-up labels are in Arabic.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/Live.tsx`: `evIcon`, `evCard`,
  the event-pin effect and the `applied` filter state.
- `.../screens/grid/popups/HistoryDrawers.tsx`: `dayEvents()` (the day's events, Stopped / Idle rule, stop limit,
  overspeed stretches).
- `.../screens/grid/popups/popups.css` (end): `.pp-ev*` pins and `.pp-evpop` / `.pp-evc` pop-up card.
- `.../screens/grid/popups/locales/en.ts`, `ar.ts`: the `live.ev*` texts.

### Data / backend
The prototype builds the day from demo positions. The QA application must take the events from the vehicle's
real history for the chosen day: stops (start, end, idle and engine-off parts from ignition), overspeed
stretches (from the vehicle's configured overspeed limit, not a fixed 90 km/h) and their positions, from the
existing track-history API. If that API does not return stop / idle / overspeed events, the backend must add
them (or the frontend derives them from the position list with the rules above).

---

## P-0060 · Reports · Distance is 0 km in every vehicle report although the vehicle moved
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Abdul Razack", S.No 28
- **Status in the prototype:** Not in the prototype (its demo reports show distances). **Main application backend fix.**

### Prompt
In the QA application, vehicle TN06 AR2027 on 15 Dec 2026 shows **Distance = 0 km** in the Executive summary,
Status summary, Vehicle activity consolidate, Consolidate summary, Engine hours summary, Trip, Daily movement,
Driver behaviour and Vehicle movement reports, while the same reports show running time (12m), max speed
110 km/h, 7 trips and GPS positions that change during the trips (e.g. 12.961660, 80.245868 → 12.832660,
80.229140 in one Running period).

Make every report compute distance from the vehicle's received data:
1. **Per period** (Running / Towed period, trip, ignition-on session): the sum of the straight-line
   (haversine) distances between consecutive valid GPS positions inside the period, in km, 1 decimal.
   Skip positions without a GPS fix and jumps that are impossible (speed between two points over 250 km/h).
2. If the device sends an **odometer**, the period's distance may instead be last odometer − first odometer of
   the period (use it when present and not lower than the start value; otherwise fall back to rule 1).
3. **Per day / summary rows**: the sum of that day's period distances (Idle and Stop periods are 0 km).
4. Every report reads the same computed distance, so the same vehicle and day show the same km everywhere.
5. Never show 0 km for a period whose positions changed.

### Acceptance checks
1. TN06 AR2027, 15 Dec 2026: every listed report shows a distance above 0 km, and the Trip report's trip
   distances add up to the day distance of the Executive summary (± 0.1 km).
2. A Running period from 12.961660, 80.245868 to 12.832660, 80.229140 shows at least the straight-line
   distance between them (about 14.4 km).
3. A day with no movement shows 0 km.

### Prototype reference
- `.../screens/reports/definitions.tsx`: the Distance (km) columns of these reports (`km('distanceKm', …)`).
- `.../screens/reports/demo.ts`: demo distances (not computed from positions).

### Data / backend
Backend: compute distance from `telemetry` positions (and odometer when the device sends it) per period,
trip and day, and return it in every report API. No new table.

---

## P-0061 · Reports · Daily movement: Total odometer, and Consolidate summary: Towed distance, show "—"
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Abdul Razack", S.No 29
- **Status in the prototype:** Not in the prototype (it shows both values). **Main application backend fix.**

### Prompt
In the QA application the **Daily movement report** shows **Total odometer (km)** as "—" and the
**Consolidate summary report** shows **Towed distance (km)** as "—", although the device data has odometer
values (12500.0 → 12631.7 km) and two towed periods (Towed time 56s is shown).

1. **Total odometer (km)** = the **last odometer value received that day** (12631.7 in the example), 1 decimal.
   If the device sent no odometer that day, use the last value received before that day; "—" only if the
   vehicle never sent one.
2. **Towed distance (km)** = the distance covered during the day's **Towed** periods (ignition off and
   moving), computed as in P-0060 (positions, or odometer difference inside the towed period). 0 km when
   there was no towing; "—" never when a Towed time is shown.

### Acceptance checks
1. Daily movement, the example day: Total odometer 12,631.7 km.
2. Consolidate summary, the same day: Towed distance above 0 km next to Towed time 56s.
3. A day without towing: Towed time 0s and Towed distance 0 km.

### Prototype reference
- `.../screens/reports/definitions.tsx`: `VEHICLE_DAILY_MOVEMENT` (`odometerKm`), `VEHICLE_CONSOLIDATE_SUMMARY`
  (`towedKm`).

### Data / backend
Backend: return `odometerKm` (last value of the day) and `towedKm` (distance in Towed periods) in these
report APIs. No new table.

---

## P-0062 · Reports · Trip and Engine hours summary: Start location is empty
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Abdul Razack", S.No 30
- **Status in the prototype:** Not in the prototype (both reports show start coordinates). **Main application
  backend fix** (or a frontend field-name fix: check the API response first).

### Prompt
In the QA application the **Trip report** and the **Engine hours summary report** show **Start location
(lat, long)** as "—" on every row, while End location shows coordinates.

1. Start location = the coordinates of the first valid GPS position of the trip / ignition-on session
   ("12.961660, 80.245868", 6 decimals), or its address where the report shows addresses.
2. If the first report of the session has no GPS fix, use the nearest earlier valid position (within 10 min),
   else the first valid one after.
3. First check the API response: if it already returns the start coordinates under another name, only the
   frontend column mapping is wrong; otherwise the backend must add them.

### Acceptance checks
1. Trip report, TN06 AR2027, 15 Dec 2026: all 7 rows have a Start location.
2. Engine hours summary, same day: every row has a Start location.
3. A trip's Start location equals the previous Stop period's location in the Vehicle movement report.

### Prototype reference
- `.../screens/reports/definitions.tsx`: `VEHICLE_TRIP` and `VEHICLE_ENGINE_HOURS` columns
  `startCoords` / `startLocation`.

### Data / backend
Backend: return the start coordinates for each trip / session. No new table.

---

## P-0063 · Reports · Vehicle movement lists the whole day (incl. the last Stop) · Idle violation shows vehicle type and locations
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Abdul Razack", S.No 31 (title "Idle Violation Report shows empty locations and vehicle
  type"; the description is about the Vehicle movement report: both are covered)
- **Status in the prototype:** Done (checked in the browser on 16 Dec 2026). **Main application needs the
  backend** (the periods come from the server).

### Prompt
**Vehicle movement report.** Before: the list stopped at the last Running period (in the QA application:
15:55:11 – 15:56:25); the final **Stop** period (15:56:25 – 15:58:15 at the depot, 13.082700, 80.270700) was
missing, although the Vehicle activity consolidate report counts it in its Stop total and the Executive
summary ends at 15:58:15. In the prototype only 6 fixed periods were listed.

After:
1. The report lists **every** status period of the chosen range, one after another, **without gaps**: each
   period's start = the previous period's end.
2. The day **ends with its last period**, including the last **Stop** after the last ignition off, up to the
   end of the range (or now, for today). Two Stop periods are never listed one after another (they are one).
3. A **Stop / Idle** period stays in one place: Begin location = End location, Distance 0 km. The next period
   begins where the previous one ended.
4. The periods' durations add up to the Running / Idle / Stop / Towed totals of the Vehicle activity
   consolidate report for the same vehicle, day and time window, and the last period ends at the Executive
   summary's end time.

**Idle violation report.** Every row shows **Vehicle type** and **Begin location (lat, long)** and
**End location (lat, long)** as coordinates (before: "—" for vehicle type and end location, and a place name
as begin location). An idling vehicle does not move, so End location = Begin location.

### Acceptance checks
1. Vehicle movement, TN06 AR2027, 15 Dec 2026: the last row is Stop 15:56:25 – 15:58:15 at 13.082700, 80.270700.
2. No gap between consecutive rows; no two Stop rows in a row; Stop rows have the same begin and end location.
3. Sum of the Stop durations = the Vehicle activity consolidate report's Stop total (10m 41s).
4. Idle violation report: no "—" in Vehicle type, Begin location or End location.

### Prototype reference
- `.../screens/reports/demo.ts`: `VEHICLE_MOVEMENT` (whole day, last Stop, no gaps, one Towed at most) and
  `VEHICLE_IDLE_VIOLATION` (`vehicleType`, `startCoords`, `endCoords`).
- `.../screens/reports/definitions.tsx`: the two reports' columns (unchanged).
- Note: the prototype's demo reports each have their own demo figures, so rule 4 (same totals across reports)
  can only be checked in the QA application.

### Data / backend
Backend: build the movement periods for the whole requested range and close the last one at the range end
(or now); return vehicle type and begin / end coordinates in the Idle violation API. No new table.

---

## P-0064 · Reports · Operator report: list operator sign-ins and sign-outs
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Abdul Razack", S.No 32
- **Status in the prototype:** The prototype shows the report with demo rows. **Main application needs backend
  work** (the server does not record operator sign-ins yet).

### Prompt
In the QA application the Operator report shows "Could not load operator report records: The server does not
record operator sign-ins yet."

The report must list each operator **sign-in and sign-out** on a vehicle, one row per session, with the
prototype's columns: Vehicle no., Tag ID, Operator, Contact, Branch, Vehicle type, Sign-in date & time,
Sign-in location (lat, long), Sign-out date & time, Sign-out location (lat, long), Duration.
1. A session starts when an operator's tag (RFID / iButton) is read on the vehicle and ends at the next tag
   read of another operator, a sign-out read, or ignition off (the company's rule: confirm with the backend).
2. An unknown tag shows the Tag ID with Operator "Not assigned".
3. A session still open shows Sign-out "Still signed in" and the duration up to now.
4. Until the backend is ready, show the server's message as today (no invented rows).

### Acceptance checks
1. A vehicle with two tag reads on a day shows two sessions with times, places and durations.
2. Duration = sign-out − sign-in.

### Prototype reference
- `.../screens/reports/definitions.tsx`: `VEHICLE_OPERATOR` (columns).
- `.../screens/reports/demo.ts`: `VEHICLE_OPERATOR` demo rows.

### Data / backend
The database already has `telemetry.rfid_reads` (tag reads). Backend: store each tag read from the device
there, build sessions from them (operator from the tag's assignment in Manage › Operator) and add the Operator
report API. If the devices do not send tag reads yet, that device integration comes first.

---

## P-0065 · Reports · Alert mail report: list every alert e-mail sent
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Abdul Razack", S.No 33
- **Status in the prototype:** The prototype shows the report with demo rows. **Main application needs backend
  work** (the server keeps no log of alert e-mails yet).

### Prompt
In the QA application the Alert mail report shows "Could not load alert mail report records: The server does not
keep a log of alert e-mails yet."

The report must list each **alert e-mail sent**, one row per e-mail and recipient, with the prototype's columns:
Vehicle no., Alert type, Details, Alert date & time, Recipient, E-mail status (Sent / Delivered / Failed),
Sent date & time.
1. One row per recipient (an alert sent to 3 addresses = 3 rows).
2. Status comes from the mail service's result; a failed e-mail keeps its row with status Failed.
3. The report's Alert type filter works on these rows.
4. Until the backend is ready, show the server's message as today (no invented rows).

### Acceptance checks
1. Configure an alert with e-mail to two recipients, trigger it: two rows with the same alert and time.
2. A wrong address shows Failed.

### Prototype reference
- `.../screens/reports/definitions.tsx`: `VEHICLE_ALERT_MAIL` (columns).
- `.../screens/reports/demo.ts`: `VEHICLE_ALERT_MAIL` demo rows.

### Data / backend
The database already has `telemetry.alert_notifications`. Backend: write a row there for every alert e-mail
sent (alert, channel e-mail, recipient, status, sent time) and add the Alert mail report API on it.

---

## P-0066 · Manage › Alert Configuration · Seatbelt alert: Speed Threshold
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Jameel", S.No 74 ("Seatbelt Alert – No speed threshold; alert fires on seatbelt status alone")
- **Status in the prototype:** Done (checked in the browser on 16 Dec 2026). **Main application: frontend + backend
  (alert engine) fix.**

### Prompt
Manage › Alert Configuration › Add Alert / Edit Alert › **Seatbelt** (Driver behaviour & safety).

**Before:** the Seatbelt settings had only the line "Alert condition: Seatbelt Sensor Status". The alert fired
whenever the seatbelt was not fastened, also when the vehicle was parked or moving very slowly.

**After:**
1. Alert condition line reads **"Seatbelt not fastened while the speed is above the Speed Threshold"**.
2. New required field under it: **Speed Threshold** with the unit **km/h**, starting value **10**, allowed
   **1 to 200** (the form's usual "Minimum 1" / "Maximum 200" messages; empty shows the usual required message).
   Help text: "The alert fires only when the seatbelt is not fastened and the vehicle's speed is above this value."
3. Seconds to ignore, Interval, Effective till, Notification period, severity, escalation and Review stay as they are.
4. Saved as the rule's threshold: `gps.alert_configs.threshold` = the speed, `threshold_unit` = "km/h". Edit Alert
   opens a saved rule with its stored speed; a rule saved before this change (no threshold) opens with 10.
5. **Alert engine (backend):** raise Seatbelt only when the seatbelt input says "not fastened" **and** the
   vehicle's speed is **greater than** the rule's Speed Threshold (strictly above; equal does not fire). A rule with
   no threshold uses 10 km/h. Seconds to ignore / Interval apply as for every alert. When the speed drops to or
   under the threshold, or the belt is fastened, the condition ends.
6. Arabic: Speed Threshold / حد السرعة للتنبيه · help: يُطلق التنبيه فقط عندما يكون حزام الأمان غير مربوط وسرعة المركبة
   أعلى من هذه القيمة. · condition: حزام الأمان غير مربوط والسرعة أعلى من حد السرعة للتنبيه · unit كم/س.

### Acceptance checks
1. Add Alert › tick Seatbelt: Speed Threshold (km/h) shows with 10; clearing it blocks Submit with the required message;
   0 or 250 shows the Minimum / Maximum message.
2. Save with 20 for a vehicle; Edit Alert shows 20.
3. Vehicle parked (0 km/h) with the belt unfastened: no Seatbelt alert. Driving at 30 km/h unfastened: one alert.
   Driving at 20 km/h exactly: no alert.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/alerts/AlertConfigModule.tsx`: `RULES.SEATBELT`.
- `.../screens/manage/alerts/locales/cat.ts`: the new texts (English and Arabic).

### Data / backend
No new column (uses `gps.alert_configs.threshold` / `threshold_unit`). Backend: the alert engine must read that
threshold for Seatbelt and compare it with the vehicle's speed. The prototype's alerts are demo data.

---

## P-0067 · Alerts · Live Alerts grid: column search boxes look like Manage's
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Jameel", S.No 75 ("Alerts Grid – Column search boxes are hard to see and the search text is too small")
- **Status in the prototype:** Done (the boxes already had Manage's look; only the typed text was smaller, fixed;
  checked on 16 Dec 2026). **Main application: frontend fix only.**

### Prompt
Alerts › Live Alerts: the row of search boxes under the column headers (Plate number, Alert name, Severity,
Description, Date & time) must look and behave **exactly like the Manage grids' column search boxes** (Manage ›
Vehicle, Device…):
1. Each box fills its column (4px from the cell edges), **26px** high (Manage's small control height), corners
   6px, grey field fill with a **1.5px light-grey inner outline**, so the box is clearly visible on the white
   (and dark) table.
2. Typed text **11px semibold**, dark text colour (same as Manage). On focus: white fill and the green focus ring.
3. A × inside the box clears it (browser search box); the round-arrow button after the last box clears all column
   searches (as today).
4. Typing filters the rows of that column at once, like Manage.

### Acceptance checks
1. Alerts and Manage › Vehicle side by side: the search boxes have the same height, fill, outline and text size.
2. Type "KSA" in Plate number: text readable (11px), rows filtered; the × clears it.
3. Same in dark theme and Arabic.

### Prototype reference
- `.../screens/alerts/Screen.tsx`: `FilterCell`; `.../screens/alerts/alerts.fix.css` (`.td-alerts__filters input`,
  end of file: 11px). Manage's: `.../screens/manage/manage.css` `.td-mg__filters input`.

### Data / backend
None.

---

## P-0068 · Alerts · Every alert type in its Alert Configuration colour (Low Battery)
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Jameel", S.No 76 ("Alerts Grid – Low Battery shows in green, not its configured colour")
- **Status in the prototype:** Done (checked in the browser on 16 Dec 2026). **Main application: frontend fix only.**

### Prompt
**Before:** the Alerts page had its own colour per alert type, which did not match the tile colour of the same alert in
Manage › Alert Configuration (QA application: Low Battery green; prototype: Low Battery amber, Overspeed red).

**After:** one colour list for alert types, used by **both** pages:
1. Each alert type set up in Alert Configuration uses that page's tile colours (two colours, a 135° gradient from the
   darker to the lighter) on the Alerts page for: the **icon** in the Alert name column, the **alert name text**
   (the darker colour; in dark theme the lighter colour mixed with white, for contrast), the selected alert's
   **card icon** and its **map pin**.
2. Examples: Low Battery #F8500E → #FE8E62 (orange), Overspeed #F8500E → #FE8E62, Stop #F90507 → #FF8887,
   Idle #0363FF → #74AAFF, Powercut #D50101 → #F90507, SOS #F90507 → #FF8281, Towed #309AAA → #73C7D3,
   Seatbelt #4338CA → #818CF8 (P-0069), fuel alerts as in Alert Configuration.
3. Alert types that Alert Configuration does not set up (Geofence entry / exit, Harsh cornering) keep the Alerts page's
   own colour.
4. The Alerts page's type ids that differ from Alert Configuration's codes are matched: Operation time =
   UNAUTHORIZED_USE, Fuel Filling = FUEL_FILL, Fuel Max / Min Threshold = FUEL_MAX / FUEL_MIN, Fuel Sensor Offline =
   FUEL_SENSOR_DISCONNECTED, Temperature 1–4 = TEMP_1–4, BT temperature 1–4 = BT_TEMP_1–4.
5. Changing a colour in the shared list changes both pages.

### Acceptance checks
1. Alerts: a Low Battery row's icon and name are orange, the same as the Low Battery tile in Alert Configuration › Add Alert.
2. Check Overspeed, Stop, Idle, Powercut, SOS, Seatbelt and a fuel alert the same way.
3. Select a row: the card icon and the map pin have the same colour.

### Prototype reference
- `.../screens/manage/alerts/colors.ts` (new: `ALERT_COLORS`, `alertColors()`), used by `AlertConfigModule.tsx`
  (`COLORS`) and `.../screens/alerts/side.tsx` (`alertLook()`), applied in `alerts/Screen.tsx` (rows), `side.tsx`
  (card, pin); styles at the end of `alerts/alerts.fix.css` (`.has-cfg-tone`).

### Data / backend
None (colours are frontend constants).

---

## P-0069 · Alerts + Alert Configuration · Seatbelt gets its own clear colour
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Jameel", S.No 78 ("Live Alerts – Seatbelt name and icon are grey and faded, so they look disabled")
- **Status in the prototype:** Done (checked in the browser on 16 Dec 2026). **Main application: frontend fix only.**

### Prompt
**Before:** Seatbelt used the grey #5D6B80 → #8B97A8 in Alert Configuration (the same grey as "not available"), and
grey / faded in Live Alerts, so it looked disabled.

**After:** Seatbelt is **indigo #4338CA → #818CF8** (no other alert type uses it), not faded (full opacity):
the Seatbelt tile in Manage › Alert Configuration › Add / Edit Alert and the settings header icon, and in Alerts the
Alert name icon and text, the alert card icon and the map pin (through the shared list of P-0068). Name text: #4338CA
in light theme, a light indigo in dark theme.

### Acceptance checks
1. Alert Configuration › Add Alert: the Seatbelt tile is indigo, clearly different from the grey of unavailable alerts.
2. Alerts: a Seatbelt row's icon and name are indigo and not faded; same colour as the tile.

### Prototype reference
- `.../screens/manage/alerts/colors.ts`: `OWN.SEATBELT`.

### Data / backend
None.

---

## P-0070 · Alert Configuration + Alerts · Severity comes from the Partner Portal (view-only), High stays High
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel); **changed 17 Dec 2026** (the bug sheet's new wording of S.No 77)
- **Source:** Bug sheet "Jameel", S.No 77 ("Alert Config – Severity can be edited here, and alerts don't show the
  severity set in the Partner App")
- **Status in the prototype:** Done for the screens (checked in the browser on 17 Dec 2026): severity view-only in
  Add / Edit Alert, taken from the Partner Portal; Alerts and the Alert Configuration list show the same value.
  **Main application: frontend + backend (alert engine) + database change (core change request).**

### Prompt
Each alert type's severity is **fixed in the Partner Portal** (Setup › Default alerts; stored per product and alert
type in `gps.alert_rule_templates.params.severity`: LOW / MEDIUM / HIGH / CRITICAL). Before, Manage › Alert
Configuration still let users change it, and the alerts did not show it (Powercut set to High, its alerts Critical).

**After:**
1. **Add / Edit Alert:** the **Severity** box in the alert's header is **view-only** (greyed, cannot be opened), showing
   the Partner Portal's severity for that alert type. Tooltip: "Set in the Partner Portal. It cannot be changed here."
   (Arabic: تُضبط في بوابة الشركاء، ولا يمكن تغييرها هنا.). If the Partner Portal has not set the type, it shows
   Alert Configuration's default severity for it (e.g. Overspeed High, Powercut High, SOS / Panic Critical,
   others Medium unless the design says otherwise). The Review step shows the same value.
2. **Saving:** every rule is saved with that severity (`gps.alert_configs.severity` Low / Medium / High / Critical).
   Editing an older rule that had another severity shows and saves the Partner Portal's value.
3. **Alert Configuration list:** the Severity column shows the Partner Portal's value for each rule's alert type
   (not an older value stored on the rule).
4. **Alerts page (Live Alerts):** each alert's severity is the Partner Portal's severity for its type; if not set,
   Alert Configuration's default (tooltip "Default severity for this alert type in Alert Configuration (not set in
   the Partner Portal)"). Fuel alerts without a Partner Portal value keep the fuel design's severity.
   A rule's own stored severity is no longer used.
5. **Changing it in the Partner Portal** changes Alert Configuration, the list and new alerts at once (after the page
   re-reads its data).
6. **The same four levels everywhere (fixes "High shown as Critical"):** today `gps.alert_configs` allows Low /
   Medium / High / Critical, but `telemetry.alerts`, `gps.alert_rules`, `gps.alert_rule_templates.severity` and
   `gps.alert_recipients.min_severity` allow only Info / Warning / Critical (constraint `alerts_severity_check`,
   checked 16 Dec 2026), and the alert engine maps High to Critical (`AlertWriter.java`:
   `case "CRITICAL", "HIGH" -> "Critical"`; the platform's `templateSeverity()` does the same for the template
   column).
   - **Database (core change request + migration in `db/migrations/core/`):** change those checks to
     `('Low','Medium','High','Critical')`; convert existing rows Info → Low, Warning → Medium, Critical → Critical.
   - **Alert engine:** write the severity unchanged (LOW → Low, MEDIUM → Medium, HIGH → High, CRITICAL → Critical),
     taken from the Partner Portal's value for the alert type.
   - **Pills everywhere** (Live Alerts, Dashboard, Alert report, notifications): Critical red, High orange,
     Medium purple, Low blue.

### Acceptance checks
1. Partner Portal: set Powercut to High. Alert Configuration › Add Alert › Powercut: Severity shows **High**, greyed,
   cannot be changed; Review shows High.
2. Save it; the list shows High. Trigger a power cut: the alert shows **High** (not Critical) and is stored as High.
3. Change Powercut to Medium in the Partner Portal: Add / Edit Alert and the list show Medium; new alerts are Medium.
4. An alert type not set in the Partner Portal shows its Alert Configuration default everywhere.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/alerts/severity.ts`: `usePartnerSeverities`,
  `alertSeverity`, `partnerSetSeverity` (reads `gps.alert_rule_templates` of product N004).
- `.../screens/manage/alerts/AlertConfigModule.tsx`: `severityOfType`, the Severity `Select` (`disabled`), `defaults`,
  `valuesOf`, the list's rows.
- `.../screens/alerts/Screen.tsx`: `severityFor` (Partner Portal, else default); `.../manage/alerts/colors.ts`
  `configCode` (page type → Alert Configuration code).

### Data / backend
Database: core change request for the four severity checks and the data conversion (needs the core owner's approval).
Backend: `AlertWriter.java` (and the platform's template severity column) keep High as High; the Alert Configuration
API returns the Partner Portal's severity and refuses a different one. The prototype's alerts are demo data.

---

## P-0071 · Manage › Alert Configuration · SOS and Panic are one alert: only Panic
- **Date / by:** 16 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Jameel", S.No 79 ("Alert Config – SOS and Panic are the same alert listed twice")
- **Status in the prototype:** Done (checked in the browser on 16 Dec 2026; the developer's database migrated).
  **Main application: frontend + database data migration + backend (alert engine).**

### Prompt
**Before:** Manage › Alert Configuration › Add Alert listed both **SOS** and **Panic** under Driver behaviour & safety,
so the same panic-button event could be set up twice and raise two alerts.

**After:**
1. **Alert Configuration (Add / Edit Alert):** SOS is no longer in the Alerts list; Driver behaviour & safety shows
   Fatigue, Seatbelt, Panic, Harsh braking, Harsh acceleration. Panic keeps its fields, default severity (Critical),
   colour and texts. The search "SOS" finds nothing.
2. **Existing SOS setups** (data migration, run once, safe to run again):
   - a vehicle that already has a Panic rule: its SOS rule is **deleted**, with its settings and recipients
     (`gps.rule_settings`, `gps.notification_recipients` with source `gps.alert_configs` and the rule id);
   - otherwise the SOS rule is **renamed to Panic** (`alert_type` = "Panic") and keeps its severity, schedule,
     channels, recipients and escalation;
   - the platform's default alerts (`gps.alert_rule_templates`, Partner Portal › Setup › Default alerts): SOS is
     removed if Panic is there, else renamed to PANIC.
   A rule still stored as SOS (database not migrated yet) is shown and edited as Panic and saved as Panic.
3. **Partner Portal › Setup › Default alerts:** SOS is not offered (the list is Alert Configuration's).
4. **Alerts page:** alerts that arrive with the code SOS are shown, filtered, coloured and given severity as **Panic**
   (icon siren; description "Panic button pressed" / تم الضغط على زر الاستغاثة); the Alert name filter lists Panic
   once and no SOS.
5. **Reports › Alert report:** the Alert type list has Panic and no SOS.
6. **Alert engine (backend):** a panic / SOS button input raises **one** Panic alert, from the vehicle's Panic rule.
   Map any device event or code "SOS" to Panic; never raise both.
7. Arabic: Panic = استغاثة (unchanged).

### Acceptance checks
1. Add Alert: no SOS pill; Panic is under Driver behaviour & safety.
2. A vehicle that had an SOS rule now shows one Panic rule with the same severity, schedule and recipients; a vehicle
   that had both has only its Panic rule.
3. Press the panic button: one Panic alert, no SOS alert.
4. Alerts › filter Alert name: Panic once, no SOS. Alert report types: no SOS.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/alerts/AlertConfigModule.tsx`: `_EXCL48`
  (SOS), `typeOf` (SOS → Panic).
- `.../screens/alerts/demo.ts`: `TYPES` (PANIC instead of SOS), `TYPE_ALIASES` / `CONFIG_ALIASES` (SOS → PANIC);
  `.../screens/alerts/locales/*.ts` (`PANIC` about text).
- `.../screens/reports/definitions.tsx`: Alert report types (SOS removed).
- `db/migrations/core/053_sos_to_panic.sql`: the data migration (run on dev/jameel's database on 16 Dec 2026:
  2 SOS rules renamed to Panic, none deleted).

### Data / backend
Database: run the equivalent of `053_sos_to_panic.sql` on the QA database (data only, no structure change).
Backend: the alert engine and any device-event mapping treat SOS as Panic; the alert-type APIs no longer return SOS.

---

## P-0072 · Alerts · Every Live Alerts row has an outline in its alert colour
- **Date / by:** 17 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Jameel", S.No 80 ("Live Alerts – Row outline missing for some alert types")
- **Status in the prototype:** No change needed: every row already gets the outline and tint from its alert colour,
  Low battery and Seatbelt included, since P-0068 / P-0069 (checked in the browser on 17 Dec 2026). **Main
  application: frontend fix only.**

### Prompt
In the QA application's Alerts grid most rows (Stop, Panic, Engine status, Operation time…) have a coloured outline,
but **Low battery** and **Seatbelt** rows have none, because those alert types have no colour in the grid's colour
list (their row colour variable is empty, so the border is drawn transparent).

Every row is drawn from **one colour per alert type**, the alert's Alert Configuration colour (P-0068; Seatbelt indigo
#4338CA, P-0069), set on the row as its tone colour, and the same rules for every type:
1. **Normal row:** 1px outline around the whole row (top, bottom, the left edge of the first cell, the right edge of
   the last cell) in the alert colour at **18%** over the table surface; row fill the alert colour at **7%**; corners 8px.
2. **Hover:** fill 12%. **Selected / keyboard focus:** fill 12% and the outline in the **full** alert colour, 1.5px.
3. **No type is left without a colour:** an alert type that has no entry in the colour list (a new or unknown code)
   uses the page's default blue (the Idle blue), so its row still has the outline and tint. Alert Configuration types use their
   configured colour; Geofence entry / exit and Harsh cornering keep the page's own colours.
4. Same in light and dark theme and in Arabic.

### Acceptance checks
1. Alerts with a Low battery, a Seatbelt, a Stop and a Panic row: all four have the thin coloured outline and tint,
   each in its own colour (Low battery orange, Seatbelt indigo).
2. Click the Low battery row: full orange outline; click Seatbelt: full indigo outline.
3. An alert with an unknown type code: blue outline and tint.

### Prototype reference
- `.../screens/alerts/alerts.css` (`.td-alerts__grid td`, `td:first-child`, `td:last-child`, `tr.is-active td`: all
  from `--tone`), `.../screens/alerts/alerts.fix.css` (selected row ring); the row's `--tone` from `alertLook()` in
  `.../screens/alerts/side.tsx` (Alert Configuration colour) or the page tone (`alertStyle()` in `alerts/demo.ts`,
  default blue).

### Data / backend
None.

---

## P-0073 · Manage › Alert Configuration · No Transmission shows the Partner Portal's time limit (view-only)
- **Date / by:** 17 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Jameel", S.No 81 ("No Transmission – Time limit set in the Partner App isn't shown in Add/Edit")
- **Status in the prototype:** Done (checked in the browser on 17 Dec 2026). **Main application: frontend fix; the
  backend must return the company's threshold (and already fires on it).**

### Prompt
The No Transmission time limit is set per company in the Partner Portal (Customers › company › Operations › **No
Transmission threshold**, 15–2880 minutes, platform default 1440 = 24 hours; stored in `gps.rule_settings`,
source_table `core.company`, source_id = company id, settings `{ no_transmission_min }`). Before, Manage › Alert
Configuration › Add / Edit Alert › **No Transmission** did not show it.

**After:** under "Alert condition" a new view-only row:
1. Label **No Transmission threshold** (Arabic حد انقطاع الإرسال), help text "Set in the Partner Portal. It cannot be
   changed here." (يُضبط في بوابة الشركاء، ولا يمكن تغييره هنا.).
2. Value in the same read-only box as "Alert condition": whole hours → **"24 hours (1440 minutes)"**
   (Arabic "24 ساعة (1440 دقيقة)"); otherwise **"90 minutes"** ("90 دقيقة"). The company's value, else 1440.
3. Not an input: nothing to type, not saved with the rule, not checked by Submit. The Review step lists the same row
   and value.
4. The alert fires when a vehicle has sent nothing for that long (its status becomes No transmit), as today; the
   rule's Interval, Effective till, Notification period and modes are unchanged.

### Acceptance checks
1. Partner Portal: set the company's No Transmission threshold to 120 minutes. Alert Configuration › Add Alert › No
   Transmission: the row shows "2 hours (120 minutes)", view-only; Review shows it too.
2. Set it to 45 minutes: the row shows "45 minutes".
3. A company with no value: "24 hours (1440 minutes)".
4. A vehicle silent longer than the threshold raises one No Transmission alert.

### Prototype reference
- `.../screens/manage/alerts/AlertConfigModule.tsx`: `ruleOf` (DEVICE_OFFLINE fields, `text`), `FieldInput` and the
  Review rows (`f.text`); texts `form.ntHours` / `form.ntMinutes` in `manage/alerts/locales`, labels in `locales/cat.ts`.
- `.../screens/shared/noTransmit.ts`: the company's threshold (`noTransmitMinutes`, loaded in `screens/lazy.tsx`).

### Data / backend
No new table or column. The Alert Configuration screen needs the company's No Transmission threshold from the
existing company settings API.

---

## P-0074 · Alert engine · Fatigue fires at the driving limit + Seconds to ignore (rest time only resets)
- **Date / by:** 17 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Jameel", S.No 82 ("Fatigue Alert – Fires at the wrong time because rest time is used in place
  of Seconds to Ignore")
- **Status in the prototype:** Not in the prototype (it has no alert engine; Fatigue alerts are not generated).
  **Main application: backend fix only** (`FatigueEvaluator.java` and its tests).

### Prompt
A Fatigue rule has three values (Manage › Alert Configuration, see P-0075 for the labels):
**Continuous Driving Time Limit** (hours; `alert_configs.threshold`, field `alertFrequency`), **Required Rest Time**
(minutes; field `activeDuration`, in the rule's settings) and **Seconds to ignore** (`alert_configs.ignore_seconds`).

**Before:** with limit 1 h, Seconds to ignore 30 s, rest 10 min, the alert fired at **1 h 10 min**: the engine used the
rest time as the grace period, never used Seconds to ignore, and used Seconds to ignore as the rest time when no rest
time was set.

**After (alert engine rules):**
1. **Driving time** counts while the vehicle is driving (ignition on and moving, the engine's existing rule), from
   the last reset.
2. **Fire time = driving limit + Seconds to ignore.** Example: 1 h + 30 s → fires at **1 h 0 min 30 s** of continuous
   driving. Seconds to ignore = 0 → fires exactly at **1 h**. Empty Seconds to ignore counts as 0.
3. **Reset:** engine off (ignition off) for at least the **Required Rest Time** (e.g. 10 min) sets the driving time
   back to 0. A shorter stop does not reset it (the count continues after the stop). The rest time never changes the
   fire time.
4. **No fallbacks between the two:** Seconds to ignore is never used as the rest time, and the rest time is never used
   as a grace period. A rule without a rest time uses the form's default (10 min).
5. One alert per driving stretch: after it fires, it fires again only after a reset and a new stretch over the limit
   (Interval / notification rules as for every alert).
6. **Tests (`FatigueEvaluator` tests):** update to: (a) 1 h, ignore 30 s, rest 10 min → fires at 1:00:30, not before;
   (b) ignore 0 → fires at 1:00:00; (c) 9 min engine off at 0:50 → no reset, fires at 1:00:30 of driving time;
   (d) 10 min engine off at 0:50 → reset, no alert until 1:00:30 of new driving; (e) no rest time set → 10 min used,
   Seconds to ignore not used as rest.

### Acceptance checks
1. Rule 1 h / 30 s / 10 min: a vehicle driving continuously raises Fatigue at 1 h 0 min 30 s (± the device report rate).
2. Same with Seconds to ignore 0: at 1 h.
3. A 10-minute engine-off stop at 50 min: no alert at 1 h; the count restarts.

### Prototype reference
- None for the engine. The fields: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/alerts/AlertConfigModule.tsx`
  (`RULES.FATIGUE`, P-0075).

### Data / backend
Backend only: `FatigueEvaluator.java` and its tests. No database change.

---

## P-0075 · Manage › Alert Configuration · Fatigue field labels: Continuous Driving Time Limit, Required Rest Time
- **Date / by:** 17 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Jameel", S.No 83 ("Fatigue Alert – Field labels don't describe what the fields do")
- **Status in the prototype:** Done (checked in the browser on 17 Dec 2026). **Main application: frontend fix only.**

### Prompt
Manage › Alert Configuration › Add / Edit Alert › **Fatigue** (Driver behaviour & safety):
1. "Alert frequency" → **Continuous Driving Time Limit** (unit hours, default 3, required). Help text: "The alert fires
   when the vehicle is driven this long without a rest, plus Seconds to ignore." Arabic: حد وقت القيادة المتواصلة ·
   يُطلق التنبيه عند قيادة المركبة هذه المدة دون راحة، مضافًا إليها ثواني التجاهل.
2. "Condition active duration" → **Required Rest Time** (unit minutes, default 10, required). Help text: "Engine off for
   this long resets the driving time. It does not change when the alert fires." Arabic: وقت الراحة المطلوب ·
   إطفاء المحرك هذه المدة يعيد ضبط وقت القيادة، ولا يغيّر موعد إطلاق التنبيه.
3. Only the texts change: same field keys (`alertFrequency`, `activeDuration`), units, defaults, validation and saving,
   so saved rules open with their values. The Review step uses the new labels.
4. Labels follow the app's capitalization standard (field labels in sentence case on screen: "Continuous driving time
   limit", "Required rest time"), like every other field label.

### Acceptance checks
1. Add Alert › Fatigue: the two fields read Continuous driving time limit (hours) and Required rest time (minutes),
   each with its help text.
2. Edit an existing Fatigue rule: the saved values show under the new labels; Review shows the new labels.
3. Arabic: the Arabic labels and help texts.

### Prototype reference
- `.../screens/manage/alerts/AlertConfigModule.tsx`: `RULES.FATIGUE`; texts in `.../manage/alerts/locales/cat.ts`.

### Data / backend
None.

---

## P-0076 · Reports · User Activity: "Affected user" column (whose role was changed)
- **Date / by:** 17 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Abdul Razack", S.No 34 ("User Activity Report Does Not Display the Name of the User Whose Role
  Was Changed")
- **Status in the prototype:** Done (checked in the browser on 17 Dec 2026). **Main application: frontend + backend**
  (the activity record must store the affected user).

### Prompt
Reports › **User activity report**. Before: a "User roles changed" row showed the old and new roles (Fleet Supervisor →
Fleet Manager) and who did it (Performed by), but not **whose** roles were changed.

After:
1. New column **Affected user** (Arabic المستخدم المتأثر), 170px, right after **Action** (order: Company ID, Module
   name, Action, Affected user, Old value, New value, Activity date & time, Performed by, Device & IP address).
2. It shows the **name** of the user whose record the action changed, for the user actions **User roles changed**,
   **User changed**, **User scope changed** and **Password changed** (a password change of one's own shows one's
   own name). Other actions (Report run, Role changed, Device command, Profile changed…) leave it empty.
3. Example row: User roles changed · Affected user **Company A fleet manager** · Old value Fleet Supervisor · New value
   Company Admin · Performed by Company A fleet supervisor.
4. A user deleted since: show the name stored with the activity; if none, "Deleted user" (never an id).
5. The column takes part in search, column filter, sorting, Columns (show / hide), freeze, CSV export and print.

### Acceptance checks
1. Manage › User: change user B's role from Fleet Supervisor to Fleet Manager (signed in as A). User activity report,
   Today: the row shows Affected user **B**, Old value Fleet Supervisor, New value Fleet Manager, Performed by **A**.
2. Search the report for B's name: that row is found. Export CSV: the Affected user column is there.
3. A "Report run" row: Affected user empty.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/reports/definitions.tsx`: User activity report
  columns (`affectedUser`).
- `.../screens/reports/demo.ts`: `USER_ACTIONS`, `affectedUser` on demo rows; `.../reports/locales/*.ts` `col.affectedUser`.

### Data / backend
**Backend:** when a user's roles, details, scope or password change, store the affected user's id **and name** in the
activity record and return the name in the User Activity report API. No new table if the activity record has a
details / target field; otherwise a core change request for a target-user column. The prototype's rows are demo data.

---

## P-0077 · Shell header · The page's "i" note opens on hover
- **Date / by:** 17 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Abdul Razack", S.No 35 ("Change Report Info Button Interaction from Click to Hover")
- **Status in the prototype:** Done (checked in the browser on 17 Dec 2026). Shared shell (`packages/ui`): **needs the
  core owner's approval**; like every shell part it behaves the same on every page and application.
  **Main application: frontend fix only.**

### Prompt
The round **"i"** button by the page title (on Reports it shows "Fleet reports.") opened its note only on **click**.

After:
1. **Mouse over** the "i" shows the note at once; moving the mouse off the button hides it.
2. **Keyboard:** when the "i" gets focus (Tab) the note shows; leaving it (Tab / click elsewhere) hides it.
3. **Click / tap** still toggles the note, so touch screens (no hover) keep working.
4. No browser tooltip on top of the note (the button's own title tooltip is removed; its accessible name "About this
   page" stays).
5. Same place, text and look of the note as before; still covered by the open side menu (P-0052). Every page with an
   "i" behaves the same (the header is shared); on Reports it is the Info button the bug sheet means.

### Acceptance checks
1. Reports: move the mouse onto "i": "Fleet reports." appears without a click; move away: it disappears.
2. Tab to "i": the note shows; Tab on: it hides.
3. On a phone / touch screen: tap "i" shows the note, tap again hides it.

### Prototype reference
- `packages/ui/src/components/layout.tsx`: `PageHeader` (`ui-ph__info`: onMouseEnter / onMouseLeave / onFocus /
  onBlur, click kept).

### Data / backend
None.

---

## P-0078 · Alert engine · Alert e-mails are never sent ("mail login not set"): set the SMTP login on QA
- **Date / by:** 17 Dec 2026 · Jameel (dev/jameel); rewritten the same day with the bug sheet's details
- **Source:** Bug sheet "Jameel", S.No 84 ("Alert Email notifications are never sent ("mail login not set")"),
  severity **High**; evidence in the tester's report `BUG_alert_email_not_sent.md` (recipient and notification
  queries with their results)
- **Status in the prototype:** Not in the prototype (it sends no e-mails; alerts are demo data). **Main application:
  configuration / deployment fix on the QA alert engine (no code change needed); code change recommended** (below).

### Prompt
**Scope:** every company and every alert type with an E-mail recipient (seen on companies **961** and **962**).

**Steps to reproduce:**
1. Manage › Alert Configuration: set up any alert with **Notification mode = E-mail** and add an **E-mail recipient**
   (level 0 or an escalation level).
2. Trigger the alert through simulation.
3. Check the recipient's inbox and the e-mail notification records (`telemetry.alert_notifications`, channel e-mail).

**Actual:** the alert fires and the e-mail recipients are saved correctly; e-mail notification rows are created, but
**every one has status Failed** with the error **"mail login not set"**, and no e-mail is delivered.

**Root cause:** the SMTP username and password in the alert engine's settings are still the placeholder
**`REPLACE_ME`**, and the QA environment does not override them.

**Fix (no code change needed):**
1. On the **QA alert engine**, set the environment variables **`SPRING_MAIL_USERNAME`** and **`SPRING_MAIL_PASSWORD`**
   (the QA mail account; never commit them or put them in the settings file), then **restart** the alert engine.
2. Check the mail delivery setup: the **OCI approved sender** (the From address is an approved sender), **SPF / DKIM**
   records for the sending domain, and **port 587** (STARTTLS) open from the alert engine to the SMTP host.

**Recommended code change:** read the mail credentials **from environment variables** instead of the settings file
(e.g. `spring.mail.username=${SPRING_MAIL_USERNAME}`, `spring.mail.password=${SPRING_MAIL_PASSWORD}`, no
`REPLACE_ME` default), and on start-up log a clear warning (without the secret) when they are missing, so a missing
login is noticed at once instead of on every alert.

**Expected behaviour after the fix** (unchanged rules of the engine, for the tester):
- Alert and escalation e-mails reach **every configured e-mail recipient** (level 0 at once; levels 1–5 when their
  escalation conditions are met), only **within the rule's Notification period** (days and time slots, company time)
  and while the rule is on and before Effective till.
- Directory users get it at their user e-mail; external contacts at their saved address. A recipient without an
  address is logged as Failed ("No e-mail address").
- Every e-mail is logged in `telemetry.alert_notifications` with status **Sent** (or Failed with the mail server's
  exact error); the Alert mail report lists them (P-0065).

### Acceptance checks (verification)
1. After setting the two variables and restarting, trigger a new alert with an e-mail recipient: the e-mail arrives.
2. Run the tester's notification query (from `BUG_alert_email_not_sent.md`) for that alert: the new e-mail rows show
   **Sent**.
3. Any remaining Failed row shows an error that matches a cause listed in the report (sender not approved, SPF / DKIM,
   port 587 blocked), not "mail login not set".
4. Escalation: an alert that escalates sends to the level's e-mail recipients, also logged Sent.
5. Outside the Notification period: the alert is raised, no e-mail is sent.

### Prototype reference
- None for sending. What Alert Configuration saves: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/alerts/AlertConfigModule.tsx`
  (`gps.alert_configs.notify_email`, `days`, `start_time` / `end_time`, `effective_till`) and `.../manage/alerts/persist.ts`
  (recipients in `gps.notification_recipients`, source `gps.alert_configs`, `channel` 'email', `level` 0–5; slots and
  escalation in `gps.rule_settings`).

### Data / backend
No database change. QA deployment: the two mail environment variables and a restart; optional code change to read the
credentials from the environment.

---

## P-0079 · Whole application · Call sign removed; the operator's Tag ID is mandatory and shown in its place
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Developer's request, with screenshots of the Add Vehicle and Add Operator forms
- **Status in the prototype:** **Done in the prototype (23 Dec 2026), as corrected by P-0093.** Manage: Operator tag ID column
  (filter, sort, chooser, export, search), Tag ID mandatory in the operator form, its "+ Add" and operator bulk upload. Other
  screens: plate as main text and the assigned operator's Tag ID as second text on Dashboard (incl. Fuel, Temperature), Grid View
  and its popups, Map View, Nearby, Tracking, Centralized Tracking; plate-else-call-sign fallback removed in Alerts, Reports,
  Support Centre, Alert Configuration and Geo Association ("—" instead); Partner Portal lists and details card show "Operator tag
  ID". Not checked in the browser: Arabic views and the Fuel / Temperature tabs.

### Prompt
Today the vehicle has a mandatory **Call sign**, and the app shows it beside or instead of the plate number on many
screens. Remove the call sign from the whole application. Make the operator's **Tag ID** mandatory, and show the **Tag ID
of the operator assigned to the vehicle** wherever the call sign was shown.

**1. Find every place first.** The call sign is saved as the **vehicle's name** (`core.tracked_asset.name`), so most
screens show it as "name" and a search for "call sign" finds only a few of them. Search for both: the words "call sign" /
"callSign" / "رمز النداء", **and** every place that displays, searches, sorts or exports the vehicle's `name`. List
the places found, then change them all. The lists in steps 4 to 6 are the minimum.

**2. The rule for every place**
- **The plate number is always the vehicle's main text.** Where the call sign was the main (bold) text, show the plate
  there. Where the plate already stood beside it, do not show the plate twice.
- **The Tag ID takes the second place** (the lighter text, the small line or the column where the call sign or the plate was).
- The Tag ID is the one of the operator **currently assigned** to the vehicle (Add Vehicle › Assignment › Operator).
- **No operator assigned, or an old operator without a Tag ID:** in a table column, a labelled field or a second line
  show "—"; in a one-line text ("plate · Tag ID") show only the plate, with no separator left over. Never fall back to
  the call sign.
- Where the screen **already shows** the operator's Tag ID (for example an "Operator ID" field in the same card), only
  remove the call sign; do not show the Tag ID twice.
- One operator can be assigned to several vehicles, so the same Tag ID can appear on several rows. Keep using the
  vehicle's ID for selection, links, filters and data; never look a vehicle up by Tag ID.
- A vehicle without a plate (old data) shows "—" as its main text.

**3. Forms and bulk upload**
- **Add / Edit Vehicle › General Information:** remove the "Call sign *" field and its "required" check. The fields
  after it move up, with no empty space: Category, Plate number, Type, Vehicle operation code, and so on. Plate number
  stays mandatory and unique.
- **Add / Edit Operator › Operator Details:** "Tag ID" becomes **mandatory**: label "Tag ID *" (red star), same place,
  same example "e.g. OPR-1042".
  - Empty, or only spaces: the form does not save and shows "Tag ID is required" on the field.
  - Already used by another operator of the same company (ignoring capitals and spaces at the ends): keep today's error
    "This Tag Id is already used by another operator."
  - The same rules apply when the operator is added from inside the vehicle form (Assignment › Operator › "+ Add"), and
    in the backend.
  - Old operators without a Tag ID still open and are listed with "—"; a Tag ID must be entered the next time they
    are edited.
- **Vehicle bulk upload:** remove the "Call sign" column from the template, the checks and the preview. A file made
  with the old template still uploads; its "Call sign" column is ignored.
- **Operator bulk upload:** "Tag ID" becomes a required column; a row without it, or with a Tag ID repeated in the file
  or already in use, is reported as an error on that row.

**4. Manage**

| Place | Now | After |
|---|---|---|
| Vehicle list | "Call sign" column after Plate number | Column removed; "Operator tag ID" column in the same place |
| Vehicle list: column filter, sorting, column chooser, export | Call sign | Operator tag ID |
| Vehicle list: search | "Search plate, call sign, operator, IMEI..." | "Search plate, tag ID, operator, IMEI..."; finds the Tag ID, not the call sign |
| Operator list | "Tag ID" column | Unchanged |

**5. Monitoring screens**

| Screen | Place | Now | After |
|---|---|---|---|
| Dashboard | **Vehicle Activity Overview**, each row | Call sign bold, plate under it | Plate bold, Tag ID under it |
| Dashboard | Vehicle Activity Overview, vehicle dropdown | "call sign · plate" | "plate · Tag ID" |
| Dashboard | Tracking map: filter and search | Finds call sign and plate | Finds plate and Tag ID |
| Dashboard › Fuel | "Vehicle name" column in the mileage / performance table and the odometer table, and in their exports | Call sign | Header "Operator tag ID", value Tag ID |
| Dashboard › Fuel | Vehicle details: title "plate · call sign" and the "Vehicle name" field | Call sign | Title "plate · Tag ID"; field "Operator tag ID" |
| Dashboard › Fuel | Other texts with plate and name; live fuel list ("call sign · fuel type"); live fuel tile tooltip | Call sign | Tag ID |
| Dashboard › Temperature | Real-time tile, line under the plate ("call sign · updated …") | Call sign | Tag ID |
| Grid View | Card title and list row | "plate · call sign" | "plate · Tag ID" |
| Grid View | Popups: Immobilizer text "call sign (plate)"; Report's vehicle dropdown "call sign · plate" | Call sign | "plate (Tag ID)"; "plate · Tag ID" |
| Map View | Vehicle list, selected-vehicle card | "plate · call sign" | "plate · Tag ID" |
| Map View | Marker tooltip title | Call sign | Plate |
| Map View | Nearby vehicles: title, map tooltips, selected vehicle, list | Call sign as title or second line | Plate as title, Tag ID as second line |
| Tracking | Vehicle list | "plate · call sign" | "plate · Tag ID" |
| Tracking | Page header above the map | Call sign bold, plate under it | Plate bold, Tag ID under it |
| Tracking | Live and playback marker tooltips | Call sign | Plate |
| Tracking | History: vehicle bar with the arrows, its tooltip, and "no trips" / "no position" messages | Call sign (with the plate) | Plate, with the Tag ID as second text in the bar; messages name the plate |
| Centralized Tracking | Live Monitor and history headers | Call sign bold, plate under it | Plate bold, Tag ID under it |
| Centralized Tracking | Map tooltips, tile tooltips, "no live position" / "no trips" messages, share texts | Call sign | Plate (a "plate · call sign" tooltip becomes "plate · Tag ID") |

Also on these screens:
- **Search boxes** that find the vehicle by its call sign (Grid View, Map View, Tracking, Centralized Tracking and the
  vehicle filter panels) find it by **plate and Tag ID** instead, as well as everything else they find today. The text
  "Search plate, name, operator…" becomes "Search plate, tag ID, operator…".
- **Sorting:** lists sorted by call sign are sorted by plate number, in natural order (2 before 10).
- **Screen-reader labels and tooltips** that contain the call sign follow the same rule.
- **Vehicle picture / type:** if it is guessed from the vehicle's name when no category is set, use category, make and
  model only, so changing the name never changes the picture.

**6. Reports, alerts and the Partner Portal**
- Reports, Alerts, Alert Configuration, Geo Association and Support Centre show the plate and use the call sign only when
  there is no plate: remove that fallback. Check exported files, scheduled reports and alert messages (e-mail, SMS,
  push) too. Report columns that already show "Tag ID" stay as they are.
- **Partner Portal:** remove "Call Sign" from the vehicle form; in the fleet list and the company's vehicle list replace
  the "Call sign" column with "Operator tag ID"; on the Vehicle details card replace the "Call sign" field with "Operator
  tag ID", and take "call sign" out of its empty text ("No vehicle details yet (make, fuel, tracking). …"). In the
  operator form "Tag ID" is mandatory, as in step 3.

**7. Texts**

| English | Arabic |
|---|---|
| Tag ID (unchanged) | معرّف البطاقة |
| Operator tag ID | معرّف بطاقة المشغل |
| Tag ID is required | معرّف البطاقة مطلوب |
| Search plate, tag ID, operator, IMEI... | ابحث باللوحة أو معرّف البطاقة أو المشغل أو IMEI... |
| Search plate, tag ID, operator… | ابحث باللوحة أو معرّف البطاقة أو المشغل… |

Remove the call sign texts from both languages. In Arabic (right-to-left), plates and Tag IDs keep their own
left-to-right order.

**Not part of this change:** layout, colours, fonts and column widths stay as they are; only the text in each place
changes.

### Acceptance checks
1. Add Vehicle: no Call sign field and no gap; a vehicle saves without it.
2. Add Operator without a Tag ID: not saved, "Tag ID is required" on the field. With another operator's Tag ID: the
   "already used" error. With a new one: saved. Repeat with "+ Add" inside the vehicle form.
3. Assign operator OPR-1042 to a vehicle. Manage › Vehicle shows OPR-1042 under "Operator tag ID", and searching OPR-1042
   finds the vehicle. There is no Call sign column, also in the export and the column chooser.
4. Dashboard › Vehicle Activity Overview: the row shows the plate in bold with OPR-1042 under it, and the dropdown shows
   "plate · OPR-1042".
5. Open every place in steps 4 to 6 for this vehicle: the plate and OPR-1042 are shown, the old call sign nowhere.
6. Change the vehicle's operator: every place shows the new operator's Tag ID after the screen is reopened.
7. Remove the operator: "—" in columns and second lines, only the plate in one-line texts (no "·" left over).
8. Assign one operator to two vehicles: both show the same Tag ID, and selecting one opens the right vehicle.
9. Bulk upload: the vehicle template has no Call sign column and an old file still uploads; an operator row without a Tag
   ID is rejected with its row error.
10. Partner Portal: no Call sign in the vehicle form, lists or details card.
11. Repeat checks 3, 4 and 7 in Arabic.
12. Search the code and both language files for "call sign", "callSign" and "رمز النداء": nothing a user can see is left.

### Prototype reference
These show **today's** behaviour (the change was not made here). Under
`products/tracking/fleet-transport/gps-vehicle-tracking/screens/`:
- `manage/modules/defs.tsx`, `manage/modules/source.ts`: vehicle and operator forms, columns, checks, saving
- `manage/bulk/BulkUpload.tsx`, `manage/locales/`: bulk upload; texts
- `dash/Screen.tsx`, `dash/widgets.tsx`, `dash/tracking.tsx`, `dash/fuel/view.tsx`, `dash/temp/cards/RealTimeRow.tsx`
- `grid/VehicleCard.tsx`, `grid/VehicleList.tsx`, `grid/Screen.tsx`, `grid/popups/Immob.tsx`, `grid/popups/Report.tsx`
- `map/Screen.tsx`, `map/PickedCard.tsx`, `map/Nearby.tsx`, `map/FilterPanel.tsx`
- `tracking/ported/tracking-page.tsx`, `history.tsx`, `live.tsx`, `vehicle-filter.tsx`
- `central/overview.tsx`, `central/tiles.tsx`, `central/Screen.tsx`

Partner Portal: `apps/partner-portal/src/pages/mvts/` (`FleetScreen.tsx`, `Panel.tsx`, `data/catalogue.json`) and
`apps/partner-portal/src/pages/vehicle/VehicleSummary.tsx`.

### Data / backend
- **Tag ID:** `core.operators.tag_id`, reached from the vehicle through `vehicle_details.operator_id`. Every API that
  returned the vehicle's name for display must also return the assigned operator's Tag ID.
- **Operator API:** reject a missing or blank Tag ID, and one already used in the same company.
- **Existing operators without a Tag ID:** do not invent values. Give the list to the companies to fill in. Make the
  column NOT NULL, with a unique index per company, only after all are filled and duplicates are resolved.
- **Vehicle name:** `core.tracked_asset.name` is mandatory in the database and other asset types use it, so **keep the
  column**. For vehicles, save the plate number in it automatically on add, edit and bulk upload, and stop requiring a
  call sign in the vehicle API.
- **Existing call signs:** do not delete or overwrite them in bulk as part of this change; they are simply no longer
  shown. (Editing a vehicle replaces its old value with the plate.)

---

> **P-0080 to P-0089** cover bug sheet "UMAR 09-12-26", S.No 34 to 42 (the sheet has two rows numbered 41). They are
> **prompts only**: nothing was changed in the prototype. The bugs were seen in the QA application, whose code was not
> available here, so each entry says which cause was **found in the prototype's code** (the QA application may have
> copied it) and which is only a **likely cause** to check first. Reproduce the bug and confirm the cause before fixing.
>
> Suggested order: P-0085 (wrong time), P-0081 and P-0086 (history unusable), P-0084, P-0080, then the rest.

## P-0080 · Tracking › Live Tracking · The map centres on the tracked vehicle and follows it
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 34 ("Map does not auto-focus while tracking a single vehicle")
- **Status in the prototype:** **Done in the prototype (23 Dec 2026).** Tracking › Live (`TrackMap` with `follow`), Grid View's
  Live Tracking popup and Centralized Tracking's Live Monitor / expanded map centre on the vehicle at zoom 15, pan on every
  position, stop following on drag, resume on Recenter. Mini maps and the multi-vehicle "1 Map" do not follow (by design).

### Prompt
**Before:** with one vehicle tracked live, the map does not go to the vehicle and does not move with it.

**After** (the same rule as the Dashboard map, P-0002):
1. When a vehicle is selected, the map centres on its latest position at **zoom 15**. Selecting another vehicle centres
   on that one. If the position arrives after the map has opened, centre as soon as it arrives.
2. On **every new position** the map pans (animated) so the vehicle stays in the centre. The user's zoom is kept.
3. **Dragging** the map stops the following. Zooming (wheel, + / −) does not.
4. The **Recenter** button centres on the vehicle and starts following again; so does selecting a vehicle.
5. A vehicle without a position keeps today's "no live position" message. When its first position arrives, rule 1 applies.
6. Use the same rule on every live map that shows **one** vehicle: the Tracking page, Grid View's Live Tracking popup, and
   Centralized Tracking's single-vehicle map and expanded view. A map with several vehicles does not follow any of them.

**Likely causes to check:** the map is positioned only when it is created, before the first position arrives; or new
positions update the marker but nothing moves the map.

### Acceptance checks
1. Tracking › Live Tracking: select a running vehicle. The map centres on it at street level.
2. Wait for several updates: the vehicle stays in the centre.
3. Zoom out: it still follows, at the new zoom. Drag the map: it stops following. Recenter: it follows again.
4. Select another vehicle: the map goes to that one.

### Prototype reference
- `.../screens/dash/tracking.tsx`: `MarkerMap` (the wanted behaviour, P-0002).
- `.../screens/tracking/ported/live.tsx`, `map.tsx` (`follow`): pans only near the edge (the old behaviour).

### Data / backend
None, if the page already receives live positions.

---

## P-0081 · Tracking › Track History · Playback no longer crashes the screen
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 35 ("Screen crashes when playing history from the Track History menu")
- **Status in the prototype:** **Fixed in the prototype (23 Dec 2026).** Cause found: the first animation frame's timestamp can be
  earlier than the Play time, giving a negative step; `timeOf` (`shared/playback.ts`) then read `times[-1]` and the clock became
  NaN ("RangeError: Invalid time value" in `formatClock`). Grid View's popup steps with `setInterval`, so only the menu crashed,
  depending on timing. Fix: no negative step, time clamped to the window, `timeOf` clamps (unit test `shared/playback.test.ts`);
  invalid points skipped and sorted (`cleanPoints`); `HistoryBoundary` shows an error with Retry in the history area only. Not
  done: one shared history loader for both screens (larger refactor).

### Prompt
**Before:** playback works from Grid View's Track History popup, but pressing Play in the **Track History** menu crashes
the screen.

**Step 1: find the cause.** Reproduce it with the browser console open and note the error text, the component, the vehicle
and the date. Then compare what the two screens pass to the player for the **same vehicle and day**. Check these first:
- **Missing vehicle data:** Grid View passes the complete vehicle (plate, picture, operator, speed limit); the menu may
  pass only an ID, or nothing until the list has loaded.
- **Missing or unordered points:** an empty list, one point, points with no latitude / longitude / time, or the playback
  position running past the last point.
- **Changing the vehicle or day while playing:** the old timer keeps running on the new or removed route.
- **The map:** the marker or route is used before the map is ready or after it was removed.
- **Very long routes:** the whole page is redrawn at every playback step until the browser stops responding.

**Step 2: fix the cause.** Both screens must use the **same** history loading and playback code, so they cannot differ
again. Do not only hide the error.

**Step 3: expected behaviour.**
1. Play, Pause, Back to start, the slider and every speed work the same as in Grid View's popup (P-0015).
2. Play is disabled until the history is loaded.
3. No history for the day: the normal "no trips" message, not a crash. One point only: the vehicle is shown and Play is
   disabled.
4. Points without a valid position or time are skipped; the rest are played in time order.
5. Changing the vehicle, day or filter, or leaving the page, stops the playback.
6. If something unexpected still fails, only the history area shows an error with "Retry"; the rest of the application
   keeps working.

### Acceptance checks
1. Play the same vehicle and day from Grid View and from the Track History menu: both play to the end, with the same route
   and figures.
2. Open the Track History menu directly (page refresh, without visiting Grid View first) and play: no crash.
3. While playing at the highest speed, move the slider, change the day, change the vehicle, leave the page: no crash and
   no console error.
4. Test a day with no trips, a day with very few points, a full day of driving, and a vehicle with no operator.

### Prototype reference
- `.../screens/tracking/ported/history.tsx` (`TrackHistory`) and `.../screens/grid/popups/Live.tsx` (history mode).

### Data / backend
Both screens must use the same history request. If the cause is a wrong answer from the server (for example missing
fields), correct it there as well.

---

## P-0082 · Grid View popups · Vehicle Details › Alerts: each alert type in its own colour for every login
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 36 ("Vehicle Details > Alerts shows all alerts in the same color for some
  logins")
- **Status in the prototype:** **Done in the prototype (23 Dec 2026).** Vehicle Details › Alerts colours come only from the alert
  code through the shared `alertColors` list; Geofence exit keeps the Alerts page colour; unknown codes use the fallback with a
  console warning.

### Prompt
**Before:** in Grid View › Vehicle Details › **Alerts**, some logins see every alert in the same colour.

**After:**
1. The colour depends **only on the alert type**. It is never taken from the user, the role, the company or the company's
   alert rules.
2. Use the **shared alert colour list of P-0068** (the colours of Manage › Alert Configuration), with the Seatbelt colour
   of P-0069. Do not create another list for this card. Examples: Low Battery and Overspeed #F8500E → #FE8E62, Idle
   #0363FF → #74AAFF, Powercut #D50101 → #F90507, Seatbelt #4338CA → #818CF8.
3. Types that Alert Configuration does not set up (Geofence entry / exit, Harsh cornering) keep the colour they have on
   the Alerts page.
4. Match the type by its **code**, not by its displayed name, so Arabic and renamed alerts keep their colours. Match the
   different codes as listed in P-0068, point 4.
5. A type missing from the list uses the Alerts page's normal fallback colour and writes a console warning with its code,
   so it is noticed.
6. Some types share a colour on purpose (Low Battery and Overspeed); their icon and name tell them apart.

**Likely causes to check:** the colours come from the company's alert configuration or from a request the login has no
permission for, so every type gets the fallback; or the alert codes arrive in another form for those companies.
**Compare the alert data of a working and a failing login.**

### Acceptance checks
1. Open Vehicle Details for a vehicle with several alert types, with a login that showed the bug: the colours differ by type.
2. Each colour is the same as on the Alerts page and in Alert Configuration.
3. Compare an administrator, a limited user and a user of another company: the same type has the same colour.
4. Repeat in Arabic and in the dark theme.

### Prototype reference
- `.../screens/manage/alerts/colors.ts` (`alertColors`): the shared list.
- `.../screens/grid/popups/Details.tsx` (`ATYPES`, `TopRow`): the card, with its own colours today.

### Data / backend
None for the colours. The alert request must return the alert type's code for every login.

---

## P-0083 · Grid View popups · Vehicle Details › Sensors lists every configured sensor
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 37 ("Configured sensors not shown in Vehicle Details > Sensor list")
- **Status in the prototype:** **Done in the prototype (23 Dec 2026).** The Sensors card is built from the vehicle's configuration
  (`useVehicleIo`, digital outputs left out) plus the Fuel Monitoring sensor once; values from the demo live record or "No data";
  "N installed"; loading and error states. Limits: no demo vehicle has `gps.vehicle_io` rows yet, so configured sensors were
  checked in the code only; the input's Reverse setting is not applied to demo values.

### Prompt
**Before:** Grid View › Vehicle Details › **Sensors** does not show the sensors set up for the vehicle.

**After:** the list is built from the vehicle's **configuration** (Manage › Vehicle › Tracking), and the live reading is then
added to each sensor. A sensor is listed even if it has never sent a value.
1. **List every sensor input set up for the vehicle:**
   - Digital inputs: Engine, Panic Button, Door Sensor, Seatbelt, A/C
   - Analog inputs: Fuel Level Sensor, Load / Weight Sensor
   - 1-Wire, Bluetooth, RS232 and RS485 sensors, e.g. temperature, humidity, fuel level
   - The sensor of Fuel Monitoring, when set up (only for companies with Fuel Monitoring). If the same sensor is also an
     input, show it once.

   Digital **outputs** are not sensors and are not listed.
2. **Each entry shows** its icon, source and name (e.g. "Bluetooth · Temperature"), its value with the unit, and
   "Range <min> – <max>" when a minimum and maximum are configured. Two sensors of the same type are two entries, told
   apart by their port number.
3. **Value:**
   - reading received → the value (digital: On / Off, Open / Closed, Fastened / Unfastened; respect the input's "Reverse"
     setting);
   - set up, nothing received → "No data" (Arabic "لا توجد بيانات").
4. The small text under the title is the number of listed sensors, "5 installed" (Arabic "المثبتة: 5").
5. Only when **nothing** is set up: "None installed" and "No sensors are installed on this vehicle." If the configuration
   could not be loaded, show an error, not this text.
6. The list scrolls inside its card when long. Adding or removing a sensor in Manage shows the next time the popup opens.
7. It must agree with the AC / Seat belt / Door icons (P-0007) and with Device & Health (P-0010).

**Likely causes to check:** the list is built from the readings received instead of the configuration; or the request reads
only one kind of input; or the sensor names in the configuration and in the readings do not match.

### Acceptance checks
1. In Manage, set up one digital, one analog and one Bluetooth sensor on a vehicle. Its Sensors card lists all three and
   says "3 installed".
2. A configured sensor that never sent data shows "No data".
3. Remove one sensor in Manage and reopen the popup: "2 installed".
4. A vehicle with two temperature sensors shows both, each with its own value.
5. A vehicle with no sensor shows "No sensors are installed on this vehicle."

### Prototype reference
- `.../screens/grid/popups/Details.tsx` (`Sensors`): the card's look.
- `.../screens/manage/modules/source.ts` (`saveVehicle`): what Manage saves.

### Data / backend
Configuration: `gps.vehicle_io` (`kind`, `port_no`, `signal`, `analog_type`, `reverse`, `min_value`, `max_value`). The fuel
sensor is in the vehicle's attributes (`fuelMonitoring`). Use the QA application's own equivalents, joined to the latest
reading of each port so that inputs **without** a reading are kept.

---

## P-0084 · Centralized Tracking · The expanded single vehicle keeps updating live
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 38 ("Live tracking does not update when a single vehicle is selected and
  expanded")
- **Status in the prototype:** **Done in the prototype (23 Dec 2026).** The expanded view keeps only the vehicle's ID and reads it
  from the live rows on every update; pin, trail, speed, status colour, time and today's figures update without reloading (zoom
  kept).

### Prompt
**Before:** select one vehicle in Centralized Tracking and expand it: its location and status stay as they were when it
was opened.

**After:**
1. While the expanded view is open, every live update of that vehicle changes, without closing it: the pin's position and
   direction, the status and its colour, speed, last update time, address, ignition, odometer, and today's distance and
   running time.
2. It shows the same values at the same time as the vehicle's small map behind it.
3. **Fix:** keep only the **ID** of the opened vehicle and read the vehicle from the live data on every update. Do not keep a
   copy of the vehicle in the popup.
4. An update must not reload the popup: the zoom, map layer, opened cards and the user's place stay as they are. The map
   follows the vehicle as in P-0080.
5. When the connection drops and returns, updates continue by themselves. Closing the view must not stop the updates of the
   other maps.
6. A vehicle that stops transmitting changes to No Transmit after the company's limit, also while the view is open.

**Also check:** whether the live connection is subscribed only to the vehicles of the grid and not to the expanded one, or
is closed when the view opens.

### Acceptance checks
1. Select one running vehicle, expand it and wait for three updates: position, speed and last update change each time.
2. Stop the vehicle (or the simulation): the status changes in the open view.
3. Zoom the map before an update: the zoom stays.
4. Disconnect the network for a minute and reconnect: updates continue.
5. Repeat with six vehicles on the page and expand one; close it: all six still update.

### Prototype reference
- `.../screens/central/gridPopup.tsx` (`CentralPopups`: the `vehicles` copy depends only on `open.id`, `open.kind` and
  `rows.length`).

### Data / backend
None, if the small maps already receive live updates: use the same source.

---

## P-0085 · Centralized Tracking · Live Track shows the correct local time (was 3 hours behind)
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 39 ("Live Track timestamp is 3 hours behind Saudi local time")
- **Status in the prototype:** **Already correct in the prototype**, nothing changed: all pages use the one clock in
  `shared/time.ts`. The 3-hour error is a backend / data-format fix in the QA application.

### Prompt
**Before:** Live Track's times are 3 hours behind Saudi time. Saudi Arabia is UTC+3 all year, so the **UTC time is most
likely shown without being converted**.

**After:**
1. The server sends every time in UTC **with its zone**, e.g. `2026-12-18T09:15:00Z`. A time sent without the "Z" is read by
   the browser as local time, which gives exactly this 3-hour error.
2. The screen converts it **once**, with the one shared time function that all pages use. For a user in Saudi Arabia the
   result is Saudi time (Asia/Riyadh).
3. **Do not add 3 hours by hand**, in the screen, the server or the database: it would be wrong for other countries, and
   wrong twice when one of them is corrected later.
4. Correct every time in Centralized Tracking: the last update on each map, the expanded view, "since" texts, tooltips,
   share texts, and the history and playback times.
5. Check what depends on the time too: "x min ago", the No Transmit status, and "today" (today's distance and running time
   start at local midnight, 00:00 Saudi time, not at 03:00).
6. The same vehicle shows the same last update time in Centralized Tracking, Grid View, Map View, Tracking, the Dashboard and
   Alerts.

**First check** one position in the database, in the server's answer and on the screen, to find where the 3 hours are lost.
If the stored time is already wrong, correct it where the device data is received, and tell the team before changing
old records.

### Acceptance checks
1. A vehicle that transmitted just now shows the current Saudi time (± 1 minute) and "just now".
2. Its last update is the same on all the pages of point 6.
3. A vehicle that moved between 00:00 and 03:00 Saudi time: the trip belongs to the correct day.
4. The pages that were already right have not moved by 3 hours.

### Prototype reference
- `.../screens/shared/time.ts`: the one clock for all pages (the time zone of the user's computer).
- `.../screens/central/analysis.ts` (`clock12`, `clock12s`).

### Data / backend
Likely a backend or data-format correction: send times with their zone. Check that the live connection and the normal
requests use the same format.

---

## P-0086 · Centralized Tracking · Track History opens and loads the selected vehicle
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 40 ("Track History not working from Centralized Tracking")
- **Status in the prototype:** **Already correct in the prototype** (checked by reading the code, 23 Dec 2026): the History tab
  keeps the picked vehicles, and pin / expand opens Track History for that vehicle and that map's day. Reproduce and fix in the QA
  application.

### Prompt
**Before:** opening Track History from Centralized Tracking does not work.

**First** reproduce it and note which way of opening fails: the **History** tab, or a vehicle's pin / expand button on a
history map. Check the request that is sent: the vehicle ID, the dates, the time zone, and the answer.

**After:**
1. **History tab:** the vehicles picked in Live stay picked, and each shows its route for the selected day (today by default).
   With no vehicle picked: "Pick vehicles to replay their history" and the button that opens the History Filter.
2. **History Filter › Submit** loads the chosen vehicles (up to 6) and days (up to 7).
3. **Pin or expand on a history map** opens the large Track History view for **that vehicle and that map's day**, with the
   same route, distance and running time, and Play works. Closing it returns to the same map, with the selection and filters
   unchanged.
4. Loading shows the loading state. A day without trips shows "did not move on <date>" for that vehicle only. An error shows
   its message and "Retry" for that vehicle only; the other maps keep working.
5. The day runs from 00:00 to 23:59 **local** time (P-0085).
6. Use the same history loading as the Track History menu and Grid View (P-0081), so the figures are equal everywhere. If this
   bug has the same cause as P-0081, one correction may fix both; test both.

**Likely causes to check:** the wrong ID is sent (device or plate instead of the vehicle); the date is missing or in another
format; the opened view receives the live vehicle without a day.

### Acceptance checks
1. Pick two vehicles in Live and open the History tab: both routes of today are loaded.
2. Expand one: its history opens on the same day and plays to the end. Close it: the page is as before.
3. Pick another day: the maps and the expanded view show that day.
4. Compare distance and running time with Grid View's Track History for the same vehicle and day: equal.
5. Include a vehicle with no trips that day: only its map shows the message.

### Prototype reference
- `.../screens/central/Screen.tsx` (`openPopup`, `windowOf`), `.../screens/central/gridPopup.tsx`,
  `.../screens/central/tiles.tsx`.

### Data / backend
The history request: vehicle ID, start and end with their time zone. No new table.

---

## P-0087 · Centralized Tracking › History · Share gives a link that opens the same history
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 41 (first of two rows with this number: "Share option not working properly in
  Centralized History")
- **Status in the prototype:** **Done in the prototype (23 Dec 2026).** Share links hold the tab, vehicle and the map's fixed
  dates, times, stop limit and statuses; opening one shows that vehicle (unknown vehicle: "You do not have access to this
  vehicle." toast; bad values: normal page); Copied only after a successful copy (P-0012 `copyText`, failure text). Not possible
  in the prototype: the public address, sign-in-then-return and the server access check.

### Prompt
**Before:** the link shared from a history map does not open that history.

**After:**
1. **The link describes the shared map:** the History tab, the vehicle's ID, the From and To dates, the selected day, the From
   and To times if set, the stop limit and the status choices. If that map has its own History Filter, use its values.
   Example: `…/centralized-tracking?tab=history&vehicle=<id>&from=2026-12-17&to=2026-12-18&day=2026-12-18`
2. Write **fixed dates**, never "today" or "yesterday", so the link shows the same day when it is opened later.
3. **Opening the link** shows Centralized Tracking › History with that one vehicle, its dates and filters, and loads the
   route. It must not be replaced by the page's normal first selection of six vehicles.
4. **Not signed in:** the sign-in page opens first, then the shared history. **No access to the vehicle:** "You do not have
   access to this vehicle." (Arabic "ليس لديك صلاحية الوصول إلى هذه المركبة."), and no vehicle data is shown. The server
   must check the access; the link itself gives none.
5. Wrong or missing values in the link open the normal page, without a crash.
6. **Copy link**, **WhatsApp**, **Email**, **SMS** and **Telegram** all send this same link, with the text
   "EIT Track · <plate> · History playback". Special characters and Arabic plates must arrive correctly.
7. **Copied** is shown only after the copy succeeded. Use the copy method, the fallback and the failure text of P-0012.
8. The link uses the application's public address, never `localhost` or an internal server name.
9. The **Live** Share button has the same fault: make its link open the Live tab with that vehicle.

### Acceptance checks
1. History: choose a vehicle and yesterday, Share › Copy link, open it in a new tab: same vehicle, day, route and distance.
2. Open the same link the next day: still the same date.
3. Open it signed out: sign in, then the shared history opens.
4. Open it as a user of another company: the no-access message.
5. Send it with WhatsApp and Email: the received link works.
6. Share from a map that has its own History Filter: the link uses that map's dates.

### Prototype reference
- `.../screens/central/parts.tsx` (`Share`: `window.location.href`), `.../screens/central/Screen.tsx` (`View`, `START`, and
  the first selection of six vehicles).

### Data / backend
No new table. The history and live requests must check that the signed-in user may see the vehicle. A public link that works
without signing in is **not** part of this change.

---

## P-0088 · Centralized Tracking · Total Odometer is shown without an assigned operator
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 41 (second of two rows with this number: "Total Odometer not shown for vehicles
  without an assigned operator")
- **Status in the prototype:** **Already correct in the prototype**, plus one fix (23 Dec 2026): the expanded view showed "—" for
  a reading of 0 and now shows "0 km".

### Prompt
**Before:** in the vehicle details strip at the bottom of a map, Total Odometer is missing when the vehicle has no operator.

**After:**
1. **Total Odometer** depends only on the vehicle. It is shown for every vehicle that has a reading, with or without an
   operator, in Live and History and in the expanded view.
2. With no operator, the operator part shows "Not assigned" and the ID "—"; the rest of the strip stays the same.
3. Format: whole kilometres with " km". It is the same field and value as Grid View and Map View (P-0006).
4. Show "—" only when the vehicle really has no reading. A reading of 0 shows "0 km".
5. Removing or changing the operator never changes the odometer.

**Likely causes to check:** the database query **joins the operator so that vehicles without one lose their data** (use a left
join); or the screen draws the whole strip only when an operator exists.

### Acceptance checks
1. A vehicle without an operator shows its Total Odometer, equal to the one in Grid View.
2. Assign an operator and reopen: same odometer. Remove the operator: same odometer.
3. Check Live, History and the expanded view.
4. A vehicle without any reading shows "—".

### Prototype reference
- `.../screens/central/tileDetails.tsx` (the strip), `.../screens/central/tiles.tsx` (`odometerKm`).

### Data / backend
Return the odometer for every vehicle, whatever its operator. Check the other fields of the same query for vehicles without
an operator.

---

## P-0089 · Centralized Tracking · The Plate No list is complete after Clear
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 42 ("Plate No list not shown after using the Clear option")
- **Status in the prototype:** **Already correct in the prototype**, nothing changed: Clear empties the selection and filters, and
  both filters are rebuilt from the full vehicle list.

### Prompt
**Before:** after **Clear**, the Plate No list is empty.

**After:**
1. **Clear** (after its confirmation) removes the picked vehicles, the status choice, all filter fields (Fleet manager,
   Supervisor, Operator, Vehicle type), the list's search text and the history dates. It does **not** remove the list of
   available vehicles.
2. Opening the filter after Clear shows **every plate number the user may see**, all unticked, in their groups, without a page
   refresh. This applies to the Live **Vehicle Filters** and the **History Filter**.
3. The maps show the empty "Add vehicle" places. Clicking one opens the filter with the full list.
4. **Reset** inside the filter follows the same rule: everything is unticked and the full list stays.
5. Keep the **available vehicles** and the **picked vehicles** as two separate things. "Nothing picked" never means "no
   vehicles", and an empty filter means "no restriction".
6. If the list must be loaded again, show the loading state; if that fails, an error with "Retry", never an empty list.

**Likely causes to check:** Clear also empties the loaded vehicle list; or it sends an empty filter that the server answers
with no vehicles; or the old search text or filter field is still applied although it looks empty.

### Acceptance checks
1. Note the number of plates in the list. Pick three, choose Clear and confirm, open the filter: the same number, none ticked.
2. Pick a vehicle and submit: it is shown.
3. Filter by an operator and search for a plate, then Clear: the full list, with empty fields and search.
4. Repeat in the History Filter, and with Reset.
5. Clear twice in a row, then switch between Live and History: the list is still complete.
6. A user limited to one vehicle group sees only that group's plates, before and after Clear.

### Prototype reference
- `.../screens/central/Screen.tsx` (`clearAll`), `.../screens/central/filters.tsx` (`VehicleFilter`, `HistoryFilter`).

### Data / backend
None, unless the server returns no vehicles for an empty filter: an empty filter must return all the vehicles the user may see.

---

> **P-0090 to P-0092** cover bug sheet "Abdul Razack", S.No 36 to 38. They are **prompts only**: nothing was changed in the
> prototype. S.No 34 and 35 of the same sheet are already written and done: **P-0076** (Affected user column) and **P-0077**
> (the "i" note opens on hover).

## P-0090 · Grid View popups · Vehicle Report CSV: First start shows the same time as the screen
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Abdul Razack", S.No 36 ("Incorrect First Start Time Format in Vehicle Report CSV Export")
- **Status in the prototype:** **Done in the prototype (23 Dec 2026).** The CSV starts with the UTF-8 byte order mark and each
  cell is the text shown on screen ("—" for empty). Times use the Reports page's format, with seconds ("07:00:00 AM"); the developer chose to keep the seconds (23 Dec 2026), so rule 1 "no seconds" no longer applies.

### Prompt
Grid View › vehicle card › **Vehicle Report** › Activity summary › **Download CSV**.

**Before:** the **First start** column has a wrong time format when the file is opened in Excel.

**After:**
1. **First start** is exported as the **same text as on the screen**: 12-hour time, two digits, "AM" / "PM", no seconds and no
   date, e.g. "05:14 AM". Never a raw value such as `2026-12-18T02:14:00Z`, `314` (minutes) or `0.218` (Excel's number).
2. It is **local** time, as on the screen, not UTC (see P-0085).
3. A day without trips: "—" as on the screen, not empty, "00:00", "Invalid date" or "â€”".
4. Save the file as **UTF-8 with the byte order mark** (`\uFEFF` as the first character), as the Manage and Reports exports
   do. This corrects "—" and the Arabic text in Excel.
5. Build the screen and the file from **one** formatted value, so they cannot differ.
6. The same rule applies to the other columns (Day, Running, Idle, Stopped) and to the time columns of the **other report
   types** in this popup (Start, End, Stopped at, Resumed at, Time, Idle from…).
7. Excel may remove the leading zero by itself ("5:14 AM"); that is accepted. Do not add formulas such as `="05:14 AM"`,
   because other programs would show them as text.
8. In Arabic the exported time is the one shown on the screen ("05:14 ص").

**First check:** open the wrong file in Notepad as well as in Excel. If Notepad already shows the wrong time, correct the
export value; if only Excel shows it wrong, correct the file encoding or the format.

### Acceptance checks
1. Generate the Activity summary for 7 days and download the CSV. In Excel every First start is the time shown on the screen.
2. Include a day without trips: "—" in the file.
3. Open the file in Notepad: times are written as "05:14 AM".
4. Repeat in Arabic: headers and times are readable in Excel.
5. Download a Trip report and a Stop report: their times are the same as on the screen.

### Prototype reference
- `.../screens/grid/popups/DataGrid.tsx` (`csv`): the export, without the mark.
- `.../screens/grid/popups/Report.tsx` (`build`: the `First start` value), `.../screens/grid/popups/kit.tsx` (`clock12`).
- `.../screens/manage/grid/export.ts`, `.../screens/reports/grid/ManageGrid.tsx`: exports that write the mark.

### Data / backend
None if the file is made in the browser. If the server makes it, the server must use the same format, language and local time.

---

## P-0091 · Grid View popups · Vehicle Report table: no Freeze columns and no Columns button
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Abdul Razack", S.No 37 ("Remove Freeze Column and Column Selection Options from Grid View")
- **Status in the prototype:** **Done in the prototype (23 Dec 2026).** Freeze columns, Columns and Hide column removed from the
  Vehicle Report table; all columns always shown.

### Prompt
**Before:** the toolbar above the table in Grid View › **Vehicle Report** has Search, **Freeze columns**, **Columns** and
Download CSV. The table fits its width, so the first two options are not needed.

**After:**
1. Remove the **Freeze columns** button and the **Columns** button with its list of check boxes. The toolbar keeps **Search**
   and **Download CSV**, in their places, with no empty gap.
2. Remove **Hide column** from each column's ⋮ menu as well. Without the Columns button a hidden column could not be shown
   again. The menu keeps Sort ascending, Sort descending, Clear sort and Group by this column.
3. **All columns are always shown.** If the application saved a user's hidden or frozen columns for this table, ignore those
   saved choices.
4. The CSV always contains all columns.
5. Everything else stays: search, sorting, the filter row, grouping by dragging a header, rows per page and paging. On a
   narrow window the table can still scroll sideways, so no column is cut off.
6. This applies to every report type in the popup. If the QA application also shows these two options on Grid View's vehicle
   list, remove them there too.
7. **Do not change** the tables of the **Reports** page and **Manage**: they are wide and keep Freeze and Columns. If they share
   the same table component, switch the options off only for this popup.

### Acceptance checks
1. Grid View › Vehicle Report › generate: no Freeze columns and no Columns button; Search and Download CSV work.
2. Open a column's ⋮ menu: no "Hide column"; sorting and grouping work.
3. With a login that had hidden a column before: all columns are shown.
4. Download the CSV: all columns are in it.
5. Reports and Manage: Freeze and Columns are still there.
6. Check another report type (Trip report), Arabic and a narrow window.

### Prototype reference
- `.../screens/grid/popups/DataGrid.tsx`: `freeze`, `pop === 'cols'`, the `hide` menu item; used only by `Report.tsx`.

### Data / backend
None.

---

## P-0092 · Grid View popups · Vehicle Report: no Trips card in the summary
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Abdul Razack", S.No 38 ("Remove Trips Summary Card from Vehicle Report")
- **Status in the prototype:** **Done in the prototype (23 Dec 2026).** Trips card removed; six cards in one row, two per row
  under 900px.

### Prompt
**Before:** Grid View › Vehicle Report shows seven summary cards: Distance, **Trips**, Running, Idle, Stopped, Max speed, Active
days.

**After:**
1. Remove the **Trips** card. Six cards stay, in this order: **Distance, Running, Idle, Stopped, Max speed, Active days**.
2. The six cards share the full width equally in **one row**, with no empty seventh place. On a small screen they wrap as
   before (two per row).
3. The values of the other cards do not change. **Active days** still counts the days with at least one trip, so keep the trip
   figures in the data.
4. Only the **card** is removed. The **Trips column** in the table and in the CSV stays, because the bug sheet asks only for
   the card.
5. In the prototype the same cards are shown for every report type of this popup; remove the card for all of them. Other pages
   (Dashboard, Reports, Vehicle Details) do not change.

### Acceptance checks
1. Generate an Activity summary: six cards in one row, no Trips card and no gap.
2. Distance, Running, Idle, Stopped, Max speed and Active days show the same values as before for the same vehicle and days.
3. The table still has its Trips column.
4. Check another report type, Arabic (right-to-left), the dark theme and a small screen.

### Prototype reference
- `.../screens/grid/popups/Report.tsx` (`build`: `pp-kpis`, `report.kpi.trips`).
- `.../screens/grid/popups/popups.css`: `.pp-scrim .pp-out .pp-kpis` has seven columns; it must become six.

### Data / backend
None.

---

## P-0093 · Add / Edit Vehicle · Call sign field comes back, optional (corrects P-0079)
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Developer's correction of P-0079: the Call sign field must stay in the vehicle form, only no longer mandatory;
  also bug sheet "UMAR 09-12-26", S.No 43 ("Call Sign field is mandatory but should be optional")
- **Status in the prototype:** **Done in the prototype (23 Dec 2026).** Call sign is back after Plate number, optional; an empty
  call sign saves the plate as the vehicle name, and Edit shows the field empty when the name equals the plate; vehicle bulk
  upload's Call sign column is optional; Partner Portal vehicle form has Call Sign optional.

### Prompt
P-0079 removed the **Call sign** field from the vehicle form. That was wrong: only its **mandatory** rule had to go. Everything
else in P-0079 stays: Tag ID mandatory for operators, and the call sign no longer shown on other screens (the Tag ID is shown
there).

1. **Add / Edit Vehicle › General Information:** put the field back in its old place, after **Plate number**: label
   **"Call sign"** with **no red star**, example text "e.g. SOUTH-04" (Arabic label "رمز النداء", example "مثال: SOUTH-04").
2. It is **optional**: the vehicle saves with it empty, and no "required" message is shown. Plate number stays mandatory and unique.
3. A typed call sign is saved and shown again in **Edit** mode. It can be changed or cleared.
4. **Multi-Edit:** each vehicle keeps its own call sign (as before P-0079).
5. **Vehicle bulk upload:** the "Call sign" column is back in the template as an **optional** column. An empty cell is accepted;
   a file without the column still uploads.
6. **Partner Portal** vehicle form: "Call Sign" is back too, optional.
7. **Still as in P-0079:** no Call sign column in Manage › Vehicle; the call sign is not shown, searched or exported on the other
   screens; the plate and the operator's Tag ID are shown instead.

### Acceptance checks
1. Add Vehicle: the Call sign field is after Plate number, without a star. Save with it empty: saved, no error.
2. Add another vehicle with call sign "SOUTH-04", save, open Edit: "SOUTH-04" is shown. Clear it and save: saved empty.
3. Bulk upload one row with a call sign and one without: both are added.
4. The Dashboard, Grid View and Manage list still show the plate and the Tag ID, never the call sign.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/modules/defs.tsx` (the `callSign` field: there it is
  still mandatory) and `.../manage/modules/source.ts` (`saveVehicle`: `callSign` in the required list).

### Data / backend
- The call sign is saved in `core.tracked_asset.name` again. That column is mandatory in the database, so when the call sign is
  **empty** save the **plate number** there (as P-0079 said); when one is typed, save it.
- In Edit mode, show the field **empty** when the stored name is just the plate (saved automatically), so the plate does not
  look like a call sign.
- The vehicle API accepts an empty call sign.

---

> **P-0094 to P-0097** cover bug sheet "UMAR 09-12-26", S.No 44 to 47, plus the related S.No 32 in P-0095. **S.No 43** (Call
> sign optional) is covered by **P-0093**. All are **prompts only**: nothing was changed in the prototype.

## P-0094 · Manage › Device · IMEI cannot be changed in Edit mode
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 44 ("IMEI Number field is editable in Edit mode")
- **Status in the prototype:** **Done in the prototype (23 Dec 2026).** New field option `lockOnEdit`: IMEI greyed and read-only
  in Edit with the hover text; the save keeps the stored IMEI.

### Prompt
**Before:** Manage › Device › **Edit**: the **IMEI No.** field can be changed.

**After:**
1. In **Edit** mode the IMEI field is **read-only**: it shows the saved IMEI in the disabled look of the form's other locked
   fields (grey background, no cursor, no clear button), and cannot be typed into, pasted into or cleared.
2. Its red star and its format and "already used" checks are not shown in Edit mode, because the value cannot change.
3. Hovering the field shows "IMEI cannot be changed after the device is added." (Arabic "لا يمكن تغيير IMEI بعد إضافة الجهاز.").
4. **Add** mode is unchanged: the IMEI is typed, mandatory, 8–20 letters or digits, and unique.
5. **Multi-Edit** never shows the IMEI field. **Bulk upload** never changes the IMEI of an existing device.
6. **Backend:** the device update request must refuse a different IMEI ("IMEI cannot be changed."), so the rule holds even if the
   screen is bypassed.
7. A wrong IMEI is corrected by deleting the device and adding it again (deleting follows its existing rules).

### Acceptance checks
1. Edit a device: the IMEI shows the saved value, greyed, and cannot be changed or cleared.
2. Change another field and save: saved, and the IMEI is unchanged.
3. Add a device: the IMEI field works as before.
4. Send an update with another IMEI straight to the API: refused.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/modules/defs.tsx` (device `imei` field),
  `.../manage/form/ModuleForm.tsx` (the `fixed` field option that shows a field locked).

### Data / backend
The device update API keeps the stored IMEI and rejects a change.

---

## P-0095 · Manage › SIM and Vehicle · Ownership is shown again in Edit mode
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 45 ("Ownership value not shown in Edit mode", SIM) and S.No 32 (the same for
  the vehicle)
- **Status in the prototype:** **No fix needed in the prototype** (23 Dec 2026): its SIM form has no Ownership field, and vehicle
  Ownership shows in View and Edit. Hardened: matched ignoring capitals, an old value outside the list is kept on save.

### Prompt
**Before:** an **Ownership** chosen when adding a **SIM** (S.No 45) or a **vehicle** (S.No 32) is empty when the record is opened in
**Edit** (and View) mode.

**After:**
1. Edit and View show the saved Ownership in the dropdown, for SIMs and for vehicles.
2. Saving without touching the field keeps the value. Choosing another value or clearing it saves that.
3. The list shows the value too, if it has an Ownership column.

**Likely causes to check, in this order:**
- **Not saved:** the Add request does not send the field, or the server drops it (open the record in the database).
- **Not returned:** the record's read request does not return the field.
- **Different spelling:** the value is saved as a code or another spelling ("OWNED", "owned") but the dropdown's options are
  "Owned", "Leased", …; the dropdown then finds no match and shows empty. Match the option by its stored value, ignoring capitals.
- **Value outside the list:** the saved value is not one of the dropdown's options (e.g. "Hired" when the list has only Owned,
  Leased, Rented, Contractor). Keep one list of options for saving and showing; an old value not in the list is still shown,
  as the selected value, so it is not lost on save.
- **Timing:** the form fills its values before the dropdown's options have loaded, and the empty selection stays.

### Acceptance checks
1. Add a SIM with Ownership "Leased", open Edit: "Leased" is shown. Save without changes, reopen: still "Leased".
2. Change it to "Owned" and save, reopen: "Owned".
3. Repeat 1 and 2 for a vehicle.
4. Check View mode, and Arabic.

### Prototype reference
- `.../manage/modules/defs.tsx` (`ownership` list and the vehicle field), `.../manage/modules/source.ts` (`getVehicle`
  `ownership`, `saveVehicle` `OWNERSHIP`): the vehicle, working.

### Data / backend
The SIM and vehicle save and read requests must keep and return the Ownership value unchanged.

---

## P-0096 · Manage › Vehicle › Map & Geofence · Options open in Edit mode
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 46 ("Map & Geofence: options cannot be expanded in Edit mode")
- **Status in the prototype:** **Done in the prototype (23 Dec 2026).** The section is no longer one disabled block: expand always
  works, only tick boxes and "+ Add" are disabled with the hint; groups with ticked zones open; the record is re-read once loading
  finishes. The "not allowed" state cannot be reached in the prototype (no role restricts it).

### Prompt
**Before:** in Manage › Vehicle › **Edit**, the options in the **Map & Geofence** step cannot be expanded, so the saved setup cannot
be seen or changed.

**After:**
1. In Edit mode every group and option in Map & Geofence **expands and collapses** as in Add mode.
2. The vehicle's **saved geofences are ticked** when the step opens, and the groups containing them are shown open (or show their
   ticked count).
3. A user **allowed** to change geofences can tick, untick, search and use "+ Add" there, and Save keeps the change.
4. A user **not allowed** to change them can still **expand and read** everything; only the tick boxes and "+ Add" are disabled,
   with the hint "You can view but not change the geofences." (Arabic "يمكنك العرض فقط دون تغيير السياجات الجغرافية.").
   Expand buttons, search and scrolling are **never** disabled.
5. View mode: expanding works, nothing can be changed.
6. Multi-Edit adds geofences to each vehicle's own (unchanged).

**Likely causes to check:** the section is disabled as a whole in Edit mode (expand buttons included); or the step is drawn before
the vehicle's saved geofences have loaded and does not update afterwards.

### Acceptance checks
1. Edit a vehicle with two geofences: Map & Geofence opens, groups expand, both geofences are ticked.
2. Tick a third and save, reopen: three ticked.
3. With a login that may not change geofences: groups expand, tick boxes are disabled, the hint is shown.
4. Check View mode and Arabic.

### Prototype reference
- `.../manage/modules/defs.tsx` (section `geofence`, `lockedUnless: 'geofences'`, `GeofencePicker`),
  `.../manage/form/ModuleForm.tsx` (the `Fieldset disabled` around the section).

### Data / backend
None, if the vehicle's geofence links are returned when it is opened.

---

## P-0097 · Groups · A group with vehicles cannot be deleted
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 47 ("Delete option shown for groups that have vehicles assigned")
- **Status in the prototype:** **Done in the prototype (23 Dec 2026).** Delete disabled for a group with own vehicles, with the
  hint; vehicles re-read at confirm with the "can't be deleted" message. Backend refusal still needed in the QA application.

### Prompt
**Before:** a group that still has vehicles can be deleted, leaving the vehicles without a group.

**After:**
1. A group with **one or more vehicles** shows its **Delete** button **disabled** (greyed), with the hint
   "This group has vehicles assigned. Move them to another group first." (Arabic
   "هذه المجموعة مرتبطة بمركبات. انقل المركبات إلى مجموعة أخرى أولاً.").
2. Count only the group's **own** vehicles. A group whose sub-groups have vehicles is already blocked by the existing rule
   "Sub-groups must be moved or deleted first."
3. A group with **no** vehicles and no sub-groups can be deleted as before.
4. **Users** linked to the group do not block the delete (unchanged: they lose the group).
5. **Checked again when Delete is confirmed**, because vehicles may have been added meanwhile: then the popup shows
   "<group> can't be deleted: it has <n> vehicles assigned." (Arabic "لا يمكن حذف <group>: مرتبطة بـ <n> مركبات.") and nothing
   is deleted.
6. **Backend:** the delete request refuses a group with vehicles, with the same message.
7. The vehicle count includes inactive vehicles, which also point to the group.

### Acceptance checks
1. A group with vehicles: Delete is disabled, hovering shows the hint.
2. Move its vehicles to another group (Manage › Vehicle), reopen Groups: Delete works.
3. Open the delete popup of an empty group, add a vehicle to it in another tab, confirm: refused with the message.
4. A group with only users: can be deleted.
5. Check Arabic.

### Prototype reference
- `.../screens/groups/Screen.tsx` (`DeleteGroup`, `useNamedBy`), `.../screens/groups/locales/`.

### Data / backend
The group delete API counts `core.tracked_asset` rows with that `group_id` (any status) and refuses when there are any.

---

## P-0098 · Grid View popups · Vehicle Details › Today's Alerts: the back door alert is named "Door back"
- **Date / by:** 18 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Jameel", S.No 85 ("Alert name in Today's Alerts reads "Door open back" instead of "Door back"")
- **Status in the prototype:** **Done in the prototype (23 Dec 2026).** Shared name list `manage/alerts/names.ts` ("Door back" /
  "الباب الخلفي", unknown code → "Alert" + console warning) used by Today's Alerts, Alerts page, Alert Configuration and alert
  reports. The saved alert type value is unchanged.

### Prompt
**Before:** Grid View › vehicle card › **Vehicle Details** › **Today's Alerts** names the back door alert "Door open back", and
its small subtitle shows the raw code, cut off ("DOOR_OPEN_BAC…").

**After:**
1. The alert's name is **"Door back"** (Arabic "الباب الخلفي").
2. The subtitle is the alert's **description**, as for the other alerts in the list, e.g. "Rear door was not closed after the
   engine started." (Arabic "لم يُغلق الباب الخلفي بعد تشغيل المحرك."). **Never show the raw code** (`DOOR_OPEN_BACK`) to the user,
   for this or any other alert; an alert with no description shows no subtitle.
3. **Take the name from the one shared list of alert names** (keyed by the alert code), the same list that gives the alert
   colours (P-0068), and do not build it from the code ("DOOR_OPEN_BACK" → "Door open back"). An unknown code shows a readable
   fallback ("Alert") and writes a console warning with the code.
4. Use the same name wherever this alert appears, so the user sees one name: Today's Alerts, the Alerts page (list, filter,
   selected alert card), Alert Configuration (tile and settings), the Dashboard and the alert reports, e-mails and SMS.
5. The front door alert (`DOOR_OPEN`) keeps "Door open"; only the back door alert is renamed.
6. Colour and icon stay as they are (#FF5398 → #FF8EBB, door icon).

### Acceptance checks
1. A vehicle with a back door alert today: Vehicle Details › Today's Alerts shows "Door back" with a readable subtitle, no code.
2. The Alerts page and Alert Configuration show "Door back" for the same alert.
3. Arabic: "الباب الخلفي".
4. Check the other alerts in Today's Alerts: none shows a raw code.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/alerts/alertData.ts` (`DOOR_OPEN_BACK`: label
  "Door Open (Back)", name "Door Back"), `.../manage/alerts/locales/cat.ts` (`door_back`).
- `.../screens/alerts/locales/en.ts`, `ar.ts` (`DOOR_OPEN_BACK`: "Door open (back)").
- `.../screens/grid/popups/Details.tsx` (`ATYPES`, `todayAlerts`): the Today's Alerts card.

### Data / backend
None for the name if the screen uses the shared list. If alert names come from the server (alert types table or the alert
record), change the `DOOR_OPEN_BACK` name there to "Door back".

---

## P-0099 · Alerts · A geofence alert keeps the zone type it had when it was raised
- **Date / by:** 21 Dec 2026 · Jameel (dev/jameel)
- **Source:** Jameel's own test on the QA application (simulation through the gateway, zone "Test Zone 1 Airport", vehicle 6908).
  **Corrects P-0001** (its rule 1 and acceptance check 3).
- **Status in the prototype:** **Done in the prototype as far as possible (23 Dec 2026).** All prototype geofence alerts are
  generated in the browser; `shared/alertZones.ts` saves each alert's zone name and type when first raised (browser storage, demo
  only), used by the Alerts page and the Dashboard Geofence Monitoring card. The real fix (gateway + `telemetry.alerts` column) is
  still needed.

### Prompt
**Before:** on the **Alerts** page, a "Geofence entry" / "Geofence exit" alert shows the zone's type as it is **now** in
Manage › Geo Configuration. Example: the zone is Restricted, the vehicle enters and leaves it, the alerts read
"Entered Test Zone 1 Airport (Restricted zone)". The user then changes the zone to Preferred: those **same older alerts** now
read "(Preferred zone)", although the zone was Restricted when they happened. The alert history is wrong.

**After:**
1. Every geofence entry / exit alert **keeps the zone type the zone had at the moment the alert was raised** (Preferred,
   Restricted or General). Changing the zone's type later does **not** change alerts that were already raised; only alerts raised
   after the change show the new type.
2. The **Description** column ("Entered <zone name> (<type> zone)" / "Left <zone name> (<type> zone)"), the **selected alert card's
   pill** ("Restricted zone" red, "Preferred zone" green, "General zone" blue), the page **search** and the **column filter** all use
   this saved type. Searching "Restricted" lists the alerts raised while their zone was Restricted.
3. The **zone name** follows the same rule: the name the zone had when the alert was raised (the gateway already writes it in the
   alert text). Renaming a zone later does not rename older alerts.
4. The **Dashboard's Geofence Monitoring** card (Preferred / Restricted zone entries and exits, sheet row 9) counts each alert under
   its saved type, not the zone's current type.
5. **Alerts raised before this fix** have no saved type: show "Entered <zone name>" / "Left <zone name>" **without** a type and with
   **no pill** (do not guess it from the zone's current type, which may be wrong). This is the rule P-0001 already has for a zone
   that cannot be found.
6. A zone that is **deleted** or made **inactive** later: its older alerts still show their saved name and type.
7. Nothing else changes: which crossings raise an alert (On enter / On leave, Days, Valid till, the zone's time intervals in company
   time, Asia/Riyadh by default) stays exactly as it is.
8. No new texts (English and Arabic texts of P-0001 are reused).

### Acceptance checks
1. Set "Test Zone 1 Airport" to **Restricted** with no time interval (or one around the current Saudi time). Wait 5 minutes (the
   alert engine reloads zones every 5 minutes), run the simulation through the zone: the entry and exit alerts read
   "(Restricted zone)" and their pill is red.
2. Change the zone to **Preferred** and save. Reopen Alerts: the alerts from step 1 **still** read "(Restricted zone)".
3. Wait 5 minutes, run the simulation again: the new alerts read "(Preferred zone)" with the green pill; the step 1 alerts are
   unchanged.
4. Search "Restricted": only the step 1 alerts are listed. Search "Preferred": only the step 3 alerts.
5. Dashboard › Geofence Monitoring: step 1 alerts counted under Restricted, step 3 alerts under Preferred.
6. Rename the zone: older alerts keep the old name.
7. An alert raised before the fix: no type in the text and no pill.
8. Switch to Arabic: the saved type is shown translated ("منطقة محظورة" / "منطقة مفضلة" / "منطقة عامة"), the zone name is not.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/alerts/Screen.tsx`: `zoneOfAlert` and the description text
  (reads the zone's current type; the wrong behaviour this entry fixes).
- `.../screens/alerts/side.tsx`: the zone pill in `AlertCard`.
- Gateway (reference only, the admin's code): `gps-gateway-service/alert-engine/.../engine/GeofenceDetector.java` (`toAlert`: saves
  the geofence ID and text only) and `.../rules/RuleCache.java` (`GEOFENCES` query: does not select `g.zone_type`).

### Data / backend
**Backend fix needed (gateway, alert-engine):**
- Load the zone type with the geofences: add `g.zone_type` to the `GEOFENCES` query in `RuleCache.java` and carry it in
  `VehicleGeofence`.
- Save it on each geofence alert when it is raised (`GeofenceDetector.toAlert`). `telemetry.alerts` has no column for it today
  (it has `geofence_id`, `message`, `value`, `note`, but no details / zone type column), so a new column is needed, e.g.
  `telemetry.alerts.geofence_zone_type text` (values 'Preferred', 'Restricted', 'General'; null for non-geofence alerts and for
  alerts raised before the fix), added through a numbered migration and a core change request. Optionally also save the zone name
  in its own column instead of reading it from the text.
- The alerts API returns this saved type (and name); the QA application's Alerts page and Dashboard use it instead of joining the
  zone's current `gps.geofences.zone_type`.

---

## P-0100 · Manage › Geo Configuration · Deleting a zone fails with "Geofence not found"
- **Date / by:** 21 Dec 2026 · Jameel (dev/jameel)
- **Source:** Jameel's own test on the QA application (21 Dec 2026, zone "zone 2", Inactive, no vehicles).
- **Status in the prototype:** Already correct, nothing changed: the prototype deletes any zone that has no vehicle association
  (active or inactive) and shows the save error inside the delete popup.

### Prompt
**Before:** Manage › Geo Configuration › a zone's **Delete** (trash) › popup "Delete this geofence?" › **Delete**. The request
`DELETE /api/v1/tracking/geofences/<zone id>` (here `01a2649e-296a-7e84-85fb-377d8e00eb66`) returns **404** with
`{"code":"NOT_FOUND","message":"Geofence not found"}`, although the zone is listed on the page. Nothing is deleted, and the popup
stays open **without any message**, so the user does not know it failed (clicking Delete again fails the same way).

**After:**
1. **Backend:** the delete finds the zone by its ID **within the signed-in user's company**, with the **same lookup the zone list
   uses**, so every zone shown in Geo Configuration can be deleted:
   - **Active and Inactive** zones alike (do not filter on `active` / `status` when looking the zone up for a delete);
   - every shape (Circle, Polygon, Freeform, Roadmap, Landmark) and every type (General, Preferred, Restricted);
   - the ID is the zone's text ID (`gps.geofences.id`, a UUID string), matched exactly as sent.
   A real "not found" (ID of another company, or already deleted) still returns 404 "Geofence not found".
2. **What the delete removes** (the database already does this through its links): the zone row, its vehicle associations
   (`gps.vehicle_geofences`), its alert rules (`gps.alert_rules.geofence_id`) and assignments (`gps.geofence_assignments`); the
   zone's old **alerts are kept** (`telemetry.alerts.geofence_id` becomes empty; P-0099: they keep their saved zone name and type).
3. **Zone with vehicles (screen rule, unchanged from the prototype):** a zone that is associated with one or more vehicles in
   Geo Association is **not** deleted: Delete opens the message **"Cannot delete zone"** /
   ""<name>" is associated with vehicle(s). Please unassociate all vehicles in Geo Association before deleting this zone."
   (Arabic "لا يمكن حذف المنطقة" / ""<name>" مرتبطة بمركبة أو أكثر. يرجى إلغاء ربط جميع المركبات في ربط المناطق الجغرافية قبل حذف هذه المنطقة.").
   The backend checks this too when the delete arrives (an association added meanwhile) and refuses with the same message (409).
4. **Success:** the popup closes, the zone leaves the list and the map, the KPI cards (Total / Active / Inactive / Restricted /
   Preferred / General zones) update, and the toast says "Zone <name> deleted." (Arabic "تم حذف المنطقة <name>.").
5. **Failure:** the popup stays open and shows the server's **exact message** in red under its text (e.g. "Geofence not found"),
   the Delete button becomes usable again; Cancel closes the popup and clears the message.
6. While the request runs, Delete shows as busy and cannot be clicked twice.

### Acceptance checks
1. Delete an **Inactive** zone with no vehicles (e.g. "zone 2"): it is deleted, toast "Zone zone 2 deleted.", counts update.
2. Delete an **Active** zone with no vehicles: same result.
3. Delete a zone associated with a vehicle (e.g. "Test Zone 1 Airport" with 6908): "Cannot delete zone" message, nothing deleted.
   Remove the association in Geo Association, delete again: deleted.
4. Open the delete popup of a zone, delete that zone in another tab, then click Delete: the popup shows "Geofence not found"
   (no silent failure).
5. After a delete, the zone's old alerts are still on the Alerts page with their zone name and type (P-0099).
6. Check Arabic texts.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/geo/GeoConfigModule.tsx`: `remove` (deletes the
  associations and the zone in one save), the linked-zone check (`bound`, `linkedWarning`), the `Confirm` popup showing
  `save.error.message`.
- `.../screens/manage/geo/locales/en.ts`, `ar.ts`: `deleteTitle`, `deleteMsg`, `cannotDelete`, `linkedMsg`, `deleted`.

### Data / backend
**Backend fix needed** in the QA application's API `DELETE /api/v1/tracking/geofences/{id}`: its zone lookup returns
"Geofence not found" for a zone the list shows. Most likely it filters on active / status (the failing zone is Inactive) or on the
wrong company / ID format; make it use the list's lookup (company + ID only). Add the vehicle-association check (409). No
database change: the foreign keys on `gps.geofences` already cascade or set null.

---

## P-0101 · Centralized Tracking (Live) · Sensor icons follow the vehicle's live sensor data
- **Date / by:** 21 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 48 ("Centralized Live Tracking: sensor icons don't update")
- **Status in the prototype:** **Correct in the prototype's own views** (23 Dec 2026): demo readings are recomputed on every tick
  (tiles, 1-Map card, expanded overview). Gap left: the Grid View popup opened from a pin still uses Grid's fixed demo sensor
  record.

### Prompt
**Before:** on **Centralized Tracking › Live** (the mini maps, the "1 Map" layout's vehicle info card and the Live Monitor /
expanded view), the vehicle's **sensor icons** (GPS, GSM, internal battery, external power, ignition / engine, AC, seat belt,
front door, back door) keep the status they had when the page or card was opened. When the vehicle sends a new record with a
changed sensor (e.g. door opened, AC switched off, external power cut) the icons do not change; they only change after a page
refresh. The position and speed do update.

**After:**
1. Every time a **new live record** of a vehicle arrives (the same live update that moves its pin and updates its speed and
   "last update" time), its sensor icons are worked out again from that record and redrawn **at once**, without a refresh, in
   every place the vehicle is shown on the page: mini map tile and its details strip, the "1 Map" info card, the Live Monitor /
   expanded view, and the Grid View popup opened from a pin (Live Tracking).
2. Each icon uses the **same colour, icon and tooltip text rules** it already has; only the values are refreshed. Examples: front
   door open = orange "Open", closed = grey "Closed"; AC on = blue "On", off = grey "Off"; external power connected = green
   "Connected · 12.8 V", cut = red "Disconnected"; GSM strong / weak / no signal = green / orange / red.
3. A sensor that is **not in the new record** keeps its last known value (a record that carries only a position must not blank
   the icons). A sensor that is **not fitted** / not configured for the vehicle keeps showing "Not configured".
4. A vehicle that **stops reporting** keeps its last values; when it becomes **No transmit**, the icons follow the existing
   No transmit look (unchanged rule).
5. All tiles update independently: with 6 maps open, a change on one vehicle redraws only that vehicle's icons.
6. An open tooltip on an icon updates its text in place (it does not close).
7. Nothing changes in History mode (sensor icons there show the values at the playback moment, as today).

### Acceptance checks
1. Open Centralized Tracking › Live with a simulated vehicle. Send a record with front door **open**: within one update the door
   icon turns orange "Open" on its tile, without refreshing. Send door **closed**: it turns grey "Closed".
2. Same for AC on / off, seat belt, ignition and external power cut / restored.
3. Send a record with only a position (no sensor fields): the icons keep their last values.
4. With 4 or 6 maps open, change one vehicle's sensor: only that vehicle's icons change.
5. Open the "1 Map" info card and the expanded view of the same vehicle: both show the new status.
6. Compare with Grid View's card for the same vehicle: same status for every sensor.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/central/demo.ts`: `telemetryOf` (demo readings), `sensorsOf`
  (icon, colour and text per sensor and status).
- `.../screens/central/fleet.ts` (`telemetry`), `.../central/fleetViews.tsx` (passes `telemetryOf(...)` to the cards),
  `.../central/tileDetails.tsx`, `.../central/gridPopup.tsx`.

### Data / backend
Real data: the sensor fields of the vehicle's latest record (live state / latest position: ignition, AC, seat belt, doors,
external power and voltage, internal battery, GSM, satellites). If the live feed (socket or polling) sends only position and
speed, it must also send these fields (or the screen re-reads the vehicle's live state on each update). The prototype uses demo
readings only.

---

## P-0102 · Centralized Tracking (History) · No white lines on the map during playback
- **Date / by:** 21 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 49 ("White vertical and horizontal lines appear on the map during track history
  playback")
- **Status in the prototype:** **Partly in the prototype (23 Dec 2026).** Map background behind tiles is the street tiles' grey
  `#F2EFE9` (`central/central.fix.css`, `tracking/tracking.fix.css`). The 257px tile overlap of rule 2 was tried and removed: with
  Leaflet 1.9's `mix-blend-mode: plus-lighter` it causes white lines. The lines were not reproduced here; in the QA application
  check its Leaflet CSS has that rule and no tile-enlarging CSS.

### Prompt
**Before:** on **Centralized Tracking › History**, while a track history **plays** (mini maps in 2 / 4 / 6 map layouts, the
"1 Map" layout, and the expanded view), thin **white vertical and horizontal lines** appear across the map in a grid, along the
edges of the map tiles. They come and go as the map follows the vehicle, and cover the route and map details.

**After:**
1. During playback (and when paused, zoomed, dragged or resized) the map shows **no white lines, gaps or seams** between tiles, on
   every map layer (Street, Satellite, Terrain…) and in light and dark theme.
2. **Tiles meet without gaps:** draw each tile 1px larger than its slot (e.g. `.leaflet-tile { width: 257px !important;
   height: 257px !important; }` for 256px tiles, or an equivalent overlap such as `outline: 1px solid transparent` /
   `margin: -0.5px`), so a half-pixel position cannot open a gap.
3. **Whole-pixel moves:** when playback moves the map to keep the vehicle in view, pan by whole pixels (round the target, or pan
   without animation in small steps) and keep the map's zoom a whole number (no fractional zoom).
4. The **map background** behind the tiles is the tiles' own colour (light grey for street maps, dark for dark theme), not white,
   so a gap that may still open for a moment while tiles load is not visible as a white line.
5. The same fix applies to every map on the page that plays a history (mini maps, "1 Map", expanded view, and the Grid View
   Track History popup opened from a pin), and should be used for Tracking › Track History too, which has the same kind of map.
6. Playback speed, route, pins and following behaviour are unchanged.

### Acceptance checks
1. Centralized Tracking › History, 6 maps: play every tile at 1x, then 8x, for at least a minute each: no white lines appear.
2. "1 Map" layout and the expanded view: play, pause, zoom in and out, drag the map: no lines.
3. Switch the map layer to Satellite and play again: no lines.
4. Dark theme: play: no light lines.
5. Resize the browser window or open / close the side menu while playing: no lines.
6. Check on a screen with display scaling 125 % / 150 % (Windows) and with browser zoom 90 % and 110 %, where tile gaps show most.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/central/map.tsx` (line with
  `panTo([fLat, fLng], { animate: true })`, the map set-up) and `.../central/trackerMap.tsx` (same).
- `.../screens/smart-track/shell-fit.css`: how the page frame scales the page and cancels it for Leaflet maps.

### Data / backend
None (display only).

---

## P-0103 · Grid View popups · Vehicle Report uses the Reports page's report APIs
- **Date / by:** 21 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "Jameel", S.No 88 ("Vehicle Reports in Grid View does not call any report API")
- **Status in the prototype:** **Done in the prototype (23 Dec 2026).** Generate runs the Reports page's report
  (`runVehicleReport`, shared `reports/reportData.ts`) with the mapping, period in company time and default conditions; one-day
  reports limited; loading / no data / error states; Reports page demo data, labelled. Not done: audit log (backend).

### Prompt
**Before:** Grid View › a vehicle card › **Vehicle Report** (header tab or card button) › Report Filters › **Generate report**.
No report request is sent; the popup shows "No data. The <report> is not available from the server…" for every report type,
period and vehicle, while the same report on the **Reports** page returns data.

**After:**
1. **Generate report** calls **the same report API the Reports page calls** for that report, with:
   - **vehicle** = the popup's Vehicle (the popup's own vehicle by default; another one if picked in Report Filters › Vehicle), sent
     exactly as the Reports page sends one picked vehicle;
   - **period** = the popup's Date range: Today, Yesterday, Last 7 days (today and the 6 days before), This week, Last week (week
     starting on the same day as the Reports page), or Custom (From / To), in **company time** (Asia/Riyadh by default), from 00:00
     of the first day to 23:59:59 of the last day (or now for today);
   - the report's **other filters** (conditions such as speed limit, stop duration, alert types) at the **Reports page's start
     values** (what Reset gives there), since the popup has no condition fields.
2. **Report type mapping** (popup name → Reports page report and its API code):

   | Popup | Reports page report | API code |
   |---|---|---|
   | Executive summary report | executive_summary_report | VEHICLE_EXECUTIVE_SUMMARY |
   | Status summary report | status_summary_report | VEHICLE_STATUS_SUMMARY |
   | Overspeed duration report | overspeed_duration_report | VEHICLE_OVERSPEED |
   | Speed report | speed_report | VEHICLE_SPEED |
   | Stop report | stop_report | VEHICLE_STOP |
   | Alert report | alert_report | VEHICLE_ALERT |
   | Vehicle movement report | vehicle_movement_report | VEHICLE_MOVEMENT |
   | Vehicle activity consolidate report | vehicle_activity_consolidate_report | VEHICLE_ACTIVITY_CONSOLIDATE |
   | No transmission report | no_transmission_report | VEHICLE_NO_TRANSMISSION |
   | Idle violation report | idle_violation_report | VEHICLE_IDLE_VIOLATION |
   | Fleet summary report | fleet_summary_report | VEHICLE_FLEET_SUMMARY |
   | Consolidate summary report | consolidate_summary_report | VEHICLE_CONSOLIDATE_SUMMARY |
   | Engine hours summary report | engine_hours_summary_report | VEHICLE_ENGINE_HOURS |
   | Driver behaviour report | driver_behaviour_report | VEHICLE_DRIVER_BEHAVIOUR |
   | Fence report | fence_report | VEHICLE_FENCE |
   | Daily movement report | daily_movement_report | VEHICLE_DAILY_MOVEMENT |
   | Trip report | trip_report | VEHICLE_TRIP |
   | Operator report | operator_report | VEHICLE_OPERATOR |
   | Alert mail report | alert_mail_report | VEHICLE_ALERT_MAIL |
   | Utilization report | utilization_report | VEHICLE_UTILIZATION |
   | Fuel report | fuel_report | VEHICLE_FUEL |
   | Temperature report | temperature_report | VEHICLE_TEMPERATURE |
   | Activity summary | (no report of that name on the Reports page) | use VEHICLE_ACTIVITY_CONSOLIDATE, **to be confirmed by the team** |

   Fuel and Temperature reports are offered only when the company has Fuel Monitoring / Temperature Monitoring, as on the Reports
   page.
3. **One-day reports** (Speed report, Driver behaviour report, Fuel report: one day only on the Reports page): in the popup only
   **Today**, **Yesterday** and **Custom** with one date can be picked (Last 7 days, This week and Last week are greyed, with the
   tooltip "This report covers one day."); switching to such a report while a longer range is picked moves the range to Today.
4. **Result:** the grid shows the **same columns, in the same order and with the same values** as the Reports page for the same
   report, vehicle and period (the popup's own search, columns, CSV, grouping, filter row and paging stay). The KPI cards and
   charts above the grid are worked out from the returned rows (Distance, Running, Idle, Stopped, Trips, Max speed, Active days)
   where the report has those figures; for reports without them the cards show "—".
5. **States:** while loading, the popup shows a loading line ("Loading report…") and Generate is busy; **no rows** → "No data for
   <plate> in this period."; **server error** → the server's **exact message** in red, with Generate usable again.
6. Each run is logged for audit like a run on the Reports page (the popup already says "Reports are logged for audit each time
   they run.").
7. The filter count on the popup's filter button and the "Executive Summary Report · <plate>" heading behave as today; the heading
   shows the report actually returned.

### Acceptance checks
1. Grid View › vehicle 6908 › Vehicle Report › Executive summary report, Today › Generate: DevTools shows one request to the same
   report endpoint the Reports page uses, with 6908 and today's period; the grid shows rows (or "No data for 6908 in this period."
   if the vehicle did not move).
2. Run the same report, vehicle and period on the Reports page: same columns and values.
3. Repeat for Trip report and Stop report with Last 7 days.
4. Speed report: only Today / Yesterday / Custom (one date) can be picked.
5. Pick another vehicle in Report Filters › Vehicle: the request carries that vehicle.
6. Stop the network (or force a server error): the popup shows the server's message, not "not available".
7. Arabic: report names, column headings and messages translated; data not.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/Report.tsx`: `RLIST` (the 23 popup report types),
  `PRESETS` (quick ranges), `build` (demo rows), `ReportPopup`.
- `.../screens/reports/definitions.tsx`: every report's `id`, API `code`, columns, conditions and `singleDay`.

### Data / backend
None new: the Reports page's report API already serves these reports; the popup must call it. Confirm with the team which report
backs "Activity summary" (or remove it from the popup if none should).

---

## P-0104 · Tracking › Track History · The history route is drawn in a dark, high-contrast colour
- **Date / by:** 22 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 50 ("History route is plotted in a light color that is hard to see")
- **Status in the prototype:** **Done in the prototype (23 Dec 2026).** Track History (`tracking/it0055.css`, `TrackMap` `edge`)
  and Grid View's Track History popup: #0363FF / #021B3A with white edge, satellite and dark variants, faded 0.6. Checked in dark
  theme only.

### Prompt
**Before:** Tracking › **Track History** (and Grid View's Track History popup): the vehicle's route for the picked day is a thin,
pale blue line (blue at 35 % opacity). On street maps, among roads and labels, it is hard to see; only the part already played
becomes full blue.

**After:**
1. The **whole route** is drawn at full strength from the moment the history loads:
   - **route not yet played:** solid **#0363FF** (the page's blue), **5px**, opacity **0.9**, round ends and joins;
   - **part already played:** darker **#021B3A** (navy), **5px**, opacity 1, drawn on top, so the played part stands out from the
     rest;
   - both with a thin **white edge** (about 1.5px each side, e.g. a white line 8px wide drawn under each coloured line), so the route
     stays visible on dark roads, satellite pictures and dark theme.
2. **Satellite / hybrid layers:** route not yet played **#6FA2FF**, played part **#FFFFFF** with a dark edge (#021B3A), so both show
   on the photo.
3. **Dark theme:** route not yet played #6FA2FF, played part #FFFFFF, dark edge.
4. **Faded parts** (outside the History Filter's time, dashed grey today) keep their dashed look but at opacity 0.6 (was 0.3).
5. Start / end flags, stop / idle markers, fuel pins and the vehicle pin stay **above** the route and keep their look.
6. Reset, a new date or a new vehicle redraws the route with the same colours.

### Acceptance checks
1. Track History, a day with trips, Street layer: the full route is clearly visible before pressing Play.
2. Play: the played part turns navy, the rest stays bright blue; both clearly visible.
3. Satellite layer: the route stays visible (light blue / white).
4. Dark theme: the route stays visible.
5. Grid View › vehicle › Track History popup: same colours.
6. Markers and the vehicle pin are drawn above the route.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/tracking/tracking.css`: `.gp-route.is-route` (blue, opacity .35),
  `.is-done`, `.is-faded`, satellite rule (`#6fa2ff`); generated file, so override in `tracking/it0055.css`.
- `.../screens/tracking/ported/map.tsx`: `L.polyline(..., { className: 'gp-route …' })` (route and played part).
- `.../screens/grid/popups/Live.tsx`: Track History popup route (`#0363FF`, 4px).

### Data / backend
None (display only).

---

## P-0105 · Manage › Vehicle › Map & Geofence · Zones show their own shape (Roadmap, Landmark), not Freeform
- **Date / by:** 22 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", S.No 51 ("Landmark and Roadmap zones appear as Freeform type in the Vehicle Add form")
- **Status in the prototype:** **Done in the prototype (23 Dec 2026).** Zones grouped by saved shape (Circle, Freeform, Roadmap,
  Landmark); Roadmap drawn as a line, Landmark as a pin; unknown shape → Freeform with a console warning.

### Prompt
**Before:** Manage › Vehicle › **Add** (and Edit) › **Map & Geofence** › Geofence list: zones created in Manage › Geo
Configuration as **Roadmap** or **Landmark** are listed in the **Freeform** group (and drawn as freeform, or not drawn), instead
of under their own shape.

**After:**
1. The list groups each zone under **the shape it was saved with** in Geo Configuration (`gps.geofences.shape`):

   | Saved shape | Group in the vehicle form | Arabic |
   |---|---|---|
   | Circle | Circle | دائرة |
   | Polygon or Freeform | Freeform | شكل حر |
   | Roadmap | Roadmap | مسار طريق |
   | Landmark | Landmark | معلم |

   Each group shows its zone count; groups with no zones still show "0" (unchanged).
2. **Map in the form:** a ticked zone is drawn as its own shape: Circle as a circle (centre + radius), Freeform as a polygon
   (points), **Roadmap as a line** through its points (not closed, not filled), **Landmark as a pin** at its centre point.
3. The same shape rule applies everywhere a zone's shape is shown or drawn from this list (vehicle View mode, Multi-Edit if it
   shows zones).
4. An unknown or missing shape is listed under Freeform with no map drawing, and a console warning names the zone.
5. Ticking, saving and the vehicle–zone associations are unchanged.

### Acceptance checks
1. In Geo Configuration create one zone of each shape (Circle, Freeform, Roadmap, Landmark).
2. Manage › Vehicle › Add › Map & Geofence: each zone is under its own group, with the right counts.
3. Tick the Roadmap zone: a line is drawn on the form's map; tick the Landmark: a pin.
4. Save the vehicle, open Edit: the ticked zones are still ticked and in their groups.
5. Arabic: the group names are translated, the zone names are not.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/modules/source.ts`: `geofences: F.map(...)` (the
  "Circle else freeform" mapping).
- `.../screens/manage/modules/vehicleSections.tsx`: `GeofencePicker` (groups by `SHAPES`).
- `.../screens/manage/map.tsx`: `ZoneShape`, `SHAPES` (circle, freeform, roadmap, landmark), `zoneLayer`.
- `.../screens/manage/geo/zones.ts`: how Geo Configuration reads each shape back (the correct mapping to copy).

### Data / backend
None: `gps.geofences.shape`, `points`, `center_lat` / `center_lng` already hold what is needed; the zone list API must return
`shape` as saved and the Landmark's centre.

---

## P-0106 · Manage › SIM Card · SIM card number cannot be changed in Edit mode
- **Date / by:** 22 Dec 2026 · Jameel (dev/jameel)
- **Source:** Bug sheet "UMAR 09-12-26", second S.No 51 ("SIM Number field is editable in Edit mode")
- **Status in the prototype:** **Done in the prototype (23 Dec 2026).** SIM card no greyed and read-only in Edit (`lockOnEdit`)
  with the hover text; the save keeps the stored number.

### Prompt
**Before:** Manage › SIM Card › **Edit**: the **SIM card no** field can be changed, so an existing SIM's number can be replaced.

**After:**
1. In **Edit** mode the SIM card no field is **read-only**: it shows the saved number in the disabled look of the form's other
   locked fields (grey background, no cursor, no clear button), and cannot be typed into, pasted into or cleared.
2. Its red star and its format and "This SIM card number already exists." checks are not shown in Edit mode, because the value
   cannot change.
3. Hovering the field shows "SIM card number cannot be changed after the SIM is added." (Arabic
   "لا يمكن تغيير رقم شريحة SIM بعد إضافتها.").
4. **Add** mode is unchanged: the number is typed, mandatory and unique.
5. **Multi-Edit** never shows the SIM card no field. **Bulk upload** never changes the number of an existing SIM.
6. **Backend:** the SIM update request must refuse a different SIM card number ("SIM card number cannot be changed."), so the rule
   holds even if the screen is bypassed.
7. A wrong number is corrected by deleting the SIM and adding it again (deleting follows its existing rules, e.g. not while linked
   to a device).
8. Other fields of the SIM (operator, ownership, plan, reminders…) stay editable as today.

### Acceptance checks
1. Edit a SIM: the SIM card no shows the saved value, greyed, and cannot be changed or cleared.
2. Change another field and save: saved, and the number is unchanged.
3. Add a SIM: the number field works as before (required, unique).
4. Send an update with another number straight to the API: refused.
5. Arabic: the hover text is translated.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/modules/defs.tsx` (SIM module, field `simNo`),
  `.../manage/form/ModuleForm.tsx` (the `fixed` field option that shows a field locked).

### Data / backend
The SIM update API keeps the stored SIM card number and rejects a change.

---

## P-0107 · Tracking › Track History · Playback and the fuel panel run to the day's last record, not the last trip's end
- **Date / by:** 22 Dec 2026 · Jameel (dev/jameel)
- **Source:** Jameel's own test on the QA application (22 Dec 2026, vehicle TEL 001): data was sent until about 1 PM and the API
  response holds it, but the timeline and the Fuel Monitoring panel end at 11:19 AM.
- **Status in the prototype:** **Done in the prototype (23 Dec 2026).** `Qe` is the later of the last trip's end and the day's
  last record; a day with records but no trip plays; the fuel panel follows (`spanHours`).

### Prompt
**Before:** Tracking › **Track History**, a day on which the vehicle drove and then stood still (stopped or idling) while still
sending data. The header timeline runs from the first record to the **end of the last trip** (e.g. 10:30 AM → 11:19 AM), and the
**Fuel Monitoring** panel's "Fuel level during playback" chart ends at the same time, although the history response contains
records until about 1:00 PM. Anything after the last trip (fuel level, refuels or theft while parked, the stop / idle time itself)
cannot be played or seen.

**After:**
1. The playback window runs from the day's **first record** to the day's **last record** in the response (for today: the last
   record received so far), whichever is later than the last trip's end. If the vehicle has no trip that day but has records,
   the window is the first to the last record (no "no data" message).
2. Everything that uses the window follows it: the header timeline (start and end times, e.g. "10:30 AM … 1:02 PM"), the slider,
   the playback (it steps through every record up to the last one, event by event as today), the info card's values at the
   playback moment, the **Fuel Monitoring** panel's chart (x axis to the last record; level line, refuel / theft dots and the
   threshold line to the end), "N fuel events ahead" and the next / last event.
3. After the last trip the vehicle plays as **Stopped** or **Idle** (by the existing rule: under 5 km/h, ignition on = Idle, off =
   Stopped) and the stop / idle time counts in the Stopped / Idle figures and the map's Stop / Idle count as today.
4. The **History Filter's time** (Custom From / To) still trims the window: records outside it are not played.
5. A day in the past: up to that day's last record (not to 23:59 if nothing was sent).
6. Distance, trips and route are unchanged (no driving after the last trip, so no extra distance).

### Acceptance checks
1. Simulate a vehicle driving 10:30–11:19, then standing still and reporting until 1:00 PM. Track History, Today: the timeline ends
   at about 1:00 PM (the last record), not 11:19.
2. Play to the end: after 11:19 the vehicle shows Stopped or Idle; the info card's time goes up to the last record.
3. Fuel Monitoring panel: the chart's x axis runs to about 1:00 PM; a refuel sent at 12:30 shows as a dot at 12:30.
4. Custom From / To 10:00–12:00: the timeline ends at 12:00.
5. Yesterday: the timeline ends at yesterday's last record.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/tracking/ported/history.tsx`: `_t` (start: first record, IT-0061)
  and `Qe` (end: last trip's end, the cause), `usePlayback(_t, Qe, evTimes)`, `tlReady`, `fuelPct`.
- `.../screens/tracking/fuel.tsx`: the Playback Fuel Panel (uses the same window).

### Data / backend
None if the history API already returns every record of the period (as seen in the response). The fix is in the screen.

---

## P-0108 · Tracking › Track History · Submit always loads the history again
- **Date / by:** 22 Dec 2026 · Jameel (dev/jameel)
- **Source:** Jameel's own test on the QA application (22 Dec 2026).
- **Status in the prototype:** **Done in the prototype (23 Dec 2026).** Submit calls `reload()` and restarts playback; the loading
  state shows again; newest request wins. While loading the page shows its full loading state (not the faded previous route).

### Prompt
**Before:** Tracking › **Track History**: picking a vehicle loads its history (one request). Then opening the **History Filter**
and pressing **Submit**, with or without changing anything (date, stop limit, statuses…), sends **no** request: the screen keeps
showing the data it loaded first. For **today** this means records sent since the first load never appear until the page is
reloaded.

**After:**
1. Every **Submit** of the History Filter sends the history request again for the picked vehicle and period, **even when nothing
   was changed**, and redraws the route, timeline, figures, Distance & Duration and Alerts panels and the Fuel Monitoring panel from
   the new response.
2. The same for the other filter choices that need data (a new date, a new period, Custom From / To): one request per Submit.
   Filters that only change the display (stop limit, vehicle statuses) still send the request on Submit, so the data is always
   fresh.
3. While loading: the map keeps the previous route faded and shows the page's loading state; Submit is busy and cannot be pressed
   twice; the playback stops and goes back to the start of the new window.
4. If the request fails: the error with the server's exact message and Retry, as when the vehicle was first picked; the previous
   data is not shown as if it were new.
5. Picking another vehicle in the list still loads its history at once (unchanged); Reset puts the filter back to its start values
   and also loads again.
6. Only one request per Submit: a second Submit while one is running cancels the first (the newest wins).

### Acceptance checks
1. Track History, pick a vehicle: one history request in DevTools.
2. Open History Filter, press Submit without changing anything: a new history request is sent.
3. Change the stop limit, Submit: a request is sent; the stop count follows the new limit.
4. Today: let the simulator send new records, Submit: the new records appear (timeline end moves on).
5. Press Submit twice quickly: only the last request's data is shown.
6. Force a server error: the error and Retry show.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/tracking/ported/history-data.ts`: `useHistoryDays`,
  `historyQuery` (cache keyed by vehicle and period).
- `.../screens/tracking/ported/history.tsx`: `onApply={q}` (the Submit handler), `$ = useHistoryDays(row.id, G)`.
- `.../screens/tracking/ported/history-filter.tsx`: the Submit button (`onApply(v)`).

### Data / backend
None (the same history API is called again).

## P-0109 · Merge of dev/jameel into main · How P-0052 to P-0108 fit main's newer features
- **Date / by:** 23 Dec 2026 · admin merge of dev/jameel (main)
- **Source:** merge of `dev/jameel` (commit 08f300b) into `main`
- **Status in the prototype:** Done (type-checked and tested 23 Dec 2026; check in the browser)
- **Changes:** P-0055, P-0056, P-0076, P-0068, P-0091, P-0103 (Jameel's entries, renumbered from P-0021, P-0022,
  P-0042, P-0034, P-0057, P-0069)

### Prompt
Jameel's entries P-0052 to P-0108 (written as P-0018 to P-0074 on his branch) were made before some of main's
features. Apply them together with these rules:

1. **Reports › User activity report** reads the **recorded activity** (main, not demo rows):
   - Rows with module **Auth** or the actions **Login success**, **Login failure**, **Logout** are not listed (P-0055);
     the Module filter offers Manage, Profile, Reports, Tracking (no Auth) and the Action filter has no Logout.
   - **Action** for a report run reads "Report run · <report name>" (P-0056): the report is the one recorded with the
     activity (its report code).
   - **Affected user** (P-0076): for a Manage › User record, that user's name; for a My Profile change (details,
     password), the user who made it; empty for other actions.
   - The Module name column keeps main's "Manage › <section>" text; Old value / New value keep main's wider columns.
2. **Temperature alerts** (High temperature, Low temperature, Critical temperature, High / Low humidity, Dew risk,
   Reefer off, Temperature sensor offline) take their Alert Configuration colour on the **Alerts page** as well
   (P-0068: every alert type in its Alert Configuration colour).
3. **Grid View › Vehicle Report popup** (P-0103): the vehicle reports run the Reports page's own report for the
   vehicle and period. The **Fuel reports** keep main's look: the Reports page's fuel report for the vehicle with
   the seven fuel KPI cards and the demo note, and they accept the popup's whole period (the one-day Fuel Summary
   gets a Date column) instead of being limited to one day. The other one-day reports (Speed, Driver behaviour)
   allow only Today, Yesterday or one Custom date.
4. **Vehicle Report popup data grid** (P-0091): no Freeze columns and no Columns button; the **Excel** and **CSV**
   buttons both stay. The CSV is UTF-8 with the byte order mark (P-0090) and keeps main's file name
   (`<report>-<plate>-<from>-to-<to>.csv`).
5. **Add / Edit Vehicle required fields**: Category, Plate number, Model and Tracking type only. Call sign is optional
   (P-0079, P-0093) and the Fuel section stays optional (main, 18 Dec 2026).

### Acceptance checks
1. User activity report for Today after signing out and in: no sign-in / sign-out rows; Module filter has no Auth.
2. Run the Speed report, then open User activity: a row "Report run · Speed report".
3. Change a user's role in Manage › User: its row shows that user in Affected user.
4. Alerts page: a High temperature alert shows the same colour as its tile in Alert Configuration.
5. Vehicle Report popup: Fuel cost report over Last 7 days shows seven fuel cards and rows for each day; Speed
   report allows only Today, Yesterday or one date.
6. Vehicle Report popup grid: Excel and CSV buttons, no Freeze or Columns.
7. Save a vehicle with no Call sign and no Fuel values: saved.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/reports/activity.ts` (recorded rows),
  `reports/definitions.tsx` (MODULES, ACTIONS, columns), `reports/reportData.ts`.
- `.../screens/manage/alerts/colors.ts` (`ALERT_COLORS` with the temperature alerts).
- `.../screens/grid/popups/Report.tsx` (`build` / `buildFuel`, `oneDay`), `grid/popups/DataGrid.tsx`.
- `.../screens/manage/modules/source.ts` (`saveVehicle` required list).

### Data / backend
- User activity: the API leaves out module Auth and the sign-in / sign-out actions, returns the report code for
  report runs and the affected user (record name for user records, the acting user for profile changes).
- Migration `db/migrations/core/053_sos_to_panic.sql` (was 040 on dev/jameel; data only) is run on each database.

## P-0110 · Manage › Vehicle and Temperature Setup · Temperature sensor Yes / No, reefer mileage, cargo door input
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

## P-0111 · Dashboard › Fuel and Grid View › Fuel Details · Day-wise Fuel Status "Vs prev" compares litres, not cost
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 3
- **Status in the prototype:** Done (25 Dec 2026)

### Prompt
GPS Vehicle Tracking, **Dashboard › Fuel tab › "Day-wise Overall Fuel Status"** and **Grid View › Fuel details pop-up ›
the same day-wise card**. Each tile (Fuel consumed, Fuel filled, Fuel theft, Idle consumption, High fuel
consumption, Fuel drain) has a "Vs prev" line comparing the picked day with the day before.

Today: the line compares the **cost** of the two days. With no fuel price set every cost is 0, so it always reads
"no change" (only Fuel drain, which compares hours, works).

After: "Vs prev" compares the **litres** of the two days (Fuel drain keeps comparing the hours the level stayed
flat): "▲ 12%" / "▼ 30%", whether or not a fuel price is set, the same change as the "Fuel Theft, Idle, High
Consumption & Drain" card. The colour rule (up is bad for theft, idle and high consumption) is unchanged. The cost
per litre under Fuel consumed shows "—" when no price is set (see P-0125).

### Acceptance checks
1. With no company fuel price, open Dashboard › Fuel › Day-wise Overall Fuel Status, pick today, then yesterday:
   each tile's "Vs prev" shows the real % change of its litres, not "no change".
2. Repeat in Grid View › Fuel details of one vehicle: same behaviour.
3. Set a fuel price: the percentages do not change (they never depended on the price).

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/dash/fuel/view.tsx` (`xChg(Z.consL, PZ.consL)` etc.)
- `screens/grid/popups/FuelCostDay.tsx`

### Data / backend
None (the litres are already in the day totals).

## P-0112 · Fuel screens · One distance format: always one decimal
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 4
- **Status in the prototype:** Done (25 Dec 2026)

### Prompt
GPS Vehicle Tracking. A short trip showed "0 km" on the Dashboard and Track History, "0.374 km" in the Fuel Details
pop-up and "0.4 km" in the reports.

After: every fuel distance is shown with **exactly one decimal**, Western digits, thousands with a comma: "0.4 km",
"12.0 km", "1,204.5 km". Applies to:
- Dashboard › Fuel tab: "Fuel vs Odometer" (total and "Odometer distance"), the odometer chart, the consumption and
  vehicle tables, the drill-down "Total distance".
- Grid View › Fuel details: "Fuel vs Odometer" (value and chart axis tips).
- Tracking › Track History: day summary, stop / trip rows, the playback info card, the total distance.
- Reports: the Distance column of Fuel Summary, Fuel Consumption, Idle Fuel, Fuel Cost and High Fuel Consumption.
A missing distance stays "—".

### Acceptance checks
1. Pick a vehicle that drove less than 1 km today: Dashboard Fuel vs Odometer (Today), Fuel Details Fuel vs
   Odometer (Today), Track History and Reports › Fuel Summary all show the same value, e.g. "0.4 km".
2. A long trip reads with one decimal and a thousands comma ("1,204.5 km") on all of them.

### Prototype reference
- `screens/shared/distance.ts` (`km1`), used in `dash/fuel/view.tsx`, `grid/popups/FuelTrends.tsx`,
  `tracking/ported/history.tsx`; reports column `dist1` in `reports/definitions.tsx`.

### Data / backend
None.

## P-0113 · Reports › Fuel Theft Report · Severity and vehicle status as the theft alert
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 5
- **Status in the prototype:** Done (25 Dec 2026; unit test in `reports/fuelDemo.test.ts`)

### Prompt
Reports › **Fuel Theft Report**. Today every row is severity "Medium" (the report's own rule: High only from 30 L)
and vehicle status "Idle", while the Alerts page shows the same thefts as "High" and the alert says the fuel was
lost "while the vehicle was stopped".

After:
- **Severity** = the severity the Alerts page shows for that alert: the Partner Portal's severity for the Fuel
  Theft type when one is set (Critical / High / Medium / Low), otherwise the alert's own rule: **every Fuel Theft is
  High**. The report never works out its own severity.
- **Vehicle Status** = **"Stopped"** (Arabic as the existing "Stopped" status text), the wording of the theft
  alert.
- The same rule is used for the Fuel Drain Report's severity: Partner Portal severity, else **High when the level
  stayed flat 12 hours or more, otherwise Medium**.

### Acceptance checks
1. Open Reports › Fuel Theft Report for a day with thefts: every row shows the same severity as the matching Fuel
   Theft alert on the Alerts page (High by default) and status "Stopped".
2. In the Partner Portal set Fuel Theft to Medium: the report rows show Medium, like the Alerts page.

### Prototype reference
- `screens/reports/fuelDemo.ts` (`fuelAlertSeverity`, `vehicleStatus: 'Stopped'`), `screens/reports/reportData.ts`.

### Data / backend
The QA application reads the alert's stored severity (`telemetry.alerts`) for each theft row instead of a rule in
the report. Rows are demo in the prototype.

## P-0114 · Reports › Fuel Drain Report · "Low Fuel Threshold" is the vehicle's Minimum fuel level
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 6
- **Status in the prototype:** Done (25 Dec 2026; unit test in `reports/fuelDemo.test.ts`)

### Prompt
Reports › **Fuel Drain Report**, column **"Low Fuel Threshold"**. Today it is a fixed "15%" for every vehicle.

After: it shows the vehicle's **Fuel Drain › Minimum fuel level (L)** from Manage › Vehicle / Fuel Configuration,
in litres with the % of that vehicle's tank in brackets: **"1 L (1%)"**, "20 L (25%)" (Arabic unit "لتر"). A vehicle
without the setting uses 1 L (the vehicle form's default). The drain rows themselves are found against the same
level: a drain is the level staying **at or below** the Minimum fuel level, so no row's Level is above its
threshold. This is the same level the Fuel Drain alert ("below the drain level of … L") and the Dashboard's "Top 10
Fuel Drain Vehicles" ("Assigned Drain level … L") use.

### Acceptance checks
1. Set a vehicle's Minimum fuel level to 20 L (tank 80 L), generate the Fuel Drain Report: its rows show
   "20 L (25%)"; every row's Level is at or below 20 L.
2. A vehicle without the setting shows "1 L (…%)".

### Prototype reference
- `screens/reports/definitions.tsx` (`levelCell('threshold', …)`), `screens/reports/fuelDemo.ts`, `reports/demo.ts`
  (`ReportVehicle.drainMinL`, `tankL`).

### Data / backend
Real field: `core.tracked_asset.asset_info.fuelMonitoring.drainMinLevel` and `gps.vehicle_details.tank_capacity_l`.

## P-0115 · Reports › Fuel Drain Report · The level is the level when the drain was detected
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 7
- **Status in the prototype:** Done (25 Dec 2026)

### Prompt
Reports › **Fuel Drain Report**, columns **"Level"** and **"Litres in Tank"**. Today they show the level at the end of
the flat period, so a row can say the tank is empty while the Fuel Drain alert for the same drain shows fuel left.

After: both columns show the **level when the drain was detected** (the level stays flat from "Flat Since" on), the
same level the Fuel Drain alert writes. Format: litres with one decimal and % of the tank.

### Acceptance checks
1. Match a Fuel Drain Report row with its Fuel Drain alert (the alert comes about a minute after "Flat Since"): the
   litres and % are the same.

### Prototype reference
- `screens/reports/fuelDemo.ts` (drain events).

### Data / backend
The QA application takes the level from the drain alert's reading (`telemetry.alerts` / the reading at detection).

## P-0116 · Reports › Fuel Event Log · Drain rows show the litres in the tank
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 8
- **Status in the prototype:** Done (25 Dec 2026; unit test in `reports/fuelDemo.test.ts`)

### Prompt
Reports › **Fuel Event Log Report**, column **"Litres"**. Today every Drain row shows 0 L.

After: the Litres column means:
- Fuel Filling / Fuel Theft: the litres added or lost (unchanged);
- Fuel Drain, Fuel Min Threshold, Fuel Max Threshold, Fuel Sensor Disconnected: the **litres in the tank** at the
  event, the same value as the alert.

### Acceptance checks
1. Generate the Fuel Event Log for a day with drains: Drain rows show the litres left in the tank (as the Fuel Drain
   alert), never "0 L" unless the tank really is empty.

### Prototype reference
- `screens/reports/fuelDemo.ts` (event `litres`).

### Data / backend
None beyond the alert readings.

## P-0117 · Reports › Fuel Event Log · Every fuel event type, with the alerts' names
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 9
- **Status in the prototype:** Done (25 Dec 2026; unit tests in `reports/fuelDemo.test.ts`)

### Prompt
Reports › **Fuel Event Log Report**. Today it lists only Refuel, Theft, Drain (and "Low fuel"), so its total is lower
than the fuel alerts.

After:
- It lists **six event types, named exactly as the alerts**: **Fuel Filling, Fuel Theft, Fuel Drain, Fuel Min
  Threshold, Fuel Max Threshold, Fuel Sensor Disconnected** (Arabic "تعبئة الوقود", "سرقة الوقود", "استنزاف الوقود",
  "الحد الأدنى للوقود", "الحد الأقصى للوقود", "انفصال مستشعر الوقود"). The Event filter offers the same six.
- Event pill colours: Filling green, Theft red, Drain amber, Min amber, Max blue, Sensor Disconnected grey.
- **Fuel Min / Max Threshold** events: one event per crossing of the vehicle's own Fuel Min / Max Threshold rule
  (Manage › Alert Configuration, L or %; default 15 % / 95 % of the tank); a new event only after the level went back
  over / under it and crossed again. **Fuel Sensor Disconnected**: once a day for a vehicle whose sensor is offline.
- When the same hour has a theft and a low level, the theft comes first.
- Subtitle: "Every fuel event in one list: fuel filling, theft, drain, min and max threshold, and fuel sensor
  disconnected" (Arabic "كل أحداث الوقود في قائمة واحدة: تعبئة الوقود والسرقة والاستنزاف والحد الأدنى والأقصى وانفصال
  مستشعر الوقود").

### Acceptance checks
1. Generate the Fuel Event Log for a vehicle and day with all fuel alert types: each alert on the Alerts page has one
   row with the same name; the Event filter lists the six names.
2. Change the vehicle's Fuel Min Threshold rule: the Min events follow the new level.

### Prototype reference
- `screens/reports/fuelDemo.ts`, `screens/reports/definitions.tsx` (filter, `FUEL_TONES`), `reports/locales/*`
  (`feFill` … `feSensor`).

### Data / backend
The QA application builds the log from the fuel alerts (`telemetry.alerts`) and the thresholds from
`gps.alert_configs`. Demo rows in the prototype.

## P-0118 · Fuel screens · One start time per fuel event (Track History chart, Alerts, Fuel Details)
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 10
- **Status in the prototype:** Done (25 Dec 2026)

### Prompt
Tracking › **Track History › Fuel Monitoring chart**: refuel and theft markers showed a time 1–2 minutes later than
the alert and the reports (the chart used the time the event ended).

After: every refuel and theft has **one time, the time it started**, shown the same on: the Track History fuel chart
markers and their tooltips, the route pins, the playback info card, the Alerts page rows, the Dashboard's Today Fuel
Alerts, and Grid View › Fuel details "Today Alerts" (with seconds there, "10:03:00 AM"). In Track History the chart is
drawn over the playback window in clock time: the level is read at the playback's clock time, markers sit at their
own start time, and events outside the window are not drawn.

### Acceptance checks
1. Pick a refuel on the Alerts page; open Track History for that vehicle and day: the chart marker's tooltip shows the
   same time; Fuel Details "Today Alerts" shows the same time with seconds.
2. Shorten the Track History window so an event falls outside it: its marker and route pin are not shown.

### Prototype reference
- `screens/shared/fuel.ts` (`FuelEvent.hour`), `screens/tracking/fuel.tsx` (`FuelWindow`, `clock`),
  `screens/tracking/ported/history.tsx` (`fuelWin`), `screens/alerts/fuel.ts`, `screens/grid/popups/FuelDetails.tsx`,
  `screens/dash/fuel/model.ts`.

### Data / backend
The QA application uses the alert's start time (`telemetry.alerts` event time) everywhere.

## P-0119 · Fuel screens · The vehicle's own fuel thresholds instead of a fixed 15 % / 95 %
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 11
- **Status in the prototype:** Done (25 Dec 2026)

### Prompt
Tracking › **Track History › Fuel Monitoring chart**: the dashed red "Threshold" line and legend always said
"Threshold 15%", and the level turned red under 15 %, whatever the vehicle's setting.

After: one rule on every page that shows fuel levels (Dashboard Fuel tab, Grid View, Alerts, Tracking, Centralized
Tracking, Reports):
- **Low fuel level** = the vehicle's **Fuel Min Threshold** rule in Manage › Alert Configuration (in L or %; a rule
  in L is turned into % of the tank). No rule → **15 %** of the tank.
- **High fuel level** = its **Fuel Max Threshold** rule. No rule → **95 %**.
- **Drain level** = its Fuel Drain **Minimum fuel level (L)**. Not set → **1 L**.
- When a vehicle has both a turned-on and a turned-off rule of the same type, the turned-on one counts.
The Track History threshold line, its legend ("Threshold {v}%"), the red colouring, the "Threshold: {v}%" line, the
Fuel Max Threshold alerts after a refuel and the vehicle's "Low fuel" / "Fuel drain" statuses all use these values.

### Acceptance checks
1. Set a vehicle's Fuel Min Threshold to 25 %: Track History's line and legend read "Threshold 25%"; the level is red
   under 25 %.
2. Set it in litres (20 L of an 80 L tank): the line is at 25 %.
3. A vehicle without a rule still shows 15 %.

### Prototype reference
- `screens/shared/fuelLimits.ts` (`fuelLimitsOf`, `limitFields`, `useFuelLimits`), `screens/shared/fuel.ts`
  (`DEFAULT_MIN_PCT`, `DEFAULT_MAX_PCT`, `DEFAULT_DRAIN_MIN_L`, `limitPct`, `limitLitres`), passed by
  `dash/fuel/data.ts`, `grid/useFleetData.ts`, `alerts/fuel.ts`, `tracking/Screen.tsx`, `central/fleet.ts`.

### Data / backend
Real fields: `gps.alert_configs` (`alert_type`, `threshold`, `threshold_unit`, `enabled`) and
`core.tracked_asset.asset_info.fuelMonitoring.drainMinLevel`.

## P-0120 · Reports and Dashboard · Daily fuel balance: each drop counted once
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 12
- **Status in the prototype:** Done (25 Dec 2026; unit tests in `reports/fuelDemo.test.ts`)

### Prompt
Reports › **Fuel Summary Report** (same totals on the Dashboard top cards and the Fuel Details pop-up): the day's
theft was larger than the fuel available, so Begin + Refuelled − Fuel Used − Theft did not equal End, and small
up-and-down sensor changes were counted as theft more than once.

After:
- The day is worked out in litres and **balances exactly: Begin level + Refuelled − Fuel used − Theft = End level**,
  never below 0 L or above the tank.
- A theft is found by the shared Fuel Theft rule: a drop while the vehicle is stopped, ignoring the sensor's small
  changes (under 0.5 L); **each drop is counted once**, at the time it started. A drop under the vehicle's **Fuel
  decrease threshold** (Fuel Theft setting, default 5 L) is not a theft.
- A refuel fills at most to the brim.
- Fuel Summary columns **Fuel Level**, **Begin Level** and **End Level** show litres and %: "120.5 L · 40%" (Arabic
  "120.5 لتر · 40%"), so the balance can be checked; "Min / Max Threshold" shows the vehicle's own "{min}% / {max}%"
  (P-0119).

### Acceptance checks
1. In Reports › Fuel Summary, for any row: Begin L + Refuelled − Fuel Used − Theft = End L (to 0.1 L).
2. A vehicle with a theft shows one theft event of the full drop, not several small ones.

### Prototype reference
- `screens/reports/fuelDemo.ts` (day balance, theft via `shared/fuelTheft.ts`), `screens/reports/definitions.tsx`
  (`levelCell`), `screens/reports/fuelDemo.test.ts`.

### Data / backend
Real sources: the fuel readings and `asset_info.fuelMonitoring.theftThreshold`; demo figures in the prototype.

## P-0121 · Dashboard, Fuel Details, Alerts · One name per fuel alert
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 13
- **Status in the prototype:** Done (25 Dec 2026)

### Prompt
The same fuel alert had different names: "Fuel theft" (lower case) in the Fuel Details pop-up, "Fuel sensor offline"
/ "Fuel Sensor Offline", and "Low Fuel" on the Dashboard tiles.

After: every screen uses the names of Alert Configuration and the Alerts filter, in title case: **Fuel Filling, Fuel
Theft, Fuel Drain, Fuel Min Threshold, Fuel Max Threshold, Fuel Sensor Disconnected, Fuel High Consumption**.
- Dashboard › Fuel tab "Today Alerts" tiles: "Low Fuel" → **"Fuel Min Threshold"** (Arabic "الحد الأدنى للوقود"),
  "Fuel Sensor Offline" → **"Fuel Sensor Disconnected"** (Arabic "انفصال مستشعر الوقود").
- Grid View › Fuel details "Fuel Alert Summary" rows and "Today Alerts": the seven names above (Arabic Fuel Drain
  "تصريف الوقود", Sensor Disconnected "انفصال مستشعر الوقود").
- Fuel Event Log: see P-0117.

### Acceptance checks
1. Compare Dashboard Today Alerts, Fuel Details (Alert Summary and Today Alerts) and the Alerts page: each fuel alert
   has the same name everywhere, in English and Arabic.

### Prototype reference
- `screens/dash/locales/*` (`lowFuel`, `fuelSensorOffline`), `screens/grid/popups/FuelAlertSummary.tsx`,
  `screens/grid/popups/locales/*`, `screens/dash/fuel/locales/*`.

### Data / backend
None.

## P-0122 · Alerts, Dashboard, Fuel Details · New fuel alert descriptions
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 14
- **Status in the prototype:** Done (25 Dec 2026)

### Prompt
Fuel alert descriptions were short and unclear (a drain read as if that amount drained out; thresholds only in %;
"30.6 %"). After: one wording, the same on the **Alerts page**, the **Dashboard's Today Fuel Alerts** and **Grid View ›
Fuel details › Today Alerts**. Levels and thresholds in litres (at most one decimal) and % of the tank (whole
numbers, no space: "31%"); thresholds are the vehicle's own (P-0119).

| Alert | English | Arabic |
|---|---|---|
| Fuel Filling | {X} L filled · level {A} L → {B} L ({a}% → {b}%) | تمت تعبئة {X} لتر · المستوى {A} لتر ← {B} لتر ({a}% ← {b}%) |
| Fuel Theft | {X} L lost while the vehicle was stopped · level {A} L → {B} L ({a}% → {b}%) | فُقد {X} لتر أثناء توقف المركبة · المستوى {A} لتر ← {B} لتر ({a}% ← {b}%) |
| Fuel Drain | Fuel level {X} L ({x}%) has stayed below the drain level of {Y} L for {N} min | بقي مستوى الوقود {X} لتر ({x}%) دون مستوى الاستنزاف {Y} لتر لمدة {N} دقيقة |
| Fuel Min Threshold | Fuel level low: {X} L ({x}%), below the minimum of {Y} L ({y}%) | مستوى الوقود منخفض: {X} لتر ({x}%)، دون الحد الأدنى {Y} لتر ({y}%) |
| Fuel Max Threshold | Fuel level {X} L ({x}%) is above the maximum of {Y} L ({y}%) | مستوى الوقود {X} لتر ({x}%) أعلى من الحد الأقصى {Y} لتر ({y}%) |
| Fuel Sensor Disconnected | No valid reading from the fuel sensor. Last level {X} L ({x}%). Check the sensor connection. | لا توجد قراءة صالحة من حساس الوقود. آخر مستوى {X} لتر ({x}%). تحقق من توصيل الحساس. |
| Fuel High Consumption | Mileage {X} km/L, below the minimum of {Y} km/L · {L} L used for {D} km ({E} L more than expected) | معدل الاستهلاك {X} كم/لتر، دون الحد الأدنى {Y} كم/لتر · استُخدم {L} لتر لمسافة {D} كم ({E} لتر أكثر من المتوقع) |

- Earlier days (no levels kept): short forms "{X} L filled" / "{X} L lost while the vehicle was stopped".
- An event's litres are what the level really moved, so "{X} L" always matches "{A} L → {B} L".
- High Consumption's minimum is rounded **up** to 0.1 km/L, so it never reads equal to the mileage.
- The Alerts page stores the English text as the description (its search reads English) and shows it in the
  language on screen.

### Acceptance checks
1. A theft on the Alerts page, in Dashboard Today Fuel Alerts and in Fuel Details Today Alerts reads the same text with
   L and %, e.g. "12 L lost while the vehicle was stopped · level 40 L → 28 L (50% → 35%)".
2. Switch to Arabic: the descriptions show in Arabic; searching the Alerts page in English still finds them.

### Prototype reference
- `screens/shared/fuelAlertText.ts` (`fuelAlertText`, `fuelAlertShown`, `fuelEventParts`, `highParts`),
  `screens/shared/locales/*` (`fuel.alertText.*`), `screens/alerts/fuel.ts`, `screens/alerts/locales/index.ts`,
  `screens/dash/fuel/view.tsx` (`faTxt`), `screens/grid/popups/FuelDetails.tsx`.

### Data / backend
The bug sheet notes the wording comes from the server: the QA backend must write the alert descriptions with this
wording (and the description search must use the same text).

## P-0123 · Manage › Alert Configuration · Fuel Min / Max Threshold within 100 % and the tank
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 17
- **Status in the prototype:** Done (25 Dec 2026)

### Prompt
Manage › Alert Configuration › Fuel monitoring › **Fuel Max Threshold** (and **Fuel Min Threshold**): a level above
100 % or above the tank was accepted, so the alert could never fire.

After: the threshold field is refused (red message under it, Next / Submit blocked) when:
- unit **%** and the value is over 100: **"At most 100 %"** (Arabic "100 % كحد أقصى");
- unit **L** and the value is over the tank capacity: one vehicle ticked → **"At most {n} L (tank capacity of
  {plate})"** (Arabic "{n} لتر كحد أقصى (سعة خزان {plate})"); several → the smallest tank of the ticked vehicles:
  **"At most {n} L (smallest tank of the selected vehicles: {plate})"** (Arabic "{n} لتر كحد أقصى (أصغر خزان بين
  المركبات المحددة: {plate})").
Empty and negative values are refused as before. Vehicles without a tank capacity do not limit the litres.

### Acceptance checks
1. Fuel Max Threshold, unit %, 120 → "At most 100 %"; 100 → accepted.
2. Unit L, one vehicle with an 80 L tank, 90 → "At most 80 L (tank capacity of <plate>)".
3. Two vehicles (80 L and 60 L), 70 L → message names the 60 L vehicle.

### Prototype reference
- `screens/manage/alerts/AlertConfigModule.tsx` (`problems`, `TankLimit`), `screens/manage/alerts/fuelAlerts.ts`
  (`levelLimit`), `manage/alerts/locales/*` (`errors.maxPercent`, `errors.maxTank_one/_many`).

### Data / backend
Tank capacity: `gps.vehicle_details.tank_capacity_l`. The backend should apply the same check on save.

## P-0124 · Manage › Alert Configuration · Fuel Sensor Disconnected timeout at least 1 minute
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 18
- **Status in the prototype:** Done (25 Dec 2026)

### Prompt
Manage › Alert Configuration › **Fuel Sensor Disconnected › Disconnect Timeout**: 0 minutes was saved (the alert
would fire on any single missing reading).

After: a value under 1 is refused with **"Minimum 1 minute"** (Arabic "الحد الأدنى دقيقة واحدة"); the plural form,
used if the minimum is ever higher, is "Minimum {n} minutes" (Arabic "الحد الأدنى {n} دقائق"). Empty is refused as
before.

### Acceptance checks
1. Enter 0 and Submit: "Minimum 1 minute", nothing saved. Enter 1: saved ("Alert configured.").

### Prototype reference
- `screens/manage/alerts/fuelAlerts.ts` (`atLeast: 1`), `AlertConfigModule.tsx`, `manage/alerts/locales/*`
  (`errors.minimumMinutes_one/_other`).

### Data / backend
The backend should refuse a timeout under 1 minute too.

## P-0125 · Dashboard › Fuel and Fuel Details · "No fuel price set" instead of a 0 cost
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 19
- **Status in the prototype:** Done (25 Dec 2026)

### Prompt
Cost figures showed "SAR 0" (₹0) when no fuel price was set. After: when there is **no price behind a cost** (no
vehicle price, no city price, no default price: rate 0), the cost shows **"—"** where space is tight (tiles, pills,
table cells, chart tips) or **"No fuel price set"** (Arabic "لم يُحدد سعر للوقود") in list rows and totals. **Litre
figures are unchanged.**
- **Dashboard › Fuel tab:** if no vehicle in the view has a price, every fleet cost follows this rule (Idle cost,
  Value lost in Theft / Leakage, cost per 100 km, average price per litre without the "/ L"); the red / teal tint of
  "Value lost" is not shown then. A single vehicle's cost in tables uses that vehicle's own price ("—" when it has
  none).
- **Grid View › Fuel details** (per vehicle's price): Day-wise Fuel Status tiles and cost per litre, Fuel Expenses
  (chart tip "—"; the two totals "No fuel price set"), Fuel Loss amounts "—".

### Acceptance checks
1. Remove all fuel prices: Dashboard Overall Fuel Consumption in Idle Status shows "No fuel price set" as the cost;
   litres unchanged.
2. One vehicle without a price, others with: in Fuel Details of that vehicle all costs are "—" / "No fuel price set";
   the Dashboard still shows fleet costs.

### Prototype reference
- `screens/shared/fuelPriceText.ts` (`cost0`, `cost2`, `NO_PRICE_DASH`), `screens/dash/fuel/view.tsx` (`PRICED`,
  `costRow`, `vehCost`), `screens/grid/popups/FuelCostDay.tsx`, `FuelExpenses.tsx`, `FuelLoss.tsx`.

### Data / backend
Fuel prices: vehicle price, city price, company default (existing Fuel Pricing tables).

## P-0126 · Dashboard › Fuel tab · Today in the period list of 11 cards
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 20
- **Status in the prototype:** Done (25 Dec 2026)

### Prompt
Dashboard › Fuel tab. These 11 cards had no "Today" period (since 10 Dec 2026): Vehicle Performance Based on Fuel,
Overall Fuel Consumption in Vehicles, Top 10 Fuel Consumption Vehicles, Overall Fuel Refilled in Vehicles, Top 10
Fuel Refilled Vehicles, Overall Fuel Theft Vehicles, Top 10 Fuel Theft Vehicles, Overall Fuel Drain Vehicles, Top 10
Fuel Drain Vehicles, Overall Fuel Consumption in Idle Status, Top 10 Fuel Consumption in Idle Status.

After: their period list is **Today · Yesterday · Last 7 days · Last 30 days · Last month**. Each card still **starts
on Yesterday**. Today = midnight to now, as on the tab's other cards.

### Acceptance checks
1. Open each of the 11 cards' period menu: Today is the first option; the card opens on Yesterday.
2. Pick Today: the card shows today's figures so far.

### Prototype reference
- `screens/dash/fuel/view.tsx` (`periods6`), `screens/dash/fuel/FuelTab.tsx` (`S0`).

### Data / backend
None.

## P-0127 · Dashboard › Real-Time Fuel Status · Theft comes before low fuel
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 21
- **Status in the prototype:** Done (25 Dec 2026)

### Prompt
Dashboard › Fuel tab › Real-Time Fuel Status (list view): a vehicle with a theft today read "Low fuel", while its Grid
View card back read "Theft detected".

After: a vehicle's fuel status is picked in this order: offline sensor (as before) → **Theft detected** → Fuel drain →
Fuel leakage → Low fuel → normal. So a vehicle with a theft today shows **"Theft detected"** even when it is low on
fuel after it, on every screen (Real-Time Fuel Status, Grid View card back, Fuel Details). The same order is used for
yesterday's status and in the Fuel Event Log (theft listed before low fuel in the same hour).

### Acceptance checks
1. Find a vehicle with a Fuel Theft alert today and a low level: Real-Time Fuel Status list and the Grid View card back
   both show "Theft detected".

### Prototype reference
- `screens/shared/fuel.ts` (status order in `today` / `yesterday`).

### Data / backend
None.

## P-0128 · Dashboard and Fuel Details · Fuel Alert Summary "Last 7 / 30 days" without today
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 22
- **Status in the prototype:** Done (25 Dec 2026)

### Prompt
Dashboard › Fuel tab › **Fuel Alert Summary** (and Grid View › Fuel details › Fuel Alert Summary): "Last 7 days"
counted today plus the 6 days before, unlike every other "Last 7 Days" on the tab.

After: **Last 7 days = the 7 full days before today; Last 30 days = the 30 full days before today; today is not
included** (Yesterday column unchanged; the Fuel Details pop-up keeps its own Today column).

### Acceptance checks
1. Compare Fuel Alert Summary "Last 7 days" with the Alerts page filtered to the 7 days before today: same counts.
2. A new alert today does not change the Last 7 / 30 days counts.

### Prototype reference
- `screens/dash/fuel/view.tsx` (`ASUM_PERIODS`), `screens/grid/popups/FuelAlertSummary.tsx` (`counts`).

### Data / backend
None.

## P-0129 · Centralized Tracking · Fuel level badge on the pin and "Fuel:" line in the vehicle tray
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 26
- **Status in the prototype:** Done (25 Dec 2026)

### Prompt
Centralized Tracking: pins had no fuel badge and the vehicle tray ("Show vehicle details") had no fuel line, unlike
Map View and Live Track.

After, for vehicles **with a fuel sensor and a reading**:
- **Pin** (small map and full view): the same tank level badge as Map View / Live Track pins, above the ring (fuel %,
  coloured by level). The pin tooltip adds the fuel after status and speed.
- **Vehicle tray**: a line **"Fuel: {L} L · {pct}%"** (Arabic "الوقود: … لتر · …%"), coloured like the badge, with the
  full text on hover.
- **History tile (replay)**: the badge, the tooltip ("Fuel {l} L · {pct}%" / "الوقود {l} لتر · {pct}%") and the tray
  line show the level **at the replay moment**. Only today and yesterday have fuel data; older days show no fuel.
Vehicles without a fuel sensor show no badge and no line.

### Acceptance checks
1. Add a vehicle with a fuel sensor to Centralized Tracking: its pin shows the fuel % badge as in Map View; "Show
   vehicle details" shows "Fuel: 58 L · 48%".
2. Replay today's history: the badge and line change with the playback.
3. A vehicle without a sensor: no badge, no Fuel line.

### Prototype reference
- `screens/central/tiles.tsx`, `screens/central/tileDetails.tsx`, `screens/central/map.tsx` (`VehicleMarker.fuel`),
  `screens/central/fleet.ts`.

### Data / backend
Real last fuel reading of the vehicle (live state); demo fuel series in the prototype.

## P-0130 · Tracking › Track History · Fuel Drain marked on the Fuel Monitoring chart
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 27
- **Status in the prototype:** Done (25 Dec 2026)

### Prompt
Tracking › Track History › **Fuel Monitoring chart**: only Refuel (green) and Theft (red) were marked.

After: each Fuel Drain is marked with a **dashed orange vertical line (#E8590C) and an orange dot** on the level line,
at the drain's start (or at the window's start when it began earlier). Hovering the dot shows "Fuel drain · {time} ·
{the drain description of P-0122}". The legend adds **"Fuel drain"** (Arabic "استنزاف الوقود") with an orange dot.

### Acceptance checks
1. Open Track History for a vehicle and day with a Fuel Drain alert: the chart shows the orange marker and the legend
   lists Fuel drain; the hover text matches the alert.

### Prototype reference
- `screens/tracking/fuel.tsx` (`DRAIN_COLOR`, `drains`), `screens/tracking/locales/*` (`fuel.lgDrain`).

### Data / backend
Drain events from the fuel alerts (`telemetry.alerts`).

## P-0131 · Fuel screens (Arabic) · Report cells, sensor values and alert texts in Arabic
- **Date / by:** 25 Dec 2026 · Irfan (dev/irfan)
- **Source:** Bug sheet "New Application Bug", tab "Fuel", S.No 32
- **Status in the prototype:** Done (25 Dec 2026)

### Prompt
In Arabic, some fuel text stayed in English. After:
- **Fuel alert descriptions** on the Alerts page, the Dashboard and Fuel Details are in Arabic (P-0122).
- **Reports › Fuel Summary** cells: Fuel Level / Begin / End Level read "120.5 لتر · 40%"; the **Sensor** column shows
  the sensor type and calibration translated ("{type} · {calibration}" through the report's value texts).
- Event names in the Fuel Event Log in Arabic (P-0117).

### Acceptance checks
1. Switch to Arabic, open Reports › Fuel Summary: no English units or sensor words in the cells.
2. Dashboard Today Fuel Alerts and Fuel Details Today Alerts show Arabic descriptions.

### Prototype reference
- `screens/reports/definitions.tsx` (`levelCell`, Sensor column), `screens/shared/fuelAlertText.ts`.

### Data / backend
None. The bug sheet's other items for this row (fuel type values in Fuel Configuration, the "Manage module"
breadcrumb) were not changed in this step.

## P-0132 · Fuel screens · Fuel litres always with exactly 2 decimals
- **Date / by:** 28 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (28 Dec 2026)
- **Status in the prototype:** Done (28 Dec 2026)

### Prompt
GPS Vehicle Tracking. Fuel quantities in litres were shown as whole numbers or with one decimal ("92 L", "100.2 L").

After: **every fuel quantity in litres is shown with exactly 2 decimals**, Western digits, thousands with a comma:
"100.24 L", "92.00 L", "1,250.50 L" (Arabic unit "لتر"). Calculations keep the second decimal (litres are rounded to
0.01 L, not to whole litres). Applies to:
- Dashboard › Fuel tab (all cards, tables, tooltips) and Grid View › Fuel details pop-up (Day-wise status, Fuel Flow,
  Fuel Activity, Fuel Loss, Fuel Trends, Fuel Section) and the vehicle card back;
- the fuel alert descriptions of P-0122 (all litre values; **this replaces P-0122's "at most one decimal" for
  litres**; km/L and km keep one decimal);
- Alerts page fuel card, Map View / Centralized Tracking fuel tooltips ("{l} L of {cap} L"), Track History fuel chart
  tooltips;
- Manage › Fuel Configuration grid (Tank capacity, Fuel decrease threshold, Minimum fuel level) and Manage › Alert
  Configuration fuel thresholds in L (Review, list, escalation lines; e.g. "≥ 50.00 L") and the tank message of
  P-0123 ("At most 80.00 L …");
- every litre column of the Fuel Reports (P-0133).
Display only: saved values and the edit forms keep the value as typed. Percentages stay whole numbers.

### Acceptance checks
1. Open Dashboard › Fuel, Fuel Details, Alerts, Map View, Track History and the Fuel Reports: every litre value has two
   decimals ("45.00 L", not "45 L").
2. Manage › Fuel Configuration shows "80.00" for an 80 L tank; editing it still shows the saved "80".
3. A km/L value in a High Consumption alert still has one decimal.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/shared/fuel.ts` (`r2`, `litres2`),
  `screens/shared/fuelAlertText.ts`, `screens/manage/alerts/escalation.tsx` (`shownValue`),
  `screens/manage/modules/fuelConfig.tsx` (`L2`), `screens/map/fuel.ts`, `screens/dash/fuel/view.tsx`.

### Data / backend
None (display rule; the backend should keep litres to at least 2 decimals).

## P-0133 · Reports › Fuel Reports · Columns of "Fuel Reports Format 1"
- **Date / by:** 28 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's sheet "Fuel Reports Format 1" (its Final column, in order, sentence case, spelling fixed)
- **Status in the prototype:** Done (28 Dec 2026)

### Prompt
Reports › Fuel. The ten fuel reports get these columns, **in this order** (litre columns per P-0132; costs in the
company currency; "—" when missing). Every vehicle report starts with **Plate no · Operator name · Operator contact no**
(Arabic as the report's column texts); "Tank capacity" is the vehicle's Fuel Tank Capacity (L).

1. **Fuel Summary Report** (one day): Plate no, Operator name, Operator contact no, Tank capacity, Begin level, End
   level, Fuel refilled, Refilled cost, Fuel consumed, Consumed cost, Distance, Min / max threshold (**litres only**,
   "12.00 L / 76.00 L"; replaces the "{min}% / {max}%" of P-0120), Threshold status, Avg KMPL, Theft, Theft cost, Drain,
   High consumption, High consumption cost, Idle consumption, Idle consumption cost, Date. Levels in litres only;
   Begin + Fuel refilled − Fuel consumed − Theft = End level.
2. **Fuel Consumption Report:** Plate no, Operator name, Operator contact no, Tank capacity, Yesterday fuel cost (P-0136),
   Fuel consumed, Consumed cost, Distance, Avg KMPL, Theft, Theft cost, High consumption, High consumption cost, Idle
   consumption, Idle consumption cost, Date.
3. **Refuel Report:** Plate no, Operator name, Operator contact no, Tank capacity, Begin level (the day's), Level before,
   Refilled litres, Refilled cost, Level after, End level (the day's), Date & time (no Location column).
4. **Idle Fuel Report:** Plate no, Operator name, Operator contact no, Date, Begin level, Idle fuel consumed, Idle fuel
   consumed cost, End level.
5. **Fuel Theft Report:** Plate no, Operator name, Operator contact no, Date & time, Begin level, Level before, Level
   after, Theft litres, Theft cost, End level, Vehicle status (P-0113).
6. **Fuel Drain Report:** Plate no, Operator name, Operator contact no, Tank capacity, Assigned drain threshold
   ("1.00 L (1%)", P-0114), Actual drained level (litres left in the tank when the drain was detected, P-0115),
   Drained from, Drained until (the level stays flat to the end of the completed day), Drained duration (h), Date &
   time.
7. **Fuel Cost Report:** Plate no, Operator name, Operator contact no, Tank capacity, Date, Company fuel price (Manage ›
   Fuel Pricing: the city's price, else the default price, without the vehicle's own price), Fuel refilled cost, Fuel
   consumed cost, Idle fuel consumed cost, Theft cost, High consumption cost, Total spent litres, Total spent cost.
   **Total spent = fuel consumed + theft** (idle and high consumption are already part of the fuel consumed). The costs
   use the vehicle's own price when it has one.
8. **High Fuel Consumption Report:** Plate no, Operator name, Operator contact no, Tank capacity, Date, Yesterday fuel
   cost per litre, Distance, Avg KMPL, High consumption (litres over the Mileage target for the distance; the former
   "Excess fuel"), High consumption cost. Filter "Excess at least (%)" unchanged.
9. **Fuel Event Log Report:** Plate no, Operator, Event, Litres, Level before (L), Level after (L), Level before (%),
   Level after (%), Location, **Date & time moved to the end**.
10. **Fuel Pricing Change Report:** Region name (a vehicle's own price shows "Vehicle {plate}"; a region change shows
    "old → new"), Price per litre ("old → new"; Added shows the new price, Deleted "old → —"), Modified by, Modified
    time, Effective from ("old → new"). The Action and Changed in filters stay.

New English column texts: Begin level, End level, Fuel refilled, Refilled cost, Consumed cost, Min / max threshold,
Threshold status, Avg KMPL, Drain, High consumption, High consumption cost, Idle consumption, Idle consumption cost,
Yesterday fuel cost, Yesterday fuel cost per litre, Level before, Level after, Refilled litres, Theft litres, Vehicle
status, Assigned drain threshold, Actual drained level, Drained from, Drained until, Drained duration, Company fuel
price, Fuel refilled cost, Total spent litres, Total spent cost, Region name, Modified by, Modified time, Tank
capacity, Effective from (Arabic texts in `reports/locales/ar.ts`, keys `f1*`).

### Acceptance checks
1. Generate each of the ten reports: the columns appear in the order above with these names.
2. Fuel Summary: Begin level + Fuel refilled − Fuel consumed − Theft = End level for every row.
3. Fuel Cost: Total spent cost = Fuel consumed cost + Theft cost.
4. Change a city's fuel price and open the Fuel Pricing Change Report: "Region name", "old → new" price, who and when,
   Effective from.

### Prototype reference
- `screens/reports/definitions.tsx` (`FUEL_REPORTS`, helpers `plateNo`, `opName`, `opContact`, `tankCap`, `levelL`,
  `litreQty`, `cost`, `price`), `screens/reports/fuelDemo.ts`, `screens/reports/locales/*`.

### Data / backend
Operator name and contact from the vehicle's operator; tank capacity `gps.vehicle_details.tank_capacity_l`; prices from
Manage › Fuel Pricing; the fuel figures are demo in the prototype and come from real readings / alerts in the QA
application.

## P-0134 · Reports · "KMPL" instead of "km/L" in column names
- **Date / by:** 28 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (Fuel Reports Format 1)
- **Status in the prototype:** Done (28 Dec 2026)

### Prompt
Report column names use **"KMPL"**: "Mileage (km/L)" → **"Mileage (KMPL)"**, "Mileage target (km/L)" → **"Mileage
target (KMPL)"**, "Difference (km/L)" → **"Difference (KMPL)"**, and the new **"Avg KMPL"** (P-0133). Values and other
screens are unchanged.

### Acceptance checks
1. No report column name contains "km/L".

### Prototype reference
- `screens/reports/locales/en.ts` (`mileage`, `frC9`, `frC10`).

### Data / backend
None.

## P-0135 · Reports · No dot after "no" in column names
- **Date / by:** 28 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (Fuel Reports Format 1)
- **Status in the prototype:** Done (28 Dec 2026)

### Prompt
Report column names: "Vehicle no." → **"Vehicle no"**, "IMEI no." → **"IMEI no"**, "SIM no." → **"SIM no"**, "Operator
contact no." → **"Operator contact no"**, "Contact no." → **"Contact no"**. Arabic unchanged.

### Acceptance checks
1. No report column name ends with "no.".

### Prototype reference
- `screens/reports/locales/en.ts`.

### Data / backend
None.

## P-0136 · Reports › Fuel Reports · Each day priced with that day's fuel price; "Yesterday fuel cost"
- **Date / by:** 29 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (29 Dec 2026)
- **Status in the prototype:** Done (29 Dec 2026; unit tests in `shared/fuelPrice.test.ts`)

### Prompt
Reports › Fuel. Every cost in a report row was worked out with **today's** fuel price.

After: each row is priced with the **fuel price in force on that row's day** (the price whose date and time had started
by the end of that day; Manage › Fuel Pricing prices by date and time). A price that starts later is never used for an
earlier day; a price dated in the future is never used. A vehicle's own price applies on every day. The price column is
named **"Yesterday fuel cost"** (Fuel Consumption Report) and **"Yesterday fuel cost per litre"** (High Fuel
Consumption Report) (Arabic in `reports/locales/ar.ts`, `f1PricePerL`, `f1PricePerLDay`).

### Acceptance checks
1. Add a price of 1.50 from 1 Dec and 1.80 from 20 Dec: a report row for 10 Dec uses 1.50, one for 21 Dec uses 1.80.
2. A vehicle with its own price 2.25 uses 2.25 on every day.

### Prototype reference
- `screens/shared/fuel.ts` (`fuelCost(…, when)`), `screens/reports/fuelDemo.ts`, `screens/shared/fuelPrice.test.ts`.

### Data / backend
Price history from the fuel pricing table (rate, from date and time); the QA backend picks the price per row's day.

## P-0137 · Reports › Fuel Event Log · Wider Event column
- **Date / by:** 29 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (29 Dec 2026)
- **Status in the prototype:** Done (29 Dec 2026)

### Prompt
Reports › Fuel Event Log Report: the **Event** column is 220px wide so the longest pill, "Fuel Sensor Disconnected",
fits without being cut.

### Acceptance checks
1. A Fuel Sensor Disconnected row shows the whole pill text in English and Arabic.

### Prototype reference
- `screens/reports/definitions.tsx` (`fuelPill('event', 'Event', 220, …)`).

### Data / backend
None.

## P-0138 · Admin Console › Hardware Catalogue · Garbled characters, and a reason when the Interface list is empty
- **Date / by:** 29 Dec 2026 · Aravinth (dev/aravind)
- **Source:** the developer's request (screenshot): the Interface field of Add Sensor Model shows "Chooseâ€¦" and no interfaces
- **Status in the prototype:** Done (checked in the browser on 29 Dec 2026)

### Prompt
**Point 2 was replaced the same day by P-0139**, which removes the Interface field. Apply only point 1 if you apply both.

Admin Console › Hardware Catalogue › a device model.

**1. Garbled characters (prototype only, probably nothing to do).** One prototype source file was saved with the
wrong text encoding, so "…", "—", "·", "’" and "–" showed as "â€¦", "â€”" and similar in the device model's
sections. The developer's QA screenshot shows "Choose…" correctly. Only check that no such characters appear.

**2. Sensor Compatibility › Add Sensor Model › Create new model › Interface.** The list offers only the
interfaces switched on for this device model (Interfaces & I/O tab). Keep that rule. When the model has none
switched on, the list holds only "Choose…" with no reason given. Now show this help text under the field:
"This device model has no interfaces yet. Switch one on in the Interfaces & I/O tab first."
With at least one interface switched on, no help text shows. Saving without an interface is still refused.
No Arabic text was added.

### Acceptance checks
1. Open a device model with no interfaces (e.g. a new one) › Add Sensor Model › Create new model: Interface shows
   "Choose…" and the help text above.
2. Open a model with interfaces (e.g. FMC130 with DI, DO, AI, 1-Wire, BLE): all of them are listed, no help text.
3. Open every tab of the device model: empty values show "—", never "â€”".

### Prototype reference
- `apps/admin-console/src/pages/hardware/ModelSections.tsx`: `ModelSensors` (help text); characters repaired in the whole file.

### Data / backend
None.

## P-0139 · Admin Console › Hardware Catalogue and Customer app › Manage › Vehicle · Devices and sensors come from the Hardware Catalogue
- **Date / by:** 29 Dec 2026 · Aravinth (dev/aravind)
- **Source:** the developer's written specification and approved mockup (29 Dec 2026), and the later decision that the customer, not the platform, chooses the interface
- **Status in the prototype:** Done (checked in the browser on 29 Dec 2026 with saves held back, see Data / backend)

### Prompt
You are working on the GPS platform application: the Admin Console, the Customer app and the backend.

Connect the Admin Console's **Hardware Catalogue** to the Customer app's **Manage › Vehicle** form, end to end. Hardware is set up once in the Admin Console. Customers then choose from it, with no hardware lists in the code and no copies per customer.

- Keep every other screen, flow, permission and business rule. Do not change unrelated modules.
- Vehicles already saved must keep opening and saving exactly as they are.
- First compare this prompt with the application's current code and tables, and report the differences. Confirm with the owner before any database migration.
- Add the texts in English and Arabic (section 6). Follow the application's own workflow and design system.

#### 1. The flow

1. The Platform Admin adds a device model, switches on its interfaces and adds its compatible sensor models.
2. The Platform Admin links the device model to one or more products.
3. Every customer who has one of those products can choose the device in Manage › Vehicle at once.
4. The customer chooses, each choice narrowing the next: **Device manufacturer → Device model → Interface and port → Sensor category → Sensor make → Sensor model**.

| Question | Rule |
|---|---|
| Which devices does a customer see? | Models linked to a **vehicle** product the customer has: bought directly, in a package or as an add-on. Nothing from products they do not have. The backend must apply this too, not only the screen. |
| Which statuses are offered? | All except Inactive and Deferred, for device models and sensor models. Draft is offered. |
| Does a sensor need its own add-on? | No. A customer who can use the device sees all its compatible sensors. |
| What if hardware is unlinked or removed later? | Vehicles that have it keep it, with a notice. Other vehicles cannot choose it. |

#### 2. Admin Console › Hardware Catalogue › device model

##### 2.1 Interfaces & I/O
- **Switch at the top:** "This device needs no external sensors", with the text "For plug-and-play trackers and dashcams. The vehicle form then hides the sensor section." It saves at once. Messages: "No external sensors needed" (on), "Sensors can be added" (off).
- **Sensors per port**, for RS485 and 1-Wire only: a number with **Apply**. Help text: "How many sensors a customer can add on one port."
  - Whole number from 1 to 64. Otherwise: "Sensors per port: enter a whole number from 1 to 64."
  - It applies to all ports of that interface, and a port added later gets the same value. **4** is used until one is set.
- **Bluetooth** counts as one port. Its number of connections is the number of sensors it can take.
- Digital input, Digital output, Analog input and RS232 take one sensor per port.
- Interfaces and ports stay in the Admin Console: the vehicle form needs them to show the right rows.

##### 2.2 Sensor Compatibility › Add Sensor Model
- **Remove the Interface field** from both "Existing model" and "Create new model". Do not ask for a port or channel here either.
- **Create new model** has Sensor category, Maker and Model, all required. If one is empty: "Fill in Sensor category, Maker and Model."
- **Sensor category** is a list: the Sensor Category master list plus categories already used by sensor models, in alphabetical order. The last entry, "New category…", opens a "New category" box.
  - A new category joins the master list.
  - A category typed again in different capitals uses the existing one.
- **Existing model:** if the chosen sensor has no category, ask for it before saving ("Choose the sensor category.").
- The same sensor can be added to a device only once: "This sensor is already added to this device."
- **Line above the table**, by number of linked products:
  - None: "Not linked to a product yet, so no customer can choose this device. Link it under By Product."
  - One: "Customers with the linked vehicle product can choose this device and its compatible sensors in Manage › Vehicle. Changes here show there at once."
  - More: the same sentence with "any of the N linked products (vehicle products)".
- **Table:** add a **Category** column. Remove the **Interface** and **Port / Channel** columns. A sensor that older data lists once per interface shows as one row.

##### 2.3 Which interfaces a sensor appears under
The platform no longer says how a new sensor connects, so:
- **Sensor with a known interface** (existing catalogue data): the customer sees it only under that interface. Keep this data.
- **Sensor without a known interface** (every new one): the customer sees it under **every interface the device has**, and chooses the right one.

Known effect, please keep it in mind: for a new sensor the system cannot warn about a wrong interface. A new fuel sensor also appears in the Digital input list.

##### 2.4 Confirmations before removing
- **Remove a sensor:** title "Remove <sensor>?". Text: "It is no longer compatible with this device. The sensor model stays in the catalogue."
- **Unlink a device model from a product:** say which customers can no longer choose it.
- **Switch an interface off:** the sensors stay in the device's list. If some of them can connect only through this interface, say how many customers can no longer choose.
- All three show the number of vehicles: "1 vehicle uses it. It keeps it; other vehicles can no longer choose it.", "N vehicles use it. They keep it; other vehicles can no longer choose it." or "No vehicle uses it." Cancel changes nothing.

#### 3. Customer app › Manage › Vehicle › Tracking Options

All other parts of the form stay as they are: General, Assignment, Map & Geofence, Fuel, Temperature Monitoring, trailers and Dashcam fields.

##### 3.1 Device
- **Device manufacturer** and **Device model** list only what the customer may use (section 1). Trackers and dashcams have separate lists.
- Choosing a manufacturer narrows the models. Choosing an IMEI fills in its manufacturer and model.
- **Interface** (new list): "All supported interfaces" or one of the device's interfaces. It only filters what is shown below and is not saved. When one is chosen: "Shows only this interface below."

##### 3.2 Sensor rows
Sections in this order, only for interfaces the device has: Digital I/O (inputs, then outputs), Analog I/O, 1-Wire, Bluetooth sensor, RS232, RS485.

- **Each row:** port, Sensor category, Sensor make, Sensor model.
  - Make is locked until a category is chosen, and model until a make is chosen.
  - A new category clears make and model. A new make clears the model.
  - When only one make or model is left, it is filled in.
- **Digital input / output, Analog, RS232:** one row per port. An empty row is allowed and is not saved.
- **1-Wire, Bluetooth, RS485:** start with one row. **+ Add More** adds a sensor up to ports × sensors per port, then it is disabled with "<interface> is full: N sensors at most."
  - With more than one port the customer chooses the port. Full ports cannot be chosen.
  - A row can be removed when there is more than one.
- **Extra fields:** Reverse for digital rows (hidden for Engine). Analog input unit, Min and Max for Analog. Min and Max for 1-Wire and Bluetooth.
- **New vehicle:** Digital input 1 starts as **Engine** when the device has a compatible engine / ignition sensor. Bulk Upload does the same.

##### 3.3 Fuel monitoring
- The Fuel monitoring block opens for a fuel sensor on **any** interface, for example RS485. Before, it opened only for some of them.
- Its Device manufacturer and Device model come from the chosen sensor and are read-only, with "From the sensor above".
- With two fuel sensors the block shows once, under the first. The second shows "Uses the fuel monitoring settings of the first fuel sensor."
- The existing rule for mandatory fuel detection fields (customers with Fuel Monitoring) now applies to a fuel sensor on any interface.

##### 3.4 Messages when there is nothing to choose

| Situation | Text |
|---|---|
| No device linked to the customer's products | "No device model is linked to your products yet. Contact your provider." |
| No dashcam linked | "No dashcam model is linked to your products yet. Contact your provider." |
| No model chosen yet | "Choose a device model. Its interfaces and compatible sensors appear here." |
| Device needs no sensors | "<device> works without external sensors. Nothing to set up here." |
| Device has no interfaces | "No interfaces are set up for <device> yet. You can save the vehicle now and add sensors later." |
| Interface has no compatible sensors | "No compatible sensors are set up for <interface> on this device yet." |

##### 3.5 Checks when saving
The save is refused, the form scrolls to the problem and the row shows the reason. The backend makes the same checks.

- "Choose a device model first, or remove this sensor."
- "<device> does not support <interface>. Remove this sensor or choose another device."
- "<device> has no <interface> <port>. Remove this sensor or choose another device."
- "<sensor> is not compatible with <device> through <interface>. Remove this sensor or choose another device."
- "<interface> <port> is full (N at most)."
- "Choose a sensor make." and "Choose a sensor model." (shown only after Save is pressed)
- Min must be lower than Max (existing text).

When the customer changes the device, sensors that no longer fit are **not deleted silently**. They are listed above the rows in red with the reason and a remove button.

#### 4. Vehicles already saved

- **Sensors saved before this change** have no make or model. Show them above the rows with the label "Saved earlier" and "Saved before this change, without a make or model. It is kept as it is." The vehicle saves without changing them.
- **A saved sensor no longer in the catalogue** stays: "No longer in the Hardware Catalogue for this device. It stays on this vehicle until you remove it." This applies only while the vehicle keeps the same device.
- **A saved device no longer offered** stays: "This device is no longer offered with your products. The vehicle keeps it, but other vehicles cannot choose it."
- Trailers follow the same rules, including trailers saved in the old format.

#### 5. Other screens to keep in step

- **Multi-Edit:** when no sensor is chosen, each vehicle keeps its own sensors.
- **Fuel Configuration:** with one vehicle picked, its sensor make and model are read-only from the vehicle's sensor.
- **Manage › Device form:** manufacturer and model lists offer the customer's models, plus the models of devices the customer already has.
- **Alerts, Grid, Map, Tracking and vehicle Details** must keep recognising ignition, fuel, temperature and the other inputs. Check every place that recognises a sensor by its saved name:
  - a fuel sensor counts on any interface except digital;
  - a temperature sensor also counts on the serial ports.

#### 6. Arabic texts

| English | Arabic |
|---|---|
| Interface | الواجهة |
| All supported interfaces | جميع الواجهات المدعومة |
| Shows only this interface below. | تُعرض أدناه هذه الواجهة فقط. |
| Sensor category | فئة الحساس |
| Select category... | اختر الفئة... |
| Sensor make | الشركة المصنّعة للحساس |
| Select make... | اختر الشركة المصنّعة... |
| Sensor model | طراز الحساس |
| Select model... | اختر الطراز... |
| No device model is linked to your products yet. Contact your provider. | لا يوجد طراز جهاز مرتبط بمنتجاتك بعد. تواصل مع مزوّد الخدمة. |
| No dashcam model is linked to your products yet. Contact your provider. | لا يوجد طراز كاميرا مرتبط بمنتجاتك بعد. تواصل مع مزوّد الخدمة. |
| This device is no longer offered with your products. The vehicle keeps it, but other vehicles cannot choose it. | لم يعد هذا الجهاز متاحًا مع منتجاتك. تحتفظ به المركبة، لكن لا يمكن اختياره لمركبات أخرى. |
| Choose a device model. Its interfaces and compatible sensors appear here. | اختر طراز الجهاز لتظهر هنا واجهاته والحساسات المتوافقة معه. |
| {{device}} works without external sensors. Nothing to set up here. | يعمل {{device}} دون حساسات خارجية. لا يوجد ما يلزم إعداده هنا. |
| No interfaces are set up for {{device}} yet. You can save the vehicle now and add sensors later. | لم يتم إعداد واجهات لجهاز {{device}} بعد. يمكنك حفظ المركبة الآن وإضافة الحساسات لاحقًا. |
| No compatible sensors are set up for {{iface}} on this device yet. | لم يتم إعداد حساسات متوافقة مع {{iface}} على هذا الجهاز بعد. |
| {{iface}} is full: {{n}} sensors at most. | اكتمل عدد حساسات {{iface}}: {{n}} كحد أقصى. |
| Saved earlier | محفوظ سابقًا |
| Saved before this change, without a make or model. It is kept as it is. | حُفظ قبل هذا التغيير دون شركة مصنّعة أو طراز، ويبقى كما هو. |
| No longer in the Hardware Catalogue for this device. It stays on this vehicle until you remove it. | لم يعد في دليل الأجهزة لهذا الجهاز. يبقى على هذه المركبة حتى تزيله. |
| From the sensor above | من الحساس أعلاه |
| Uses the fuel monitoring settings of the first fuel sensor. | يستخدم إعدادات مراقبة الوقود لأول حساس وقود. |
| Digital input | المدخل الرقمي |
| Digital output | المخرج الرقمي |
| Analog input | المدخل التناظري |
| Choose a device model first, or remove this sensor. | اختر طراز الجهاز أولًا أو أزل هذا الحساس. |
| {{device}} does not support {{iface}}. Remove this sensor or choose another device. | لا يدعم {{device}} واجهة {{iface}}. أزل هذا الحساس أو اختر جهازًا آخر. |
| {{device}} has no {{iface}} {{n}}. Remove this sensor or choose another device. | لا يحتوي {{device}} على {{iface}} {{n}}. أزل هذا الحساس أو اختر جهازًا آخر. |
| {{sensor}} is not compatible with {{device}} through {{iface}}. Remove this sensor or choose another device. | الحساس {{sensor}} غير متوافق مع {{device}} عبر {{iface}}. أزل هذا الحساس أو اختر جهازًا آخر. |
| {{iface}} is full ({{n}} at most). | اكتمل {{iface}} ({{n}} كحد أقصى). |
| Choose a sensor make. | اختر الشركة المصنّعة للحساس. |
| Choose a sensor model. | اختر طراز الحساس. |

Names in double braces are filled in by the application. The Admin Console texts are in English, as the rest of the Admin Console in the prototype.

### Acceptance checks
Run the project's lint, type check and tests, add tests for the rules in sections 1 to 4, then check in the browser with test records made for this purpose:

1. **Admin:** Add Sensor Model has no Interface field on either tab, and the table has no Interface column.
2. **Admin:** create a sensor without a category: refused. With a new category: saved, and the category is in the list next time.
3. **Admin:** add the same sensor twice to one device: refused.
4. **Admin:** remove a sensor that one vehicle uses: the confirmation says "1 vehicle uses it…".
5. **Customer with the product:** the newly linked device is in the list. **Customer without the product:** it is not, and a direct call to the backend does not return it either.
6. **Customer:** a new sensor without a known interface appears under each of the device's interfaces. A sensor known as RS485 appears only under RS485.
7. **Customer:** choose a fuel sensor on RS485: the Fuel monitoring block opens with its make and model read-only.
8. **Customer:** set RS485 to 1 port with 2 sensors: after two sensors, + Add More is disabled.
9. **Customer:** save, reopen: device, sensors, ports and limits are the same.
10. **Customer:** change to a device without RS485: the sensor is shown in red with the reason, and Save is refused until it is removed.
11. **Existing vehicle:** open and save one from before the change: nothing in it changes, and its alerts and live screens still work.
12. **Existing vehicle:** remove its sensor from the catalogue: the vehicle keeps it and still saves.
13. A device that needs no external sensors shows no sensor rows and saves.
14. Trailer, Dashcam, Multi-Edit, Bulk Upload, Fuel Configuration and the Device form still work (section 5).
15. Add a vehicle and a device: the number of records goes up by one and no existing record changes.
16. The form in Arabic (right to left) and at phone width: nothing is cut off, no sideways scrolling.

When you finish, list what you changed, what you could not check, and every difference from this prompt.

### Prototype reference
- Admin Console, `apps/admin-console/src/pages/hardware/`: `ModelInterfaces.tsx`, `ModelSections.tsx`, `ProductHardware.tsx`, `vehicleUse.tsx`.
- Vehicle form, `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/modules/`: `deviceCatalogue.ts` (all rules, with tests), `vehicleSections.tsx`, `source.ts`, `defs.tsx`, `fuelConfig.tsx`.
- Starter data: `db/migrations/core/054_vehicle_sensor_catalogue.sql`.

**Interface in the prototype:** its database requires an interface on every row of `device_sensor_compatibility`, so the prototype stores the first one that fits and ignores it. What decides is the sensor model's own list (`sensor_interfaces`): empty means every interface. A real application can simply make the column optional.

### Data / backend
Use the application's existing tables where they fit. What has to be stored:

| Information | Where the prototype stores it |
|---|---|
| Ports of an interface | `device_interfaces.count` |
| Sensors per port | `device_channels.settings.max_devices` |
| "Needs no external sensors" | A row in `device_model_specs`: "External sensors" = "Not needed". A yes/no column on the device model is cleaner. |
| Compatible sensors of a device | `device_sensor_compatibility`. **The interface becomes optional**; empty means every interface of the device. |
| Sensor category | `sensor_models.category`, with the "Sensor Category" master list |
| Sensor on each vehicle input | The prototype keeps it in the vehicle's `asset_info`. In the real application add the sensor model to `vehicle_io` and allow several sensors on one port. |

- Keep saving the existing input name (for example "Engine", "Fuel Level Sensor (LLS)", "Temperature Sensor") next to the sensor model, so alerts and live screens keep working.
- **Starter data:** the master list needs Fuel Level Sensor, Temperature Sensor, Engine, Door Sensor, A/C, Seatbelt, Panic Button, Relay / Immobilizer, Load / Weight Sensor, Driver Identification and Vibration / Shock Sensor. Give every sensor model a category, and add an "Ignition wire" sensor if there is none.
- **Before going live** the owner must fill in interfaces and compatible sensors for every device model in use. A model without them offers no sensors.
- **New record numbers:** check that a new vehicle, device or SIM card can never get an ID already in use. In the prototype database the ID counters were behind, and saving a new vehicle overwrote an existing one. Adding a record must create a new one or fail, never replace.
- In the prototype, starter data and the ID counters are in migration 054 (core change request 038).

## P-0140 · Manage › Vehicle and Manage › Fuel Configuration · Four fields removed from Fuel monitoring
- **Date / by:** 29 Dec 2026 · Aravinth (dev/aravind)
- **Source:** the developer's request with a screenshot (29 Dec 2026)
- **Status in the prototype:** Done (29 Dec 2026)

### Prompt
In the **Fuel monitoring** block, remove these four fields:

1. Device model ID
2. Device manufacturer
3. Device model
4. Fuel level reporting interval

Remove them in both places that show the block: Add / Edit Vehicle (Tracking, under the fuel sensor, also for a trailer and in Multi-Edit) and Add / Edit Fuel Configuration (also in Multi-Edit).

The remaining fields, three per row on a wide screen:
- Row 1: Fuel tank shape / type (with + Add), Fuel sensor type, Fuel consumption source.
- Row 2: Fuel sensor calibration status, Calibrate fuel.
- Below, unchanged: Fuel data configuration.

**Rules:**
- The Device manufacturer and Device model of the **tracker**, at the top of Tracking, stay.
- The make and model of the fuel sensor are chosen only in the sensor row above the block. This replaces the read-only make and model of P-0139 (section on the Fuel monitoring block and acceptance check 7), and the field order of P-0022.
- Values already saved in the four fields are kept when a vehicle is saved. They are only no longer shown in the forms.
- The grid column "Device model ID" of Vehicle and of Fuel Configuration stays as it is, and shows the saved values.

No new text, in English or Arabic.

### Acceptance checks
1. Add Vehicle, choose a tracker and a fuel sensor: the Fuel monitoring block opens without the four fields. The tracker's own Device manufacturer and Device model are still there.
2. Add and Edit Fuel Configuration: the four fields are not shown.
3. Edit a vehicle that has a saved Device model ID and save it: the grid still shows that ID.
4. Calibrate fuel, + Add for the tank shape and Fuel data configuration work as before.
5. Arabic and phone width: nothing is cut off.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/modules/`: `vehicleSections.tsx` (`FUEL_FIELDS`, `FuelMonitoring`), `fuelConfig.tsx`.

### Data / backend
No table change. Do not delete the saved values.

## P-0141 · Dashboard › Temperature · Top 10 Operator Performance with an Overall Operator Performance card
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

## P-0142 · Dashboard › Temperature · Six Overall / Top 10 cards: same height, own date each, info line instead of captions, scroll fix
- **Date / by:** 28 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer's request: "these six cards need to be the same height; Overall Operator Performance's
  chart has too much blank space; 'Temp in control' / 'Time out of range' is repeated in every single card, show
  information there like the Fuel tab cards; with the mouse on Top 10 Operator Performance the page can't scroll;
  shorten the label to 'Temp. in control'", then "when I change the date in an Overall or Top 10 card, the card
  beside it changes too; every card needs its own date".
- **Status in the prototype:** Done (checked in the browser on 28 Dec 2026, English and Arabic)
- **Changes:** P-0141 (shared date per row, column label "Temperature in control", 380 px / stretched cards).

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

## P-0143 · Manage › Alert Configuration · Critical Temperature name, and temperature alerts use the company's Temperature Rules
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

## P-0144 · Manage › Temperature Setup and Cargo Profile · Forms scroll inside the drawer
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

## P-0145 · Dashboard › Temperature · Real-Time Temperature Status legend colours back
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

## P-0146 · Dashboard › Temperature · Top 10 Vehicle Performance info line in plain words
- **Date / by:** 28 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer: "Ideal ±1.3°C is not understandable", then "Avg. 1.3°C / from ideal": "still can't understand".
- **Status in the prototype:** Done (checked in the browser on 28 Dec 2026, English and Arabic)
- **Changes:** P-0142 (item 3, the Top 10 Vehicle Performance line "Ideal ±1.3°C").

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

## P-0147 · Manage › Vehicle · Temperature Setup inside the vehicle form
- **Date / by:** 29 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer: "for temperature sensor in vehicle adding, when temperature sensor clicks there itself all temperature sensor configuration should be get, in separate also it can have, refer the fuel monitoring".
- **Status in the prototype:** Done (checked in the browser on 29 Dec 2026, English and Arabic; the save itself could not be run on the developer's database because migration 045 `core.user_activity` is missing there, which makes every vehicle save fail)
- **Changes:** extends the "Temperature sensor installed" question (P-0110).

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

## P-0148 · Manage › Vehicle · Temperature sensor decided by the Tracking input (Yes / No question removed)
- **Date / by:** 29 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer: "temp installed yes or no option itself not needed, because in 1-Wire or Bluetooth if it's selected temperature then there itself can configure … how will the temperature-sensor-only vehicles show in the Temperature Setup manage module?"
- **Status in the prototype:** Done (checked in the browser on 29 Dec 2026, English and Arabic; saving could not be run on the developer's database, see P-0147)
- **Changes:** P-0110 (the "Temperature sensor installed" Yes / No question) and P-0147 (where the setup is shown).
- **At merge with P-0139 (30 Dec 2026):** P-0139 replaced the fixed 1-Wire and Bluetooth rows with sensor rows from the Hardware Catalogue. A vehicle now has a temperature sensor when one of its tracker sensor rows is a temperature sensor: a sensor of a category containing "Temperature" on any interface except Digital input / output, or a saved 1-Wire "Temperature Sensor" / Bluetooth "Temperature / Humidity" input. Everything else in this entry is unchanged. Open point for the developer: the empty text below still names the old 1-Wire / Bluetooth inputs.

### Prompt
GPS Vehicle Tracking › Manage › Vehicle › Add / Edit Vehicle.
- **Removed:** the **Temperature Monitoring** section with "Temperature sensor installed" (Yes / No). The form's step bar no longer has it.
- **New place of the Temperature Setup:** in the **Tracking** section's tracker pane, the same way the Fuel monitoring
  block opens under Analog I/O when "Fuel Level Sensor (analog)" is chosen. As soon as one row has **1-Wire input =
  "Temperature Sensor"** (Arabic «حساس الحرارة») or **Bluetooth sensor input = "Temperature / Humidity"** («الحرارة /
  الرطوبة»), a block appears right after the Bluetooth sensor rows: heading **"Temperature setup"** (Arabic «إعداد
  الحرارة»), the note from P-0147, then Cargo, Probes, Temperature Sensor and Reefer Unit (same fields, defaults
  and checks as P-0147). If neither input is chosen, the block is hidden. It appears once even when both inputs are chosen.
  It is shown only on the vehicle's own tracker, not on a trailer's tracker tab, and not in Multi-Edit.
- **Which vehicles have a temperature sensor (answer to the developer's question):** a vehicle has one when its tracker has a 1-Wire
  "Temperature Sensor" or a Bluetooth "Temperature / Humidity" input. On **Save changes** the app stores that answer
  with the vehicle (`asset_info.temperature.sensor` = "Yes" / "No", worked out from the inputs) and, when Yes, the
  temperature setup (P-0147), in one transaction. **Manage › Temperature Setup lists exactly the vehicles whose answer is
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

## P-0149 · Manage › Temperature setup · Cargo profile fills the minimum / maximum (required, editable)
- **Date / by:** 29 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer: "when cargo selected the having value should fetch in the max and minimum fields, its required field, if user need to modify he can make it".
- **Status in the prototype:** Done (checked in the browser on 29 Dec 2026, English and Arabic)
- **Changes:** P-0147 / P-0148 (the Temperature setup's Cargo part, in Manage › Temperature Setup and in the vehicle form).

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

## P-0150 · Manage › Temperature setup · No range hints; vehicle-form blocks in the normal form look
- **Date / by:** 29 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer: "-25.0 to -15.0 °C · Frozen food, ice cream, Filled from the cargo profile. Change it if this vehicle needs its own range. remove this; and temp setup cards alone are in a different UI, like the thick left border; the form should be the same as other forms".
- **Status in the prototype:** Done (checked in the browser on 29 Dec 2026)
- **Changes:** P-0147, P-0148 (vehicle-form look, heading and note), P-0149 (hint text).

### Prompt
Temperature setup form (Manage › Temperature Setup › Edit, and Manage › Vehicle › Tracking):
- **Removed:** the grey line under Cargo profile with the profile's range and cargo ("−25.0 to −15.0 °C · Frozen food,
  ice cream") and the hint under Minimum temperature ("Filled from the cargo profile. Change it if this vehicle needs
  its own range."). The filling from the profile (P-0149) is unchanged.
- **Vehicle form (Tracking):** Cargo, Probes, Temperature Sensor and Reefer Unit now look like the Tracking pane's other
  sub-sections (1-Wire, Bluetooth sensor): green icon heading, three-column fields, a thin divider line between parts.
  No tinted card and no thick coloured left border. The extra heading "Temperature setup" and the note "The same settings as
  Manage › Temperature Setup…" are removed too. Fields, rules and saving are unchanged.

### Acceptance checks
1. Choose a cargo profile: no range / cargo line under it; the min / max fields fill as in P-0149; no hint under Minimum temperature.
2. Vehicle form › Tracking › 1-Wire "Temperature Sensor": the four parts follow straight after Bluetooth sensor in the same style, with no coloured left border.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/cargo/tempSetupForm.tsx` (`VehicleTempSetup` uses `vt-sub`), `cargo/setupLocales.ts`, `manage.fix.css` (`.vt-temp` rules removed)

### Data / backend
None.

## P-0151 · Manage › Vehicle › Tracking · Temperature setup under the input that chose it, heading back
- **Date / by:** 29 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer: "temperature setup label don't remove; when I choose Temperature Sensor in the 1-Wire dropdown the setup should come below that, but it comes under Bluetooth sensor, why?"
- **Status in the prototype:** Done (checked in the browser on 29 Dec 2026)
- **Changes:** P-0148 (position of the block), P-0150 (heading removed).
- **At merge with P-0139 (30 Dec 2026):** the tracker pane no longer has separate 1-Wire and Bluetooth sections (P-0139). The Temperature setup block opens **once, directly under the tracker’s sensor rows**, when any sensor row is a temperature sensor (rule in P-0148), and hides when none is. Acceptance checks 1–3 below then read: choose a temperature sensor in a sensor row → the block appears under the sensor rows; remove it → the block is hidden.

### Prompt
Manage › Vehicle › Add / Edit Vehicle › Tracking, the vehicle's tracker pane.
- **Position:** the Temperature setup block opens **directly under the input that chose the sensor**:
  under the **1-Wire** rows when a 1-Wire input is "Temperature Sensor" (Bluetooth sensor then follows below it);
  under the **Bluetooth sensor** rows when only a Bluetooth input is "Temperature / Humidity". When both are chosen it
  is shown once, under 1-Wire. (Before, it always came after Bluetooth sensor.)
- **Heading back:** the block starts with the heading **"Temperature setup"** (thermometer icon, Arabic «إعداد الحرارة»),
  separated from the rows above by the same thin line as the other parts, then Cargo, Probes, Temperature Sensor and
  Reefer Unit in the normal sub-section look (P-0150). The note line stays removed.

### Acceptance checks
1. 1-Wire input → "Temperature Sensor": "Temperature setup" and its four parts appear between 1-Wire and Bluetooth sensor.
2. Only Bluetooth input → "Temperature / Humidity": the block appears after Bluetooth sensor.
3. Both chosen: one block, under 1-Wire.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/modules/vehicleSections.tsx` (`tempOn1Wire` / `tempOnBt` in `TrackerPane`), `cargo/tempSetupForm.tsx` (heading), `cargo/setupLocales.ts` (`vehicleTitle`), `manage.fix.css` (`.vt-temp`)

### Data / backend
None.

## P-0152 · Temperature · Each probe its own range (Temperature Setup), every probe on Grid View, alerts per probe
- **Date / by:** 29 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer: a vehicle with 4 probes where 2 probes must alert above 5 °C and the other 2 below 5 °C (multi-compartment reefer); "Grid View should show every probe's value"; "with Any probe every probe is checked". Order agreed: Temperature Setup, then Grid View, then alerts.
- **Status in the prototype:** Done (checked in the browser on 29 Dec 2026, English and Arabic; the demo vehicle KSA 4077 was set to 4 probes: Front / Middle 0–5 °C, Rear / Door 5–12 °C)
- **Changes:** P-0147 / P-0149 (the Probes part of the Temperature setup form).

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

## P-0153 · Grid View › Temperature details · Probes in the Temperature summary card
- **Date / by:** 30 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer: "in temp details card also can show the probe details".
- **Status in the prototype:** Done (checked in the browser on 30 Dec 2026, English and Arabic, on KSA 4077)
- **Changes:** P-0152 (Grid View probes).

### Prompt
Grid View › a vehicle card › Temperature details popup › **Temperature summary** card (open by default). For a vehicle
with 2–4 probes, under the Cargo temperature / Humidity box, one small box per probe in two columns:
- first line: "Probe 1 · Front" (the probe's name / place when set) and, for the main probe, a green **"Main"** tag
  (Arabic «المجس 1 · …», «الرئيسي»); a long name is cut with "…", the Main tag always shows in full;
- second line: the probe's current reading, coloured by its state against its own range (green in range, red high,
  blue low, grey offline / "—" without a reading); the state in the hover;
- third line: the probe's own range ("0.0°C – +5.0°C").
One-probe vehicles show the summary as before. The Probes section below (P-0152) stays.

### Acceptance checks
1. KSA 4077 (4 probes) › Temperature details: the summary shows four boxes (Front Main, Middle, Rear, Door) with readings and ranges.
2. A probe above its range shows its reading in red; the vehicle's own Status follows P-0152.
3. A one-probe vehicle: no probe boxes.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/TempPopup.tsx` (`vi-probes`), `grid/popups/popups-details.css`

### Data / backend
None beyond P-0152 (per-probe readings and ranges).

## P-0154 · Manage › Temperature setup · Cargo compartments, and one probe per temperature sensor
- **Date / by:** 30 Dec 2026 · Azeem (dev/azeem)
- **Source:** the developer: "1 vehicle ku 4 probe waenum, adhula 1 mattum with humidity, other 3 without humidity … indha probe indha sensor type apdindradhu epi pandradhu, aprm orae vehicle la cargo multiple irukku apdinaa epdi configure pandradhu" (one vehicle, 4 probes, only one with humidity: how is a probe tied to its sensor type, and how is a vehicle with several cargos set up?). The developer chose compartments.
- **Status in the prototype:** Done (unit tests; checked in the browser on 30 Dec 2026, English and Arabic, on KSA 4077 in Manage › Temperature Setup. The Vehicle form uses the same form, but its sensor rows could not be added on the developer's database because the sensor catalogue migration 054 has not been run there)
- **Changes:** P-0152 (its per-probe "Range" choice is replaced by compartments; saved setups are converted when opened), P-0147 / P-0151 (same form in the Vehicle form).

### Prompt
The Temperature setup form (Manage › Vehicle › Tracking under the sensors, and Manage › Temperature Setup › Edit / View) changes in two ways.

**1. Probes come from the tracker's sensors.** Every temperature sensor of the vehicle's tracker (Manage › Vehicle › Tracking: a 1-Wire or Bluetooth sensor of the "Temperature Sensor" category, or an older 1-Wire "Temperature Sensor" / Bluetooth "Temperature / Humidity" input) is one probe, in the order of the sensor rows, at most 4.
- **Probes** section: "Number of probes" is greyed and shows the number of temperature sensors, with the help text "One probe for each temperature sensor in Tracking." (Arabic «مجس واحد لكل مستشعر حرارة في التتبع.»). A vehicle with no temperature sensor row keeps the 1–4 dropdown.
- One block per probe: a title line "Probe 1" + the sensor ("1-Wire · Port 1 · Maxim DS18B20": interface, port, make and model) + a tag **"Temperature only"** (grey) or **"Temperature + humidity"** (blue outline) (Arabic «حرارة فقط» / «حرارة + رطوبة»). The tag comes from the sensor model: a model whose name or category contains "humid" (e.g. "BLE temperature/humidity sensor") measures humidity; an older Bluetooth "Temperature / Humidity" input without a model counts as one with humidity.
- Under the title: **Name / place** (e.g. Front), **Compartment** (dropdown, only with 2+ compartments), **Sensor ID** (optional, per probe). The vehicle-level "Sensor ID" field is gone; the vehicle-level "Sensor model" field shows only for a vehicle without temperature sensor rows (with rows, the models are taken from them).
- Main probe dropdown stays.

**2. Cargo compartments.** The first section is renamed **"Cargo Compartments"** (Arabic «مقصورات الحمولة»).
- **Number of compartments** (1 up to the number of probes; help text "More than one when the vehicle carries different cargos at the same time." / «أكثر من واحدة عندما تنقل المركبة حمولات مختلفة في الوقت نفسه.»).
- One block per compartment. With 1 compartment: Cargo profile, Minimum / Maximum temperature (°C, required) and, when shown, Minimum / Maximum humidity (%) — as before. With 2+: a title ("Compartment 2", or its name when typed), **Compartment name** (placeholder "e.g. Front, chilled" / «مثال: الأمام، مبرّد»), Cargo profile (fills that compartment's min / max / humidity, editable), Minimum / Maximum temperature (required), humidity.
- The humidity fields of a compartment show **only when one of its probes measures humidity** (a vehicle without sensor rows always shows them). Hidden humidity is saved empty.
- Each probe's Compartment dropdown lists the compartments by name ("Compartment 1" when unnamed).

**Checks** (field errors, the save is refused): every compartment's minimum and maximum required, −50 to 60 °C, maximum above minimum; humidity 0–100 %, maximum above minimum; with 2+ compartments each compartment needs at least one probe, else under its Cargo profile: "No probe is in this compartment. Choose it for a probe below." (Arabic «لا يوجد مجس في هذه المقصورة. اخترها لأحد المجسات أدناه.»). Other checks unchanged.

**Saving:** compartment 1 is the vehicle's range (cargo profile, min / max, humidity in the temperature settings row, as before). All compartments (name, profile, min, max, humidity min / max) and each probe's compartment and sensor ID are kept with the vehicle; probe names stay in the probe names list; sensor ID of the row = probe 1's; sensor model of the row = the probes' sensor models (distinct, comma-separated). Each probe's range for the Temperature screens and alerts = its compartment's range (P-0152's rules: a probe is out of range against its own compartment).

**Opening a setup saved under P-0152:** each distinct per-probe range becomes a compartment (e.g. probes 3–4 with "Own range 5–12 °C" open as Compartment 2, 5–12 °C, with probes 3 and 4 in it).

**Temperature Setup list:** the Cargo profile column adds " +1 more" (Arabic " +1 أخرى") when the vehicle has more compartments.

### Acceptance checks
1. Vehicle with three 1-Wire temperature sensors and one Bluetooth temperature/humidity sensor: Temperature setup shows 4 probes (greyed number 4), probes 1–3 "Temperature only", probe 4 "Temperature + humidity", each with its port and model.
2. Number of compartments 2: two compartment blocks; put probes 1–2 in Compartment 1 and 3–4 in Compartment 2: humidity fields show only in Compartment 2.
3. Move every probe to Compartment 1 and Save: "No probe is in this compartment…" under Compartment 2's Cargo profile.
4. Empty a compartment's maximum: "This field is required."; save refused.
5. Save, reopen: compartments, names, ranges, probe compartments and sensor IDs come back; the list shows "+1 more".
6. KSA 4077 (saved with P-0152 per-probe ranges): opens with 2 compartments (0–5 °C; 5–12 °C), Front / Middle in 1, Rear / Door in 2.
7. Grid View: a probe in Compartment 2 is judged against Compartment 2's range (alerts name the probe, as P-0152).
8. Arabic: all new texts translated, rows right to left.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/cargo/tempSetupForm.tsx` (`tempSourcesOf`, `tempDraftOf`, `tempDraftErrors`, `tempSaveOf`, `tempInfoSaved`, `TempSetupFields`), `tempSetupForm.test.ts`, `TempSetupModule.tsx`, `setupLocales.ts`, `manage/modules/source.ts` (`saveVehicle`), `shared/tempSensor.ts` (`TempCompartment`, `TempProbe`), `manage/manage.fix.css` (`.ts-comp`, `.ts-probe`, `.ts-tag`)

### Data / backend
The prototype keeps the compartments and the probes' compartment / sensor ID in the vehicle's settings JSON (`asset_info.temperature.compartments`, `.probes`; no new column). The QA application needs the same storage (or a compartments table, schema to be decided) and the tracker's sensor list (Hardware Catalogue sensor rows with their category and model) to build the probes; real probe readings per sensor replace the demo series.

## P-0155 · Manage › Vehicle and Manage › Fuel Configuration · "Calculated from Mileage" removed from Fuel consumption source
- **Date / by:** 29 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (29 Dec 2026)
- **Status in the prototype:** Done (29 Dec 2026)

### Prompt
In the **Fuel monitoring** block, the dropdown **Fuel consumption source** offered three choices: "Fuel Sensor",
"ECU / CAN Bus" and "Calculated from Mileage".

After: it offers only **"Fuel Sensor"** and **"ECU / CAN Bus"**. Change it in both places that show the block:
Add / Edit Vehicle (Tracking, under the fuel sensor, also Multi-Edit) and Add / Edit Fuel Configuration.

**Rules:**
- A vehicle that already saved "Calculated from Mileage" keeps it: when its form opens, the dropdown shows the saved
  value as its current choice (added to the list for that vehicle only), and saving without touching it keeps it.
- Keep the text "Calculated from Mileage" (and its Arabic) in the translations, so a saved value still shows in the
  language chosen.

No new text, in English or Arabic.

### Acceptance checks
1. Add Vehicle, choose a fuel sensor, open Fuel consumption source: only "Fuel Sensor" and "ECU / CAN Bus".
2. Add Fuel Configuration: the same two choices.
3. Edit a vehicle whose saved source is "Calculated from Mileage": the field shows it; save without changes and it is
   still saved.
4. Arabic: the two choices and an old saved value show in Arabic.

### Prototype reference
- `screens/manage/modules/vehicleSections.tsx` (`FUEL_FIELDS`, key `consumptionSource`; `FuelMonitoring`, also used
  by `fuelConfig.tsx`).

### Data / backend
No table change. Do not change or delete saved values (`asset_info.fuelMonitoring.consumptionSource`).

## P-0156 · Tracking, Grid View popup, Centralized Tracking · Fuel used moves from the info card to a map chip
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Companies with Fuel Monitoring. The vehicle info card at the bottom of the map shows a **Fuel** figure with a bar and,
under it, a grey line "Used today 3.21 L" (live) or "Used so far 10.40 L" (Track History, at the playback moment).

After: the grey line under the Fuel figure is gone (the figure and bar stay). The litres used show as a **map chip**
instead:
- **Tracking › Live Track and Track History**, and **Grid View's vehicle popup › Live Tracking and Track History**
  (also when opened from a Centralized Tracking mini map): one more chip, the **last** one, after Distance, Idle count,
  Stop count and Overspeed count, in the same chip look.
- **Centralized Tracking, "1 Map" layout** (it has no chip row): one chip at the **top centre of the map** for the
  selected vehicle (white chip, 24px high, radius 7px, light shadow, grey label, bold dark value), Live and History.
- Chip text: **"Used today: 3.21 L"** (live) / at the playback moment in Track History (label see P-0157); value
  "—" while the sensor has not reported yet.
- No chip for a vehicle without a fuel sensor, or for a company without Fuel Monitoring.

New texts: "Used today" (Arabic "المستهلك اليوم"), "{{v}} L" ("{{v}} لتر").

Replaced the same day by P-0166 / P-0167 (three chips: Consumed, Idle consumption, Theft).

### Acceptance checks
1. Tracking › Live Track, a vehicle with a fuel sensor: the info card's Fuel figure has no "Used today" line; the last
   map chip reads "Used today: … L".
2. Track History: the chip changes while the playback runs.
3. Grid View › vehicle › Live Tracking and Track History: the same chip, last in the row.
4. Centralized Tracking › 1 Map: the chip at the top centre for the selected vehicle.
5. A vehicle without a fuel sensor: no chip. A sensor that has not reported: "—".

### Prototype reference
- `screens/tracking/fuel.tsx` (`fuelTile` `usedLabel` / `usedValue`, `withFuelUsed`, `cardFuel`),
  `screens/grid/popups/Live.tsx` (`MapStats` `fuel`), `screens/central/trackingCard.tsx` (`FuelUsedChip`),
  `screens/central/central.fix.css` (`.mt-fuelchip`), `screens/tracking/ported/live-panel.tsx`, `grid/popups/VehPanel.tsx`.

### Data / backend
The prototype uses demo fuel readings. The QA application uses the vehicle's real litres used today (or up to the
playback time) from its fuel sensor data.

## P-0157 · Tracking, Grid View popup, Centralized Tracking › Track History · Fuel used chip says "Fuel used", not "so far"
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026: no "so far")
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
The fuel used map chip of P-0156 in **Track History** (Tracking, Grid View's popup, Centralized Tracking "1 Map")
was labelled with "so far" ("Used so far").

After: the Track History chip reads **"Fuel used: 10.40 L"**: the litres used from the start of the played day up to
the playback moment, without the words "so far". Live views keep **"Used today: 3.21 L"**. "—" while the sensor has
not reported.

New text: "Fuel used" (Arabic "الوقود المستهلك").

Replaced the same day by P-0166 / P-0167 (the single chip became Consumed, Idle consumption and Theft).

### Acceptance checks
1. Tracking › Track History, play a day: the chip reads "Fuel used: … L" and grows as the playback moves on.
2. Live Track: "Used today: … L".
3. Arabic: "الوقود المستهلك" in Track History.

### Prototype reference
- `screens/tracking/fuel.tsx` (`fuelTile`, `usedLabel`; locale key `fuel.usedSoFarLabel`), `screens/tracking/locales/`.

### Data / backend
As P-0156 (demo litres in the prototype; real fuel used up to the playback time in the QA application).

## P-0158 · Tracking › vehicle list · Vehicle type, operator phone icon, plain fuel tag, fuel level word
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Tracking's vehicle list cards show: the plate with the operator's Tag ID in grey after it ("ABC 1234 · IB-…"), one
cut-off line "Operator name (ID: …)", a coloured fuel pill "37.60 L · 47%" and the status pill.

After (first version of the developer's list card requests; later entries change parts of it):
1. **Under the plate: the vehicle type** in place of the operator line (undone by P-0159, the operator's name comes back).
2. **Operator phone icon** after that line: an 18px round icon, light green background (#E6F5EF), green phone (#0E7F5E).
   Shown only when an operator is assigned and has a contact number. Hover (or keyboard focus): a dark bubble
   (#0B1B2B, white 11px text) above the icon with the number (P-0160 keeps only the number). Click (or Enter /
   Space): copies the number, the icon turns into a tick and the bubble reads "Copied +966…" for 1.6 s ("Could not
   copy …" if copying fails). The click does **not** select the vehicle.
3. **Fuel tag** as plain bold text, no background, one dark colour, percentage in brackets: **"37.60 L (47%)"**;
   grey for "No sensor", "No data" and an offline sensor (P-0173 brings back the coloured pill).
4. **Fuel level word** under the status pill (10.5px bold): **Low** (red #E1181B) below the vehicle's Fuel Min
   threshold, **Max** at or above its Fuel Max threshold, **Normal** (green #0B9467) between. Nothing without a sensor,
   without a reading or with the sensor offline. (P-0170 changes the bands and renames Max to Full; P-0173 removes
   the word from the card.)

New texts: "Low" ("منخفض"), "Normal" ("طبيعي"); "Operator contact: {{v}} · click to copy" (screen-reader label;
"رقم المشغل: {{v}} · انقر للنسخ"), "Copied {{v}}" ("تم نسخ {{v}}"), "Could not copy {{v}}" ("تعذّر نسخ {{v}}").

### Acceptance checks
1. Tracking list, a vehicle whose operator has a phone number: the phone icon shows; hover shows the number; click
   copies it, shows the tick and "Copied …" for about 1.6 s, and the selected vehicle does not change.
2. An operator without a number, or no operator: no phone icon.
3. A vehicle at 47 % fuel: the tag reads "37.60 L (47%)" in bold, no background.
4. The level word under the status matches the vehicle's thresholds; no word without a sensor or reading.
5. Arabic: the bubble and the words in Arabic, the number not reversed.

### Prototype reference
- `screens/tracking/ported/operator-phone.tsx` (`OperatorPhone`), `screens/tracking/ported/tracking-page.tsx`
  (`VehicleItem`), `screens/tracking/fuel.tsx` (`FuelTag`, `fuelLevelWord`), `screens/tracking/fuel.css`
  (`.td-tpage__fuellvl`), `screens/tracking/ported/vehicle-kind.tsx` (`fuelLevelOf`).

### Data / backend
Operator contact number from the operator's record; vehicle type from the vehicle's category; fuel level and the
vehicle's Fuel Min / Max thresholds from real data (the prototype uses demo fuel readings).

## P-0159 · Tracking › vehicle list · Operator's name back under the plate, in full
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Undoes point 1 of P-0158: the line under the plate showed the vehicle type.

After: under the plate the **operator's name** again, but **in full**: it wraps onto a **second line** when long and
is cut with "…" only after two lines (before P-0158 it was one cut-off line "Name (ID: …)"). The hover shows the full
name. A vehicle without an operator shows "Not assigned" on one line. (The operator's ID was still shown on its own
line at this point; P-0164 removes it.)

No new text.

### Acceptance checks
1. A vehicle whose operator has a long name: the name uses up to two lines, then "…"; hover shows it whole.
2. A vehicle without an operator: "Not assigned".
3. No vehicle type under the plate any more.

### Prototype reference
- `screens/tracking/ported/tracking-page.tsx` (`VehicleItem`, `drv`), `screens/tracking/fuel.css` (`.td-tpage__op`).

### Data / backend
Operator name from the vehicle's assigned operator. None else.

## P-0160 · Tracking › vehicle list · Phone bubble shows only the number
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
The hover bubble of the operator phone icon (P-0158) showed more than the number.

After: the dark bubble shows **only the contact number** (no operator name, no other words), e.g. "+966 5x xxx xxxx".
After a click it still reads "Copied {{v}}" / "Could not copy {{v}}" for 1.6 s.

No new text.

### Acceptance checks
1. Hover the phone icon: the bubble shows the number only.
2. Click: "Copied <number>", then the bubble closes when the mouse leaves.

### Prototype reference
- `screens/tracking/ported/operator-phone.tsx` (`tip`).

### Data / backend
None.

## P-0161 · Tracking › vehicle list · Only the plate on the first line
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
The card's first line was the plate followed by the operator's Tag ID in lighter grey: "ABC 1234 · IB-0012".

After: the first line is **the plate only**; the grey "· <Tag ID>" is gone (the hover shows the plate only). At this
point the ID line under the operator's name still showed the ID; P-0164 removes that line too.

No new text.

### Acceptance checks
1. Tracking list: each card's first line is just the plate, also for vehicles with an assigned operator.
2. Arabic: the plate alone, no stray "·".

### Prototype reference
- `screens/tracking/ported/tracking-page.tsx` (`VehicleItem`).

### Data / backend
None.

## P-0162 · Tracking › vehicle list · Phone icon right after the operator's name
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
The operator phone icon (P-0158) did not sit next to the operator's name.

After: the phone icon sits **right after the operator's name**, on the name's first line, 5px from it. A long name
wraps onto a second line (two lines, then "…") and the icon stays beside the name, never pushed out of the card.
Right-to-left: the icon follows the name on its left.

No new text.

### Acceptance checks
1. Short name: name, then the icon on the same line.
2. Long name: the name wraps to two lines, the icon stays at its first line and is fully visible.
3. Arabic: the icon after the name in reading order.

### Prototype reference
- `screens/tracking/ported/tracking-page.tsx` (`td-tpage__op`), `screens/tracking/fuel.css` (`.td-tpage__op`).

### Data / backend
None.

## P-0163 · Tracking › Vehicle Filters · Fuel section replaces the list's "Low fuel" chip
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Tracking's vehicle list has a **"Low fuel N"** toggle chip above the list (low fuel or a fuel drain only).

After: the **Low fuel chip is gone** (the "Out of range" temperature chip stays). Vehicle Filters gets a **Fuel**
section after **Sensors** (companies with Fuel Monitoring only):
- **Fuel level**: All · Low · Normal · Max (the level word of P-0158).
- **Litres (L)**: two number boxes, Min – Max (the litres in the tank now).
- **Percentage (%)**: two number boxes, Min – Max.
- When a Min is more than its Max, that box gets a red outline, the line "Min must not be more than Max." shows and
  **Submit** is disabled.
- Applied with the panel's **Submit**, cleared by **Reset**; closing the panel discards the draft. Each set option
  adds 1 to the filter button's count and shows in the list's "Filtered:" line ("Fuel …").
- Any set option keeps only vehicles with a fuel sensor that has a reading (an offline sensor uses its last reading).

New texts (Arabic): "Fuel" ("الوقود"), "Fuel level" ("مستوى الوقود"), "Litres (L)" ("اللترات (لتر)"), "Percentage (%)"
("النسبة (%)"), "Min" ("الأدنى"), "Max" ("الأعلى"), "L" ("لتر"), "Min must not be more than Max." ("يجب ألا يكون الأدنى
أكبر من الأعلى."), "Fuel {{v}}" ("الوقود {{v}}").

Changed the same day: P-0170 (fixed level bands, Max renamed Full), P-0171 (no Litres row, Fuel sensor added),
P-0174 (dropdowns), P-0177 (no Percentage row).

### Acceptance checks
1. Tracking list: no Low fuel chip.
2. Vehicle Filters: a Fuel section after Sensors. Choose Low, Submit: only low-fuel vehicles; the count goes up by 1.
3. Percentage Min 60, Max 40: red outline, the message, Submit disabled.
4. Reset: all vehicles back.
5. Company without Fuel Monitoring: no Fuel section.

### Prototype reference
- `screens/tracking/fuel-filter.tsx` (`FuelFilterSection`, `passesFuel`, `fuelFilterCount`, `fuelFilterValues`),
  `screens/tracking/ported/vehicle-filter.tsx` (`fuel` prop), `screens/tracking/ported/tracking-page.tsx` (`fuelF`),
  `screens/tracking/fuel.css` (`.td-trkf__range`).

### Data / backend
Current fuel litres / percentage and the sensor state per vehicle from real fuel data (demo in the prototype).

## P-0164 · Tracking › vehicle list · No operator ID line
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
The card showed the operator's ID on its own line under the operator's name.

After: **no operator ID line**. A card shows: the plate (P-0161), the operator's name (up to two lines) with the phone
icon after it (P-0159, P-0162), or "Not assigned" without an operator. The operator's ID is not shown anywhere on the
list card.

No new text.

### Acceptance checks
1. Tracking list: no "ID …" line on any card.
2. The card height for a one-line name is the same as before the ID line was added.

### Prototype reference
- `screens/tracking/ported/tracking-page.tsx` (`VehicleItem`).

### Data / backend
None.

## P-0165 · Tracking and Grid View popup › Track History · No Fuel Monitoring panel or "Fuel ·" button
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Track History (Tracking, and Grid View's vehicle popup › Track History, also opened from a Centralized Tracking mini
map) shows a **Fuel Monitoring** panel at the top right of the map (fuel chart for the playback); when closed, a
**"Fuel · …"** button beside the Alerts button opens it again.

After: **no Fuel Monitoring panel and no "Fuel · …" button** in Track History. What stays: the fuel map chips
(P-0157, later P-0166), the refuel / theft pins on the route and the info card's Fuel figure.

No new text.

### Acceptance checks
1. Tracking › Track History, a vehicle with a fuel sensor: no Fuel Monitoring panel, no "Fuel ·" button.
2. Grid View › vehicle › Track History: the same.
3. Route fuel pins and the card's Fuel figure still show and follow the playback.

### Prototype reference
- `screens/tracking/ported/history.tsx`, `screens/grid/popups/Live.tsx` (`PlaybackFuelPanel` / `PlaybackFuelButton`
  stay in `screens/tracking/fuel.tsx`, unused).

### Data / backend
None.

## P-0166 · Tracking › Live Track / Track History · Three fuel chips: Consumed, Idle consumption, Theft
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Replaces the single "Used today" / "Fuel used" chip of P-0156 / P-0157 on **Tracking › Live Track and Track History**.

After: three map chips, last in the row after Distance, Idle count, Stop count and Overspeed count:
- **Consumed: 12.34 L** (litres consumed),
- **Idle consumption: 1.20 L** (litres burnt while idling),
- **Theft: 0.00 L** (litres lost to theft).
Live: today so far. Track History: up to the playback moment. Litres with 2 decimals. "—" in all three while the
sensor has not reported. No chips without a fuel sensor or without Fuel Monitoring.

Later rules for the figures: P-0198 (Consumed includes theft) and P-0205 (playback share of the day's figures).

New texts: "Consumed" ("المستهلك"), "Idle consumption" ("استهلاك التوقف"), "Theft" ("السرقة").

### Acceptance checks
1. Live Track, a vehicle with a fuel sensor: the last three chips are Consumed, Idle consumption, Theft in litres.
2. Track History: the three values grow as the playback moves; a theft shows in Theft once the playback passes it.
3. No sensor: no fuel chips. Sensor not reported: "—".
4. Arabic: the three labels in Arabic, litres "لتر".

### Prototype reference
- `screens/tracking/fuel.tsx` (`withFuelChips`), `screens/tracking/ported/live.tsx`, `screens/tracking/ported/history.tsx`.

### Data / backend
The prototype uses demo daily fuel figures (consumed, idle, theft events). The QA application needs per-vehicle
consumed, idle consumption and theft litres for today and per time of day (for playback).

## P-0167 · Grid View popup and Centralized Tracking "1 Map" · Same three fuel chips
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Grid View's vehicle popup (Live Tracking, Track History; also opened from a Centralized Tracking mini map) and
Centralized Tracking's "1 Map" chip still show the single "Used today" / "Fuel used" chip of P-0156.

After: both show the three chips of P-0166, **Consumed**, **Idle consumption**, **Theft** (litres, 2 decimals):
- Grid View popup: last in the map's chip row, after Distance, Idle count, Stop count, Overspeed count. Live = today;
  Track History = the played day up to the playback moment.
- Centralized Tracking "1 Map": the three chips side by side (6px gap) at the top centre of the map for the selected
  vehicle; Live = today, History = at the replay moment (P-0169 adds the other chips).
- "—" while the sensor has not reported; no fuel chips without a sensor or without Fuel Monitoring.

No new text (texts of P-0166).

### Acceptance checks
1. Grid View › vehicle › Live Tracking: Consumed, Idle consumption, Theft after Overspeed count.
2. Track History in the popup: the values follow the playback.
3. Centralized Tracking › 1 Map, select a vehicle with a fuel sensor: the three chips at the top centre.
4. A vehicle without a sensor: no fuel chips.

### Prototype reference
- `screens/grid/popups/Live.tsx` (`MapStats` `fuel`), `screens/central/trackingCard.tsx` (`FuelUsedChip`),
  `screens/central/fleetViews.tsx`.

### Data / backend
As P-0166.

## P-0168 · Grid View › Fuel details popup · Fuel summary as plain rows; no fuel cost per litre in Fuel info
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's screenshots (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Grid View › vehicle › Fuel details popup. The **Fuel summary** accordion shows boxes with icons and colours: Current
fuel level "5 L · 40% · SAR 8.30" (in the fuel state's colour), Refuelled today (N), Consumed today, and a "Last
refuel" chip with the place below. The **Fuel Info** accordion has a "Fuel cost/litre" row with an Edit button.

After: Fuel summary uses the same plain **label | value rows** as Fuel Info (no boxes, icons or colours), in this order:
1. **Current fuel level**: "41.60 L (SAR 70.30)" (litres only without a fuel price; "—" without a reading; "No sensor"
   without a sensor).
2. **Fuel level (%)**: "52%" ("—" without a reading).
3. **Refuelled today (N)**: N = today's refuels; value "0.00 L (SAR 0.00)" ("—" without a reading).
4. **Last refuel**: "2 days ago (place)" on one line, label without a colon ("—" when none).
Brackets instead of " · ". **No Consumed today** row.

Fuel Info: **no Fuel cost/litre row** and no edit button there (the price is edited from Grid View's footer and
Manage › Fuel Pricing).

New text: "Fuel level (%)" (Arabic "مستوى الوقود (%)").

### Acceptance checks
1. Open Fuel details: Fuel summary shows the four rows above, plain, in that order.
2. A vehicle without a fuel price: "41.60 L" without the SAR part.
3. No sensor: Current fuel level "No sensor", the others "—".
4. Fuel Info has no Fuel cost/litre row.
5. Arabic: rows in Arabic, nothing cut off.

### Prototype reference
- `screens/grid/popups/FuelDetails.tsx` (`fsum` section, `ViRow`), `screens/grid/popups/locales/` (`fuel.levelPctRow`).

### Data / backend
Current level, today's refuels, last refuel time and place and the vehicle's fuel price from real data (demo in the
prototype).

## P-0169 · Centralized Tracking › "1 Map" · Tracking's whole chip row
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Centralized Tracking's "1 Map" layout shows only the three fuel chips (P-0167) at the top centre of the map.

After: the chip row is Tracking's whole row, in this order: **Distance**, **Idle count**, **Stop count**, **Overspeed
count** (the selected vehicle's day totals), then **Consumed**, **Idle consumption**, **Theft**. Rules for the counts:
- Idle count: stops whose idle part is more than 0 and at least the Stop limit.
- Stop count: stops whose stopped part (duration minus idle) is more than 0 and at least the Stop limit.
- Overspeed count: one per overspeed event.
- History uses the History filter's Stop limit; Live uses no limit.
A vehicle without a fuel sensor shows the four counts without the fuel chips.

No new text (existing "Distance", "Idle count", "Stop count", "Overspeed count").

### Acceptance checks
1. Centralized Tracking › 1 Map, Live: seven chips in the order above for a vehicle with a fuel sensor.
2. History with a Stop limit of 10 min: stops shorter than 10 min are not counted.
3. A vehicle without a fuel sensor: four chips only.

### Prototype reference
- `screens/central/trackingCard.tsx` (`FuelUsedChip`), `screens/central/marks.ts` (`dayCounts`),
  `screens/central/fleetViews.tsx`.

### Data / backend
Day distance, stops and overspeed events from the vehicle's trips (demo in the prototype).

## P-0170 · Tracking › Vehicle Filters and list · Fixed fuel level bands; "Max" renamed "Full"
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026: "this filter is confusing, give a basic level")
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
The fuel level word (list card, P-0158) and the Fuel level filter (P-0163) used each vehicle's saved Fuel Min / Max
thresholds, with Low · Normal · Max.

After: fixed bands of the tank percentage, the same for **every** vehicle (saved Fuel Min / Max no longer count):
- **Low**: below 15 % (red #E1181B)
- **Normal**: 15 % to under 95 % (green #0B9467)
- **Full**: 95 % and above (orange #E8590C); "Max" is renamed **Full**.
Nothing without a sensor, without a reading or with the sensor offline (such vehicles never match a level). Each level
button in the filter shows its band on hover: "below 15 %", "15–94 %", "95 % and above".

New texts: "Full" ("ممتلئ"), "below {{low}} %" ("أقل من {{low}}٪"), "{{low}}–{{normalTo}} %" ("{{low}}–{{normalTo}}٪"),
"{{full}} % and above" ("{{full}}٪ فأكثر").

### Acceptance checks
1. A vehicle at 14 %: Low; at 15 %: Normal; at 94 %: Normal; at 95 %: Full.
2. Two vehicles at 50 % with different saved thresholds: both Normal.
3. Hover each level button: its band shows.
4. An offline sensor: no level word, not kept by a level filter.

### Prototype reference
- `screens/tracking/fuel.tsx` (`fuelLevelWord`, `FUEL_LOW_BELOW_PCT`, `FUEL_FULL_FROM_PCT`),
  `screens/tracking/fuel-filter.tsx` (`levelHint`).

### Data / backend
The current tank percentage per vehicle (demo in the prototype).

## P-0171 · Tracking › Vehicle Filters › Fuel · No Litres row; Fuel sensor option
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026: "remove the litres option, show only percentage")
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
The Fuel section (P-0163) has Fuel level, Litres (min – max) and Percentage (min – max).

After: **no Litres row**. A new **Fuel sensor** option: All · Online · Offline · No data · No sensor.
- No sensor = no fuel sensor fitted; Offline = the sensor is offline; No data = fitted but not reported; Online = the
  rest.
- Fuel sensor is the **only** option that can keep vehicles without a sensor or without a reading; Fuel level and
  Percentage still need a reading.
- It counts 1 on the filter button and shows "Fuel sensor <state>" in the "Filtered:" line.

New texts: "Fuel sensor" ("مستشعر الوقود"), "Online" ("متصل"), "Offline" ("غير متصل"), "No data" ("لا توجد بيانات"),
"No sensor" ("لا يوجد مستشعر"), "Fuel sensor {{v}}" ("مستشعر الوقود {{v}}").

### Acceptance checks
1. Fuel section: no Litres boxes.
2. Fuel sensor = No sensor, Submit: only vehicles without a fuel sensor.
3. Fuel sensor = Offline and Fuel level = Low: only offline-sensor vehicles that are low (none, as offline has no level).
4. Reset clears the option.

### Prototype reference
- `screens/tracking/fuel-filter.tsx` (`fuelSensorKey`, `passesFuel`).

### Data / backend
Per-vehicle fuel sensor fitted / online / reported state (demo in the prototype).

## P-0172 · Grid View · Card Fuel tile and list Fuel column with the percentage in brackets
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026: "in grid view vehicle card show percentage in bracket")
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Grid View's vehicle card Fuel tile and the list view's Fuel column read "41.60 L · 52%".

After: **"41.60 L (52%)"**. "No sensor" and "—" (no reading) stay as they were; the colours do not change.

No new text.

### Acceptance checks
1. Grid View card: Fuel "41.60 L (52%)"; hover shows the same text.
2. Grid View list: the Fuel column in the same form.
3. Arabic: the same form, litres before the bracket.

### Prototype reference
- `screens/grid/fuel.tsx` (`fuelText`), used by `grid/VehicleCard.tsx` and `grid/VehicleList.tsx`.

### Data / backend
None.

## P-0173 · Tracking › vehicle list · Coloured fuel pill with tank capacity; no level word on the card
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Undoes points 3 and 4 of P-0158 on the list card: the fuel tag is plain bold text "37.60 L (47%)" and the level word
shows under the status pill.

After:
- The fuel tag is the **earlier coloured pill** again (pump icon, 17px high, fully rounded, 10px semi-bold): background
  and text in the fuel state's colour (normal: #E6F5EF / #0B7A55; warning: #FFF1E6 / #E8590C; low: #FDECEC / #E1181B).
- Text: litres / tank capacity with the percentage in brackets: **"37.60 / 80.00 L (47%)"**. Hover: the tag's tooltip
  plus " · Tank capacity 80.00 L".
- "No sensor", "No data" and an offline sensor stay grey (#6B7685 on #F1F3F5). Without a known capacity: "37.60 L (47%)".
- **No Low / Normal / Full word** under the status on the card (the Fuel level filter keeps the word).

New text: "Tank capacity {{v}}" (Arabic "سعة الخزان {{v}}").

### Acceptance checks
1. A vehicle with an 80 L tank at 47 %: pill "37.60 / 80.00 L (47%)" in green; hover adds "Tank capacity 80.00 L".
2. A low vehicle: the pill in red.
3. No sensor / No data / offline: grey pill.
4. No level word under the status pill.

### Prototype reference
- `screens/tracking/fuel.tsx` (`FuelTag`, `TAG_BG`), `screens/tracking/ported/tracking-page.tsx`.

### Data / backend
Tank capacity from the vehicle's fuel configuration; level from real fuel data (demo in the prototype).

## P-0174 · Tracking › Vehicle Filters › Fuel · Fuel level and Fuel sensor as multi-select dropdowns
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's screenshot (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
The Fuel section's Fuel level (P-0163, P-0170) and Fuel sensor (P-0171) are single-choice button rows.

After: both are the panel's own **multi-select dropdowns**, in the same row look as People / Vehicle (Fleet manager,
Vehicle status): a small icon badge (pump for Fuel level, radio tower for Fuel sensor), the label, then the dropdown.
- Order: **Fuel level**, **Percentage**, **Fuel sensor**.
- Fuel level options: "Low (below 15 %)", "Normal (15–94 %)", "Full (95 % and above)". Fuel sensor: Online, Offline,
  No data, No sensor. Several can be ticked; nothing ticked = all.
- A vehicle passes when its level / sensor state is one of the ticked ones; each dropdown with a tick counts 1 on the
  filter button; the "Filtered:" line lists the ticked names ("Fuel Low, Normal", "Fuel sensor Online, Offline").

New texts: "Select fuel level" ("اختر مستوى الوقود"), "Search fuel level" ("ابحث عن مستوى الوقود"), "Select fuel sensor"
("اختر مستشعر الوقود"), "Search fuel sensor" ("ابحث عن مستشعر الوقود").

P-0177 later removes the Percentage row.

### Acceptance checks
1. Tick Low and Full, Submit: low and full vehicles only; the count goes up by 1.
2. Tick Online and No sensor: both kinds of vehicles.
3. The dropdown search finds "Normal".
4. Arabic: placeholders and options in Arabic.

### Prototype reference
- `screens/tracking/fuel-filter.tsx` (`FuelFilterSection`, `FuelFilter`), `screens/tracking/ported/kit` (`MultiSelect`).

### Data / backend
As P-0171.

## P-0175 · Tracking and Centralized Tracking › info card · Vehicle type instead of the operator
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
The vehicle info card at the bottom of the map (Tracking › Live Track and Track History; Centralized Tracking "1 Map")
shows the caption **Operator** with the operator's name (or "Not assigned") and a line "ID <operator ID>".

After: the caption is **Vehicle type** and the value is the vehicle's type (its category, e.g. "Truck"); "—" when the
vehicle has none. No operator name and no ID line on the card. Both card layouts (full and compact) change. Grid View's
popup card is not part of this change.

No new text (existing "Vehicle type", Arabic "نوع المركبة").

### Acceptance checks
1. Tracking › Live Track, select a vehicle: the card shows "Vehicle type" and its type, no operator or ID.
2. Track History and Centralized Tracking › 1 Map: the same.
3. A vehicle without a type: "—".
4. Arabic: "نوع المركبة".

### Prototype reference
- `screens/tracking/ported/live-panel.tsx` (`VT`), `screens/tracking/ported/vehicle-kind.tsx` (`vehicleType`),
  `screens/tracking/ported/history.tsx`, `screens/central/trackingCard.tsx`.

### Data / backend
The vehicle's type / category from the vehicle record.

## P-0176 · Map View · Vehicle list as Tracking's; Fuel section in Vehicle Filters
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026: "map view vehicle list same as Tracking")
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
GPS Vehicle Tracking › Map View, the vehicle list on the left and its Vehicle Filters panel. Before: each card's first
line was "plate · <operator Tag ID>" (Tag ID grey), the second line "<operator name> (<ID>)" or "Not assigned"; the fuel
tag read "41.60 L · 52%"; above the list a **"Low fuel {n}"** chip filtered to low-fuel / drain vehicles.

After (same as the Tracking list cards of P-0161, P-0162, P-0164 and P-0173):
- First line: the **plate only** (hover still shows "plate · Tag ID").
- Second line: the operator's **name** (up to two lines, then "…"), no ID, with the operator's **phone icon** right
  after it when the operator has a contact number (hover: dark bubble with the number only; click: copies the number,
  shows a tick and "Copied {number}" ("تم نسخ {number}") for 1.6 s and does **not** select the vehicle). Without an
  operator the line stays "Not assigned".
- Fuel tag (companies with Fuel Monitoring): **"41.60 / 80.00 L (52%)"** (level / tank capacity, % in brackets; without
  a capacity "41.60 L (52%)"), coloured pill in the fuel state's colour; "No sensor" / "No data" grey. Its hover adds
  "· Tank capacity 80.00 L" (new text "Tank capacity {v}", Arabic "سعة الخزان {v}"). Arabic unit "لتر".
- The **Low fuel chip is removed**. Vehicle Filters gets Tracking's **Fuel** section (only for companies with Fuel
  Monitoring), after the other sections: **Fuel level** (multi-select: Low (below 15 %), Normal (15–94 %), Full (95 % and
  above)), **Percentage** (min – max; removed the same day by P-0177) and **Fuel sensor** (multi-select: Online, Offline,
  No data, No sensor). Nothing ticked = all. Applied with Submit, cleared by Reset; each set option adds 1 to the filter
  button's count and a word to the "Filtered:" line ("Fuel Low, Normal", "Fuel sensor Online"). Only the Fuel sensor
  option can keep vehicles without a sensor or a reading; a Fuel level needs a reading. Grid View's filter panel does
  not get this section.
Texts are Tracking's (Arabic: "الوقود", "مستوى الوقود", "مستشعر الوقود", "منخفض", "طبيعي", "ممتلئ", "متصل", "غير متصل",
"لا توجد بيانات", "لا يوجد مستشعر").

### Acceptance checks
1. Map View list: each card shows the plate alone, then the operator name with a phone icon; no "Low fuel" chip.
2. Hover the phone icon: the number; click it: "Copied …" for about 1.6 s and the vehicle is not selected.
3. A vehicle with an 80 L tank at 41.6 L shows "41.60 / 80.00 L (52%)".
4. Vehicle Filters › Fuel › Fuel level = Low, Submit: only vehicles below 15 % stay; the filter count goes up by 1.
5. Fuel sensor = No sensor: only vehicles without a fuel sensor stay. Reset clears both.

### Prototype reference
- `screens/map/Screen.tsx` (list card, `fuelF` state), `screens/map/FilterPanel.tsx` (`fuel` prop, `FuelSelect`),
  `screens/map/fuel.ts` (`fuelTag`), `screens/map/map.fix.css`, `screens/tracking/fuel-filter.tsx`
  (`FuelFilterSection`), `screens/tracking/ported/operator-phone.tsx`.

### Data / backend
Operator name and contact number from the assigned operator; tank capacity from the vehicle's fuel setup; fuel level
and sensor state from the live fuel reading (demo in the prototype).

## P-0177 · Tracking / Map View · No Percentage row in the Fuel filter
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026: "remove percentage option in filter")
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Vehicle Filters › **Fuel** section on Tracking and on Map View (P-0176). Before: Fuel level, **Percentage (%)** (Min –
Max boxes, Submit disabled when Min > Max) and Fuel sensor.

After: the Percentage row is removed. The section has **Fuel level** and **Fuel sensor** only, in that order. The
filter button's count and the "Filtered:" line no longer include a percentage. Everything else of the section is
unchanged.

### Acceptance checks
1. Open Vehicle Filters on Tracking and on Map View: the Fuel section shows only Fuel level and Fuel sensor.
2. Set both and Submit: the count goes up by 2 and the list is filtered by both.

### Prototype reference
- `screens/tracking/fuel-filter.tsx` (`FuelFilter` is `{ level, sensor }`).

### Data / backend
None.

## P-0178 · Tracking · Vehicle pin hover tip on one line
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026: "this ui put in single")
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Tracking › Live Track and Track History, the hover tip of the vehicle pin on the map. Before: the tip stacked its parts
(plate, then status · speed, with the fuel badge at a line end).

After: the tip is **one line**, left to right: **plate** (bold) · **status · speed** · **fuel badge** (P-0179) ·
**temperature tag** (only with a temperature sensor), items vertically centred with 6px between them. Without Fuel
Monitoring, a fuel sensor or a reading there is no fuel badge; the line simply ends earlier. In Arabic the line runs
right to left in the same order.

### Acceptance checks
1. Live Track: hover the vehicle pin; plate, status and speed, fuel badge and temperature sit on one line.
2. Track History: the same during playback.
3. A vehicle without a fuel sensor shows plate and status · speed only.

### Prototype reference
- `screens/tracking/fuel.css` (`.td-marker--vehicle .td-marker__tip`), `screens/tracking/ported/live.tsx`,
  `screens/tracking/ported/history.tsx`.

### Data / backend
None.

## P-0179 · Tracking · Pin fuel badge with litres and percentage
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Tracking › Live Track and Track History, the fuel badge in the vehicle pin's hover tip (P-0178). Before: the badge
showed the percentage only ("47%").

After: it reads **"37.60 L (47%)"**: litres with 2 decimals (P-0132), the percentage in brackets (Arabic unit "لتر").
Look unchanged: pump icon, 16px high pill, 10px bold text; colours by state (normal green #E6F5EF / #0B7A55, low red
#E1181B / white, amber #FFF0E8 / #C2410C, offline grey #EEF0F3 / #6B7685). No badge without a sensor or a reading.
Grid View's popup pin tooltip keeps the percentage only (its Live Location pin label is P-0182).

### Acceptance checks
1. Hover a vehicle pin with 37.6 L in the tank at 47 %: the badge reads "37.60 L (47%)".
2. An offline sensor shows its last reading in grey.

### Prototype reference
- `screens/tracking/fuel.tsx` (`fuelBadge().litres`, `FuelBadge`).

### Data / backend
Live fuel level (litres and %) from the fuel sensor reading (demo in the prototype).

## P-0180 · Grid View › Fuel Details › Fuel History · Lighter table with Theft and High consumption
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request with screenshots (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Grid View › Fuel Details popup, the top row's map card switched to its **table** view ("Fuel History", period dropdown
Last 7 days · Last 30 days · Last month, newest day first). Before: 14px text, bold dates without the year
("29 Dec"), columns Date · Distance · Consumed · Refuelled · Mileage (km/L in green / orange); the whole card scrolled.

After:
- Text **12px**, regular weight (headers semi-bold, dates medium); compact cell padding.
- Dates **with the year**: "29 Dec 2026".
- Columns: **Date · Distance · Consumed · Refuelled · Theft · High consumption**; **no Mileage**. (An "Idle
  consumption" column was tried and removed the same day.) Refuelled stays green with "+" ("+40.00 L"); Theft in red,
  semi-bold; "—" when a day has none.
- Theft and High consumption per day come from the same daily figures as the popup's "Fuel Theft, Idle, High
  Consumption & Drain" card, so the two agree. (P-0197 later adds the day's theft to Consumed.)
- The card's title row stays in place; only the table scrolls, and its header row (light green #BFE8DA) stays on top.
New texts: "Theft" ("السرقة"), "High consumption" ("استهلاك مرتفع").

### Acceptance checks
1. Open Fuel Details, switch the map card to the table: columns as above, no Mileage, dates like "29 Dec 2026".
2. Pick Last 30 days and scroll: the title row and the table header stay visible.
3. A day with a theft on the loss card shows the same litres in the Theft column; a day without shows "—".

### Prototype reference
- `screens/grid/popups/FuelSection.tsx` (`FuelHistoryTable`), `screens/grid/popups/FuelDetails.tsx` (`histLoss`),
  `screens/grid/popups/Details.tsx` (table view), `screens/grid/popups/popups-details.css` (end).

### Data / backend
Daily distance, consumed, refuelled, theft and high-consumption litres per vehicle (demo in the prototype; the QA
application uses its daily fuel summaries / alerts).

## P-0181 · Grid View › Fuel Details · Period dropdowns as the Dashboard's
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026: "same UI like the dashboard")
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Grid View › Fuel Details popup. Every period filter in the popup (Fuel History, Fuel Consumed vs Odometer, Fuel
Consumption vs Cost, Fuel Theft, Idle, High Consumption & Drain, Fuel Expenses vs Idling Losses, Mileage vs Target)
used its own small dropdown.

After: each is the **Dashboard Fuel tab's period dropdown**: calendar icon, 31px-high white box, green chevron, the
same menu look. Its menu opens above the popup (it sits on the page body, above the popup's dark backdrop). Pressing
Esc with the menu open closes only the menu, not the popup. **Same choices and defaults as before** per card (e.g.
Fuel History: Last 7 days, Last 30 days, Last month; the trend cards: Today, Yesterday, Last 7 days, Last 30 days,
Last month). Each card keeps its own choice. Aria label "Select period" ("اختر الفترة").

### Acceptance checks
1. Each period dropdown in Fuel Details looks like the Dashboard Fuel tab's dropdown.
2. Its menu shows fully above the popup, not cut by the card.
3. Open a menu and press Esc: the menu closes, the popup stays open.

### Prototype reference
- `screens/grid/popups/FuelTrends.tsx` (`PeriodPicker` uses the Dashboard's `Dd`), `screens/grid/fuel.css`
  (`.dft-ddm` above the scrim), `screens/grid/popups/Frame.tsx` (Esc).

### Data / backend
None.

## P-0182 · Grid View › Fuel Details · Live Location pin label "41.60 L (52%)"
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Grid View › Fuel Details popup › Live Location map: the label above the vehicle pin (status dot, plate, speed, fuel
badge). Before: the fuel badge read "41.60 L · 52%".

After: **"41.60 L (52%)"**, the percentage in brackets (Arabic unit "لتر"). Without a fuel sensor or a reading there is
no badge, as before.

### Acceptance checks
1. Open Fuel Details for a vehicle with a reading: the pin label's fuel badge reads "41.60 L (52%)" style, no dot.

### Prototype reference
- `screens/grid/popups/Details.tsx` (`pinLabel`).

### Data / backend
None.

## P-0183 · Grid View › Fuel Details › Fuel Activity Timeline · Colour legend, "Hours so far"
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request with a screenshot (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Grid View › Fuel Details popup › Fuel Activity Timeline (24-hour bar of the picked day). Before: only the summary line
under the bar ("Fuel used so far: … | Mileage: … | Day so far: …"), no legend.

After:
- The summary line is **centred** and a **colour legend** sits at the **bottom right** of the card, on the same row:
  Driving, Idle, Refuel, Theft, Drain, No reading, each with a 10×10px rounded swatch in that part's bar colour.
  Below 1100px width the legend goes under the summary. Legend texts (Arabic): القيادة، الخمول، التعبئة، السرقة،
  الاستنزاف، لا توجد قراءة; its screen-reader label "Legend" ("مفتاح الألوان").
- The summary's last item reads **"Hours so far: {d}"** for today and **"Hours: {d}"** for an earlier day (Arabic
  "الساعات حتى الآن: {d}" / "الساعات: {d}"), instead of "Day so far" / "Day". Multi-day keeps "Period: {d}".
  Vehicle Details' Activity Timeline keeps "Day so far".
See P-0184 and P-0185 for the same day's follow-ups.

### Acceptance checks
1. Fuel Activity Timeline: legend at the bottom right with six items in the bar colours.
2. Today shows "Hours so far: …"; pick an earlier day tab: "Hours: …".
3. Vehicle Details (not Fuel Details) still shows "Day so far".

### Prototype reference
- `screens/grid/popups/FuelActivity.tsx` (`fd-fat__bottom`, `fd-fat__legend`), `screens/grid/popups/popups-details.css`.

### Data / backend
None.

## P-0184 · Grid View › Fuel Details › Fuel Activity Timeline · Driving left out of the legend (undone)
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026); undone the same day by P-0185

### Prompt
Fuel Activity Timeline legend (P-0183): the **Driving** item was left out of the legend. **Undone the same day by
P-0185**, which puts Driving back in its own colour. The QA application applies P-0185's result only (do not remove
Driving).

### Acceptance checks
1. After P-0185: the legend shows Driving.

### Prototype reference
- `screens/grid/popups/FuelActivity.tsx` (`ORDER`).

### Data / backend
None.

## P-0185 · Grid View › Fuel Details › Fuel Activity Timeline · Driving in violet; "Fuel consumed (so far)"
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Fuel Activity Timeline (P-0183). Undoes P-0184: the legend shows **Driving** again (first item).
- Driving parts of the bar, their hover dot and the legend swatch use their **own violet #7C4DFF**, apart from the
  teal / green of the other parts. (Later replaced by P-0204: driving teal #2B98A5, idle violet.)
- The summary line's first item reads **"Fuel consumed so far: {l}"** for today and **"Fuel consumed: {l}"** for an
  earlier day or a period, instead of "Fuel used so far: {l}" / "Fuel used: {l}". Arabic unchanged ("الوقود المستهلك حتى
  الآن: {l}" / "الوقود المستهلك: {l}").

### Acceptance checks
1. The legend lists Driving, Idle, Refuel, Theft, Drain, No reading; driving parts of the bar are violet.
2. Today's summary starts "Fuel consumed so far: …"; an earlier day "Fuel consumed: …".

### Prototype reference
- `screens/grid/popups/FuelActivity.tsx` (`TONE`, `fuel.fat.used*`), `screens/grid/popups/popups-details.css` (`.is-drive`).

### Data / backend
None.

## P-0186 · Grid View › Fuel Details · New card "Daily Consumption & Refuelling"
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026); its bar chart replaced the same day by P-0189

### Prompt
Grid View › Fuel Details popup (vehicles with a fuel sensor). A new **full-width card at the bottom** of the popup,
below Fuel Expenses vs Idling Losses | Mileage vs Target: **"Daily Consumption & Refuelling"** (Arabic "الاستهلاك
والتعبئة اليومية"), with the popup's section heading and the Dashboard period dropdown (Yesterday, **Last 7 days**
(default), Last 30 days, Last month). First version: three boxes (total consumed, total refuelled, average per day) and
a pair of bars per date (consumed blue, refuelled green).

**Replaced the same day by P-0189** (one date as a tank-level line); the QA application builds P-0189's version and
keeps only the card's name and position from this entry. Dark theme: the chart's colours are fixed hex values in the
prototype (not yet converted for the dark theme).

### Acceptance checks
1. Fuel Details: the last card, full width, is "Daily Consumption & Refuelling" (content per P-0189).

### Prototype reference
- `screens/grid/popups/FuelDaily.tsx`, `screens/grid/popups/FuelSection.tsx` (last row).

### Data / backend
Daily consumed and refuelled litres per vehicle (demo in the prototype).

## P-0187 · Dashboard › Fuel tab / Fuel Details · "Fuel Consumed vs Odometer", red and green bars
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
The card "Fuel vs Odometer" on the Dashboard › Fuel tab and in Grid View's Fuel Details popup (left bars: fuel
consumed; right bars: odometer distance). Before: consumed bars green and odometer bars teal / light green.

After: the card is titled **"Fuel Consumed vs Odometer"** (Arabic "الوقود المستهلك مقابل عداد المسافات") in both
places, with **consumed bars red (#DC2626)** and **odometer bars green (#0B9467)** in both. Axes, hover and data
unchanged. (Later: P-0200 makes both bars gradients, and P-0204 turns the consumed bars blue.)

### Acceptance checks
1. Dashboard › Fuel and Fuel Details: the card title reads "Fuel Consumed vs Odometer".
2. Consumed bars are red, odometer bars green, in both places.

### Prototype reference
- `screens/dash/fuel/view.tsx` (odometer card colours), `screens/grid/popups/FuelTrends.tsx` (`ODO_SIDES`),
  `dash/fuel/locales/*` (`title`), `grid/popups/locales/*` (`fvo`).

### Data / backend
None.

## P-0188 · Grid View › Fuel Details · "Idle fuel consumption" in the loss card
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Grid View › Fuel Details popup › card "Fuel Theft, Idle, High Consumption & Drain": the idle row was labelled "Idle
fuel". After: **"Idle fuel consumption"** (Arabic "استهلاك الوقود أثناء الخمول"). The Dashboard's card keeps "Idle
fuel" ("وقود الخمول").

### Acceptance checks
1. Fuel Details loss card: the idle row reads "Idle fuel consumption"; the Dashboard's card still reads "Idle fuel".

### Prototype reference
- `screens/grid/popups/FuelLoss.tsx` (`loss.idleFull`), `dash/fuel/locales/*`.

### Data / backend
None.

## P-0189 · Grid View › Fuel Details · Daily Consumption & Refuelling as one day's tank-level line
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026: "one line: that day the vehicle starts with e.g. 200 L, while running it slowly goes down, then a refill makes the line go up")
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Replaces P-0186's bars. The card "Daily Consumption & Refuelling" shows **one date**, chosen in a date dropdown (the
Dashboard's dropdown look, label "Date" / "التاريخ").
- **Dates offered:** only applicable ones: "Today" when the sensor reports, then each of the last **30** days (7 since
  P-0192) with fuel consumed or refuelled; shown as "Yesterday · 30 Dec 2026", then "28 Dec 2026" etc. Default:
  Yesterday when offered, else the first date. A long list scrolls inside the menu (max 320px). No dates = no card.
- **Line:** the tank level in litres through the day. Start level = end level + consumed + theft − refuelled (end
  level: today the level now, earlier days the day's last reading). The level goes down with the consumption spread
  over the hours by the driving pattern, **jumps up at each refuel** and **drops at each theft** (times: today the fuel
  events; earlier days the Fuel Activity Timeline's times, so both cards agree); today stops at now. The line **never
  goes above the tank capacity** (the start is lowered just enough when the day's figures would overflow it).
- **Chart:** blue line (#4D8EFF → #0350CC) with a light area under it; dashed grey line "Tank capacity {v}"; y-axis
  "Litres (L)"; x-axis 00:00 to 24:00 every 3 h; refuel marks green with "+40.00 L", theft marks red with "−12.00 L";
  a dot at the end point. Hover (every 30 min): "date · time", "Fuel level 41.60 L (52%)", and any refuel / theft
  within 15 min. Legend: Fuel level, Refuel, Theft.
- **Boxes** (4): **Start of day**, **Fuel consumed**, **Fuel refuelled** (both with money at the vehicle's fuel price
  when it has one), **End of day** (today: **Level now**). (P-0197 later adds the day's theft to Fuel consumed.)
- Subtitle: "Tank level through the day: down while the fuel is used, up at each refill (litres)".
New texts (Arabic): Today "اليوم", Fuel level "مستوى الوقود", Refuel "تعبئة", Theft "سرقة", Start of day "بداية اليوم",
End of day "نهاية اليوم", Level now "المستوى الآن", Tank capacity {v} "سعة الخزان {v}", Fuel consumed "الوقود المستهلك",
Fuel refuelled "الوقود المعبأ", Litres (L) "لتر (L)", subtitle "مستوى الخزان خلال اليوم: ينخفض مع الاستهلاك ويرتفع عند
كل تعبئة (لتر)". The chart stays left-to-right in Arabic. Dark theme: fixed hex colours (not converted yet).

### Acceptance checks
1. The dropdown lists only Today (with a reading) and days with fuel use or refuels; Yesterday is picked first.
2. Start of day + Fuel refuelled − consumed − theft = End of day.
3. A refuel day: the line jumps up at the refuel time with a green "+… L" mark; it never crosses the tank capacity line.
4. Today ends at the current time and the last box reads "Level now".

### Prototype reference
- `screens/grid/popups/FuelDaily.tsx`, `screens/grid/fuel.css` (menu scroll).

### Data / backend
Per day: end level, consumed, refuelled, theft and the refuel / theft event times; today's live level (demo in the
prototype; the QA application uses its fuel readings and events).

## P-0190 · Grid View › Fuel Details · "Actual KM vs Standard KM"
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Grid View › Fuel Details popup: the card "Mileage vs Target" (daily km/L against the vehicle's mileage target) is
titled **"Actual KM vs Standard KM"** (Arabic "الكيلومترات الفعلية مقابل القياسية"). Subtitle, chart and figures
unchanged.

### Acceptance checks
1. Fuel Details: the card next to Fuel Expenses vs Idling Losses is titled "Actual KM vs Standard KM".

### Prototype reference
- `screens/grid/popups/locales/*` (`fuel.mvtTitle`), `screens/grid/popups/FuelMileage.tsx`.

### Data / backend
None.

## P-0191 · Grid View › Fuel Details · Fuel Expenses vs Idling Losses: one total bar per category
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026: "not only fuel expenses and idle losses: show filled, consumed, idle, theft; for Last 7 days, Last 30 days or Last month show one figure, not per date, accumulated")
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Grid View › Fuel Details popup › "Fuel Expenses vs Idling Losses" (title kept here; renamed by P-0194). Before:
per-day (Last 7 days) or per-week (Last 30 days, Last month) column pairs of fuel expenses and idling losses.

After: **four categories, one bar each with the whole period's total** (Yesterday, Last 7 days, Last 30 days and Last
month alike): **Fuel filled** (green), **Fuel consumed** (blue), **Idle fuel** (violet), **Fuel theft** (red). Bars in
money (company currency as the axis title); a vehicle without a fuel price shows litres (axis "Litres (L)"). The value
sits above each bar, the name under it, a legend below the chart. Hover: the period's dates, the category's litres and
"Cost". Four boxes above the chart showed litres and money (removed by P-0193). Period dropdown unchanged (Yesterday
default, Last 7 days, Last 30 days, Last month). Figures are the same daily figures as Day-wise Overall Fuel Status.
New texts (Arabic): Fuel filled "الوقود المعبأ", Fuel consumed "الوقود المستهلك", Idle fuel "وقود الخمول", Fuel theft
"سرقة الوقود", Cost "التكلفة". (Final colours: P-0204.)

### Acceptance checks
1. Each period shows four bars, one per category, not one column per day or week.
2. Last 7 days: the Fuel filled bar equals the sum of the 7 days' filled cost on Day-wise Overall Fuel Status.
3. A vehicle without a fuel price shows the bars in litres.

### Prototype reference
- `screens/grid/popups/FuelExpenses.tsx` (`cats`, `CAT_COL`).

### Data / backend
Daily filled, consumed, idle and theft litres and their cost per vehicle (demo in the prototype).

## P-0192 · Grid View › Fuel Details · Daily Consumption & Refuelling: only the last 7 days
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026: "show only last 7 days")
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Daily Consumption & Refuelling (P-0189): the date dropdown offered Today and up to 30 earlier days. After: **Today**
(when the sensor reports) and **yesterday back to 7 days ago** only, still only the days with fuel consumed or
refuelled. Everything else unchanged.

### Acceptance checks
1. The dropdown never lists a date older than 7 days ago.

### Prototype reference
- `screens/grid/popups/FuelDaily.tsx` (`DAYS = 7`).

### Data / backend
None.

## P-0193 · Grid View › Fuel Details · High consumption bar; no figure boxes
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026: "high consumption missing and remove that 4 card")
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
The card of P-0191. After:
- A fifth bar, **High consumption** (amber; litres over the mileage target, and its cost), placed **fourth**: Fuel
  filled, Fuel consumed, Idle fuel, High consumption, Fuel theft (legend in the same order).
- The four figure boxes are removed; the bars carry the values.
- Subtitle: **"One total per category for the whole period"** (Arabic "إجمالي واحد لكل فئة للفترة كاملة"), was "Money
  spent on refuelling compared with the cost of fuel lost while idling".
New text: "High consumption" ("الاستهلاك العالي").

### Acceptance checks
1. Five bars in the order above; no boxes above the chart; the new subtitle.
2. The High consumption bar equals the period's High consumption on Day-wise Overall Fuel Status.

### Prototype reference
- `screens/grid/popups/FuelExpenses.tsx`, `screens/grid/popups/locales/*` (`expSub`, `expCat.high`).

### Data / backend
Daily high-consumption litres per vehicle (demo in the prototype).

## P-0194 · Grid View › Fuel Details · "Fuel Cost Breakdown"
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
The card of P-0191 / P-0193 is titled **"Fuel Cost Breakdown"** (Arabic "تفصيل تكلفة الوقود"), was "Fuel Expenses vs
Idling Losses" ("مصروفات الوقود مقابل خسائر التباطؤ"). Nothing else changes.

### Acceptance checks
1. Fuel Details: the five-bar card is titled "Fuel Cost Breakdown".

### Prototype reference
- `screens/grid/popups/locales/*` (`fuel.expTitle`).

### Data / backend
None.

## P-0195 · Grid View › Fuel Details › Day-wise Overall Fuel Status · Drain chip, standard consumed tile, total consumed
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Grid View › Fuel Details popup › "Day-wise Overall Fuel Status" (day tabs, one tile per measure for the picked day).
Before: tiles Fuel filled, Fuel consumed, Idle consumption, High fuel consumption, **Fuel drain**, Fuel theft.

After:
- **No Fuel drain tile.** The day's drain is a small orange chip in the card heading's top-right corner: drain icon,
  "Fuel drain", "{hours} h flat", "· {n} events" (light orange #FFF1EA, text #C2410C).
- New tile **"Fuel standard consumed"** (teal, gauge icon; renamed by P-0196) = Fuel consumed − Idle consumption − High
  consumption, never below 0, in litres and money.
- **Fuel consumed** is now the day's **total** = standard consumed + theft + idle + high consumption (litres and money),
  so theft counts in it; its bar is full ("Bar shows all fuel consumed"), every other tile's bar is its share of it.
- Tile order: Fuel filled, Fuel consumed, Fuel standard consumed, Idle consumption, High fuel consumption, Fuel theft.
  "Vs prev" compares with the day before, as before.
The Dashboard's Day-wise card is unchanged here (matched later by P-0201). New Arabic texts: see P-0196.

### Acceptance checks
1. No Fuel drain tile; the drain chip shows in the heading's right corner with hours and events.
2. Fuel consumed = standard + idle + high + theft (litres) for any day tab.
3. A day with idle 3 L, high 2 L and engine consumed 20 L shows standard 15 L.

### Prototype reference
- `screens/grid/popups/FuelCostDay.tsx` (`split`, `ORDER`, `drain`).

### Data / backend
Per day: consumed, idle, high consumption, theft, drain hours and events (demo in the prototype).

## P-0196 · Grid View › Fuel Details › Day-wise Overall Fuel Status · "Actual consumed"
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (30 Dec 2026)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
The new tile of P-0195 is labelled **"Actual consumed"** (Arabic "الاستهلاك الفعلي"), was "Fuel standard consumed".
Figure, colour and position unchanged.

### Acceptance checks
1. Day-wise Overall Fuel Status in Fuel Details: the third tile reads "Actual consumed".

### Prototype reference
- `screens/grid/popups/locales/*` (`fuel.cbdStd`).

### Data / backend
None.

## P-0197 · Grid View › Fuel Details popup · Fuel consumed = driving + idle + high consumption + theft
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (the developer's rule for the Fuel Details popup)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Grid View › a vehicle's **Fuel Details** popup. Before, "Fuel consumed" figures were the sensor's consumed
litres only, which do not include fuel stolen.

After, everywhere in the Fuel Details popup: **Fuel consumed = actual driving + idle consumption + high consumption +
theft**. The day's consumed figure from the sensor already holds driving, idle and high consumption (the engine's fuel),
so the popup adds that day's theft to it. This applies to: the Fuel History table's Consumed column (consumed + the
Theft column's figure), the Daily Consumption & Refuelling "Fuel consumed" box (litres and money), the Fuel Cost
Breakdown "Fuel consumed" bar, the Fuel Consumption & Refuelling chart's fuel used line, and the Fuel Activity Timeline's
"Fuel consumed" line and day-tab litres.

One theft figure for every widget: for every earlier day the popup uses the theft of the Dashboard's daily model (the
figure the Day-wise Overall Fuel Status, the loss card and the Fuel History table show), not the history record's own
theft (another demo source that could differ). Today keeps the live record's theft.

At this step Actual KM vs Standard KM also divided the distance by this total; **P-0199 replaces that** (mileage uses
the engine's fuel only). Pages outside the popup are changed by **P-0198**.

### Acceptance checks
1. Pick a vehicle with a theft yesterday: in Fuel History, yesterday's Consumed = engine consumed + the Theft column.
2. The Daily Consumption & Refuelling "Fuel consumed" box, the Fuel Cost Breakdown consumed bar and the Activity
   Timeline "Fuel consumed" all show the same total for the same day.
3. A day without theft shows the same consumed as before.

### Prototype reference
- `screens/grid/popups/kit.tsx` (`usedL`), `FuelSection.tsx` (`withModelTheft`), `FuelDaily.tsx`, `FuelExpenses.tsx`,
  `FuelFlow.tsx`, `FuelActivity.tsx`.

### Data / backend
The prototype uses demo daily records. The QA application needs, per vehicle and day, the engine's consumed litres and
the litres of the day's theft events from one source, so every widget shows the same theft.

## P-0198 · All fuel pages · Fuel consumed shown includes theft everywhere
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (the same rule for all fuel modules)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
P-0197's rule now applies on every fuel page: **Fuel consumed shown = driving + idle + high consumption + theft** (the
day's engine consumed + the day's theft).
- **Dashboard › Fuel tab:** every consumed figure (KPI Total Fuel Consumed, charts, Top 10 / Vehicle Fuel Performance
  litres, Fuel Cost by Day, the vehicle drill-down's Total fuel consumed); the Day-wise Overall Fuel Status adds the
  day's theft to Fuel consumed.
- **Tracking** Live Track / Track History, **Grid View's** Live Tracking / Track History popup and **Centralized
  Tracking** "1 Map": the **Consumed** chip and the info card's used figure = consumed + theft.
- **Grid View** card back (its Used Today tile, later removed by P-0215), **Map View** ("Used today 12.34 L"), the Grid
  **Vehicle Report** popup.
- **Reports page** (all fuel reports and the Executive Summary's Fuel Used): Fuel consumed and Consumed cost / Fuel
  consumed cost = (consumed + theft) × price. The Fuel Summary Report now balances **Begin + Fuel refilled − Fuel
  consumed = End level** (theft is inside consumed). The High Fuel Consumption Report's "Fuel consumed" column shows the
  total, but its excess stays the engine's fuel over the expected litres.

Idle share, high consumption, leakage and alert rules keep the engine's figure (consumed without theft). At this step
km/L was also distance ÷ the total; **P-0199 replaces that**.

### Acceptance checks
1. A vehicle with 20 L consumed and a 5 L theft today shows 25.00 L consumed on the Dashboard, the Tracking Consumed
   chip, Map View and the Vehicle Report popup.
2. Fuel Summary Report row: Begin + Fuel refilled − Fuel consumed = End level (to 0.05 L).
3. Without theft every figure is unchanged.

### Prototype reference
- `screens/dash/fuel/model.ts` (`DayRec.used`), `dash/fuel/view.tsx`, `tracking/fuel.tsx` (`fuelTile`,
  `withFuelChips`), `map/fuel.ts`, `grid/popups/Report.tsx`, `reports/fuelDemo.ts` (`usedOf`), `reports/fuelDemo.test.ts`.

### Data / backend
Demo fuel data in the prototype. The QA backend must add the day's theft litres to the engine's consumed litres wherever
"Fuel consumed" is returned, and keep the engine figure for mileage, idle share and alert rules.

## P-0199 · All fuel pages · Mileage from the engine's fuel only; no Total spent columns
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** Claude's suggestion, accepted by the developer
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Replaces the mileage part of P-0197 and P-0198. Only the litres shown as **consumed** include theft. **Mileage (km/L),
L/100 km, % of target and excess over expected** use the engine's fuel only (driving + idle + high consumption, theft
left out): mileage = distance ÷ engine consumed. This applies on the Dashboard Fuel tab (Vehicle Fuel Performance,
Top Fuel Consumption L/100 km, footers; the drill-down's Actual mileage follows in P-0216), Grid View's Fuel Details (Actual KM vs Standard
KM), the Grid Vehicle Report popup and the reports' Avg KMPL.

Reports › **Fuel Cost Report**: the columns **"Total spent litres"** and **"Total spent cost"** are removed (Fuel
consumed already holds the theft, so they repeated it).

### Acceptance checks
1. A vehicle that drove 100 km on 10 L with a 5 L theft shows 15.00 L consumed but 10.0 km/L.
2. Actual KM vs Standard KM uses distance ÷ engine fuel.
3. The Fuel Cost Report has no Total spent columns.

### Prototype reference
- `screens/dash/fuel/model.ts`, `dash/fuel/view.tsx` (`perf.e`), `grid/popups/FuelMileage.tsx`, `grid/popups/Report.tsx`,
  `reports/definitions.tsx`, `reports/fuelDemo.ts`.

### Data / backend
Mileage must be computed from the engine's consumed litres (without theft).

## P-0200 · Dashboard › Fuel and Fuel Details popup · Fuel Consumed vs Odometer bars in gradients
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (screenshot of Vehicle Fuel Performance's bars)
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Fuel Consumed vs Odometer (Dashboard Fuel tab and Grid View's Fuel Details popup). Before (P-0187): consumed bars a
near-solid red #DC2626, odometer bars green #0B9467.

After: both bars are vertical gradients: **consumed #FF8887 (top) → #F90507 (bottom)**, **odometer #34D399 (top) →
#0B9467 (bottom)**; the legend swatches use the same gradients. **The consumed colour is replaced by P-0204** (blue).

### Acceptance checks
1. Both cards show gradient bars; the odometer bars go from light green at the top to #0B9467 at the bottom.

### Prototype reference
- `screens/dash/fuel/view.tsx` (`oFG`, `oKG`), `screens/grid/popups/FuelTrends.tsx` (`ODO_SIDES`).

### Data / backend
None.

## P-0201 · Dashboard › Fuel · Day-wise Overall Fuel Status as the popup's card (Actual consumed, drain chip)
- **Date / by:** 30 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request ("same as Grid View's fuel popup")
- **Status in the prototype:** Done (30 Dec 2026)

### Prompt
Dashboard Fuel tab › **Day-wise Overall Fuel Status**, made like Grid View's Fuel Details card (P-0195 / P-0196):
- No **Fuel drain** tile. The day's drain is a chip in the card's top-right corner (light orange, drain icon): "Fuel
  drain <hours> h flat · <n> vehicles".
- A new tile **"Actual consumed"** (Arabic "الاستهلاك الفعلي"), teal (#2B98A5) with the gauge icon, no caption:
  **Actual consumed = Fuel consumed − theft − idle − high consumption**, never below 0 (litres and money; money the same
  way from the costs). Fuel consumed already holds the theft (P-0198).
- Tile order: Fuel filled, Fuel consumed, Actual consumed, Idle, High consumption, Fuel theft. "Vs prev" change as on
  the other tiles.

### Acceptance checks
1. The card has six tiles in that order and a drain chip top-right.
2. Actual consumed + idle + high consumption + theft = Fuel consumed for the selected day.
3. A day with more losses than consumed shows Actual consumed 0.00 L.

### Prototype reference
- `screens/dash/fuel/view.tsx` (`XZ.stdL`, `xDrain`, `XT_ORDER`), `dash/fuel/locales/en.ts` / `ar.ts` (`x.actualCons`).

### Data / backend
Idle and high consumption per day per vehicle (demo in the prototype).

## P-0202 · Dashboard › Fuel · KPI cards change (tried, undone by P-0203)
- **Date / by:** 31 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request
- **Status in the prototype:** Undone by P-0203 (31 Dec 2026)

### Prompt
A change to the Dashboard Fuel tab's KPI cards was made with the status-colour work and then undone the same day by
P-0203 ("KPI cards stay as they were"). Most likely it gave the KPI cards the Day-wise status colours that P-0204
then applied to the other widgets. **Nothing to apply in the QA application**: the KPI cards keep their colours (see
P-0209 for their final content).

### Acceptance checks
1. No change visible compared with P-0201 (the KPI cards look as before).

### Prototype reference
- None (no code remains).

### Data / backend
None.

## P-0203 · Dashboard › Fuel · KPI cards back as they were (undoes P-0202)
- **Date / by:** 31 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request
- **Status in the prototype:** Done (31 Dec 2026)

### Prompt
Undoes **P-0202**: the Dashboard Fuel tab's KPI cards keep their earlier look and colours. Skip P-0202 in the QA
application.

### Acceptance checks
1. The KPI card icon tiles keep their colours (filled green, consumed blue, theft red).

### Prototype reference
- `screens/dash/fuel/view.tsx` (`kpis`).

### Data / backend
None.

## P-0204 · All fuel pages · One status colour per fuel measure
- **Date / by:** 31 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request ("this widget's status colours are correct, use them in all widgets")
- **Status in the prototype:** Done (31 Dec 2026)

### Prompt
The Day-wise Overall Fuel Status tile colours become the one colour of each fuel measure on every fuel page (charts,
legends, pins, timeline), as gradients:
- Fuel filled / refuel **green #009863** (#005965 → #009863); Fuel consumed **blue #0363FF** (#0363FF → #74AAFF);
  Actual consumed / driving **teal #2B98A5** (#2B98A5 → #86D0D6); Idle **violet #7C4DFF** (#7C4DFF → #B96CE0);
  High consumption **amber #F5A70A** (#F5A70A → #FFD15C); Theft **red #F90507** (#F90507 → #FF8887); Drain **orange
  #FF5A14** (#FF5A14 → #FF9447).

Where: the Dashboard Fuel tab's per-measure charts; Fuel Filled vs Consumed (filled green, consumed blue and still
striped; the fuel-type swatch in its legend is removed); Fuel Consumption & Refuelling (used blue, filled green; also in
the popup with its legend); **Fuel Consumed vs Odometer** consumed blue #74AAFF → #0363FF (replaces P-0200's red) and the
popup's Fuel Consumption vs Cost (litres blue, cost light blue #CFE0FF → #8DB6FF); Fuel Cost Breakdown bars; Daily
Consumption & Refuelling refuel green / theft red; Fuel Activity Timeline driving teal, idle violet (replaces P-0184's
violet driving); Tracking route pins refuel #009863, theft #F90507, drain #FF5A14. Replaces the popup's green-teal-only
charts rule (15 Dec 2026). **The KPI cards stay as they were** (P-0202 undone by P-0203). Dark theme: same colours.

### Acceptance checks
1. Theft is the same red on the Dashboard, the Fuel Details popup and the Tracking map pins.
2. In the Fuel Activity Timeline, driving is teal and idle violet; refuel green, theft red.
3. Fuel Consumed vs Odometer: consumed blue, odometer green.

### Prototype reference
- `screens/dash/fuel/model.ts` (`GR`, `FTS`), `dash/fuel/view.tsx`, `grid/popups/FuelFlow.tsx`, `FuelExpenses.tsx`,
  `FuelDaily.tsx`, `FuelTrends.tsx`, `popups-details.css`, `tracking/fuel.tsx` (`PIN_COLOR`, `DRAIN_COLOR`).

### Data / backend
None.

## P-0205 · Tracking, Grid View popup, Centralized Tracking · Track History Consumed / Idle chips from the day's figures
- **Date / by:** 31 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request
- **Status in the prototype:** Done (31 Dec 2026)

### Prompt
Track History playback (Tracking, Grid View's Track History popup, Centralized Tracking "1 Map"). Before (P-0198), the
**Consumed** chip and the info card's used figure were worked out from the tank level drops, so a leakage counted as
consumed and the end of the day did not match the day's consumed.

After: worked out from the **day's figures** by the share of the day played:
- share = today's readings: position ÷ last reading (one twelfth per reading hour, 0–12); a full past day (25
  readings): (hour − 6) ÷ 16, between 0 and 1 (06:00–22:00).
- **Consumed** = engine consumed × share + the litres of the theft events reached by the playback moment.
- **Idle consumption** = the day's idle litres × the same share, so Idle never exceeds Consumed.
- **Theft** = thefts reached. Leakage is never counted. At the end of the readings Consumed = the day's consumed + theft.
Live views are unchanged (today so far). "—" while the sensor has not reported; no chips without a sensor.

### Acceptance checks
1. Play a day: Consumed rises smoothly and jumps by the theft litres when a theft is passed.
2. At the end of playback Consumed = the day's consumed + theft; Idle ≤ Consumed at every moment.

### Prototype reference
- `screens/tracking/fuel.tsx` (`useShareUntil`, `theftUntil`, `fuelTile`, `withFuelChips`).

### Data / backend
The day's engine consumed, idle litres and theft events with their times (demo in the prototype). A real backend may
return consumed up to a time directly.

## P-0206 · Dashboard › Fuel · Total Fuel Lost = theft + idle + high consumption (replaced by P-0209)
- **Date / by:** 31 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request
- **Status in the prototype:** Replaced by P-0209 (31 Dec 2026)

### Prompt
Dashboard Fuel tab KPI card **Total Fuel Lost** (Today | Yesterday). Before: theft only. This step made it theft + idle
consumption + high consumption (litres and money at each vehicle's own price), using the Day-wise tiles' idle and high
consumption figures. **P-0209 replaces it**: the card becomes **Fuel Theft** (theft only), because idle and high
consumption get their own cards (P-0207). Apply P-0209 instead.

### Acceptance checks
1. See P-0209.

### Prototype reference
- `screens/dash/fuel/view.tsx` (`hcOf`, `lsIdle` above the KPI cards).

### Data / backend
None.

## P-0207 · Dashboard › Fuel · Idle and High Fuel Consumption KPI cards
- **Date / by:** 31 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request
- **Status in the prototype:** Done (31 Dec 2026; titles and order final in P-0209)

### Prompt
Dashboard Fuel tab KPI row: two new cards, each with Today | Yesterday columns, litres and money (each vehicle at its own
price):
- **Idle consumption:** today = each vehicle's idle litres so far; yesterday = consumed × the vehicle's idle share (the
  Day-wise Overall Fuel Status's idle figure).
- **High fuel consumption:** litres over the Mileage target on a high consumption day (consumed − distance ÷ Mileage
  target, never below 0), the Day-wise tile's figure (rule in P-0217).
Final titles, icons and order are set by P-0209 ("Idle Consumption", "High Fuel Consumption").

### Acceptance checks
1. The Idle and High cards match the Day-wise Overall Fuel Status idle and high consumption tiles for Today and Yesterday.

### Prototype reference
- `screens/dash/fuel/view.tsx` (`KD.idleL`, `KD.highL`).

### Data / backend
Per vehicle and day: idle litres and high consumption litres (demo in the prototype).

## P-0208 · Dashboard › Fuel · KPI cards on one line, SAR under the litres
- **Date / by:** 31 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request
- **Status in the prototype:** Done (31 Dec 2026; sizes changed by P-0209)

### Prompt
With more KPI cards, they sit on one line: on every card the SAR amount is always on its own line under the litres
(same on all cards), titles smaller (11px, icon tile 20px) and on one line from a 1280px window. **P-0209** sets the
final sizes and grid (seven cards).

### Acceptance checks
1. Every KPI card shows litres on one line and the SAR amount under it.

### Prototype reference
- `screens/dash/fuel.css` (`.kps` rules near the end).

### Data / backend
None.

## P-0209 · Dashboard › Fuel · Seven KPI cards: order, titles and sizes
- **Date / by:** 31 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (order and labels)
- **Status in the prototype:** Done (31 Dec 2026)

### Prompt
The KPI row has **seven cards** in this order (Today | Yesterday columns, except the first):
1. **Vehicles with Fuel Sensors** (Total vehicles | With sensor).
2. **Total Fuel Filled** (green).
3. **Total Fuel Consumed** (blue; consumed + theft, P-0198).
4. **Standard Consumption** — Arabic "الاستهلاك القياسي" (teal #0E7490, gauge icon; formula P-0213).
5. **Idle Consumption** — "استهلاك الخمول" (violet #6D3FE0, pulse icon).
6. **High Fuel Consumption** — "استهلاك الوقود المرتفع" (amber #F59E0B, trend icon).
7. **Fuel Theft** — "سرقة الوقود" (red, theft only; replaces P-0206's Total Fuel Lost; SAR red when theft > 0).
So Total Fuel Consumed = Standard + Idle + High + Theft. Litres and money each at the vehicle's own price.

Layout: one line from a 1366px window (columns 1.1fr, five × 1fr, 0.9fr); four per row below 1360px; two below 720px.
Titles 11.5px on one line (cut with "…", full title on hover), icon tiles 18px, litres 14px, SAR 11px always under the
litres, card padding 10px at the sides.

### Acceptance checks
1. At 1366px all seven cards are on one line with the titles above, in this order.
2. Today: Standard + Idle + High + Theft = Total Fuel Consumed.
3. Below 1360px the cards wrap four per row; hovering a cut title shows it in full.
4. Arabic shows the four new titles above.

### Prototype reference
- `screens/dash/fuel/view.tsx` (`kpis`, `KD`), `dash/fuel.css` (`.kps`), `dash/fuel/locales/en.ts` / `ar.ts` (`kpi.*`).

### Data / backend
Per vehicle and day: refuelled, consumed, idle, high consumption and theft litres and the price (demo in the prototype).

## P-0210 · Dashboard › Fuel · Standard Consumption = Actual consumed + high (replaced by P-0213)
- **Date / by:** 31 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request
- **Status in the prototype:** Replaced by P-0213 (31 Dec 2026)

### Prompt
The Standard Consumption KPI card was first worked out as Actual consumed + high consumption. **P-0213 replaces this**:
Standard Consumption = Fuel consumed − theft − idle − high consumption. Apply P-0213 instead.

### Acceptance checks
1. See P-0213.

### Prototype reference
- `screens/dash/fuel/view.tsx` (`KD.stdL` comment).

### Data / backend
None.

## P-0211 · Reports › Fuel Reports · Standard consumed columns
- **Date / by:** 31 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request
- **Status in the prototype:** Done (31 Dec 2026; formula changed by P-0213)

### Prompt
New columns:
- **Fuel Summary Report** and **Fuel Consumption Report**: **"Standard consumed"** (L; Arabic "الاستهلاك القياسي") and
  **"Standard consumed cost"** ("تكلفة الاستهلاك القياسي") right after **Consumed cost**.
- **Fuel Cost Report**: **"Standard consumed cost"** right after **Fuel consumed cost**.
Cost = litres × the day's price. "—" on No data rows. At this step the formula was consumed − theft − idle;
**P-0213 replaces it** with consumed − theft − idle − high consumption.

### Acceptance checks
1. The three reports show the new columns in those places, in English and Arabic.
2. A No data row shows "—".

### Prototype reference
- `screens/reports/definitions.tsx`, `reports/fuelDemo.ts` (`stdOf`), `reports/locales/en.ts` / `ar.ts` (`f1StdCons`,
  `f1StdConsCost`).

### Data / backend
Idle and high consumption litres per vehicle and day in the report data.

## P-0212 · Reports › Fuel Reports · High consumption only below 82 % of the target (replaced by P-0217)
- **Date / by:** 31 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request
- **Status in the prototype:** Replaced by P-0217 (31 Dec 2026)

### Prompt
Before, the reports' High consumption (columns on every fuel report and the High Fuel Consumption Report's rows) counted
any litres over the Mileage target. This step counted only days whose mileage was below 82 % of the Mileage target (the
Dashboard's rule then). **P-0217 replaces the fixed 82 %** with the vehicle's own Consumption threshold. Apply P-0217.

### Acceptance checks
1. See P-0217.

### Prototype reference
- `screens/reports/fuelDemo.ts` (`isHighDay`).

### Data / backend
None.

## P-0213 · Dashboard › Fuel and Reports · Standard consumed = consumed − theft − idle − high
- **Date / by:** 31 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's rule
- **Status in the prototype:** Done (31 Dec 2026)

### Prompt
Replaces P-0210 and the formula of P-0211. On the Dashboard's **Standard Consumption** KPI card and in the reports'
**Standard consumed** columns:

**Standard consumed = Fuel consumed − theft − idle − high consumption, never below 0** (= the engine's fuel − idle − high
= the Day-wise "Actual consumed"). Money: the same with each figure's cost at the vehicle's price, never below 0. So
Standard + Idle + High + Theft = Fuel consumed on the KPI cards and on every report row.

### Acceptance checks
1. Report row with consumed 30 L (incl. 4 L theft), idle 3 L, high 2 L: Standard consumed = 21.00 L.
2. The KPI card's Standard Consumption equals the Day-wise Actual consumed for Today / Yesterday.
3. Losses larger than consumed show 0.00 L.

### Prototype reference
- `screens/dash/fuel/view.tsx` (`KD.stdL`), `reports/fuelDemo.ts` (`stdOf`).

### Data / backend
None beyond P-0211.

## P-0214 · Dashboard › Fuel and Fuel Details popup · Fuel Alert Summary with four periods
- **Date / by:** 31 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request
- **Status in the prototype:** Done (31 Dec 2026)

### Prompt
Fuel Alert Summary table. Before: Dashboard Yesterday · Last 7 days · Last 30 days; Grid View's Fuel Details popup
Today · Last 7 days · Last 30 days.

After, both: **Today · Yesterday · Last 7 days · Last 30 days** (existing texts). Dashboard: Today added first (alerts up
to now). Popup: Yesterday added after Today (yesterday's record). Last 7 / 30 days stay the full days before today.
The alert name column is narrower (Dashboard 31 %, popup 35 %) and the headings have 2px side padding so every heading
and alert name shows in full, also in Arabic.

### Acceptance checks
1. Both tables show four columns in that order; nothing is cut off at 1366px.
2. Today counts only alerts up to now; Yesterday ≤ Last 7 days ≤ Last 30 days.

### Prototype reference
- `screens/dash/fuel/view.tsx` (`ASUM_PERIODS`), `grid/popups/FuelAlertSummary.tsx`, `dash/fuel.css` (end).

### Data / backend
Fuel alert counts per type for today and yesterday (demo events in the prototype).

## P-0215 · Grid View · Card back shows only Fuel Level
- **Date / by:** 31 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request
- **Status in the prototype:** Done (31 Dec 2026)

### Prompt
Grid View vehicle card back, Fuel section. Before: tiles Fuel Level, Used Today, Fuel Sensor, Last Refuel. After: only
**Fuel Level**. Without a fuel sensor the single "No sensor" tile stays; a vehicle not transmitting, or without a reading,
shows No data.

### Acceptance checks
1. A vehicle with a fuel sensor shows only the Fuel Level tile in the card back's Fuel section.
2. A vehicle without a sensor still shows "No sensor".

### Prototype reference
- `screens/grid/cardBack.ts` (`fuelTiles`).

### Data / backend
None.

## P-0216 · All fuel pages · Fuel logic check fixes
- **Date / by:** 31 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (fuel logic check)
- **Status in the prototype:** Done (31 Dec 2026)

### Prompt
1. **Track History** (Tracking and Grid View's popup) uses the **played day's** fuel record: today's for today,
   yesterday's for yesterday, none (no fuel chips) for older days. Before it always showed today's.
2. **Yesterday's theft and refuel** = the litres its events really moved (the tank floor / brim can cut the planned
   litres), so every widget agrees with the events.
3. Dashboard vehicle drill-down: **Total fuel lost = theft only** (was theft + leakage); Actual mileage = distance ÷ the
   engine's fuel.
4. **Alerts page**: earlier days' Fuel Theft rows use the Dashboard's theft (yesterday = yesterday's record).
5. **Fuel Activity Timeline** (Fuel Details popup): Driving = Actual consumed (engine consumed − idle − high); idle =
   the Dashboard's daily figure; a new legend item and card **"High consumption"** (Arabic "الاستهلاك المرتفع") in amber
   (not a part of the bar; its litres show in the driving parts' hover). Driving + Idle + High + Theft = Fuel consumed.
   The amber colour is changed by P-0218.
6. Popup Fuel Alert Summary: **Fuel Max Threshold** counts refuels ending at or above the vehicle's Fuel Max Threshold
   (else 95 %), not a fixed 95 %.
7. **Centralized Tracking History**: no leakage pins, only refuel and theft.

### Acceptance checks
1. Track History for yesterday shows yesterday's consumed / theft; for 3 days ago no fuel chips.
2. Yesterday's theft is the same on the Dashboard, Alerts page and Fuel Details.
3. The Activity Timeline legend lists High consumption; its card litres + driving + idle + theft = Fuel consumed.
4. A vehicle with Max Threshold 90 % counts a refuel to 92 % as Fuel Max Threshold.

### Prototype reference
- `screens/tracking/fuel.tsx` (`fuelOfDay`), `tracking/ported/history.tsx`, `grid/popups/Live.tsx`, `shared/fuel.ts`,
  `dash/fuel/model.ts` (`historyTheft`), `dash/fuel/view.tsx`, `alerts/fuel.ts`, `grid/popups/FuelActivity.tsx`,
  `FuelAlertSummary.tsx`, `central/fuel.ts`.

### Data / backend
Real data: per-day fuel records (not only today), theft / refuel event litres, the vehicle's Fuel Max Threshold.

## P-0217 · All fuel pages · One high consumption rule with the vehicle's Consumption threshold
- **Date / by:** 31 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's rule
- **Status in the prototype:** Done (31 Dec 2026)

### Prompt
Replaces P-0212 and every fixed 82 %. Every module counts a day as **high consumption** when the vehicle's mileage
(km/L, engine fuel) is **below Mileage target × (1 − Consumption threshold % ÷ 100)**. Consumption threshold = the
vehicle's Fuel data configuration value (0–100); **empty = 18 %**. Example: 10 km/L and 10 % → high below 9 km/L.
High consumption litres = engine consumed − distance ÷ Mileage target, never below 0 (only on such a day).

Applies to the Dashboard Fuel tab (loss pie, Day-wise Overall Fuel Status, High Fuel Consumption KPI card), Grid View's
Fuel Details (all widgets using the daily figures), the Grid Vehicle Report popup and the Reports (High consumption
columns, High Fuel Consumption Report rows) — the same rule as the Fuel High Consumption alerts.

### Acceptance checks
1. Vehicle with target 10 km/L, threshold 10 %: 9.5 km/L is not high, 8.5 km/L is.
2. Same vehicle with the threshold empty: high below 8.2 km/L.
3. Dashboard, popup and reports flag the same days.

### Prototype reference
- `screens/dash/fuel/model.ts` (`minKmplOf`, `CONS_LIMIT`), `dash/fuel/view.tsx` (`hcOf`), `grid/popups/FuelCostDay.tsx`,
  `reports/fuelDemo.ts` (`isHighDay`), `reports/demo.ts`, `reports/reportData.ts`, `grid/popups/Report.tsx`.

### Data / backend
The vehicle's Mileage target and Consumption threshold (`fuelMonitoring.consumptionLimit`) in every fuel query.

## P-0218 · Grid View › Fuel Details popup · Activity Timeline High consumption in the status amber
- **Date / by:** 31 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request
- **Status in the prototype:** Done (31 Dec 2026)

### Prompt
Fuel Activity Timeline: the **High consumption** legend mark and card (P-0216) use the status amber of P-0204, gradient
**#F5A70A → #FFD15C**, instead of P-0216's darker #D98E04.

### Acceptance checks
1. The High consumption legend dot is the same amber as the Day-wise High consumption tile.

### Prototype reference
- `screens/grid/popups/popups-details.css` (`.is-fhigh`).

### Data / backend
None.
