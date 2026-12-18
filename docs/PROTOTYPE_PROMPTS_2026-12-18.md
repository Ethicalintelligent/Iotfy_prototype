# Prototype change prompts, 18 Dec 2026 (for the QA application)

This file holds the prompts for the changes made in the prototype on **18 Dec 2026** (Irfan, `dev/irfan`).
Earlier prompts are in [`PROTOTYPE_PROMPTS.md`](PROTOTYPE_PROMPTS.md) (up to `P-0017`); this file continues
the same numbering so every ID stays unique.

Each entry describes a change to **flow and functionality** (what the user does, what happens, the rules,
the texts and the edge cases), written for someone who cannot see the prototype. Apply the entries in order
and check each one with its **Acceptance checks**. "Prototype reference" is a hint only; the prompt is the
specification. Never renumber or delete an entry; a later change that undoes one is a new entry naming the
earlier ID.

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

## P-0018 · Manage › Vehicle · Fuel price per vehicle (overrides Fuel Pricing)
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

## P-0019 · Manage › Vehicle · Analog I/O row: wider Analog type and Analog input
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

## P-0020 · Manage › Vehicle · Analog I/O and Fuel monitoring labels renamed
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
Analog I/O row order and widths are unchanged (P-0019).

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

## P-0021 · Manage › Vehicle · Fuel monitoring fields in a new order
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

Only the order changes. Every field keeps its label (P-0020 names), options, placeholder, rules and saved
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

## P-0022 · Manage › Vehicle · Fuel Filled: one "wait before confirming" setting and the detection rule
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

## P-0023 · Manage › Vehicle · Fuel Theft: second-reading baseline and one event per total drop
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (18 Dec 2026)
- **Status in the prototype:** Form done and rule written with unit tests (18 Dec 2026). The prototype's
  fuel data is hourly demo data, so its demo thefts are not yet produced by this rule (see Data / backend).

### Prompt
**Where:** GPS Vehicle Tracking › Manage › Vehicle › Add / Edit Vehicle (and View) › Tracking › Analog I/O ›
Fuel monitoring › **Fuel data configuration** › **Fuel Theft** group. Fuel Filled (P-0022), Fuel Drain and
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

## P-0024 · Manage › Vehicle · Fuel High Consumption: threshold as a percentage of the vehicle's mileage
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

