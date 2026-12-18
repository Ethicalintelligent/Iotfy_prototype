# Change prompts for the main application

Every change made in the prototype from **14 Dec 2026** onwards gets one entry here. Each entry is a **ready-to-paste
prompt** for a Claude session in the main application (`gps-platform-ui` / `gps-platform-server`), so the change can be
rebuilt there from the prompt instead of copying prototype code.

How to use it in the main app: open a Claude session in the main application, paste the prompt of one entry (or
several, oldest first), let it build the change with the main app's own structure, API calls and libraries, then set
the entry's **Status** here to `Merged (<date>)`.

## Rules for writing an entry

- **One entry per change**, newest at the bottom. Add it in the same step as the change itself.
- **The prompt stands on its own.** Write it for someone who has never seen the prototype: which application, which
  page and menu, what the user sees and does, every field, button, text, state, pop-up, validation and message.
  Exact wording of labels and messages in quotes.
- **Say what it looks like, not how the prototype codes it.** No `@iotify/*` imports, no prototype file paths inside
  the prompt (they go under *Prototype reference*). The main app keeps its own structure (see
  [`MERGE_TO_MAIN_APP.md`](MERGE_TO_MAIN_APP.md) rules 6 and 7).
- **Data:** name the tables and columns read or written (schema.table.column), new columns or tables, and the
  migration file if there is one.
- **Keep what works:** say what must not change (other pages, existing behaviour).
- A fix to an earlier entry gets its own new entry that names the earlier one.

## Entry template

```markdown
### CP-<number> · <date> · <product> · <page / menu>
- **IT number:** IT-xxxx (or none)
- **Developer:** <name>
- **Status:** Not merged

**Prompt**
> In the <application> app, <product>, page <menu → page>: <what to change, step by step, with exact texts,
> fields, buttons, states, pop-ups, validations and error messages>. Data: <tables and columns read / written>.
> Keep everything else on the page as it is.

**Prototype reference** (for checking only, not to copy)
- Files: <prototype paths>
- Commit: <hash, once committed>
- Migration: <db/migrations/... or none>
```

## Entries

### CP-1 · 14 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Live Location / Fuel History card
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, open a vehicle's **Fuel Details** popup. In its top row, the
> middle card (Live Location map, with a Fuel History table view) has a small two-button switch (map icon | table icon)
> that chooses between the map and the "Fuel History · Last 6 days" table. Move this switch from the **left** of the
> card header to the **right corner** of the header:
> - Left side of the header: the usual 30px green heading icon tile (pin icon while the map is shown, table icon while
>   the table is shown), then the title and subtitle ("Live Location" / "Updated …" for the map, "Fuel History" /
>   "Last 6 days" for the table).
> - Right side: in map view, the coordinates text ("24.71360, 46.67530") and then the switch, 10px apart; in table
>   view, only the switch, pushed to the right edge.
> - The switch itself is unchanged: grey pill background, two 28px icon buttons, the active one with the green gradient
>   and white icon, tooltips "Map" / "Fuel history table".
> Vehicle Details' own Live Location card has no switch and stays as it is. Nothing else in the popup changes. No data
> change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/Details.tsx` (`TopRow`, `table` prop)
- Commit: not committed yet
- Migration: none

### CP-2 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Vehicle Info › Fuel info
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, open a vehicle's **Fuel Details** popup. In the top row's
> Vehicle Info card, the **Fuel info** section lists the vehicle's fuel settings. Remove the **Region** row from it.
> The section then shows, in this order: Fuel type, Fuel cost/litre (with its value, "· own rate" when the vehicle has
> its own price, and the small green Edit button that opens the fuel price pop-up), Tank capacity, Mileage target.
> The fuel cost per litre is still worked out from the vehicle's own price or its region's price as before: only the
> displayed row goes. Fuel summary and Fuel sensor sections, the rest of the popup, Fuel Pricing and the Grid View
> footer's regional prices stay unchanged. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelDetails.tsx` (`finfo` section)
- Commit: not committed yet
- Migration: none

### CP-3 · 15 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › Top Fuel Consumption
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Dashboard, **Fuel** tab, change the **Top Fuel Consumption** card (left of
> "Top 10 Fuel Consumption Vehicles") from a list of horizontal bars per vehicle into a bar chart of the **whole
> fleet's fuel consumed over time**, built like the **Fuel Theft** card on the same tab:
> - Header: title "Top Fuel Consumption", subtitle "Fleet fuel consumed · litres" ("Fleet fuel consumed · litres per
>   day" for multi-day periods), and only the period dropdown (Yesterday · Last 7 Days · Last 30 Days · Last Month,
>   default Yesterday). Remove the "Group by" dropdown (By vehicle / By driver / By group / By region) and the per-vehicle
>   rows: the card no longer shows any single vehicle.
> - Under the header two figure boxes: "**Fuel consumed**" (total litres of the period, e.g. "304.1 L") and "**Fuel
>   cost**" (e.g. "SAR 585").
> - A vertical bar chart (210px high, same axis, grid lines, bar style and dark hover tooltip as Fuel Theft) of litres
>   consumed: for a single day (Yesterday) one bar per 2-hour step (00:00 … 22:00); for longer periods **one bar per
>   day** with the date under it ("10 Dec"). Tooltip: the step or day, then "Fuel consumed: N L" (split by fuel type
>   when the fleet has more than one).
> - Under the chart the legend line: the period name, the fuel type's colour dot and the period's litres.
> - Figures are the vehicles with a fuel sensor that reported, after the tab's filters (same data as the Fuel Filled vs
>   Consumed chart).
> Also, on the Fuel tab, every card that sits beside a Top 10 card (Top Fuel Consumption, Fuel Theft, Fuel Drain, Idle
> Fuel) gets a header as tall as the Top 10 card's (62px), so the two header divider lines are on the same level.
> The "Top 10 Fuel Consumption Vehicles" card and the rest of the tab stay unchanged. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/dash/fuel/view.tsx` (`vBreak`), `screens/dash/fuel.css` (end), `screens/dash/fuel/locales/en.ts` / `ar.ts` (`top.cardSubStep`)
- Commit: not committed yet
- Migration: none

### CP-4 · 15 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › Fuel Consumption & Refuelling
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Dashboard, **Fuel** tab: the **Fuel Consumption & Refuelling** card
> (running total in litres, Litres | SAR switch, period dropdown, figure boxes Total consumed fuel, Total fuel filled,
> Average fuel cost, Peak hour, Off-peak hour, and the Fuel used / Fuel filled running-total chart) must open on
> **Yesterday** by default, like every other widget on the Fuel tab (it opened on Last 7 days). The dropdown keeps all
> its choices (Yesterday, Today, Last 24 hours, Last 7 days); the user's pick still changes only this card. The
> subtitle shows yesterday's date ("Running total in litres · 14 Dec 2026"). Nothing else changes. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/dash/fuel/FuelTab.tsx` (start state `h24d`)
- Commit: not committed yet
- Migration: none