## P-0025 · Manage › Vehicle · Fuel Drain: "Apply when" removed
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request with a screenshot (18 Dec 2026)
- **Status in the prototype:** Done (type-check 18 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Manage › Vehicle › Add / Edit Vehicle (and View) › Tracking › Analog I/O ›
Fuel monitoring › **Fuel data configuration** › **Fuel Drain** group (also in Manage › Fuel Configuration,
P-0026, which shows the same block).

**Now:** the group has two fields: "Minimum fuel level (L)" (placeholder 1) and "Apply when" (Any state /
Engine OFF only, default Any state).

**After the change:** the group has only **"Minimum fuel level (L)"** (unchanged: number, litres, 0 or more,
empty = 1 L). **"Apply when" is removed** from the form. Fuel Drain is checked in every vehicle state (as
"Any state" did). A value saved earlier for Apply when stays in the record untouched, is no longer shown
and is no longer used; Multi-Edit keeps it too.

**Not changed:** Fuel Theft keeps its own "Apply when" (P-0023); Fuel Filled and Fuel High Consumption are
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

## P-0026 · Manage › Fuel Configuration: fuel settings for one or many vehicles, synced with the Vehicle form
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's request (18 Dec 2026)
- **Status in the prototype:** Done (type-check and tests 18 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › **Manage** › module picker: a new module **"Fuel Configuration"**
(Arabic "إعداد الوقود", fuel pump icon), placed **last** in the picker, after Alert Configuration (P-0029). Shown only to companies that have
Fuel Monitoring (add-on N005, the same rule as the Fuel Pricing menu); otherwise not in the picker.

**Principle:** Fuel Configuration has **no data of its own**. Each grid row is a vehicle, and the form
shows exactly the fuel parts of the Vehicle form, read from and saved to the same vehicle record. There
is one copy of the values: a save here appears at once in Manage › Vehicle › Edit Vehicle (Fuel section
and Fuel monitoring), and a save in Edit Vehicle appears at once here.

**Grid view** (the Manage grid, same toolbar: search "Search fuel configuration...", Freeze, Columns, Export,
column menus, filter row, paging, a **tick box on every row** and the **Multi-Edit** button as in Manage › Vehicle;
**no Bulk upload, no Delete**): one row per vehicle with
these columns: Plate number (bold), Call sign, Type of fuel, Fuel tank capacity (Litre), Mileage (km/L), Oil
capacity (Litre), Fuel Price (SAR/L) (currency from the company's country as P-0018), Fuel tank shape / type,
Fuel sensor type, Device model ID, Fuel sensor calibration status, Fill settle time (min), Theft apply when, Minimum
fuel level (L), Consumption threshold (%). The four detection columns show the value in use: the vehicle's
own, else the default (5 · Any state · 1 · 18). Row actions: **View** and **Edit**. Button **"Add fuel
configuration"**.

**Form (drawer, the Manage drawer look), title from the module, subtitle "Set the fuel settings of one or
more vehicles", button "Save":**
1. **Vehicles** section: **Vehicles** (required, multi-select with search, Select all, "N selected", Done;
   all the company's vehicles as a tree by fleet group, each vehicle shown by its plate: see P-0029). The box is **one column wide**, the width of
   one Fuel section field (not across the whole form), and its list opens from the box's start edge (left in
   English, right in Arabic) when the box is narrower than the list. The picked vehicles are listed under the field as chips (the plate with × to
   remove one). Nothing picked → "Select at least one vehicle." and no save.
2. **Fuel** section: exactly the Vehicle form's Fuel section fields (Type of fuel fixed Diesel greyed, Fuel
   tank capacity, Mileage (km/L), Oil capacity, Fuel Price (SAR/L)) with the same placeholders, hints and
   checks (a typed tank capacity, mileage or price must be more than 0).
3. **Fuel monitoring** section: exactly the Vehicle form's Fuel monitoring block (the P-0021 order: tank
   shape, sensor type, Device model ID; device manufacturer, device model, consumption source; reporting interval,
   calibration status; Calibrate fuel with the calibration matrix), and its **Fuel data configuration**
   (Fuel Filled: Fill settle time; Fuel Theft: Apply when; Fuel Drain: Minimum fuel level; Fuel High
   Consumption: Consumption threshold (%)), with the same defaults, limits and messages (P-0022 to P-0025).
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

## P-0027 · Manage › Fuel Pricing · Add / Edit Fuel Price: Fuel Type field removed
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

## P-0028 · Manage › Vehicle · Fuel data configuration in two rows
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

## P-0029 · Manage › Fuel Configuration: vehicle tree in the Vehicles dropdown, module last in the picker
- **Date / by:** 18 Dec 2026 · Irfan (dev/irfan)
- **Source:** the developer's requests with screenshots (18 Dec 2026)
- **Status in the prototype:** Done (type-check 18 Dec 2026; check in the browser)

### Prompt
**Where:** GPS Vehicle Tracking › Manage › module picker, and Manage › Fuel Configuration › Add / Edit ›
**Vehicles** field (P-0026).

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
7. Done → chips show the ticked plates; Save works as in P-0026.

### Prototype reference
- `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/Screen.tsx`: `choices` (Fuel
  Configuration last).
- `.../screens/manage/ui.tsx`: `MultiSelect` `groups` (the tree mode); styles `.td-msel__grp*`,
  `.td-msel__twist`, `.td-msel__count`, `.td-msel__leaf` at the end of `manage.fix.css`.
- `.../screens/manage/form/types.ts` (`FieldDef.grouped`), `.../form/ModuleForm.tsx` (`groupsOf`).
- `.../screens/manage/modules/fuelConfig.tsx`: `vehicleList` (plate, parent = group path).

### Data / backend
- The vehicle's fleet group (and the group's parent) from the existing group data; no change.

## P-0030 · Manage: wider forms (except Alert Configuration)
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

## P-0031 · Dashboard · Fuel tab: "Avg fuel price" chip removed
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

## P-0032 · Dashboard · Fuel tab: "Today … vs Yesterday …" line removed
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

## P-0033 · Dashboard › Fuel tab · loss card heading names High Consumption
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

## P-0034 · Dashboard · Fuel tab · Fuel vs Odometer: no hover text on the Vehicles box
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

## P-0035 · Grid View · Fuel Details popup · Mileage vs Target: plain subtitle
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

## P-0036 · Grid View · Fuel Details popup · Fuel Expenses vs Idling Losses: plain subtitle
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