### CP-5 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Fuel Consumption & Refuelling
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, open a vehicle's **Fuel Details** popup. Its **Fuel
> Consumption & Refuelling** card (this vehicle's running total of fuel used and filled, Litres | currency switch,
> figure boxes and chart, period dropdown Today · Yesterday · Last 7 days) must open on **Yesterday** by default
> (it opened on Today), the same as the Dashboard Fuel tab's card. Yesterday shows one point per hour for the whole
> day. The dropdown keeps all three choices and the pick changes only this card. Nothing else in the popup changes.
> No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelFlow.tsx` (start `period`)
- Commit: not committed yet
- Migration: none

### CP-6 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Fuel Cost by Day
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, open a vehicle's **Fuel Details** popup. Add the Dashboard
> Fuel tab's **Fuel Cost by Day** widget for this one vehicle, as a new full-width card at the end of the popup's
> fuel widgets (after the Fuel Alert Summary | Fuel Consumption vs Cost row), with the popup's usual card heading
> (30px green icon tile with the cost icon, title "Fuel Cost by Day", subtitle "This vehicle · pick a day · changes
> are against the day before"). It looks and works exactly like the Dashboard widget:
> - **Day tabs:** the last 30 days, five tabs at a time between a ‹ "Later days" and a › "Earlier days" button
>   (disabled at the ends). Each tab shows the day name (Today, Yesterday, then the weekday) with "15 Dec", and under it
>   that day's fuel cost and litres ("SAR 91 / 7.6 L"); hover text gives the full date and "(so far)" for today.
>   **Yesterday** is selected when the popup opens; the selected tab has the green gradient.
> - **Six tiles** for the selected day, in the Dashboard's tile look (hexagon icon, name in the tile colour, dashed
>   line, pill, big value with unit, bar, then "Vs previous day" with the change in % — ▲ / ▼, red when a loss grows,
>   green when it falls; "new" or "no change" when the day before was 0):
>   1. Fuel consumed (blue): litres, pill = cost, note = price per litre, bar full.
>   2. Fuel filled (green): litres, pill = cost, note = number of refuel events, bar = share of the litres consumed.
>   3. Fuel theft (red): litres, pill = cost, note = number of theft events, bar = share of consumed.
>   4. Idle fuel (violet): litres, pill = cost, note "engine on, not moving", bar = share of consumed.
>   5. Fuel drain (orange): hours the level stayed flat, unit "h flat", pill = number of drain events, note "no fuel
>      lost", bar = share of the day (hours / 24), hover "Bar shows N% of the day flat".
>   6. High fuel consumption (amber): litres used over the vehicle's mileage target that day (only on days its km/L
>      fell below 82% of the target), pill = cost, note "over the mileage target", bar = share of consumed.
>   Each tile's hover text lists its name, day, value, pill, note and what the bar shows.
> - Figures use the same daily fuel records, events and price as the Dashboard (the vehicle's own price per litre, else
>   its region's), so the popup and the Dashboard show the same numbers for this vehicle. One vehicle has one fuel type,
>   so there is no fuel type dropdown and no fuel type split in the tiles.
> - A vehicle without a fuel sensor does not show the card. English and Arabic texts (Arabic: "هذه المركبة · اختر يومًا ·
>   التغيير مقارنة باليوم السابق", "فوق هدف الكفاءة", "الشريط يوضح N% من اليوم بمستوى ثابت"). Demo data, labelled as the
>   rest of the popup.
> Nothing else in the popup or on the Dashboard changes. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelCostDay.tsx`, `FuelSection.tsx`, `grid/popups/locales/en.ts`, `ar.ts` (`fuel.cbd*`)
- Commit: not committed yet
- Migration: none

### CP-7 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Fuel Consumption Overview
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, open a vehicle's **Fuel Details** popup. The **Fuel Consumption
> Overview** card (fuel used per day, last 6 days, drop tiles) has no outline or shadow, unlike the cards around it.
> Give it the same look as the other fuel cards in this popup: a 1px light-grey outline (#E8EBEE) and the soft card
> shadow (0 2px 6px rgba(1,29,50,.06), 0 8px 24px rgba(1,29,50,.10)), same corners. Nothing else changes. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/popups-details.css` (rule with `.fd-ovw > .vd-odo`)
- Commit: not committed yet
- Migration: none

### CP-8 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Fuel Expenses vs Idling Losses
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, open a vehicle's **Fuel Details** popup. Add a new full-width
> card **"Fuel Expenses vs Idling Losses"** at the end of the fuel widgets (after Fuel Cost by Day), for this vehicle:
> - **Heading:** the popup's usual card heading (30px green icon tile with a bar-chart icon), title "Fuel Expenses vs
>   Idling Losses", subtitle "Last 30 days by week · 15.Nov.26 – 14.Dec.26" (the period's first and last day).
> - **Legend** on the right of the heading, one line each: a 10px round dot and "Fuel Expenses:SAR 8,709.73" (blue
>   #03A0F4) and "Idling Losses:SAR 19,263.20" (amber #F0B400): each total for the whole 30 days, 2 decimals, in the
>   company's currency (SAR for Saudi companies, ₹ for Indian ones).
> - **Chart:** a stacked column chart, 300px high, over the last 30 completed days (ending yesterday) grouped by
>   calendar week, Sunday to Saturday; the first and last week are cut to the period (e.g. "13.Dec.26 - 14.Dec.26").
>   One column per week, about 50px wide (narrower when space is short), centred in its slot, 2px rounded corners:
>   **Idling Losses** (amber) at the bottom, **Fuel Expenses** (blue) on top. X labels under each column in the form
>   "15.Nov.26 - 21.Nov.26" (day with 2 digits, short month, 2-digit year; Arabic month names in Arabic). Y axis: round
>   steps from 0 (about 5 light-grey grid lines, e.g. 0 / 5000 / … / 25000), grey 11px numbers, and a rotated axis
>   title "Riyals (SAR)" ("Rupees (₹)" for an Indian company). The chart stays left-to-right in Arabic.
> - **Hover** on a week: the dark chart tooltip with the week as its header and three rows, each with a small share
>   bar and the amount: Fuel Expenses, Idling Losses, Total.
> - **Figures:** Fuel Expenses = money spent on refuels that day (litres filled × the vehicle's fuel price per litre:
>   its own price, else its region's); Idling Losses = fuel burnt with the engine on and the vehicle not moving
>   (idle litres × the same price). Use the same daily fuel figures as the Fuel Cost by Day card, so both cards agree.
> - Not shown for a vehicle without a fuel sensor. English and Arabic texts (Arabic title "مصروفات الوقود مقابل خسائر
>   التباطؤ", legend "مصروفات الوقود" / "خسائر التباطؤ", total "الإجمالي", axis "ريال (ر.س)"). Demo data, labelled as
>   the rest of the popup.
> Nothing else changes. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelExpenses.tsx`, `FuelCostDay.tsx` (`useVehicleFuelDays`), `FuelSection.tsx`, `grid/popups/locales/en.ts`, `ar.ts` (`fuel.exp*`, `fuel.curName`)
- Commit: not committed yet
- Migration: none

### CP-9 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Fuel Cost by Day | Fuel Expenses vs Idling Losses
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, vehicle **Fuel Details** popup (after CP-6 and CP-8):
> - Put **Fuel Cost by Day** and **Fuel Expenses vs Idling Losses** in **one row**, two equal halves (Fuel Cost by Day
>   on the left), 8px apart, like the popup's other two-card rows; one column under 900px.
> - **Fuel Expenses vs Idling Losses** uses only the theme colours, no blue or amber: Fuel Expenses deep teal
>   **#005965**, Idling Losses mint **#03AD86** (bars, legend dots and the tooltip's share bars); the tooltip's Total
>   row green #009863. Grid lines and axis text stay grey.
> - In the half-width card the week labels under the columns go on two lines at 11px ("15.Nov.26 -" over
>   "21.Nov.26") when a week's slot is narrower than 150px; wider slots keep one line at 12px.
> Nothing else changes. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelSection.tsx`, `FuelExpenses.tsx`
- Commit: not committed yet
- Migration: none

### CP-10 · 15 Dec 2026 · GPS Vehicle Tracking · Manage › Vehicle (Add Vehicle) › default alerts
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Manage › Vehicle › **Add Vehicle**: the default alerts of a new vehicle
> come **only from the platform admin**. The customer app must **not** create any default alerts of its own.
>
> **Who decides the default alerts**
> - The **platform admin** chooses them once for the whole platform in **Setup › Default alerts** (stored in
>   gps.alert_rule_templates): which alert types are created automatically (switched on), their field values and their
>   severity. Partner admins only see that list (read-only); companies and their users cannot see or change it.
> - **Do not change anything in the platform admin or partner admin applications** for this change: that list and
>   its page stay exactly as they are. The customer app only **reads** the list.
>
> **What to remove**
> - The fixed list in the customer app that created **Fuel Filling, Fuel Theft and Fuel Drain** for every new vehicle
>   with a fuel sensor. After this change no alert type is hard-coded as a default in the customer app.
>
> **What happens when a user saves a new vehicle (step by step)**
> 1. Read the platform admin's list for GPS Vehicle Tracking (gps.alert_rule_templates, product_id N004): only the
>    rows with enabled_default = true. If none are switched on, the vehicle gets **no alerts**.
> 2. For each switched-on alert type, check in this order:
>    - **Already on the vehicle** → skipped (an alert is never created twice and never overwritten).
>    - **Not in the company's plan** (the company's active products do not include that alert's feature as
>      Standard; an alert type with no feature needs the GPS Vehicle Tracking product itself) → skipped, reason
>      "not in this company’s plan".
>    - **Fuel alert** (Fuel Filling, Fuel Theft, Fuel Drain, Fuel Max Threshold, Fuel Min Threshold, Fuel Sensor
>      Disconnected) and the vehicle **has no fuel sensor** → skipped, reason "not available for this vehicle". A
>      vehicle has a fuel sensor when the company has Fuel Monitoring, its Tracking type is not Dashcam, and its
>      Tracking settings have an analog "Fuel Level Sensor (analog)", a Bluetooth "Fuel Level Sensor" or an RS485
>      "Fuel Level Sensor (LLS)".
>    - Otherwise → **created**, with the field values and severity the platform admin set; everything else as Add
>      Alert's starting values (switched on, every day 00:00–23:59, Forever, push notification, no escalation).
> 3. The vehicle and all its created alerts are saved in **one** transaction (one failure saves nothing; show the
>    database's exact error text).
> 4. The success message names the skipped alerts, e.g. "Not created: SOS (not in this company’s plan), Fuel Theft
>    (not available for this vehicle)". Nothing extra is shown when none were skipped.
>
> **Examples**
> - The platform admin switched on Overspeed and Fuel Theft. A vehicle with a fuel sensor gets Overspeed and Fuel
>   Theft; a vehicle without a fuel sensor gets only Overspeed (Fuel Theft is named as not created).
> - The platform admin switched on nothing: a new vehicle gets no alerts, with or without a fuel sensor.
>
> **Stays as it is:** editing a vehicle (adding or removing a fuel sensor later) creates or removes no alerts;
> vehicles created before keep their alerts; bulk upload and Fleet Management already use only the platform admin's
> list; the user can still add, edit or delete alerts in Manage › Alert Configuration. Data: reads
> gps.alert_rule_templates (product_id, event_type, name, enabled_default, params with fields and severity); writes
> gps.alert_configs and gps.rule_settings rows for the new vehicle. No new tables or columns.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/modules/source.ts` (`saveVehicle`), `screens/manage/alerts/AlertConfigModule.tsx` (removed `defaultFuelAlertRows`), `screens/manage/alerts/vehicleDefaults.ts`
- Commit: not committed yet
- Migration: none

### CP-11 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Fuel History period
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, open a vehicle's **Fuel Details** popup (after CP-1). In the
> top row's middle card, switch to the **table** view (**Fuel History**). It always showed the last 6 days; give it a
> **period dropdown** instead:
> - **Where:** in the card header, right side, just before the map | table switch, shown **only in table view** (map
>   view keeps the coordinates and the switch as before). Same dropdown as the popup's **Fuel vs Odometer** card:
>   34px white box with a calendar icon, the chosen period's name and a green chevron; a click opens a small list
>   under it (the chosen one highlighted mint); a click outside or Esc closes it.
> - **Choices:** "Last 7 days" (default when the popup opens), "Last 30 days", "Last month" (the whole previous
>   calendar month). Arabic: "آخر 7 أيام", "آخر 30 يومًا", "الشهر الماضي".
> - **Subtitle** under "Fuel History" = the chosen period's name (was "Last 6 days").
> - **Rows:** one per completed day of the period (today is not included; Last 7 / 30 days end yesterday), newest
>   first, same columns and colours as before: Date ("14 Dec"), Distance, Consumed, Refuelled ("+6 L" in green or
>   "—"), Mileage (green at or above the vehicle's mileage target, orange below).
> - **Scrolling:** the card keeps its height (the top row's height); the rows scroll inside it and the mint column
>   header row stays fixed on top while scrolling.
> - A vehicle without a fuel sensor has no table view, as before.
> Data: the vehicle's daily fuel history (distance, litres consumed, litres refuelled, km/L per day; demo until fuel
> readings are stored). Nothing else in the popup changes. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelDetails.tsx` (`histP`), `FuelSection.tsx` (`FuelHistoryTable days`), `FuelTrends.tsx` (`PeriodPicker opts`, `HIST_OPTS`, `historyDays`), `Details.tsx` (`TopRow` `table.extra`)
- Commit: not committed yet
- Migration: none

### CP-12 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › remove Fuel Level, new widget order
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, vehicle **Fuel Details** popup (after CP-6, CP-8 and CP-9):
> - **Remove the "Fuel Level" card** (the tank level line chart with the Refuel / Theft / Low fuel legend and its
>   Today / Yesterday / days dropdown). Only this popup changes; other pages that show a fuel level chart keep it.
> - **New order of the widgets under the top row** (each row two equal halves, 8px apart, one column under 900px,
>   unless full width):
>   1. Fuel Activity Timeline (full width), unchanged.
>   2. Fuel Consumption & Refuelling | Fuel vs Odometer, unchanged.
>   3. **Fuel Alert Summary | Fuel Consumption Overview**: the Fuel Alert Summary moves into the place of the removed
>      Fuel Level card (left half).
>   4. **Fuel Cost by Day | Fuel Consumption vs Cost**: Fuel Cost by Day moves into the Fuel Alert Summary's former
>      place (left half).
>   5. **Fuel Expenses vs Idling Losses**, now alone, **full width** (its week labels then fit on one line at 12px).
> Each card keeps its own content, filters and behaviour. Nothing else changes. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelSection.tsx`
- Commit: not committed yet
- Migration: none

### CP-13 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Fuel Expenses vs Idling Losses half width
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, vehicle **Fuel Details** popup (changes CP-12): the last row's
> **Fuel Expenses vs Idling Losses** card is **half width**, not full width: it takes the **left half** of the row,
> the same width as the left card of the rows above (two equal columns, 8px apart), and the right half stays empty.
> Under 900px it takes the whole width, like the other rows. In the half-width card the week labels under the columns
> go on two lines at 11px when a week's slot is narrower than 150px (as in CP-9), and the legend may wrap to two lines.
> Nothing else changes. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelSection.tsx`
- Commit: not committed yet
- Migration: none

### CP-14 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Vehicle Info › Fuel summary
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, vehicle **Fuel Details** popup, top row, **Vehicle Info**
> card, section **Fuel summary** (open by default). Show three figure boxes, **one under the other** (6px apart, each
> the full width of the card, white with a 1px light-grey outline, 10px corners), and in each box put the **label
> and the value on one line**: small round icon, then the label (11px grey) at the start and the value (12px bold) at
> the end of the line. If the line is too narrow the label shortens with "…"; the value is never cut.
> 1. **Current fuel level** (green fuel-pump icon): litres in the tank · percent · their value at the vehicle's fuel
>    price per litre, e.g. "5 L · 40% · SAR 60.00", in the fuel status colour (red low, orange, green, grey) as before.
> 2. **Refuelled today** (green drop icon): litres filled today · their cost, e.g. "5 L · SAR 60.00".
> 3. **Consumed today** (orange gauge icon): litres used today · their cost, e.g. "3.3 L · SAR 39.60".
> Before, each box had the label above the value, and Refuelled today and Consumed today shared one box side by side.
> The price per litre is the vehicle's own price, else its region's; without a price only the litres show ("5 L" /
> "5 L · 40%"). No sensor or no data: "No sensor" / "—" as before. The "Last refuel" chip and place below stay.
> Nothing else changes. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelDetails.tsx` (section `fsum`), `popups-details.css` (`.vi-stat--row`, end)
- Commit: not committed yet
- Migration: none

### CP-15 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Fuel summary refuel count
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, vehicle **Fuel Details** popup, Vehicle Info › **Fuel summary**
> (after CP-14): the **Refuelled today** box's label shows today's number of refuels in brackets, e.g. "Refuelled today
> (1)", "Refuelled today (0)" when there was none, then the litres and cost at the end of the line as before. The count
> is today's refuel events (the same refuels the Fuel Activity Timeline marks for today). No sensor or no data: the
> label without brackets and "—" as before. Arabic: "المعبأ اليوم (1)". Nothing else changes. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelDetails.tsx` (section `fsum`)
- Commit: not committed yet
- Migration: none

### CP-16 · 15 Dec 2026 · GPS Vehicle Tracking · Reports › Fuel Reports › Fuel Pricing Change Report (new)
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, add a new report **"Fuel Pricing Change Report"** that lists every fuel
> price a user **added, edited or deleted** in **Manage › Fuel Pricing**, and every region price changed in the
> **"Fuel Price per Litre"** pop-up (opened from Grid View's "Avg fuel price › Edit", the Dashboard Fuel tab and the
> Alerts fuel card), because that pop-up edits the same region price table.
>
> **Recording the changes:**
> - Fuel Pricing page: after **Add Fuel Price** is saved → one "Added" entry; after **Save changes** in Edit → one
>   "Edited" entry (nothing is recorded when no field changed); after the delete confirmation → one "Deleted" entry.
> - Fuel Price per Litre pop-up: on **Save**, compare the region price table before and after, region by region: a
>   region that is gone → "Deleted", a new region → "Added", a region whose price, Effective From or note changed →
>   "Edited". A vehicle's own price (Cost/Liter) is not part of this report.
> - Each entry keeps: date and time of the save, action (Added / Edited / Deleted), the row before (region, price per
>   litre, Effective From, notes; none for Added) and after (none for Deleted), the signed-in user's name, e-mail and
>   role ("Company admin", "Fleet user", "Partner", "EIT staff"), and where it was changed ("Fuel Pricing" or
>   "Fuel price pop-up"). A row saved without an Effective From counts as the 1st of the current month (as the page
>   shows it). Store the log wherever the region prices are stored, per company; if they are in a database table, add a
>   change-log table beside it (ask which schema first).
>
> **The report:**
> - In the report picker, group **"Fuel Reports"** (so only for companies with Fuel Monitoring), after Fuel Drain
>   Report, with a receipt icon. Subtitle: "Every fuel price added, edited or deleted: what changed, who changed it and
>   when". A company-wide report: no vehicle tree in Report Filters.
> - Opens on **Today** (while the page's period is untouched; the other reports keep opening on Yesterday, and Today
>   does not count as an applied filter for this report). Date range up to 31 days as the other reports.
> - Report conditions: **Action** (Any / Added / Edited / Deleted) and **Changed in** (Any / Fuel Pricing / Fuel price
>   pop-up). Time format 12-hour / 24-hour as the other reports with a time column.
> - Columns, newest first: **Date & time** · **Action** (pill: Added green, Edited blue, Deleted red) · **Region**
>   (bold; "Riyadh → Jeddah" when an edit changed the region) · **Old price** · **New price** (e.g. "SAR 1.66 / L" in
>   the company's currency, "—" when none) · **Old effective from** · **New effective from** ("1 Dec 2026") ·
>   **Notes** (the note; "old → new" when an edit changed it) · **Changed by** (name) · **E-mail** · **Role** ·
>   **Changed in**. Search, column filters, grouping, Freeze, Columns, Export CSV and Print as every report.
> - The tag after the report name is the real data's label (the prototype shows "Saved in this browser" because its
>   prices are a browser setting; in the main app use no "Demo data" tag, these are real actions).
> - Arabic: "تقرير تغييرات تسعير الوقود", subtitle "كل سعر وقود أُضيف أو عُدّل أو حُذف: ما الذي تغيّر ومن غيّره ومتى",
>   columns المنطقة, السعر القديم, السعر الجديد, تاريخ السريان القديم, تاريخ السريان الجديد, ملاحظات, تم التغيير بواسطة,
>   البريد الإلكتروني, مكان التغيير; actions أُضيف / عُدّل / حُذف.
>
> Keep the Fuel Pricing page, the pop-up and every other report as they are.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/shared/fuelPriceLog.ts`,
  `screens/reports/priceLog.ts`, `screens/reports/definitions.tsx` (`fuel_price_change_report`),
  `screens/reports/Screen.tsx`, `screens/reports/locales/en.ts` / `ar.ts`, `screens/fuelpricing/Screen.tsx`,
  `screens/shared/FuelPriceDialog.tsx`
- Commit: (not committed yet)
- Migration: none (the prototype keeps prices and their change log in the browser: `<price key>-log`)

### CP-16 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › chart colours (theme gradient only)
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, vehicle **Fuel Details** popup: the charts use **only the
> theme's green-teal gradient shades** (#005965 deep teal, #0B6E58, #0E7F5E, #009863 brand, #0B9467, #1FA97A,
> #03AD86 mint, #3FBF8C, #9BE3C3, #A9D8C3, #BFE8DA, #E6F5EF), no blue, cyan, red, orange, amber or violet. Only
> inside this popup; the Dashboard and Vehicle Details keep their colours.
> - **Fuel Activity Timeline:** the day bar's parts: driving = brand gradient (#009863 → #005965), refuel = mint
>   (#3FBF8C → #03AD86), theft = deep teal (#0B6E58 → #005965), idle = pale mint (#9BE3C3 → #1FA97A), drain =
>   #A9D8C3 → #0E7F5E, no reading = #E6F5EF → #BFE8DA; the hover card's dot and value follow the part's colour.
> - **Fuel Consumption & Refuelling:** green heading tile (was blue); "Fuel used" line along the brand gradient
>   (#009863 → #005965) with a deep teal area and dots; "Fuel filled" step line and dots mint #03AD86; end labels
>   "Used …" deep teal and "Filled …" #0B9467; legend marks the same.
> - **Fuel vs Odometer:** green heading tile (was teal); Fuel filled bars deep teal (#1FA97A → #005965, values
>   #0B6E58), Odometer bars mint (#9BE3C3 → #3FBF8C, values #0B9467); the Odometer distance box pale green, its
>   value #0B9467; legend swatches the same (as Fuel Consumption vs Cost).
> - **Fuel Alert Summary:** heading badge in the brand gradient with a mint ring (was red); every alert row's cells,
>   every row icon and the Total alerts figures in the theme green (was a different colour per row and per total).
> - **Fuel Consumption Overview:** heading badge and the day pills in the brand gradient (were teal).
> - **Fuel Cost by Day keeps its Dashboard colours** (one colour per tile: blue, green, red, violet, orange, amber).
> Fuel Consumption vs Cost and Fuel Expenses vs Idling Losses already use theme colours. Nothing else changes. No
> data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/popups-details.css` (end, `.pp--fuel`), `FuelFlow.tsx` (`THEME_PAL`), `dash/fuel/view.tsx` (`FlowChart pal`), `FuelTrends.tsx`, `FuelAlertSummary.tsx`, `FuelActivity.tsx`
- Commit: not committed yet
- Migration: none

### CP-17 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Fuel Expenses vs Idling Losses period
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, vehicle **Fuel Details** popup, card **Fuel Expenses vs Idling
> Losses** (after CP-8, CP-9, CP-13): add a **period dropdown** at the right end of the card heading, after the legend
> (the same dropdown as the popup's Fuel vs Odometer card: calendar icon, period name, green chevron):
> - Choices **"Last 7 days"** (the default when the popup opens), **"Last 30 days"**, **"Last month"** (the whole
>   previous calendar month). Arabic: "آخر 7 أيام", "آخر 30 يومًا", "الشهر الماضي".
> - **Last 7 days:** one stacked column **per day** (the 7 completed days ending yesterday), labelled "08.Dec.26".
>   **Last 30 days** and **Last month:** one column **per calendar week** (Sunday–Saturday, the first and last week
>   cut to the period), labelled "15.Nov.26 - 21.Nov.26" (two lines in a narrow card), as before.
> - The subtitle follows: "Last 7 days by day · 08.Dec.26 – 14.Dec.26", "Last 30 days by week · …", "Last month by
>   week · 01.Nov.26 – 30.Nov.26" (Arabic "آخر 7 أيام حسب اليوم · …", "آخر 30 يومًا حسب الأسبوع · …", "الشهر الماضي
>   حسب الأسبوع · …"). The legend totals ("Fuel Expenses: SAR …", "Idling Losses: SAR …"), the y-axis steps and the
>   hover tooltip use the chosen period. The two legend lines sit one under the other, left of the dropdown.
> Figures as before (refuel spend and idle fuel × the vehicle's price per litre, from the same daily figures as Fuel
> Cost by Day; Last month needs up to ~60 days of daily figures). Nothing else changes. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelExpenses.tsx` (`per`, `periodDays`), `FuelCostDay.tsx` (`useVehicleFuelDays` count), `grid/popups/locales/en.ts`, `ar.ts` (`fuel.expSub7`, `fuel.expSubMonth`)
- Commit: not committed yet
- Migration: none

### CP-18 · 15 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › Vehicle Fuel Performance row spacing
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Dashboard, **Fuel** tab, card **Vehicle Fuel Performance** (beside Fuel
> Cost by Day, same row height): the vehicle rows (plate, "4.7 of 4.5 km/L", percentage, bar with the target line)
> no longer bunch at the top of the card with empty space below. Spread the rows **evenly over the card's height**,
> with **at least 14px** between two rows and 4px above the first and below the last. With fewer vehicles the rows
> still spread evenly. Texts, bars, colours, dropdowns (period, Best / Worst / Highest use) and data are unchanged.
> No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/dash/fuel.css` (`.g55 .cb>.vb2`)
- Commit: not committed yet
- Migration: none

### CP-19 · 15 Dec 2026 · GPS Vehicle Tracking · Track History › Fuel Monitoring widget (no leakage)
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, **Track History** (playback), the **Fuel Monitoring** widget over the
> map ("Fuel level during playback") and the fuel pins on the route **never mention leakage**:
> - Only **refuel** (green) and **theft** (red) events are shown: as marks on the chart (dashed vertical line and dot),
>   as pins on the route and in the note under the chart. Leakage events are left out completely: no pink shaded
>   band, no pink mark or pin, no "Leakage while moving − …" / "Leakage − …" / "Fuel leakage while moving − …"
>   tooltip or note (Arabic "تسرّب …" likewise).
> - The event count in the note ("1 fuel event ahead", "2 fuel events ahead") counts refuels and thefts only.
> - With no refuel or theft in the window the note reads "No refuel or theft" (Arabic "لا توجد تعبئة أو سرقة").
> - The level line itself is unchanged (it still follows the readings). Legend stays: Level, Refuel, Theft,
>   Threshold 15%.
> Other pages (Grid View fuel popups, Fuel dashboard, Alerts, Reports) keep showing leakage as before. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/tracking/fuel.tsx` (`routeEvents`, `fuelPins`, `PlaybackFuelPanel`), `screens/tracking/locales/en.ts`, `ar.ts` (`fuel.noEvents`)
- Commit: not committed yet
- Migration: none

### CP-17 · 15 Dec 2026 · GPS Vehicle Tracking · Reports › Fuel Reports › six new reports
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Reports, add six reports to the **"Fuel Reports"** group (shown only to
> companies with Fuel Monitoring). Like the other fuel reports they cover vehicles with a fuel sensor, completed days
> only, with the usual date range (up to 31 days), vehicle picker, search, column filters, grouping, Freeze, Columns,
> Export CSV and Print. Money is in the company's currency ("SAR 52.73"); the price per litre is the vehicle's own
> Cost/Liter, else its region's price from Manage › Fuel Pricing ("—" when neither is set). Litres show "31.2 L",
> distance "306 km", durations "15h 00m". Column headings in sentence case.
>
> 1. **Fuel Cost Report** (subtitle "Cost of the fuel each vehicle used per day, and of the fuel lost to idling and
>    theft"), one row per vehicle per day: Plate no · Date · Group · Distance · Fuel used · Price per litre · Fuel cost
>    (fuel used × price) · Idle fuel · Idle cost · Theft · Theft cost · Total loss cost (idle + theft cost) · Total
>    cost ((fuel used + theft) × price). Idle fuel is part of fuel used; drain has no litres, so it has no cost column.
> 2. **Fuel Efficiency Report** ("Each vehicle's mileage over the period against its Mileage target, best first"), one
>    row per vehicle for the whole period: Rank · Plate no · Group · Vehicle type · Distance · Fuel used · Mileage
>    (km/L) = distance ÷ fuel used · Mileage target (km/L) · Difference (km/L) · Extra fuel used = fuel used − distance ÷
>    target (never below 0) · Extra cost · Status pill: "On target" (green, mileage ≥ target), "Below target" (amber,
>    ≥ 90 % of target), "Excessive" (red, below 90 %). Ranked by mileage ÷ target, best first.
> 3. **High Fuel Consumption Report** ("Days a vehicle used more fuel than its Mileage target allows for the distance
>    driven"), only days where fuel used > expected: Plate no · Date · Distance · Fuel used · Expected fuel (distance ÷
>    target) · Excess fuel · Excess % (excess ÷ expected) · Excess cost · Idle fuel · Operator ("Not assigned" when
>    none). Condition "Excess at least" (%, optional, e.g. 10).
> 4. **Fuel Level Threshold Report** ("Each time the tank level went below the Min or reached the Max threshold, and
>    for how long"), one row per stretch of the day below the low fuel threshold or at / above the max level: Plate no ·
>    Date & time (start) · Event pill "Below Min" (red) / "Above Max" (blue) · Fuel level (%) · Fuel level (L) · Min
>    threshold (%) · Max threshold (%) · Duration · Location · Operator. Condition "Event" (Any / Below Min / Above
>    Max).
> 5. **Fuel Sensor Health Report** ("The fuel sensor of every vehicle now: type, calibration, online or offline, last
>    reading"), no date range, one row per vehicle (also those without a sensor): Plate no · Group · Sensor type ·
>    Sensor ID · Calibration status pill ("Calibrated" green / "Not calibrated" amber) · Sensor status pill ("Online"
>    green, "Offline" red, "No data" amber, "No sensor" grey) · Last reading time · Last fuel level ("29 L · 36%") ·
>    Offline since · Offline duration ("—" when not offline). Condition "Sensor status".
> 6. **Fuel Event Log Report** ("Every fuel event in one list: refuels, thefts, drains and low fuel"): Plate no · Date
>    & time · Event pill ("Refuel" green, "Theft" red, "Drain" amber, "Low fuel" red) · Litres (refuel / theft only) ·
>    Level before (L) · Level after (L) · Level before (%) · Level after (%) · Duration (drain) · Location · Operator.
>    Condition "Event". Leakage is not an event in the app, so it is not listed.
>
> Arabic names: تقرير تكلفة الوقود, تقرير كفاءة الوقود, تقرير الاستهلاك المرتفع للوقود, تقرير حدود مستوى الوقود,
> تقرير سلامة حساس الوقود, تقرير سجل أحداث الوقود. Data: the main app's fuel readings / events and
> gps.vehicle_details (cost_per_l, mileage_km_l, tank_capacity_l). Keep every other report as it is.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/reports/fuelDemo.ts` (rows),
  `screens/reports/definitions.tsx` (`fuel_cost_report` … `fuel_events_report`), `screens/reports/demo.ts`
  (`ownRate`), `screens/reports/Screen.tsx`, `screens/reports/locales/en.ts` / `ar.ts`
- Commit: (not committed yet)
- Migration: none (demo figures in the prototype, labelled "Demo data")

### CP-20 · 15 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › Vehicle Fuel Performance filter (Best / Worst only)
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Dashboard, **Fuel** tab, card **Vehicle Fuel Performance**: the view
> dropdown (list icon, beside the period dropdown) offers only **"Best"** and **"Worst"** (Arabic "الأفضل" / "الأسوأ").
> Remove the **"Highest use"** option ("الأعلى استهلاكًا") and its view (litres consumed per vehicle, blue bars, subtitle
> "Litres consumed · top 5"). The card therefore always shows the mileage view: subtitle "Mileage against target · line
> = 100% of target", top 5 vehicles by achievement (Best = highest first, Worst = lowest first), "4.7 of 4.5 km/L",
> percentage, coloured bar with the target line. A view choice saved earlier as "Highest use" opens as "Best". The
> same applies to the card's full table view if the main app has one (Best / Worst only, no "Highest consumption").
> No data change. Keep everything else on the tab as it is.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/dash/fuel/view.tsx` (`perfV`, `vPerf`, `efficient`)
- Commit: not committed yet
- Migration: none

### CP-18 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Fuel Expenses vs Idling Losses layout
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, vehicle **Fuel Details** popup, card **Fuel Expenses vs Idling
> Losses** (replaces the layout of CP-8 / CP-9 / CP-17; keeps CP-17's period dropdown and figures): lay the card out
> exactly like the popup's **Fuel Consumption vs Cost** card:
> 1. **Heading:** 30px green icon tile (bar-chart icon), title "Fuel Expenses vs Idling Losses", subtitle "Refuel
>    spend and idling cost per day, last 7 days" (Last 30 days: "… per week, last 30 days"; Last month: "… per week,
>    last month"); on the right only the period dropdown (Last 7 days default · Last 30 days · Last month). No legend
>    or totals in the heading any more. Arabic subtitles: "إنفاق التعبئة وتكلفة التباطؤ لكل يوم، آخر 7 أيام", "… لكل
>    أسبوع، آخر 30 يومًا", "… لكل أسبوع، الشهر الماضي".
> 2. **Two total boxes** side by side, 10px apart, as Fuel Consumption vs Cost's: "Total fuel expenses" (#E6F5EF box,
>    value 18px bold #0B6E58, e.g. "SAR 216.00") and "Total idling losses" (#E9F7F0 box, value #0B9467) for the period.
>    Arabic "إجمالي مصروفات الوقود", "إجمالي خسائر التباطؤ".
> 3. **Chart** (same drawing size and style as Fuel Consumption vs Cost, scaled to the card): the currency ("SAR")
>    as a bold 12px axis title above the left numbers, 5 grid lines (the bottom solid, the others dashed 3 3, #E3E7EC),
>    axis numbers 12px #0B6E58 on round steps; one stacked column per day (Last 7 days) or per calendar week (Last 30
>    days / Last month), up to 26px wide, centred in its slot: Idling losses at the bottom (gradient #9BE3C3 →
>    #3FBF8C), Fuel expenses on top (gradient #1FA97A → #005965), the column's top corners rounded 4px. Labels under
>    the columns 12px grey: "8 Dec" per day; per week two lines "15 Nov –" / "21 Nov" (11px). Hover: the dark tooltip
>    with the full date or week ("8 Dec 2026", "15 Nov 2026 – 21 Nov 2026") and Fuel Expenses, Idling Losses, Total.
> 4. **Legend** centred under the chart: 11px rounded squares, "Fuel expenses" (#005965) and "Idling losses"
>    (#3FBF8C). Arabic "مصروفات الوقود", "خسائر التباطؤ".
> Nothing else changes. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelExpenses.tsx`, `grid/popups/locales/en.ts`, `ar.ts` (`fuel.expSub*`, `fuel.expTot*`, `fuel.expLeg*`)
- Commit: not committed yet
- Migration: none

### CP-19 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › smaller trend cards
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, vehicle **Fuel Details** popup: make the cards **Fuel vs
> Odometer**, **Fuel Consumption vs Cost** and **Fuel Expenses vs Idling Losses** lower and their text smaller, in the
> Dashboard Fuel tab's compact sizes:
> - Heading unchanged (14px bold title, 12px subtitle, period dropdown).
> - **Total boxes:** padding 5px 10px (was 7px 12px), label 11px semibold, value 15px bold with 20px line height (was
>   18px / 24px); same colours.
> - **Chart:** drawn 20% lower (560 × 200 drawing size scaled to the card width, was 560 × 250): about 208px high in a
>   half-width card (was 260px); all chart text 11px (axis numbers, the axis titles "Litres" / "km" / "SAR", day and
>   week labels; was 12px); same bars, grid lines and colours.
> - **Legend:** 12px text (was 13px), 10px swatches (was 11px), 14px apart (was 16px).
> Result: Fuel Consumption vs Cost and Fuel Expenses vs Idling Losses are about 355px high (were about 417px). Cards in a
> two-card row still take the taller card's height. Nothing else changes. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelTrends.tsx` (`OdoChart`, `odoCard`, `costCard`), `FuelExpenses.tsx`
- Commit: not committed yet
- Migration: none

### CP-20 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › colour rule and Fuel Expenses double bars
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, vehicle **Fuel Details** popup (changes CP-16, CP-18):
> - **Only the charts use the green theme**: Fuel Consumption & Refuelling, Fuel vs Odometer, Fuel Consumption vs Cost
>   and Fuel Expenses vs Idling Losses keep CP-16's / CP-18's green-teal colours.
> - **Fuel Activity Timeline** and **Fuel Consumption Overview** look exactly like their Vehicle Details popup
>   counterparts (Activity Timeline, Odometer Overview): the day bar's parts in Vehicle Details' status colours (as before
>   CP-16), the Overview's teal heading badge and teal day pills. Undo CP-16 for these two.
> - **Fuel Alert Summary** uses the **Dashboard Fuel tab's alert colours**: red heading badge; each row's cells and icon
>   in its alert's own colour: Fuel filling green #0B9467, Fuel max threshold blue #0363FF, Fuel drain orange #E8590C,
>   Fuel sensor offline grey #4B5563, Fuel theft red #C21416, Fuel min threshold amber #D97706 (cells: a light tint of the
>   colour, stronger for the longer periods, as on the Dashboard); Total alerts figures as on the Dashboard. Undo CP-16
>   for this card.
> - **Fuel Cost by Day** keeps the Dashboard's colour per tile.
> - **Fuel Expenses vs Idling Losses** becomes a **double bar chart** like Fuel Consumption vs Cost: per day (Last 7
>   days) or per week (Last 30 days / Last month), two bars side by side, Fuel expenses on the left (gradient #1FA97A →
>   #005965) and Idling losses on the right (gradient #9BE3C3 → #3FBF8C), each up to 22px wide with a 3px gap and 4px
>   rounded top corners, on one money axis ("SAR") whose top is a round step above the larger of the two values. Total
>   boxes, legend, tooltip and labels as in CP-18 / CP-19.
> Nothing else changes. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelAlertSummary.tsx` (`HUE`), `FuelExpenses.tsx`, `FuelActivity.tsx` (Overview badge), `popups-details.css` (removed `.vd-act` / `.vd-odo__date` / `.fd-alerts` overrides)
- Commit: not committed yet
- Migration: none

### CP-21 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › vehicle popup › Live Tracking and Track History tabs (fuel)
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, **Grid View**, the vehicle popup (opened from a card's Live monitor or
> Track history action, also the expand popup opened from a Centralized Tracking mini map): the **Live Tracking** and
> **Track History** tabs get every fuel part the **Tracking** page (Live Track / Track History) already shows, with
> the same look and texts. Only for companies with the Fuel Monitoring add-on (N005); without it the tabs stay as
> they are now. The figures are the vehicle's fuel of today (the same demo fuel data as Tracking, labelled demo).
> - **Info card (both tabs):** a **"Fuel"** column between Odometer and Vehicle sensors: grey caption "Fuel", the
>   level "5 L · 40%" in its colour (green; orange under 30 %; red under the vehicle's low-fuel threshold; grey when
>   the sensor is offline), a 4px bar filled to the level, and "Used today 3.3 L" (Live) or "Used so far 1.3 L"
>   (Track History, at the playback moment). No sensor: "No sensor"; not reported: "—". Tooltip: litres of the tank,
>   offline note and the low threshold. Track History: level and "used so far" follow the playback.
> - **Fuel sensor icon (both tabs):** in Vehicle sensors the fuel icon becomes the fuel pump in the sensor's colour
>   (green / orange / red by level, grey offline or no data, light grey not fitted) with Tracking's tooltip
>   ("<sensor type> <sensor id> · <level>").
> - **Vehicle pin hover (both tabs):** plate and the fuel badge (pump + "40%", red when low, grey when offline);
>   nothing without a sensor or reading.
> - **Track History route:** refuel (green) and theft (red) fuel pins (26 × 32 drop pins with a white drop) at their
>   place on the day's route; faded (55 %) until the playback reaches them; hover "Refuel +5 L · 40% → 81% · 12:19".
> - **Track History Fuel Monitoring panel:** open by default at the map's top-right, left of the History Filter /
>   Distance & duration / Alerts buttons, its top level with Distance & duration: green gradient header (pump,
>   "Fuel Monitoring", plate, close ×), "Fuel level during playback" with fuel type and tank, the level and "at HH:MM",
>   the 12-hour level chart from the playback start (played part dark, low-threshold band and dashed line, refuel /
>   theft marks, moving playback dot), axis times, legend Level · Refuel · Theft · Threshold N%, and the event note
>   ("Refuelled +5 L at 12:19", "1 fuel event ahead", "No refuel or theft"). No leakage anywhere (as CP-19).
>   Closed: a green gradient **"Fuel · 9 L · 79%"** button left of the Alerts button, top-aligned with it; it reopens
>   the panel.
> Data: read only (the vehicle's fuel: `gps.vehicle_details` tank / fuel type, `core.tracked_asset` attributes
> `fuelMonitoring` sensor; readings demo). Keep everything else in both tabs (map chips, playback, History Filter,
> side panels, Live chip) and every other popup tab as it is. English and Arabic texts as on the Tracking page.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/Live.tsx`, `VehPanel.tsx`, `popups.css` (end), `locales/en.ts`, `ar.ts` (`panel.fuelLabel`), `screens/tracking/fuel.tsx` (`fuelPinPoints`, `fuelPinSvg`, `fuelBadgeHtml`)
- Commit: not committed yet
- Migration: none

### CP-22 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › vehicle popup › Vehicle Report › Fuel Reports
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, **Grid View**, the vehicle popup's **Vehicle Report** tab › Report
> Filters › **Report type** (searchable list): remove the single "Fuel report" (it only showed the activity table)
> and, for companies with the Fuel Monitoring add-on, list instead the Reports page's per-vehicle **Fuel Reports**
> after "Utilization report", in this order and sentence case: "Fuel summary report", "Fuel consumption report",
> "Refuel report", "Idle fuel report", "Fuel theft report", "Fuel drain report", "Fuel cost report",
> "Fuel efficiency report", "High fuel consumption report", "Fuel level threshold report",
> "Fuel sensor health report", "Fuel event log report" (not the company-wide Fuel Pricing Change Report). Typing
> "fuel" in the search shows all twelve. Without Fuel Monitoring none of them is listed.
> Generate report with a fuel report shows, for the popup's vehicle and period:
> - the report icon and name (Reports page's Title Case name, e.g. "Fuel Summary Report") with the plate, the
>   period pill and the filter button as now; under it the Reports page's sub-title of that report;
> - seven KPI cards for the period's completed days: "Distance" (km), "Fuel used" (L), "Mileage" (km/L),
>   "Refuelled" (L), "Fuel theft" (L), "Idle fuel" (L), "Fuel cost" (litres used × the vehicle's price per litre,
>   "—" without a price); all "—" when there is no data;
> - a note line: "Demo data · completed days only, as Reports › Fuel Reports"; "This vehicle has no fuel sensor, so
>   its fuel reports have no rows." without a sensor; "Fuel reports cover completed days only: pick a period that
>   ends before today." when the period has no completed day (e.g. Today);
> - the popup's data grid with exactly the Reports page's columns and rows of that report for this one vehicle
>   (same figures as Reports › Fuel Reports for the same vehicle and days), status cells as pills with a coloured dot
>   (green / red / blue / amber / grey as on the Reports page), times in 12-hour form; the Fuel summary report gets a
>   "Date" column after the plate, one row per day. The activity charts and timeline are not shown for fuel reports.
> Arabic texts for the new lines. Data: as Reports › Fuel Reports (read only). Keep the other report types, the
> filters, the date presets and the 7-day limit as they are.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/Report.tsx` (`FUEL_DEFS`, `buildFuel`), `popups-report.css` (end), `locales/en.ts`, `ar.ts` (`report.fkpi`, `fuelDemo`, `fuelCompletedOnly`, `fuelNoSensor`, `vehicleNo`), `grid/model.ts`, `grid/demo.ts`, `grid/popups/kit.tsx` (`reportType`)
- Commit: not committed yet
- Migration: none

### CP-23 · 15 Dec 2026 · GPS Vehicle Tracking · Reports › Fuel Reports › Fuel Sensor Health Report removed
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, remove the **"Fuel Sensor Health Report"** completely. This changes CP-17
> (six new fuel reports, item 5) and CP-22 (Grid View's Vehicle Report fuel list):
> - **Reports page:** the Fuel Reports group no longer lists "Fuel Sensor Health Report" (English) /
>   "تقرير سلامة حساس الوقود" (Arabic); its sub-title, its "Sensor status" condition (Online, Offline, No data,
>   No sensor) and its columns (Plate no, Group, Sensor type, Sensor ID, Calibration status, Sensor status, Last
>   reading time, Last fuel level, Offline since, Offline duration) are gone with it. Searching "sensor" in Select
>   Report no longer finds it.
> - **Grid View › vehicle popup › Vehicle Report › Report type:** the fuel list has 11 reports instead of 12
>   ("Fuel sensor health report" is no longer between "Fuel level threshold report" and "Fuel event log report").
> Keep every other fuel report, the Executive Summary's "No sensor" text, the fuel sensor rows in Grid View's Fuel
> Details popup and the Fuel Sensor Disconnected alert unchanged. Data: none (the report was demo, read only).

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/reports/definitions.tsx` (report removed), `fuelDemo.ts` (`sensorHealthRows` and `FUEL_SENSOR_HEALTH` removed), `locales/en.ts`, `ar.ts` (`fuel_sensor_health_report` removed); Grid View's popup list follows the Reports definitions (`grid/popups/Report.tsx`, `FUEL_DEFS`)
- Commit: not committed yet
- Migration: none

### CP-24 · 15 Dec 2026 · GPS Vehicle Tracking · More fuel theft demo data
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, the demo fuel data shows more fuel thefts, so every fuel theft card,
> chart, alert and report has enough rows to look at (demo data only, still labelled "Demo data"):
> - **Today and yesterday (Dashboard Fuel tab, Grid View Fuel Details, Alerts page fuel alerts, Map View / Tracking
>   fuel pins):** more vehicles have a theft today and/or yesterday, at different hours (night and daytime), from
>   about 18 L to 52 L on light vehicles and more on heavy ones; vehicles beyond the hand-picked demo cases get a
>   theft today on about one in three vehicles (8–17 % of the tank).
> - **Past days (Fuel Theft 7-day chart, Fuel Cost by Day, Fuel history, Fuel vs Odometer):** about one day in six
>   has a theft per vehicle (6–14 % of the tank), instead of only one day.
> - **Reports › Fuel Theft Report:** theft-prone vehicles have a theft on about two days in three, other vehicles
>   on about one day in four (was one in 23).
> Keep every other fuel figure, the drain / leakage / refuel cases, statuses and colours unchanged. Data: none (demo
> generator only; no table).

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/shared/fuel.ts` (`ROLES`, `today()` theft, `history90` theft), `screens/reports/fuelDemo.ts` (`fuelDay` theft frequency)
- Commit: not committed yet
- Migration: none

### CP-25 · 16 Dec 2026 · GPS Vehicle Tracking · Fuel High Consumption alert (Alert Configuration, Alerts, Dashboard, Alert Report)
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, add the fuel alert **"Fuel High Consumption"** (it was removed on 9 Dec
> 2026; this brings it back). Rule: the vehicle's mileage for a day (km/L = distance ÷ fuel used) is more than the
> vehicle's **Consumption limit (%)** below its **Mileage target (km/L)** set on the vehicle, i.e. km/L < target ×
> (1 − limit ÷ 100). The extra fuel is "fuel used − distance ÷ target" litres; only a positive amount raises it.
> - **Manage › Vehicle › Tracking › Analog I/O › Fuel monitoring › Fuel data configuration:** keep the existing group
>   **"Fuel High Consumption"** with its one field **"Consumption limit (%)"** (empty = 18, shown greyed as the
>   placeholder; a number, minimum 0.1). Saved with the vehicle in its fuel monitoring settings (`consumptionLimit`).
> - **Manage › Alert Configuration › Add / Edit Alert:** a new alert in the **Fuel monitoring** category, after "Fuel
>   min threshold" and before "Fuel sensor disconnected": name "Fuel High Consumption", pump icon with an up-right
>   arrow, dark amber tile (#B45309 → #F5A70A), default severity **Medium**, description "Triggered when the
>   vehicle's mileage (km/L) falls more than the consumption limit below the mileage target set on the vehicle.".
>   Like Fuel Filling / Fuel Theft / Fuel Drain it has **no detection fields** of its own, only the note "Detection
>   settings for this alert are set on each vehicle: Manage › Vehicle › Tracking › Fuel monitoring.", and **no
>   Interval and no Seconds to ignore** (saved with an empty interval); it keeps Effective till, Notification period,
>   Notification mode and Escalation (event conditions only). Arabic name "استهلاك الوقود المرتفع". It also appears
>   in the Partner Portal's Setup › Default alerts list (same alert catalogue).
> - **Alerts page:** fuel alert rows of type "Fuel High Consumption" (amber, same icon) for vehicles with a fuel
>   sensor that have this alert **configured and On** in Alert Configuration (the page's existing rule): today's
>   row "Active", rows of the 6 days before "Cleared". Description "<km/L> km/L against the <target> km/L target ·
>   +<litres> L over"; Litres column "+<litres> L" in amber; Fuel value = litres × the vehicle's fuel price; severity
>   Medium over 5 L, else Low (unless the vehicle's rule sets one). "Fuel at this alert" card: first box "Over
>   target" with the litres in amber. Search finds it by its name.
> - **Dashboard › Fuel tab:** "Total Fuel Alerts · Today" lists today's Fuel High Consumption alerts (amber trend
>   icon tile; line "<plate> · <km/L> km/L vs <target> km/L target · +<litres> L"), and "Fuel Alert Summary" gets
>   a "Fuel High Consumption" row (amber) between Fuel Min Threshold and Fuel Sensor Disconnected, counted in the
>   totals.
> - **Reports › Alert Report:** the Alert type filter offers "Fuel high consumption".
> Data: `core.tracked_asset.attributes → fuelMonitoring.consumptionLimit` (read), `gps.vehicle_details.mileage_km_l`
> (Mileage target), `gps.alert_configs` / `gps.rule_settings` rows with alert type "Fuel High Consumption" (written by
> Alert Configuration like every alert). Fuel readings are demo (labelled "Demo data"). Keep every other alert, the
> loss pie's "High consumption" figure and all other pages unchanged.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/manage/alerts/fuelAlerts.ts` (`FUEL_HIGH`, `VEHICLE_DETECTED`), `screens/manage/alerts/AlertConfigModule.tsx` (`ruleOf`), `screens/manage/alerts/locales/cat.ts`, `screens/alerts/fuel.ts` (`hcAdd`, `fuelSeverity`), `screens/alerts/demo.ts`, `screens/alerts/FuelCard.tsx`, `screens/alerts/icons.ts`, `screens/alerts/locales/*`, `screens/dash/fuel/model.ts` (`T.high`, `eventsOf`), `screens/dash/fuel/data.ts` (`consLimit`), `screens/dash/fuel/view.tsx` (`FA_GRAD`, `faTxt`), `screens/reports/definitions.tsx` (`ALERT_TYPES`)
- Commit: not committed yet
- Migration: none

### CP-26 · 16 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details › Fuel Expenses vs Idling Losses tooltip position
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View › vehicle popup › **Fuel Details** tab, card **"Fuel Expenses
> vs Idling Losses"**: hovering a day (or week) column shows the dark chart tooltip (date, Fuel Expenses, Idling
> Losses, Total, each with its share bar and SAR value) **centred just above the hovered column, with its arrow
> pointing at it** (below the column when there is no room above), exactly like the tooltip of the "Fuel
> Consumption vs Cost" chart beside it. Bug fixed: the tooltip appeared in the window's top-left corner, away from
> the chart. Cause to check for: the chart's column elements must keep the same identity between renders (a stable
> key per calendar day / week, never one that includes the current time), so the tooltip measures the element that
> is on screen. Keep the chart, its texts, colours, period dropdown and the tooltip's content unchanged. Data: none.

**Prototype reference** (for checking only, not to copy)
- Files: `products/tracking/fleet-transport/gps-vehicle-tracking/screens/grid/popups/FuelExpenses.tsx` (column key)
- Commit: not committed yet
- Migration: none
