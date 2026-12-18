# Change prompts for the main application

Every change made in the prototype from **14 Dec 2026** onwards is recorded here, **one up-to-date entry per widget or
feature**. Each entry is a **ready-to-paste prompt** for a Claude session in the main application (`gps-platform-ui` /
`gps-platform-server`), so the change can be rebuilt there from the prompt instead of copying prototype code.

How to use it in the main app: open a Claude session in the main application, paste the prompt of one entry (or
several, oldest first), let it build the change with the main app's own structure, API calls and libraries, then set
the entry's **Status** here to `Merged (<date>)`.

## Rules for writing an entry

- **One entry per widget or feature, always up to date.** A new widget or feature gets a new entry (newest at the
  bottom), added in the same step as the change. A later change to the same widget **rewrites that widget's existing
  entry** so it describes only the latest result (e.g. a chart Blue → Red → Green: the entry says "change Blue to
  Green", never Red). Outdated instructions are removed; no second entry is added for the same widget. Update the
  entry's date, and if it was already merged set its **Status** back to `Not merged`.
- **The prompt stands on its own.** Write it for someone who has never seen the prototype: which application, which
  page and menu, what the user sees and does, every field, button, text, state, pop-up, validation and message.
  Exact wording of labels and messages in quotes.
- **Say what it looks like, not how the prototype codes it.** No `@iotify/*` imports, no prototype file paths inside
  the prompt (they go under *Prototype reference*). The main app keeps its own structure (see
  [`MERGE_TO_MAIN_APP.md`](MERGE_TO_MAIN_APP.md) rules 6 and 7).
- **Data:** name the tables and columns read or written (schema.table.column), new columns or tables, and the
  migration file if there is one.
- **Keep what works:** say what must not change (other pages, existing behaviour).
- A fix or follow-up to an earlier entry goes **into that entry** (see the first rule), not into a new one.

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

Prototype paths below are inside `products/tracking/fleet-transport/gps-vehicle-tracking/screens/`.

### CP-1 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Live Location / Fuel History card
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, open a vehicle's **Fuel Details** popup. In its top row, the
> middle card shows either the **Live Location** map or the **Fuel History** table, chosen with a small two-button
> switch (map icon | table icon). Change the card header and the table:
> - **Header, left side:** the usual 30px green heading icon tile (pin icon while the map is shown, table icon while
>   the table is shown), then the title and subtitle: "Live Location" / "Updated …" for the map; "Fuel History" / the
>   chosen period's name (e.g. "Last 7 days") for the table.
> - **Header, right side** (the switch moves here from the left): in map view the coordinates text ("24.71360,
>   46.67530") and then the switch, 10px apart; in table view the **period dropdown** and then the switch, pushed to
>   the right edge. The switch itself is unchanged: grey pill background, two 28px icon buttons, the active one with
>   the green gradient and white icon, tooltips "Map" / "Fuel history table".
> - **Period dropdown (table view only):** the same dropdown as the popup's Fuel vs Odometer card: 34px white box with
>   a calendar icon, the chosen period's name and a green chevron; a click opens a small list under it (the chosen one
>   highlighted mint); a click outside or Esc closes it. Choices "Last 7 days" (default when the popup opens), "Last 30
>   days", "Last month" (the whole previous calendar month). Arabic "آخر 7 أيام", "آخر 30 يومًا", "الشهر الماضي". It
>   replaces the fixed "Last 6 days".
> - **Table rows:** one per completed day of the period (today not included; Last 7 / 30 days end yesterday), newest
>   first, same columns and colours as before: Date ("14 Dec"), Distance, Consumed, Refuelled ("+6 L" in green or
>   "—"), Mileage (green at or above the vehicle's mileage target, orange below).
> - **Scrolling:** the card keeps the top row's height; the rows scroll inside it and the mint column header row stays
>   fixed on top.
> - A vehicle without a fuel sensor has no table view, as before. Vehicle Details' own Live Location card has no
>   switch and stays as it is.
> Data: the vehicle's daily fuel history (distance, litres consumed, litres refuelled, km/L per day; demo until fuel
> readings are stored). Nothing else in the popup changes.

**Prototype reference** (for checking only, not to copy)
- Files: `grid/popups/Details.tsx` (`TopRow`, `table`, `table.extra`), `grid/popups/FuelDetails.tsx` (`histP`), `grid/popups/FuelSection.tsx` (`FuelHistoryTable days`), `grid/popups/FuelTrends.tsx` (`PeriodPicker opts`, `HIST_OPTS`, `historyDays`)
- Commit: d0dc85e
- Migration: none

### CP-2 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Vehicle Info › Fuel info and Fuel summary
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, open a vehicle's **Fuel Details** popup, top row, **Vehicle
> Info** card:
> - **Fuel info** section: remove the **Region** row. The section shows, in this order: Fuel type, Fuel cost/litre
>   (its value, "· own rate" when the vehicle has its own price, and the small green Edit button that opens the fuel
>   price pop-up), Tank capacity, Mileage target. The price per litre is still worked out from the vehicle's own price
>   or its region's price: only the displayed row goes.
> - **Fuel summary** section (open by default): three figure boxes **one under the other** (6px apart, each the full
>   width of the card, white with a 1px light-grey outline, 10px corners); in each box the **label and the value are on
>   one line**: small round icon, the label (11px grey) at the start and the value (12px bold) at the end. If the line
>   is too narrow the label shortens with "…"; the value is never cut.
>   1. **Current fuel level** (green fuel-pump icon): litres in the tank · percent · their value at the vehicle's fuel
>      price, e.g. "5 L · 40% · SAR 60.00", in the fuel status colour (red low, orange, green, grey) as before.
>   2. **Refuelled today (N)** (green drop icon): N = today's number of refuel events (the same refuels the Fuel
>      Activity Timeline marks for today), "(0)" when none; value litres filled today · their cost, e.g. "5 L · SAR
>      60.00". Arabic "المعبأ اليوم (1)".
>   3. **Consumed today** (orange gauge icon): litres used today · their cost, e.g. "3.3 L · SAR 39.60".
>   Before, each box had the label above the value, and Refuelled today and Consumed today shared one box. The price
>   per litre is the vehicle's own price, else its region's; without a price only the litres show ("5 L" / "5 L ·
>   40%"). No sensor or no data: "No sensor" / "—" and the labels without brackets, as before. The "Last refuel" chip
>   and place below stay.
> Fuel sensor section, the rest of the popup, Fuel Pricing and the Grid View footer's regional prices stay unchanged.
> No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `grid/popups/FuelDetails.tsx` (sections `finfo`, `fsum`), `grid/popups/popups-details.css` (`.vi-stat--row`, end)
- Commit: d0dc85e
- Migration: none

### CP-3 · 18 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › Overall Fuel Consumption in Vehicles (was Top Fuel Consumption)
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Dashboard, **Fuel** tab, change the **Top Fuel Consumption** card (left of
> "Top 10 Fuel Consumption Vehicles") from a list of horizontal bars per vehicle into a bar chart of the **whole
> fleet's fuel consumed over time**, built like the Fuel Theft card on the same tab:
> - **Title:** "Overall Fuel Consumption in Vehicles" (Arabic "إجمالي استهلاك الوقود في المركبات"). Subtitle "Fleet fuel
>   consumed · litres" ("Fleet fuel consumed · litres per day" for multi-day periods). Only the period dropdown on the
>   right (Yesterday · Last 7 Days · Last 30 Days · Last Month, default Yesterday). Remove the "Group by" dropdown (By
>   vehicle / By driver / By group / By region) and the per-vehicle rows: the card no longer shows any single vehicle.
> - **Two figure boxes** under the header: "Fuel consumed" (total litres of the period, e.g. "304.1 L") and "Fuel cost"
>   (e.g. "SAR 585").
> - **Bar chart** (226px high, same axis, grid lines, bar style and dark hover tooltip as Fuel Theft) of litres
>   consumed: for one day one bar per 2-hour step (00:00 … 22:00); for longer periods one bar per day with the date
>   under it ("10 Dec"). Tooltip: the step or day, then "Fuel consumed: N L" (split by fuel type when the fleet has
>   more than one).
> - **Axis titles** in small grey text (10px, semibold, the tick labels' grey): Y "Fuel (L)" written
>   vertically on the left (Arabic "الوقود (لتر)"); X centred under the time labels: "Time (hours)" for one day,
>   "Date" for longer periods (Arabic "الوقت (ساعات)" / "التاريخ").
> - **No legend** under the chart (no period name / fuel colour key row).
> - **Bar colour: a vertical gradient in the card icon's colours**: blue #0363FF at the top of each bar fading to #74AAFF
>   at the bottom (the same colour pair as the card's icon tile), on every bar of this card's chart. Only the five
>   "Overall …" charts of the Fuel tab use this top-to-bottom gradient; every other chart keeps its own bar colours.
> - Figures: the vehicles with a fuel sensor that reported, after the tab's filters (same data as the Fuel Filled vs
>   Consumed chart).
> The "Top 10 Fuel Consumption Vehicles" card is CP-29; the rest of the tab stays unchanged. No data change.
> - **Axis values** on the chart (the Y-axis numbers and the X-axis time / date labels): **12px, Medium (500)**,
>   grey #6B7685 (were 10px); the highlighted day label (Yesterday) stays bold. Axis titles and everything else unchanged.

**Prototype reference** (for checking only, not to copy)
- Files: `dash/fuel/view.tsx` (`vBreak`, `ftBarC` `col`, `BarChart` `xLabel` / `yLabel` / `deg`), `dash/fuel/parts.tsx` (`BarChart` `deg` / `axisFont`), `dash/fuel.css`, `dash/fuel/locales/en.ts` / `ar.ts` (`top.title`, `top.cardSubStep`, `top.axisY`)
- Commit: d0dc85e and later (not committed yet)
- Migration: none

### CP-4 · 16 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › chart + Top 10 rows: matching headers, Top 10 label on one line
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Dashboard, **Fuel** tab, the rows that pair a chart card with a Top 10
> carousel card (Overall Fuel Consumption | Top 10 Fuel Consumption Vehicles, Overall Fuel Filled | Top 10 Fuel Filled
> Vehicles, Overall Fuel Theft | Top 10 Fuel Theft Vehicles, Overall Fuel Drain Vehicles | Top 10 Fuel Drain
> Vehicles, Overall Fuel Consumption in Idle Status | Top 10 Fuel Consumption in Idle Status):
> - Every chart card beside a Top 10 card gets a header as tall as the Top 10 card's (**62px**), so the two header
>   divider lines are on the same level.
> - In every Top 10 card's vehicle cards, the small label at the top beside its round icon ("62 → 41 L", "2.6 h idle",
>   "Fuel used", "SAR 374") stays on **one line** (it wrapped to two), and icon + label are **centred** in the card,
>   6px between icon and text. Exception: the Top 10 Fuel Drain Vehicles label is longer and wraps to two lines (CP-22).
> Nothing else changes. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `dash/fuel.css` (header height rule; `.vs-ftop .td-pcard__hl small`, end)
- Commit: d0dc85e and later (not committed yet)
- Migration: none

### CP-5 · 18 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › Fuel Consumption & Refuelling
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Dashboard, **Fuel** tab, card **Fuel Consumption & Refuelling** (running
> totals of fuel consumed and filled, Litres | SAR switch, period picker, figure boxes, chart, legend):
> 1. **Period picker:** Last 24 hours · Today · Yesterday · Last 7 days · **Last 30 days** (the 30 completed days
>    before today) · **Last month** (every day of the previous calendar month); Arabic "آخر 30 يومًا", "الشهر الماضي".
>    It opens on **Yesterday** (like every other widget on the tab); the pick changes only this card. Subtitle with the
>    period: the title is only **"Fuel Consumption & Refuelling"** (no "· Today" / "· Yesterday"), and the subtitle is a
>    description without the vehicle count or the date / time: **"Track fuel consumed and refilled across vehicles over
>    time (litres)"**, in SAR mode "Track the cost of fuel consumed and refilled across vehicles over time (SAR)" (Arabic
>    "تتبع الوقود المستهلك والمعاد تعبئته في المركبات بمرور الوقت (لتر)" / "تتبع تكلفة الوقود … ({{cur}})").
>    Last 30 days and Last month work like Last 7 days: one point per day (oldest on the left), both running totals
>    from the start of the period, the figures for the whole period, X labels every 7th day plus the last day. On these long periods a
>    refuel pin that has no room beside the one before is not drawn (the day's tooltip still shows it).
> 2. **Figure boxes:** remove the Average fuel cost, Peak hour (hh:00–hh:00) and Off-peak hour (hh:00–hh:00) boxes.
>    **Three separate boxes** in one row (the third a little wider: 1 : 1 : 1.15; stacked under 900px), each **one
>    line** (label on the left, value on the right; a narrow label is cut with "…", the value always shows whole; values
>    bold **14px**, units and cost 10.5px):
>    - **Fuel consumed** (no "Total"; Arabic "الوقود المستهلك"): "229.5 L (SAR 361)" (litres and cost in the period, the
>      cost in brackets after the litres, no "-" or "·");
>    - **Fuel refilled** (no "Total"; Arabic "الوقود المعاد تعبئته"): "0 L (SAR 0)";
>    - **vehicle counts**, spread across the box, each a grey label with its number in bold (14px): **All vehicles 9**
>      (the vehicles on the card, as in the subtitle), **Consumed 8** (vehicles that used fuel in the period),
>      **Refilled 2** (vehicles with at least one refuel in the period). Arabic "كل المركبات", "استهلكت", "أعيدت
>      تعبئتها".
> 3. **Wording "Used" → "Consumed"** on this card: end tag "Consumed 231 L", legend "Fuel consumed · running total",
>    tooltip rows, screen-reader label ("Fuel consumed and filled … consumed …, filled …"), hourly subtitle "Litres
>    consumed per hour". Arabic "المستهلك", "الوقود المستهلك · مجموع تراكمي", "المستهلك في هذه الساعة", "المستهلك في هذا
>    اليوم".
> 4. **Lines and end tags:** fuel consumed is the blue area line, fuel filled the green step line with green refuel
>    pins. The two tags at the line ends ("Consumed 231 L" blue, **"Refilled 659 L"** green; Arabic "المعاد تعبئته") sit about 22px from their end
>    dot and are joined to it by a short solid line (1.5px, the tag's colour); when a tag is moved up or down to keep
>    the tags apart, the line slants from the tag to the dot. A tag left of the dot is joined at its right edge, one on
>    the right at its left edge. The dots are drawn over the line.
> 5. **Refuel pins** ("+40 L", "+150 L" … above the chart): each has a thin grey dashed guide (1px, #C3C9D2, dashes 3 /
>    3, the look of the "Now" line) from the pin's bottom down to its step on the green Fuel filled line (ending 4px
>    above it). A pin moved right so it does not overlap the one before starts its guide under the pin and bends back
>    to its hour at the top of the plot, then runs straight down. The guides are drawn under the pins.
> 6. **Hover:** no dashed vertical guide line; only the two dots (consumed and filled) and the tooltip. The dark
>    tooltip has **3 rows**: the period line ("Yesterday · 10:00 – 11:00"), "Consumed this hour" ("Consumed this day"
>    for multi-day periods) with litres and SAR, and "Refuelled · <plate or N vehicles>" with "+litres" and SAR (only
>    when there was a refuel); no "Used so far" / "Filled so far" rows. **One** thin divider between the heading and
>    the rows (it showed two with a gap).
> 7. **Legend:** one centred row with only **"Fuel consumed"** (blue) and **"Fuel refilled"** (green; Arabic "الوقود المعاد تعبئته") (no "· running total",
>    no "Refuel (litres filled)" item) and **no note** under it (the Fuel tab row keeps its "Demo data" label).
> 8. **Axis titles** (11px, semibold, grey #6B7685): Y written upwards left of the numbers, "Fuel (L)" in Litres,
>    "Fuel cost (SAR)" in SAR (Arabic "الوقود (لتر)", "تكلفة الوقود (ر.س)"); X centred under the labels, "Time (hours)"
>    for Last 24 hours / Today / Yesterday; **no X title** for the longer periods (no "Date"). The plot keeps its size.
> Data: demo fuel data (90 days of history), labelled "Demo data". Nothing else on the tab changes. Grid View's Fuel
> Details popup has its own entry (CP-6).

**Prototype reference** (for checking only, not to copy)
- Files: `dash/fuel/view.tsx` (`FlowChart`: `ends` `gap` / `dy` / `lx`, connector lines, pin guides, hover, `xLabel` / `yLabel`; `vH24`, `h24Multi`, `H24_DAYS`), `dash/fuel/FuelTab.tsx` (`h24d`), `dash/fuel.css` (`.h24s3`, `.h24veh`, `.h24lg`, `.dft-ctip .ct1 + .ctxs`), `dash/fuel/locales/en.ts` / `ar.ts` (`h24.*`, `last30`, `lastMonth`)
- Commit: d0dc85e and later (not committed yet)
- Migration: none

### CP-6 · 18 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Fuel Consumption & Refuelling
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, open a vehicle's **Fuel Details** popup, card **Fuel
> Consumption & Refuelling** (this vehicle's running totals of fuel consumed and refilled, Litres | currency switch,
> figure boxes, chart, period dropdown Today · Yesterday · Last 7 days). It follows the Dashboard Fuel tab's card
> (CP-5), for one vehicle:
> - Opens on **Yesterday**; Yesterday shows one point per hour for the whole day. The dropdown keeps its three choices
>   (no Last 24 hours / Last 30 days / Last month); the pick changes only this card.
> - **Title** "Fuel Consumption & Refuelling" (no period). **Subtitle** a plain description without the date / time:
>   **"Track fuel consumed and refilled over time (litres)"**, in currency mode "Track the cost of fuel consumed and
>   refilled over time (SAR)" (Arabic "تتبع الوقود المستهلك والمعاد تعبئته بمرور الوقت (لتر)" / "تتبع تكلفة الوقود
>   المستهلك والمعاد تعبئته بمرور الوقت (ر.س)"); the Dashboard's "across vehicles" is left out (one vehicle).
> - **Figure boxes:** two separate boxes side by side (one column under 900px), each **one line** in the Dashboard's
>   box look (mint fill #EEF8F3, 1px #D3EDE0 outline, radius 10px; label 10.5px on the left, value bold 14px on the
>   right, units and cost 10.5px; a narrow label is cut with "…", the value always shows whole): **"Fuel consumed"**
>   "229.5 L - SAR 361" and **"Fuel refilled"** "0 L - SAR 0" (no "Total", a hyphen "-" between litres and cost). No
>   vehicle count box (one vehicle). No Average fuel cost, Peak hour or Off-peak hour boxes.
> - **Theme colours only** (the popup's rule, CP-8): green heading tile; "Fuel consumed" line along the brand gradient
>   (#009863 → #005965) with a deep teal area and dots; "Fuel refilled" step line and dots mint #03AD86; end tags deep
>   teal ("Consumed …") and #0B9467 (**"Refilled …"**, was "Filled …"); legend marks the same.
> - **Chart behaviour as the Dashboard:** end tags about 22px from their dot, joined by a short solid line in the tag's
>   colour; each refuel pin has a thin grey dashed guide (1px #C3C9D2, dashes 3 / 3) down to its step; no dashed guide
>   on hover (only the two dots and the tooltip); tooltip with 3 rows (period line, "Consumed this hour" / "Consumed
>   this day", "Refuelled · …" when there was a refuel) and one divider under the heading.
> - **Axis titles** (11px, semibold, grey #6B7685): Y written upwards left of the numbers, "Fuel (L)" in Litres,
>   "Fuel cost (SAR)" in currency mode; X "Time (hours)" centred under the labels for Today / Yesterday, **no X
>   title** for Last 7 days.
> - **Legend:** one centred row, 12px, only **"Fuel consumed"** and **"Fuel refilled"** (no "· running total", no
>   "Refuel (litres filled)" item), no note under it.
> No data change. Nothing else in the popup changes.

**Prototype reference** (for checking only, not to copy)
- Files: `grid/popups/FuelFlow.tsx` (`period`, `THEME_PAL`, boxes `.h24s3.h24s2`), `dash/fuel/view.tsx` (`FlowChart` `pal`, `fillName`, `xLabel`, `yLabel`), `dash/fuel.css` (`.h24s2`), `grid/popups/locales/en.ts` / `ar.ts` (`fuel.flowSub`, `fuel.flowSubCost`)
- Commit: d0dc85e and later (18 Dec changes not committed yet)
- Migration: none

### CP-7 · 18 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Day-wise Overall Fuel Status (was Fuel Cost by Day)
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, open a vehicle's **Fuel Details** popup. The card in the left
> half of the row "Day-wise Overall Fuel Status | Fuel Consumption vs Cost" (see CP-8 for the popup's widget order) is
> the Dashboard Fuel tab's **Day-wise Overall Fuel Status** card (CP-28) for this one vehicle, with the popup's usual
> card heading (30px green icon tile with the cost icon):
> - **Title** "Day-wise Overall Fuel Status" (Arabic "الحالة الإجمالية للوقود حسب اليوم"), **subtitle** "Day-wise
>   overview of this vehicle's fuel status" (Arabic "نظرة يومية على حالة الوقود لهذه المركبة").
> - **Day tabs:** the last 30 days, **five tabs at a time** as on the Dashboard, sharing the row equally between a ‹
>   "Later days" and a › "Earlier days" button (one day per click, disabled at the ends). On open: Today, Yesterday and
>   the three days before, with **Yesterday** selected (green gradient). Each tab has two rows: **only the date**
>   ("18 Dec", bold; no day word, no price) and **only the day's fuel price per litre** ("SAR 2.20 / L", bold green,
>   white on the selected tab; "—" on a day without data or without a price). The day's cost and litres are not shown
>   on the tab. The price is the vehicle's own price per litre (its Cost/Litre, else its region's price from Fuel
>   Pricing).
> - **Six tiles** for the selected day, in the Dashboard's tile look and colours (hexagon icon, name in the tile
>   colour, dashed line, pill, big value with unit, a count line in the tile colour under the value, bar, then **"Vs
>   prev"** (Arabic "مقابل السابق") with the change in %, ▲ / ▼, red when a loss grows, green when it falls; "new" or
>   "no change" when the day before was 0), in the Dashboard's **order**:
>   1. Fuel filled (green): litres, pill = cost, count line = refuel events ("1 event" / "N events"), bar = share of the
>      litres consumed.
>   2. Fuel consumed (blue): litres, pill = cost, bar full, empty count line.
>   3. **Idle consumption** (violet; Arabic "استهلاك الخمول"): litres, pill = cost, bar = share of consumed, empty count
>      line.
>   4. High fuel consumption (amber): litres used over the vehicle's mileage target that day (only on days its km/L
>      fell below 82% of the target), pill = cost, count line "over the mileage target" when there are such litres
>      (else empty), bar = share of consumed.
>   5. Fuel drain (orange): hours the level stayed flat, unit "h flat", **no pill** (the place stays empty so the values
>      line up; no "No fuel lost"), count line = drain events, bar = share of the day (hours / 24).
>   6. Fuel theft (red): litres, pill = cost, count line = theft events, bar = share of consumed.
>   Empty count lines keep their height so all bars stay level. (Where the Dashboard counts vehicles, the popup counts
>   this vehicle's events.)
>   **"Vs prev" always in full** (never cut to "Vs pr…" / "V…"): the tiles are too narrow for it and the change on one
>   line, so in the popup "Vs prev" sits on its own line and the change ("▲ 358%", "no change", "new") under it, both
>   centred, the same in every tile (the Dashboard keeps them on one line).
> - **No hover texts** anywhere in the card (day tabs, tiles, arrows, "Vs prev"); screen readers still read each tab's
>   and tile's full text.
> - Figures use the same daily fuel records, events and price as the Dashboard, so the popup and the Dashboard show the
>   same numbers for this vehicle. One vehicle has one fuel type, so there is no fuel type dropdown and no fuel type
>   split in the tiles. A vehicle without a fuel sensor does not show the card. Demo data, labelled as the rest of the
>   popup.
> No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `grid/popups/FuelCostDay.tsx` (`XVIEW = 5`, `pr`, `tiles`, `ORDER`, `.xtp`, `.xdv`), `grid/popups/popups-details.css` (`.pp--fuel … .xdc`), `grid/popups/FuelSection.tsx`, `grid/popups/locales/en.ts` / `ar.ts` (`fuel.cbdSub`); styles and texts shared with the Dashboard (`dash/fuel.css`, `dash/fuel/locales` `x.title`, `x.price`, `x.idleCons`, `x.vsBefore`)
- Commit: d0dc85e; 18 Dec changes not committed yet
- Migration: none

### CP-8 · 18 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › widget order, card look and colours
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, vehicle **Fuel Details** popup, the fuel widgets under the top
> row:
> - **Remove the "Fuel Level" card** (tank level line chart with the Refuel / Theft / Low fuel legend and its Today /
>   Yesterday / days dropdown). Only this popup changes; other pages that show a fuel level chart keep it.
> - **Order** (each row two equal halves, 8px apart, one column under 900px, unless full width):
>   1. Fuel Activity Timeline (full width).
>   2. Fuel Consumption & Refuelling | Fuel vs Odometer.
>   3. Fuel Alert Summary | Fuel Theft, Idle & Drain (CP-43) (**Fuel Consumption Overview removed** on 18 Dec 2026, the
>      developer's request; Vehicle Details keeps its own Odometer / fuel overview).
>   4. Fuel Cost by Day (CP-7) | Fuel Consumption vs Cost.
>   5. Fuel Expenses vs Idling Losses (CP-9) | Mileage vs Target (CP-43).
> - **Colours:** only the charts use the theme's green-teal shades (no blue, cyan, red, orange, amber or violet), and
>   only inside this popup:
>   - Fuel Consumption & Refuelling: see CP-6. Fuel Expenses vs Idling Losses: see CP-9. Fuel Consumption vs Cost
>     already uses theme colours.
>   - **Fuel vs Odometer:** green heading tile (was teal); Fuel filled bars deep teal (gradient #1FA97A → #005965,
>     values #0B6E58), Odometer bars mint (#9BE3C3 → #3FBF8C, values #0B9467); the Odometer distance box pale green,
>     its value #0B9467; legend swatches the same. (Since 18 Dec 2026 the bars are fuel **consumed** and the boxes,
>     axis titles and legend follow the Dashboard: see CP-38.)
>   - **Fuel Activity Timeline** and **Fuel Consumption Overview** look exactly like their Vehicle Details popup
>     counterparts (Activity Timeline in Vehicle Details' status colours; Odometer Overview's teal heading badge and
>     teal day pills).
>   - **Fuel Alert Summary** uses the Dashboard Fuel tab's alert colours: red heading badge; each row's cells and icon
>     in its alert's colour: Fuel filling green #0B9467, Fuel theft red #C21416, Fuel drain orange #E8590C, Fuel max
>     threshold blue #0363FF, Fuel min threshold amber #D97706, Fuel high consumption dark amber #B45309, Fuel sensor
>     offline grey #4B5563 (cells a light tint of the colour, stronger for longer periods); Total alerts figures as on
>     the Dashboard.
> - **Fuel Alert Summary rows** (columns Today | Last 7 days | Last 30 days, unchanged; subtitle and first column
>   heading since 18 Dec 2026: see CP-40), in the **Dashboard Fuel tab's
>   Fuel Alert Summary order**: "Fuel filling", "Fuel theft", "Fuel drain", "Fuel max threshold", "Fuel min
>   threshold", **"Fuel high consumption"** (new row; trend-up arrow icon; Arabic "استهلاك الوقود المرتفع"), "Fuel
>   sensor offline". Fuel high consumption counts the days (today; today + the 6 days before; today + the 29 days
>   before) on which the vehicle's mileage was a Fuel High Consumption alert, by the same rule as the Alerts page and
>   the Dashboard (CP-18): the day's km/L < the vehicle's **Minimum mileage (km/L)** (empty = 82 % of the Mileage
>   target) and fuel used − distance ÷ target > 0 litres. It is included in "Total alerts".
>   - Fuel Cost by Day keeps the Dashboard's colour per tile.
> - **Card look:** Fuel Consumption Overview (fuel used per day, last 6 days) gets the same outline and shadow as the
>   other fuel cards: 1px #E8EBEE outline, shadow 0 2px 6px rgba(1,29,50,.06), 0 8px 24px rgba(1,29,50,.10), same
>   corners.
> - **Compact trend cards** (Fuel vs Odometer, Fuel Consumption vs Cost; Fuel Expenses vs Idling Losses the same, CP-9),
>   in the Dashboard Fuel tab's sizes: heading unchanged; total boxes padding 5px 10px, label 11px semibold, value 15px
>   bold / 20px line height (was 18px / 24px; since 18 Dec 2026 one-line boxes, see CP-42); chart drawn at 560 × 200 scaled to the card width (was 560 × 250, about
>   208px high in a half-width card), all chart text 11px (axis numbers, axis titles "Litres" / "km" / "SAR", day and
>   week labels); legend 12px text, 10px swatches, 14px apart. (Since 18 Dec 2026 Fuel vs Odometer and Fuel
>   Consumption vs Cost: chart 588 × 188 with the axis titles written upwards beside 10px axis numbers, see CP-38.) Cards in a two-card row take the taller card's height.
> Each card keeps its own content, filters and behaviour. The Dashboard and Vehicle Details keep their colours. Data:
> the Fuel high consumption row reads `core.tracked_asset.attributes → fuelMonitoring.minMileage` and
> `gps.vehicle_details.mileage_km_l` (Mileage target); fuel readings are demo (labelled). No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `grid/popups/FuelSection.tsx` (order), `grid/popups/FuelTrends.tsx` (`OdoChart`, `odoCard`, `costCard`), `grid/popups/FuelAlertSummary.tsx` (`HUE`, `CATS`, `isHigh`), `grid/useFleetData.ts` (`minKmplOf`), `grid/fuel.tsx` (`fuelMinKmpl`), `grid/popups/kit.tsx`, `grid/popups/locales/*` (`fuel.asum.high`), `grid/popups/FuelActivity.tsx`, `grid/popups/popups-details.css` (`.pp--fuel`, `.fd-ovw > .vd-odo`)
- Commit: d0dc85e
- Migration: none

### CP-9 · 18 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Fuel Expenses vs Idling Losses
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, vehicle **Fuel Details** popup: add a new card **"Fuel
> Expenses vs Idling Losses"** for this vehicle, in the left half of the popup's last row (see CP-8), laid out exactly
> like the popup's **Fuel Consumption vs Cost** card (compact sizes):
> 1. **Heading:** 30px green icon tile (bar-chart icon), title "Fuel Expenses vs Idling Losses", subtitle by period:
>    "Refuel spend and idling cost per day, last 7 days" / "… per week, last 30 days" / "… per week, last month"
>    (Arabic title "مصروفات الوقود مقابل خسائر التباطؤ"; subtitles "إنفاق التعبئة وتكلفة التباطؤ لكل يوم، آخر 7 أيام", "… لكل
>    أسبوع، آخر 30 يومًا", "… لكل أسبوع، الشهر الماضي"). On the right only the **period dropdown** (same as the popup's Fuel
>    vs Odometer card: calendar icon, period name, green chevron): **"Last 7 days"** (default), "Last 30 days", "Last
>    month" (the whole previous calendar month); Arabic "آخر 7 أيام", "آخر 30 يومًا", "الشهر الماضي".
> 2. **Two total boxes** side by side: "Total fuel expenses" (e.g. "SAR 216.00") and "Total idling losses" for the
>    period, in the popup's one figure-box look since 18 Dec 2026 (CP-42: one line, mint fill, label 10.5px grey, value
>    bold 14px dark; were two lines, 15px values in #0B6E58 / #0B9467 on #E6F5EF / #E9F7F0). Arabic "إجمالي مصروفات الوقود", "إجمالي خسائر التباطؤ".
> 3. **Double bar chart** (560 × 200 drawing size scaled to the card, about 208px high; all chart text 11px): Last 7
>    days one group **per day** (the 7 completed days ending yesterday); Last 30 days / Last month one group **per
>    calendar week** (Sunday–Saturday, the first and last week cut to the period). Each group: two bars side by side,
>    **Fuel expenses** left (gradient #1FA97A → #005965) and **Idling losses** right (gradient #9BE3C3 → #3FBF8C),
>    each up to 22px wide, 3px apart, 4px rounded top corners. One money axis: the company's currency ("SAR"; "₹" for
>    an Indian company) as a bold axis title above the left numbers, 5 grid lines (bottom solid, the others dashed 3 3,
>    #E3E7EC), numbers #0B6E58 on round steps, the top a round step above the larger value. Labels under the groups,
>    grey: "8 Dec" per day; per week two lines "15 Nov –" / "21 Nov". The chart stays left-to-right in Arabic.
> 4. **Hover:** the dark chart tooltip with the full date or week ("8 Dec 2026", "15 Nov 2026 – 21 Nov 2026") and three
>    rows, each with a small share bar and the amount: Fuel Expenses (#005965), Idling Losses (#03AD86), Total
>    (#009863). It sits **centred just above the hovered group with its arrow pointing at it** (below when there is no
>    room above), like the Fuel Consumption vs Cost tooltip. Give each group a stable identity between renders (a key
>    per calendar day / week, never one that includes the current time), so the tooltip measures the element on
>    screen (bug seen: the tooltip appeared in the window's top-left corner).
> 5. **Legend** centred under the chart: 10px rounded squares, 12px text, 14px apart: "Fuel expenses" (#005965) and
>    "Idling losses" (#3FBF8C). Arabic "مصروفات الوقود", "خسائر التباطؤ".
> - **Figures:** Fuel expenses = money spent on refuels (litres filled × the vehicle's fuel price per litre: its own
>   price, else its region's); Idling losses = fuel burnt with the engine on and the vehicle not moving (idle litres ×
>   the same price). Same daily figures as the popup's Fuel Cost by Day card (Last month needs up to ~60 days).
> - Not shown for a vehicle without a fuel sensor. Demo data, labelled as the rest of the popup.
> Nothing else changes. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `grid/popups/FuelExpenses.tsx` (`per`, `periodDays`, column key), `grid/popups/FuelCostDay.tsx` (`useVehicleFuelDays`), `grid/popups/FuelSection.tsx`, `grid/popups/locales/en.ts` / `ar.ts` (`fuel.exp*`, `fuel.curName`)
- Commit: d0dc85e, 04ed32b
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
>      Disconnected, Fuel High Consumption) and the vehicle **has no fuel sensor** → skipped, reason "not available for
>      this vehicle". A vehicle has a fuel sensor when the company has Fuel Monitoring, its Tracking type is not
>      Dashcam, and its Tracking settings have an analog "Fuel Level Sensor (analog)", a Bluetooth "Fuel Level Sensor"
>      or an RS485 "Fuel Level Sensor (LLS)".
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
- Files: `manage/modules/source.ts` (`saveVehicle`), `manage/alerts/AlertConfigModule.tsx` (removed `defaultFuelAlertRows`), `manage/alerts/vehicleDefaults.ts`
- Commit: d0dc85e
- Migration: none

### CP-11 · 15 Dec 2026 · GPS Vehicle Tracking · Reports › Fuel Reports › Fuel Pricing Change Report (new)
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
- Files: `shared/fuelPriceLog.ts`, `reports/priceLog.ts`, `reports/definitions.tsx` (`fuel_price_change_report`), `reports/Screen.tsx`, `reports/locales/en.ts` / `ar.ts`, `fuelpricing/Screen.tsx`, `shared/FuelPriceDialog.tsx`
- Commit: d0dc85e
- Migration: none (the prototype keeps prices and their change log in the browser: `<price key>-log`)

### CP-12 · 18 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › Vehicle Performance Based on Fuel (was Vehicle Fuel Performance)
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Dashboard, **Fuel** tab, the card **"Vehicle Fuel Performance"** (beside
> Fuel Cost by Day, same row height):
> 1. **Title** "Vehicle Performance Based on Fuel" (Arabic "أداء المركبات حسب الوقود"), on the card and in its
>    full-screen pop-up. Subtitle **"Usage trends to identify low- and high-performing vehicles"** (Arabic "اتجاهات
>    الاستهلاك لتحديد المركبات منخفضة وعالية الأداء"; was "Mileage against target · line = 100% of target").
> 2. **Order dropdown** (list icon, beside the period dropdown): only **"Low to high"** (default: least efficient first;
>    was "Worst") and **"High to low"** (most efficient first; was "Best") (Arabic "من الأقل إلى الأعلى" / "من الأعلى
>    إلى الأقل"). Remove "Highest use" ("الأعلى استهلاكًا") and its view (litres consumed per
>    vehicle, blue bars, subtitle "Litres consumed · top 5"); a choice saved earlier as "Highest use" opens as "Low to high".
>    The card's full table view, if the main app has one, likewise has no "Highest consumption". The period dropdown
>    (Yesterday default) is unchanged.
> 3. **Row text:** the plate in bold, then in grey **"Assigned 12 KMPL · Actual 12.8 KMPL"** (Arabic "المستهدف 12 كم/لتر ·
>    الفعلي 12.8 كم/لتر"): Assigned = the vehicle's Mileage target (Manage › Vehicle › Fuel › Mileage km/L), Actual =
>    its km/L in the card's period. It replaces "12.8 of 12 km/L". The % on the right, the bar, its colours (green ≥
>    100 %, amber ≥ 90 %, red below) and the 100 % target line are unchanged. **After the %** an arrow as in the Fuel
>    Cost by Day card's changes: **▲ green** (#0B7A55) above 100 % (better than the target), **▼ red** (#C21416) below
>    100 %, no arrow at exactly 100 %.
>    **No hover text** on the rows (no "Open fuel details for …") or on the 100 % target line; a click on a row still
>    opens the vehicle's fuel details.
> 4. **All vehicles, 5 at a time:** the card lists every vehicle with a fuel sensor that used fuel in the period (not
>    only the top 5). The list fills the card body and shows exactly **5 rows** (each a fifth of the height, spread
>    evenly, no empty space below); when the user scrolls to the end, the **next 5 vehicles are fetched** and added
>    (page size 5: the paged API call, page 1 on open, page n+1 on reaching the end). While more remain, a small grey
>    line "Scroll for more vehicles" (Arabic "مرّر لعرض المزيد من المركبات") sits under the last row. Changing the period
>    or the order starts again at the first 5, scrolled to the top. The bar scale is set by the whole list, so bars
>    keep their length when more rows load.
> Nothing else on the tab changes. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `dash/fuel/view.tsx` (`vPerf`, `perfV`, `efficient`), `dash/fuel/parts.tsx` (`HBarsPaged`), `dash/fuel.css` (`.vbp`, `.vbps`, `.vbpm`), `dash/fuel/FuelTab.tsx` (`perf: 'worst'`), `dash/fuel/locales/en.ts` / `ar.ts` (`perf.title`, `perf.assignedActual`, `perf.scrollMore`)
- Commit: d0dc85e and later (not committed yet)
- Migration: none

### CP-13 · 15 Dec 2026 · GPS Vehicle Tracking · Track History › Fuel Monitoring widget (no leakage)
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
- Files: `tracking/fuel.tsx` (`routeEvents`, `fuelPins`, `PlaybackFuelPanel`), `tracking/locales/en.ts` / `ar.ts` (`fuel.noEvents`)
- Commit: d0dc85e
- Migration: none

### CP-14 · 15 Dec 2026 · GPS Vehicle Tracking · Reports › Fuel Reports › five new reports
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Reports, add five reports to the **"Fuel Reports"** group (shown only to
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
> 5. **Fuel Event Log Report** ("Every fuel event in one list: refuels, thefts, drains and low fuel"): Plate no · Date
>    & time · Event pill ("Refuel" green, "Theft" red, "Drain" amber, "Low fuel" red) · Litres (refuel / theft only) ·
>    Level before (L) · Level after (L) · Level before (%) · Level after (%) · Duration (drain) · Location · Operator.
>    Condition "Event". Leakage is not an event in the app, so it is not listed.
>
> There is **no Fuel Sensor Health Report** (if the main app has one, remove it with its "Sensor status" condition and
> columns). Arabic names: تقرير تكلفة الوقود, تقرير كفاءة الوقود, تقرير الاستهلاك المرتفع للوقود, تقرير حدود مستوى الوقود,
> تقرير سجل أحداث الوقود. Data: the main app's fuel readings / events and gps.vehicle_details (cost_per_l, mileage_km_l,
> tank_capacity_l). Keep every other report, the Executive Summary's "No sensor" text, the fuel sensor rows in Grid
> View's Fuel Details popup and the Fuel Sensor Disconnected alert as they are.

**Prototype reference** (for checking only, not to copy)
- Files: `reports/fuelDemo.ts` (rows), `reports/definitions.tsx` (`fuel_cost_report` … `fuel_events_report`), `reports/demo.ts` (`ownRate`), `reports/Screen.tsx`, `reports/locales/en.ts` / `ar.ts`
- Commit: d0dc85e
- Migration: none (demo figures in the prototype, labelled "Demo data")

### CP-15 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › vehicle popup › Live Tracking and Track History tabs (fuel)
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
>   ("Refuelled +5 L at 12:19", "1 fuel event ahead", "No refuel or theft"). No leakage anywhere (as CP-13).
>   Closed: a green gradient **"Fuel · 9 L · 79%"** button left of the Alerts button, top-aligned with it; it reopens
>   the panel.
> Data: read only (the vehicle's fuel: `gps.vehicle_details` tank / fuel type, `core.tracked_asset` attributes
> `fuelMonitoring` sensor; readings demo). Keep everything else in both tabs (map chips, playback, History Filter,
> side panels, Live chip) and every other popup tab as it is. English and Arabic texts as on the Tracking page.

**Prototype reference** (for checking only, not to copy)
- Files: `grid/popups/Live.tsx`, `grid/popups/VehPanel.tsx`, `grid/popups/popups.css` (end), `grid/popups/locales/en.ts` / `ar.ts` (`panel.fuelLabel`), `tracking/fuel.tsx` (`fuelPinPoints`, `fuelPinSvg`, `fuelBadgeHtml`)
- Commit: d0dc85e
- Migration: none

### CP-16 · 15 Dec 2026 · GPS Vehicle Tracking · Grid View › vehicle popup › Vehicle Report › Fuel Reports
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, **Grid View**, the vehicle popup's **Vehicle Report** tab › Report
> Filters › **Report type** (searchable list): remove the single "Fuel report" (it only showed the activity table)
> and, for companies with the Fuel Monitoring add-on, list instead the Reports page's per-vehicle **Fuel Reports**
> after "Utilization report", in this order and sentence case: "Fuel summary report", "Fuel consumption report",
> "Refuel report", "Idle fuel report", "Fuel theft report", "Fuel drain report", "Fuel cost report",
> "Fuel efficiency report", "High fuel consumption report", "Fuel level threshold report", "Fuel event log report"
> (11 reports; no Fuel sensor health report, not the company-wide Fuel Pricing Change Report). Typing "fuel" in the
> search shows all eleven. Without Fuel Monitoring none of them is listed.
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
- Files: `grid/popups/Report.tsx` (`FUEL_DEFS`, `buildFuel`), `grid/popups/popups-report.css` (end), `grid/popups/locales/en.ts` / `ar.ts` (`report.fkpi`, `fuelDemo`, `fuelCompletedOnly`, `fuelNoSensor`, `vehicleNo`), `grid/model.ts`, `grid/demo.ts`, `grid/popups/kit.tsx` (`reportType`)
- Commit: d0dc85e
- Migration: none

### CP-17 · 15 Dec 2026 · GPS Vehicle Tracking · More fuel theft demo data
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
- Files: `shared/fuel.ts` (`ROLES`, `today()` theft, `history90` theft), `reports/fuelDemo.ts` (`fuelDay` theft frequency)
- Commit: d0dc85e
- Migration: none

### CP-18 · 18 Dec 2026 · GPS Vehicle Tracking · Fuel High Consumption alert (Alert Configuration, Alerts, Dashboard, Alert Report)
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, add the fuel alert **"Fuel High Consumption"** (it was removed on 9 Dec
> 2026; this brings it back). Rule: the vehicle's mileage for a day (km/L = distance ÷ fuel used) is below the
> vehicle's **Minimum mileage (km/L)**; when the vehicle has no Minimum mileage, below 82 % of its **Mileage target
> (km/L)** (target × 0.82). The extra fuel is "fuel used − distance ÷ Mileage target" litres; only a positive amount
> raises it.
> - **Manage › Vehicle › Tracking › Analog I/O › Fuel monitoring › Fuel data configuration:** keep the existing group
>   **"Fuel High Consumption"** with its one field **"Minimum mileage (km/L)"** (Arabic "الحد الأدنى لمعدل الاستهلاك
>   (كم/لتر)"; replaces the former "Consumption limit (%)" field). Empty = the default: the field shows "<82 % of the
>   vehicle's Mileage (km/L), one decimal> (suggested)" greyed as its placeholder (no placeholder when the Fuel
>   section's Mileage is empty); a number, minimum 0.1 ("Minimum 0.1."). Saved with the vehicle in its fuel
>   monitoring settings (`minMileage`). An old saved `consumptionLimit` is no longer read.
> - **Manage › Alert Configuration › Add / Edit Alert:** a new alert in the **Fuel monitoring** category, after "Fuel
>   min threshold" and before "Fuel sensor disconnected": name "Fuel High Consumption", pump icon with an up-right
>   arrow, dark amber tile (#B45309 → #F5A70A), default severity **Medium**, description "Triggered when the
>   vehicle's mileage (km/L) falls below the minimum mileage set on the vehicle.".
>   Like Fuel Filling / Fuel Theft / Fuel Drain it has **no detection fields** of its own, only the note "Detection
>   settings for this alert are set on each vehicle: Manage › Vehicle › Tracking › Fuel monitoring.", and **no
>   Interval and no Seconds to ignore** (saved with an empty interval); it keeps Effective till, Notification period,
>   Notification mode and Escalation (event conditions only). Arabic name "استهلاك الوقود المرتفع". It also appears
>   in the Partner Portal's Setup › Default alerts list (same alert catalogue).
> - **Alerts page:** fuel alert rows of type "Fuel High Consumption" (amber, same icon) for vehicles with a fuel
>   sensor that have this alert **configured and On** in Alert Configuration (the page's existing rule): today's
>   row "Active", rows of the 6 days before "Cleared". Description "<km/L> km/L against the <target> km/L target ·
>   +<litres> L over"; the alert type's info text "Triggers an alert when the vehicle’s mileage (km/L) falls below
>   the Minimum mileage set on the vehicle."; Litres column "+<litres> L" in amber; Fuel value = litres × the vehicle's fuel price; severity
>   Medium over 5 L, else Low (unless the vehicle's rule sets one). "Fuel at this alert" card: first box "Over
>   target" with the litres in amber. Search finds it by its name.
> - **Dashboard › Fuel tab:** "Total Fuel Alerts · Today" lists today's Fuel High Consumption alerts (amber trend
>   icon tile; line "<plate> · <km/L> km/L vs <target> km/L target · +<litres> L"; since 18 Dec 2026 the card is
>   "Today Fuel Alerts" and the line reads "<plate> - Consumed <km/L> KMPL Vs <target> KMPL", see CP-37), and "Fuel Alert Summary" gets
>   a "Fuel High Consumption" row (amber) between Fuel Min Threshold and Fuel Sensor Disconnected, counted in the
>   totals.
> - **Reports › Alert Report:** the Alert type filter offers "Fuel high consumption".
> Data: `core.tracked_asset.attributes → fuelMonitoring.minMileage` (read), `gps.vehicle_details.mileage_km_l`
> (Mileage target), `gps.alert_configs` / `gps.rule_settings` rows with alert type "Fuel High Consumption" (written by
> Alert Configuration like every alert). Fuel readings are demo (labelled "Demo data"). Keep every other alert, the
> loss pie's "High consumption" figure and all other pages unchanged.

**Prototype reference** (for checking only, not to copy)
- Files: `manage/alerts/fuelAlerts.ts` (`FUEL_HIGH`, `VEHICLE_DETECTED`), `manage/alerts/AlertConfigModule.tsx` (`ruleOf`), `manage/alerts/locales/cat.ts`, `alerts/fuel.ts` (`hcAdd`, `fuelSeverity`), `alerts/demo.ts`, `alerts/FuelCard.tsx`, `alerts/icons.ts`, `alerts/locales/*`, `dash/fuel/model.ts` (`T.high`, `eventsOf`, `minKmplOf`), `dash/fuel/data.ts` (`minKmpl`), `manage/modules/vehicleSections.tsx` (`FUEL_DETECTION` `minMileage`, `suggestedDetection`), `dash/fuel/view.tsx` (`FA_GRAD`, `faTxt`), `reports/definitions.tsx` (`ALERT_TYPES`)
- Commit: 04ed32b (Minimum mileage: not committed yet)
- Migration: none

### CP-19 · 16 Dec 2026 · GPS Vehicle Tracking · Sidebar › page description shown over the brand header (main app only)
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, the left sidebar (EIT logo tile, "EIT Smart Track", "IoTIFY" under it):
> bug from the bug sheet (UI Bug, User Activity Report): on the **Reports** page (seen with the "User activity
> report" selected), the page's description text **"Fleet reports."** pops up as a small white box over the
> sidebar's brand header, on top of the "EIT Smart Track / IoTIFY" text, while the user is on the sidebar. Fix it so
> that:
> - Nothing from the page content (page title row, its "i" page-info button and its description note, report
>   toolbar, tooltips) ever shows on top of the sidebar or its brand header. The sidebar is layered above the page
>   content; the page description appears only beside the page title in the content area, and only when the user
>   hovers or clicks that page's own "i" info button.
> - Hovering or clicking anywhere in the sidebar (brand header, menu items) never shows a page description. If a
>   menu item has a hover tooltip, it shows the menu item's name next to that item, not the page description and
>   not over the brand header.
> - When the sidebar opens (expanded, or as an overlay on small screens), any open page description note closes.
> - Check every menu page (Dashboard, Grid View, List View, Map View, Tracking, Centralized Tracking, Alerts, Manage,
>   Reports, Groups), not only Reports: each page's description ("Fleet overview, status summary and today's
>   activity.", "Fleet reports.", "Vehicle and user groups." and so on) must behave the same way, in English and
>   Arabic (right-to-left, sidebar on the right).
> Cause to check for: the description's tooltip or note is positioned against the wrong parent (top-left of the
> layout) or has a higher z-index than the sidebar, or a `title` attribute with the description is set on an
> element that sits under the sidebar. Data: none. Keep the sidebar, page header, report selector and every page's
> look and behaviour otherwise unchanged.

**Prototype reference** (for checking only, not to copy)
- Not reproducible in the prototype (it shows the description only in the note under the page title's "i" button,
  layered below the sidebar). For comparison: `packages/ui/src/components/layout.tsx` (`PageHeader`),
  `packages/ui/src/styles/components.css` (`.ui-ph__desc`, `.ui-rail`), menu descriptions in
  `products/tracking/fleet-transport/gps-vehicle-tracking/locales/index.ts` (`screens`)
- Commit: none (no prototype change)
- Migration: none

### CP-20 · 18 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › Overall Fuel Consumption in Idle Status (was Idle Fuel)
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Dashboard, **Fuel** tab, the card **"Idle Fuel"** (subtitle "Engine on,
> vehicle not moving", violet icon tile, its own period dropdown, default Yesterday, two small figure boxes and a bar
> chart). Change it so that:
> - The card title reads **"Overall Fuel Consumption in Idle Status"** (Arabic: "إجمالي استهلاك الوقود في حالة الخمول"). The same title is used in the card's View all / full-screen pop-up.
> - The subtitle reads **"Fuel used while idling (engine on, vehicle not moving)"** (Arabic "الوقود المستهلك أثناء
>   الخمول (المحرك يعمل والمركبة متوقفة)"), the same subtitle as the "Top 10 Fuel Consumption in Idle Status" card
>   (CP-21). The full-screen pop-up keeps its own longer subtitle.
> - Three small figure boxes side by side (equal widths), each with the value in bold and a plain name after it
>   (names wrap to a second line instead of being cut). They replace the former boxes "9% of fuel used · SAR 16" and
>   "3 vehicles · Idling too much" (the over-12% count, the share and the cost stay only in the card's View all pop-up):
>   1. **21.6 L** · **"Fuel consumed while idling"**: the idle litres of all vehicles in the period. No share (%) and
>      no cost (SAR) on the card (the View all pop-up keeps "Cost of idle fuel" and "Share of fuel used"). Arabic
>      "الوقود المستهلك أثناء الخمول".
>   2. **9** (bold dark) · **"Vehicles that idled"**: every vehicle on the tab with idle fuel above 0 in the card's
>      period. Arabic "مركبات في وضع الخمول".
>   3. **18.2 h** · **"Time spent idling"**: the total idle time of those vehicles in the period (engine on, not
>      moving), from the idle records' durations. Only if no idle durations are available: estimate each vehicle's
>      idle hours as its idle litres divided by an idle burn rate by tank size (300 L and more 2.5 L/h, 120 L and
>      more 1.6 L/h, smaller 0.8 L/h) and mark it as an estimate. One decimal, unit "h". Arabic "مدة الخمول".
>   All three follow the card's period dropdown.
> - The legend row under the chart ("Yesterday ■ Fuel 21.6 L") is **removed**.
> - The bar chart gets axis titles in small grey text (10px, semibold, the tick labels' grey): a **Y-axis title**
>   written vertically (reading bottom to top) on the left of the tick numbers, **"Fuel (L)"** (Arabic "الوقود
>   (L)"; no "Idle" in it), centred on the chart height; and an **X-axis title** centred under the time labels: **"Time
>   (hours)"** for one day (Today / Yesterday / one date), **"Date"** for days (Last 7 days and longer). Arabic
>   "الوقت (ساعات)" / "التاريخ". The chart keeps its left-to-right time axis in Arabic and is a little taller so the
>   card keeps its height.
> - **Bar colour: a vertical gradient in the card icon's colours**: violet #7C4DFF at the top of each bar fading to #B96CE0
>   at the bottom (the same colour pair as the card's icon tile), on every bar of this card's chart. Only the five
>   "Overall …" charts of the Fuel tab use this top-to-bottom gradient; every other chart keeps its own bar colours.
> - Bars, tooltips and the period dropdown are unchanged. Data: unchanged (demo where the fuel data is demo,
>   labelled "Demo data" on the tab).
> - **Axis values** on the chart (the Y-axis numbers and the X-axis time / date labels): **12px, Medium (500)**,
>   grey #6B7685 (were 10px); the highlighted day label (Yesterday) stays bold. Axis titles and everything else unchanged.

**Prototype reference** (for checking only, not to copy)
- Files: `dash/fuel/view.tsx` (`vIdle`), `dash/fuel/parts.tsx` (`BarChart` `xLabel` / `yLabel` / `deg` / `axisFont`), `dash/fuel/locales/en.ts` / `ar.ts` (`idle.title`, `idle.cardSub`, `usedLabel`, `vehTotal`, `hoursLabel`, `axisY`, `axisHours`, `axisDays`), `dash/fuel/model.ts` (`idleLph`), `dash/fuel.css` (`.figs-plain`)
- Commit: not committed yet
- Migration: none

### CP-21 · 16 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › Top 10 Fuel Consumption in Idle Status (was Top 10 Idle Fuel Vehicles)
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Dashboard, **Fuel** tab, the carousel card **"Top 10 Idle Fuel Vehicles"**
> (subtitle "Most fuel used while idling", violet, its own period dropdown, default Yesterday, 5 vehicle cards per page
> with ‹ › arrows, the first card highlighted with rank 1). Change it so that:
> - The card title reads **"Top 10 Fuel Consumption in Idle Status"** (Arabic: "أعلى 10 في استهلاك الوقود في حالة الخمول").
> - The subtitle reads **"Fuel used while idling (engine on, vehicle not moving)"** (Arabic "الوقود المستهلك أثناء
>   الخمول (المحرك يعمل والمركبة متوقفة)"), the same subtitle as the "Overall Fuel Consumption in Idle Status" card
>   (CP-20).
> - Each vehicle card is laid out like the "Top 10 Fuel Refilled Vehicles" cards: the small label beside the violet icon
>   (no longer "Idle fuel") shows the **fuel cost** of the idle fuel, e.g. **"SAR 6"** (idle litres × the vehicle's
>   fuel price), in the same font as the Fuel Filled card's cost label, on one line and centred (CP-4). The big figure
>   under it stays the idle litres (e.g. **5.1 L**); the picture, dashed line and plate stay.
> - The footer box (where "Idle cost" was) reads **"Idle hours"** (Arabic "ساعات الخمول") with the vehicle's **idle
>   hours** in the period as its value, e.g. **"3.4 h"** (one decimal; Arabic "3.4 س").
> - Idle hours: use the vehicle's real idle time (engine on, speed 0) for the period where the backend has it. Where
>   only idle litres are known (demo data), hours = idle litres ÷ idle burn rate, the burn rate being about 1 L/h per
>   100 L of tank capacity, limited to 0.8–2.5 L/h.
> - Ranking (most idle litres first, top 10), colours, the period dropdown and paging are unchanged.

**Prototype reference** (for checking only, not to copy)
- Files: `dash/fuel/view.tsx` (`idTop`, `idleHrs`), `dash/fuel/locales/en.ts` / `ar.ts` (`top10.idleT`, `top10.idleS`, `top10.idleHours`), `dash/fuel.css` (`.vs-ftop--idle`)
- Commit: not committed yet
- Migration: none

### CP-22 · 17 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › Top 10 Fuel Drain Vehicles
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Dashboard, **Fuel** tab, the carousel card **"Top 10 Fuel Drain Vehicles"**
> (subtitle "Longest time below low level", orange, its own period dropdown, default Yesterday, 5 vehicle cards per page
> with ‹ › arrows, the first card highlighted with rank 1). Change it:
> - **Title:** stays "Top 10 Fuel Drain Vehicles" (Arabic "أعلى 10 مركبات في استنزاف الوقود").
> - **Subtitle:** "Top 10 Vehicles Operating at Low Fuel Levels for the Longest Duration" (Arabic "أعلى 10 مركبات تعمل
>   بمستوى وقود منخفض لأطول مدة"), on one line.
> - **Label above the big figure** (beside the orange icon, centred, CP-4): the vehicle's **minimum fuel level** from
>   its Fuel Drain setting (Manage › Vehicle › Fuel monitoring › Fuel data configuration › Fuel Drain › "Minimum fuel
>   level (L)", CP-24), written **"Assigned Drain level 1 L"** (Arabic "مستوى الاستنزاف المحدد 1 لتر"); a vehicle with
>   no value saved shows the default, 1 L. It replaces "Time flat". The label is **always two lines** with a fixed
>   break: "Assigned Drain" / "level 1 L" (Arabic "مستوى الاستنزاف" / "المحدد 1 لتر"), text aligned to the icon side,
>   12px line height, so the icon stays inside the card.
> - **Big figure:** the **number of fuel drain events** the vehicle had in the period, with a small unit after it:
>   **"3 events"**, **"1 event"** (Arabic "أحداث" / "حدث"), instead of the hours. Counted from the recorded drain
>   events; no estimate.
> - **No caption** under the big figure (no "Lowest level N%").
> - **Footer:** **"Drained hours"** (Arabic "ساعات الاستنزاف") with the vehicle's drain hours in the period (time with the
>   fuel level flat below the low-fuel level), e.g. **"4.2 h"**. It replaces "Drain events" (no cost on this card).
> - Unchanged: ranking (most drain hours first, then most drain events, top 10), colours, the vehicle picture and
>   plate, paging, the period dropdown, the other Top 10 cards. Data: demo fuel data, labelled "Demo data" on the tab;
>   the minimum level is the vehicle's saved setting.

**Prototype reference** (for checking only, not to copy)
- Files: `dash/fuel/view.tsx` (`drTop`), `dash/fuel/data.ts` and `model.ts` (`drainMin`, `DRAIN_MIN_L`), `dash/fuel/locales/en.ts` / `ar.ts` (`top10.drainT`, `drainS`, `minLevel`, `drainHours`, `evOne`, `evMany`), `dash/fuel.css` (`.vs-ftop--drain .td-pcard__hl small`, end)
- Commit: not committed yet
- Migration: none

### CP-23 · 18 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › Overall Fuel Drain Vehicles (was Fuel Drain)
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Dashboard, **Fuel** tab, the card **"Fuel Drain"** (subtitle "Stuck below
> low level · no fuel lost", orange icon tile, its own period dropdown, default Yesterday, three small figure boxes and
> a bar chart of the hours the fuel level stayed flat below the low fuel threshold). Change it like the "Overall Fuel
> Consumption in Idle Status" card (CP-20):
> - **Title** "Overall Fuel Drain Vehicles" (Arabic "إجمالي المركبات ذات استنزاف الوقود"), also in the card's View all /
>   full-screen pop-up. **Subtitle** "Vehicles Operating at Low Fuel Levels for the Longest Duration" (Arabic
>   "المركبات التي تعمل بمستوى وقود منخفض لأطول مدة"), on one line. The "Top 10 Fuel Drain Vehicles" card keeps its
>   own title.
> - **Two figure boxes** (side by side, equal widths, value in bold then a plain name; names wrap instead of being
>   cut):
>   1. the total hours the level stayed flat below the low threshold in the period, e.g. **10 h** (orange when more
>      than 0) · **"Fuel drain hours"** (Arabic "ساعات استنزاف الوقود"). It replaces the former "Drain events" and
>      "Total time flat" boxes.
>   2. the number of vehicles that had a drain in the period · **"Vehicles with fuel drain"** (was "Vehicles
>      affected"; Arabic "المركبات ذات استنزاف الوقود").
> - **No legend** under the chart ("Yesterday · hours flat ■ Fuel 10 h" removed).
> - **The bars count vehicles, not hours:** each bar is the number of vehicles whose fuel was in drain (level flat
>   below the low threshold) during that step: for one day the 2-hour step (a drain from 14:00 lasting 10 h counts in
>   every step from 14:00 to 22:00, never past midnight); for several days each day (a vehicle with any drain that
>   day). A vehicle counts once per step. Whole-number Y ticks (0, 1, 2 …). Split by fuel type when there are several.
>   Tooltip: "Yesterday 14:00 · 1 vehicle in fuel drain" (with the per-fuel-type counts when there are several).
> - **Axis titles** in small grey text (10px, semibold, the tick labels' grey): Y written vertically on the left,
>   **"No. of vehicles"** (Arabic "عدد المركبات"); X centred under the time labels, **"Time (hours)"** for one
>   day, **"Date"** for several days (Arabic "الوقت (ساعات)" / "التاريخ"). Chart 226px high, so the card keeps its
>   height.
> - **Bar colour: a vertical gradient in the card icon's colours**: orange #FF5A14 at the top of each bar fading to #FF9447
>   at the bottom (the same colour pair as the card's icon tile), on every bar of this card's chart. Only the five
>   "Overall …" charts of the Fuel tab use this top-to-bottom gradient; every other chart keeps its own bar colours.
> - The period dropdown and the View all pop-up's contents are unchanged. Data: unchanged (demo fuel data,
>   labelled "Demo data" on the tab).
> - **Axis values** on the chart (the Y-axis numbers and the X-axis time / date labels): **12px, Medium (500)**,
>   grey #6B7685 (were 10px); the highlighted day label (Yesterday) stays bold. Axis titles and everything else unchanged.

**Prototype reference** (for checking only, not to copy)
- Files: `dash/fuel/view.tsx` (`vDrain`; `lossOf`: `drainIn`, `drN`, `by[t].dn`), `dash/fuel/parts.tsx` (`BarChart` `xLabel` / `yLabel` / `deg` / `axisFont`), `dash/fuel/locales/en.ts` / `ar.ts` (`drain.title`, `drain.cardSub`, `drain.hours`, `drain.vehicles`, `drain.axisY`, `drain.tipN`), `dash/fuel.css` (`.figs-plain`)
- Commit: not committed yet
- Migration: none

### CP-24 · 16 Dec 2026 · GPS Vehicle Tracking · Manage › Vehicle › Fuel data configuration › Fuel Drain: minimum fuel level
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Manage › Vehicle, Add / Edit Vehicle, Tracking › Analog I/O (Analog type
> "Fuel Level Sensor (analog)") › Fuel monitoring › **Fuel data configuration**, group **Fuel Drain** (water-drop icon).
> Today it has three fields in one row: "Flat duration (min)" (default 60), "Level tolerance (%)" (default 2) and
> "Apply when" (Any state / Engine OFF only). Change the Fuel Drain concept and its fields:
> - **New rule:** Fuel Drain = the tank's live fuel level reaches the configured **minimum fuel level** or less.
>   Example: minimum fuel level 1 L: when the live level comes down to 1 L (or less), the vehicle's fuel status is
>   Fuel Drain. There is **no detection window** (no waiting time) for Fuel Drain.
> - Fields, in this order, same size and look as the other groups' fields:
>   1. **"Minimum fuel level (L)"** (Arabic "الحد الأدنى لمستوى الوقود (لتر)"), number, default **1** shown greyed in
>      the empty field, check: a number of 0 or more ("Enter a number of 0 or more.").
>   2. **"Apply when"**: unchanged (Any state default / Engine OFF only).
> - "Flat duration (min)" and "Level tolerance (%)" are removed from the form. Values already saved for them stay
>   stored with the vehicle and are not shown.
> - Save: stored with the vehicle's other fuel monitoring settings (keys `drainMinLevel`, `drainApplyWhen`); an empty
>   field means the default. Save errors show on the field and on Save like the other groups' fields.
> - Manage › Alert Configuration › Fuel Drain: the description reads "Triggered when the fuel level falls to the
>   vehicle's minimum fuel level." (Arabic "يُطلق عندما ينخفض مستوى الوقود إلى الحد الأدنى لمستوى الوقود للمركبة.").
>   The rest of that alert's form is unchanged.
> - Unchanged: Fuel Filled, Fuel Theft and Fuel High Consumption groups; every other vehicle field.
> - In the main app, the backend's Fuel Drain detection uses this rule with the vehicle's minimum fuel level and
>   Apply when (the prototype's demo fuel data does not apply the settings yet).

**Prototype reference** (for checking only, not to copy)
- Files: `manage/modules/vehicleSections.tsx` (`FUEL_DETECTION`, `FUEL_DRAIN`), `manage/locales/en.ts` / `ar.ts` (`veh.fdet.drainMinLevel`), `manage/alerts/fuelAlerts.ts` (`FUEL_DRAIN` `desc`), `manage/alerts/locales/cat.ts`
- Commit: not committed yet
- Migration: none

### CP-25 · 18 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › Overall Fuel Theft Vehicles (was Fuel Theft)
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Dashboard, **Fuel** tab, the red chart card **"Fuel Theft"** (subtitle
> "Sudden tank drops · litres …", its own period dropdown, figure boxes and a bar chart). Change it:
> - Title (card and its full-screen pop-up): **"Overall Fuel Theft Vehicles"** (Arabic "إجمالي المركبات ذات سرقة
>   الوقود"), no "(in Litres)".
> - Subtitle: **"Sudden fuel drops"** (Arabic "انخفاض مفاجئ في الوقود"), "Sudden fuel drops per day" for periods over one
>   day (Arabic "… يوميًا"); no "tank" and no "· litres".
> - Figure boxes: remove the **Theft events** box; keep Value lost, rename "Fuel stolen" to **"Fuel theft"** (Arabic "سرقة
>   الوقود"; the word "stolen" is not used in this widget: boxes, bar hover, full-screen pop-up), and add a third box **"Vehicles
>   with fuel theft"** (Arabic "المركبات ذات سرقة الوقود"): the number of different vehicles with at least one theft
>   event in the card's period. Box names may wrap to a second line.
> - Remove the legend under the chart (the period name, e.g. "Yesterday", and the fuel colour key).
> - Axis titles as the "Overall Fuel Drain Vehicles" card: Y **"Fuel (L)"** written vertically (Arabic "الوقود
>   (لتر)"), X **"Time (hours)"** for a one-day period or **"Date"** for several days. Chart 226px high.
> - Bar hover: under "Fuel theft: 110 L" add a row **"Vehicles with fuel theft: 2"**: the number of different vehicles
>   with a theft in that bar's hour step or day (also in the card's full-screen pop-up chart).
> - **Bar colour: a vertical gradient in the card icon's colours**: red #F90507 at the top of each bar fading to #FF8887
>   at the bottom (the same colour pair as the card's icon tile), on every bar of this card's chart. Only the five
>   "Overall …" charts of the Fuel tab use this top-to-bottom gradient; every other chart keeps its own bar colours.
> - Unchanged: bars (litres lost to theft per 2-hour step or per day), period dropdown, View all pop-up contents. Data: demo
>   fuel data, labelled "Demo data" on the tab.
> - **Axis values** on the chart (the Y-axis numbers and the X-axis time / date labels): **12px, Medium (500)**,
>   grey #6B7685 (were 10px); the highlighted day label (Yesterday) stays bold. Axis titles and everything else unchanged.

**Prototype reference** (for checking only, not to copy)
- Files: `dash/fuel/view.tsx` (`vTheft`), `dash/fuel/parts.tsx` (`BarChart` `deg` / `axisFont`), `dash/fuel/locales/en.ts` / `ar.ts` (`theft.title`, `theft.vehicles`, `theft.axisY`)
- Commit: not committed yet
- Migration: none

### CP-26 · 18 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › Top 10 Fuel Theft Vehicles: theft place, time and tank drop
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Dashboard, **Fuel** tab, the red carousel card **"Top 10 Fuel Theft
> Vehicles"** (subtitle "Most fuel stolen", its own period dropdown, 5 vehicle cards per page: "Fuel stolen" label,
> litres, vehicle picture, plate, footer "Theft events" with the count). Change it:
> - Subtitle: **"Sudden fuel drops"** (Arabic "انخفاض مفاجئ في الوقود"), as the Overall Fuel Theft Vehicles card; was "Most
>   fuel stolen".
> - Period dropdown: **no Today** (Yesterday · Last 7 days · Last 30 days · Last month, default Yesterday).
> - When the period is **Yesterday**:
>   - each vehicle card's footer shows **where and when the fuel was stolen** instead of "Theft events": first line a
>     map-pin icon and the theft **location** (one line, cut with "…" when long; "Location not reported" / "الموقع غير
>     متوفر" when it has none), second line its **time only, with hours, minutes and seconds** ("10:30:00 AM", 11px
>     bold in the card colour). With several thefts, the footer shows the latest one, and hovering the footer lists
>     every theft (time · litres · tank level drop "62 → 41 L" · location).
> - For Last 7 days, Last 30 days and Last month the footer stays **"Theft events"** with the count (no location).
> - In **every** period the label above the litres (beside the pump icon, one line, centred, CP-4) shows the **value of
>   the stolen fuel in SAR** ("SAR 63": the vehicle's stolen litres × its fuel price), like the Top 10 Fuel Consumption
>   in Idle Status card, **in the same label size as that card** (no larger font). No tank level drop and no "Fuel
>   stolen" text on the card, and no "SAR … lost" line under the litres.
> - Unchanged: ranking (most litres stolen first), the litres, picture, plate, paging, the other Top 10 cards. Data:
>   demo fuel data, labelled "Demo data" on the tab.

**Prototype reference** (for checking only, not to copy)
- Files: `dash/fuel/view.tsx` (`thTop`, `thDrop`, `thWhen`), `dash/widgets.tsx` (`CarouselItem.footer` `title` / `className`), `dash/fuel.css` (`.is-place`), `dash/fuel/locales/en.ts` / `ar.ts` (`top10.noLoc`)
- Commit: not committed yet
- Migration: none

### CP-27 · 18 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › Fuel vs Odometer: fuel consumed (not filled), vehicle count box, compact one-line boxes, axis titles, centred legend
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Dashboard, **Fuel** tab, the card **Fuel vs Odometer** (title unchanged):
> 0. **Fuel consumed instead of fuel filled:** the card compares the fleet's **fuel consumed** with the odometer
>    distance (it used fuel filled). Subtitle "Fuel consumed and odometer distance · <period>", the period as dates only, without the day count
>    ("· 11 Dec 2026 – 17 Dec 2026", no "(7 days)"; one-day periods "· Yesterday, 17 Dec 2026") (Arabic "الوقود المستهلك
>    والمسافة حسب عداد المسافات"). The left bars are the litres consumed per step (per day; for a one-day period per
>    2-hour step, the day's litres split over the hours as the Overall Fuel Consumption card does), in the card's
>    **green** as before (gradient of #0B9467; left axis numbers #0B7A55; not blue); the hover box's first row reads **"Consumed"**
>    (Arabic "المستهلك") with litres and their cost (litres × each vehicle's fuel price); the legend reads **"Fuel
>    consumed (L) · left axis"** with a green key; the screen-reader text says fuel consumed, green bars.
> 1. **Figure boxes:** the row above the chart has three boxes sharing the row equally: **Fuel consumed**
>    (was "Total fuel filled"; litres consumed in the period), **Odometer distance** (km) and **"Vehicles"** (Arabic "المركبات") showing **"N / M"**: N = the vehicles
>    with a fuel sensor that consumed fuel or had odometer distance in the card's own period (its period dropdown,
>    starting on Last 7 days), M = all vehicles with a fuel sensor (after the tab's filters); its tooltip: "Vehicles
>    with fuel consumed or odometer distance in the period, of all vehicles with a fuel sensor". All three boxes have
>    the **Fuel Consumption & Refuelling boxes' look**: mint fill #EEF8F3 with a 1px #D3EDE0 outline, radius 10px
>    (no green / teal tints, no grey box). Each box is **one line**: the
>    label on the left, the value ("12,008 km", "9 / 9") on the right of the same row, vertically centred; when a box
>    is narrow, the label is cut with "…", the value always shows whole. The boxes are **as low as the Fuel
>    Consumption & Refuelling card's boxes**: padding 9px 10px, labels 10.5px, values bold **14px**, units 10.5px.
> 2. **Axis titles** on the chart (about 11px on screen, semibold, grey #6B7685): left Y axis **"Fuel (L)"** written
>    upwards left of its numbers (Arabic "الوقود (لتر)"), right Y axis
>    **"Odometer distance (km)"** written upwards right of its numbers (Arabic "مسافة العداد (كم)"), X axis
>    **"Time (hours)"** centred under the labels only when the period is shown in hours; **no X title** for dates (no
>    "Date"). The chart is given room for them; the plot keeps its size. The **Y-axis numbers** on both sides are
>    smaller, about 10px on screen (the date labels under the bars keep their size).
> 3. **Legend** under the chart ("Fuel filled (L) · left axis", "Odometer distance (km) · right axis") is **centred**,
>    text 12px (see CP-32).
> Unchanged: the odometer bars, the two scales, the period dropdown and the tooltip.

**Prototype reference** (for checking only, not to copy)
- Files: `dash/fuel/view.tsx` (`vOdo`, `oVeh`, `OdoChart` `xLabel`, `.odat` texts), `dash/fuel.css` (`.odtt`, `.odat`, `.odty`), `dash/fuel/locales/en.ts` / `ar.ts` (`odo.vehicles`, `odo.vehiclesTip`, `odo.axisL`, `odo.axisR`)
- Commit: not committed yet
- Migration: none

### CP-28 · 18 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › Day-wise Overall Fuel Status (was Fuel Cost by Day)
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Dashboard, **Fuel** tab, the **"Fuel Cost by Day"** card (day tabs, then
> six tiles for the selected day):
> 1. **Title and subtitle:** title **"Day-wise Overall Fuel Status"** (Arabic "الحالة الإجمالية للوقود حسب اليوم"),
>    subtitle **"Day-wise overview of fuel status across all vehicles"** (Arabic "نظرة يومية على حالة الوقود في جميع
>    المركبات"); with a fuel type picked, " · <type> vehicles" still follows the subtitle.
> 2. **Five day tabs** at a time: on open Today, Yesterday and the three days before, Yesterday picked. The ‹ › arrows
>    still step one day over the last 30 days; the tabs share the row equally.
> 3. **Each tab has two rows:**
>    - **only the date**: "18 Dec" (no day word such as Today / Yesterday, no price), bold;
>    - **only the day's fuel price per litre**: "SAR 3.22 / L" (bold green, white on the picked tab; "—" when the day
>      has no price). The day's total cost and litres are not shown on the tab.
>    The price is the real price of the fleet that day: the litres consumed by vehicles that have a fuel price, at each
>    vehicle's own price (its own Cost/Litre, else its region's price from Fuel Pricing), divided by those litres; on a
>    day with nothing consumed, the plain average of the vehicles' prices.
> 4. **Tile order:** Fuel filled, Fuel consumed, Idle consumption, High fuel consumption, Fuel drain, Fuel theft.
> 5. **"Idle fuel" tile renamed "Idle consumption"** (Arabic "استهلاك الخمول"); its figures are unchanged. The same
>    text names the tile in Grid View's copy (CP-7); other cards keep "Idle fuel".
> 6. **Vehicle count line** in the tile's colour right under the big value, on four tiles:
>    - Fuel filled: **"2 vehicles filled"** / "1 vehicle filled" (different vehicles with a refuel that day).
>    - Fuel theft: **"4 vehicles"** / "1 vehicle" (different vehicles with a theft that day; Arabic "4 مركبات" / "1
>      مركبة").
>    - Fuel drain: **"1 vehicle in drain"** / "N vehicles in drain". On this tile the big value is the **hours the level
>      stayed flat** ("10 h flat"). It has **no pill** (no "No fuel lost" text); the pill's place
>      stays empty so its value lines up with the other tiles. The change still compares hours.
>    - High fuel consumption: **"N vehicles"** / "1 vehicle" (vehicles whose mileage that day was under their target
>      by more than their consumption limit: the vehicles whose extra litres make the tile's value; "0 vehicles" when
>      none).
>    Fuel consumed and Idle consumption keep an empty line of the same height, so all bars stay level.
>    Arabic: "{n} مركبة تمت تعبئتها", "{n} مركبة في استنزاف الوقود" (plural
>    "مركبات").
> 7. **Change line** at the bottom of each tile reads **"Vs prev"** (was "Vs previous day"; Arabic "مقابل السابق"),
>    followed by the ▲ / ▼ change as before.
> 8. **No hover texts** anywhere in the card: hovering a day tab, a tile, the ‹ › arrows or "Vs prev" shows no tooltip
>    (the litres of a day are no longer shown anywhere in the card). Screen readers still read each tab's and tile's
>    full text.
> Nothing else on the tab changes. Grid View's Fuel Details popup has its own copy of this card; since 18 Dec 2026 it
> follows this look too (CP-7).

**Prototype reference** (for checking only, not to copy)
- Files: `dash/fuel/view.tsx` (`xDay` `pr` / `thV` / `hcN`, `XVIEW = 5`, `xTab`, `XT`, `XT_ORDER`, `xVeh`, `xn`), `dash/fuel.css` (`.xtl` `--xview`, `.xtab .xtr`, `.xtp`, `.xdv`), `dash/fuel/locales/en.ts` / `ar.ts` (`x.title`, `x.sub`, `x.vsBefore`, `x.price`, `x.idleCons`, `x.veh*`, `x.vehicleOne/Many`)
- Commit: not committed yet
- Migration: none

### CP-29 · 18 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › Top 10 Fuel Consumption Vehicles: assigned and actual mileage
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Dashboard, **Fuel** tab, the carousel card **Top 10 Fuel Consumption
> Vehicles** (5 vehicle cards per page, most litres first): the footer box at the bottom of each vehicle card showed
> "Mileage" and one value ("4.1 km/L"). It now shows:
> - label **"KMPL"** with the same chart icon (Arabic "كم/لتر"),
> - line 1: "Assigned **4.5**": the vehicle's Mileage target (km/L) from Manage › Vehicle › Fuel (Arabic "المستهدف"),
> - line 2: "Actual **4.1**": km driven ÷ litres consumed in the card's period, as before (Arabic "الفعلي"), followed by
>   an arrow as in the Fuel Cost by Day card's changes: **▲ in green** (#0B7A55) when Actual is above Assigned, **▼ in
>   red** (#C21416) when it is below, no arrow when they are equal (compared at one decimal, as shown).
> Words small and grey (10px), numbers bold in the card's blue (12px); the box is 48px high (other Top 10 footers
> 39px) and the dashed line above the plate has 9px / 7px space (was 14px / 11px), so the card keeps its height and
> everything stays inside it. Hovering the box shows "Assigned 4.5 KMPL · Actual 4.1 KMPL".
> - The label beside the pump icon (one line, centred, CP-4) shows the vehicle's **fuel cost in SAR** for the litres
>   consumed ("SAR 361": litres × the vehicle's fuel price), like the Top 10 Fuel Consumption in Idle Status card; no
>   "Fuel used" text and no cost line under the litres.
> Ranking, litres, pictures, plates, period dropdown and paging are unchanged.

**Prototype reference** (for checking only, not to copy)
- Files: `dash/fuel/view.tsx` (`csTop` label and footer), `dash/widgets.tsx` (`CarouselItem.footer.value` may be any content), `dash/fuel.css` (`.is-mil`), `dash/fuel/locales/en.ts` / `ar.ts` (`top10.mileageKmpl`, `top10.assigned`, `top10.actual`)
- Commit: not committed yet
- Migration: none

### CP-30 · 18 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › new Overall Fuel Refilled in Vehicles and Top 10 Fuel Refilled Vehicles cards
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Dashboard, **Fuel** tab, add a new row of two equal halves **directly
> under** the row "Overall Fuel Consumption in Vehicles | Top 10 Fuel Consumption Vehicles":
> 1. **Overall Fuel Refilled in Vehicles** (left; Arabic "إجمالي الوقود المعاد تعبئته في المركبات"): the same card as Overall
>    Fuel Consumption (CP-3), in the tab's filling green (#0B9467) with the refuel (drop with +) icon. Subtitle
>    "Total fuel refilled across all vehicles" (Arabic "إجمالي الوقود المعاد تعبئته في جميع المركبات"), plus "per day"
>    for periods over one day. Its own period dropdown on the right:
>    Yesterday · Last 7 Days · Last 30 Days · Last Month, default Yesterday. Three figure boxes: **Fuel filled** (total
>    litres refuelled in the period, "659.0 L"), **Fuel cost** (litres × each vehicle's fuel price, "SAR 1,094"),
>    **Vehicles refuelled** (number of vehicles with at least one refuel in the period). Bar chart: litres refuelled
>    per 2-hour step for one day, one bar per day for longer periods, hover "<step> · Fuel filled: N L"; bars in a
>    vertical gradient of the card icon's green, #005965 at the top fading to #009863 at the bottom (as the other
>    "Overall …" charts, each in its own icon colours);
>    no legend under it; axis titles Y "Fuel (L)" (Arabic "الوقود (لتر)", vertical), X "Time (hours)" for one day or "Date".
> 2. **Top 10 Fuel Refilled Vehicles** (right; subtitle "Most fuel filled"; Arabic "أعلى 10 مركبات في إعادة تعبئة
>    الوقود"): the same carousel as Top 10 Fuel Consumption Vehicles (5 vehicle cards per page, rank badges, first
>    card highlighted, pager) in green. Its own period dropdown (same choices, default Yesterday). Vehicles ranked
>    by litres refuelled in the period, most first, only those that refuelled; each card: the pump icon with the
>    **fill cost in SAR** ("SAR 374") as its label (on one line, centred, CP-4; no "Fuel filled" text), the litres big
>    under it, the vehicle picture and plate, and a footer **"Refuels"** with the number of refuels in the period.
> Both cards use the fleet's vehicles with a fuel sensor that reported, after the Fuel tab's filters, the same
> refuel data as the other fuel cards. Nothing else on the tab changes.
> - **Axis values** on the Overall Fuel Refilled in Vehicles chart (the Y-axis numbers and the X-axis time / date labels): **12px, Medium (500)**,
>   grey #6B7685 (were 10px); the highlighted day label (Yesterday) stays bold. Axis titles and everything else unchanged.

**Prototype reference** (for checking only, not to copy)
- Files: `dash/fuel/view.tsx` (`vFill`, `flTop`, `vTopFill`), `dash/fuel/parts.tsx` (`BarChart` `deg` / `axisFont`), `dash/fuel/FuelTab.tsx` (periods `tfp` / `ttfp`, the new row), `dash/fuel.css` (`.vs-ftop--fill`), `dash/fuel/locales/en.ts` / `ar.ts` (`fill.*`, `top10.fillT` / `fillS` / `refuels`)
- Commit: not committed yet
- Migration: none

### CP-31 · 16 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Fuel Activity Timeline: price per litre on the day tabs
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, the vehicle card's **Fuel Details** popup, the **"Fuel
> Activity Timeline"** card (seven day tabs over the last 30 days with ‹ › arrows, then the 24-hour fuel bar of the
> picked day): show the **fuel price per litre** on each day tab, as the Dashboard Fuel tab's "Fuel Cost by Day" tabs
> do (CP-28).
> 1. Each tab keeps two rows. The **first row** is the day word, the date and, after them on the same line, the
>    price: "Today 16 Dec  SAR 12.00 / L", "Yesterday 15 Dec  SAR 12.00 / L" (Arabic "… / لتر"). The price is 10px
>    bold in the theme green (#0E7F5E), white on the picked tab; "—" when the vehicle has no fuel price. When a tab
>    is too narrow the day word ("Yesterday") is shortened with "…" first; the date and the price always show in
>    full.
> 2. The **second row** is unchanged: the day's cost and litres used, "SAR 40 / 3.3 L" (litres only without a price).
> 3. The price is the **vehicle's own fuel price per litre** (its own Cost/Litre, else its region's price from Fuel
>    Pricing; the same price the popup uses for every SAR figure), the same on every day tab.
> 4. The tab's hover text ends with "· Fuel price: SAR 12.00 / L" (Arabic "سعر الوقود: … / لتر"; left out without
>    a price).
> Nothing else in the popup changes (the bar, footer, arrows and the other cards stay as they are).

**Prototype reference** (for checking only, not to copy)
- Files: `grid/popups/FuelActivity.tsx` (`DayTabs`, `.fat-dp`), `grid/popups/popups-details.css` (`.fat-dp`), `grid/popups/locales/en.ts` / `ar.ts` (`fuel.fat.price`, `fuel.fat.priceTip`)
- Commit: not committed yet
- Migration: none

### CP-32 · 18 Dec 2026 · GPS Vehicle Tracking · Dashboard › all tabs › legend text 12px
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, **Dashboard**, every widget's **legend** (the row of colour keys with
> their names, under or above a chart) uses text of **12px**; legends that were 10px, 10.5px or 11.5px become 12px
> (weight and colours unchanged). This covers:
> - **Overview tab:** Vehicle Activity Overview's status legend (Running, Idle, Stopped, … ; was 10.5px, 10px on
>   narrower screens).
> - **Fuel tab:** Fuel Consumption & Refuelling legend (was 11.5px); Fuel vs Odometer legend (was 10px); the fuel
>   type legends of the Fuel Theft and Fuel Leakage full-screen views and of the Filled vs Consumed view (was 10.5px,
>   their small notes 10px); the Fuel filled / consumed (solid / striped) legend of the consumption view (was 10.5px).
> - **Temperature tab:** Temperature Trend, Humidity Trend, Cooling Expense and Temperature Activity legends (were
>   10px).
> Legends that were already 12px or larger stay as they are. Nothing else changes (chart labels, axis numbers,
> tables, figure boxes).

**Prototype reference** (for checking only, not to copy)
- Files: `dash/dash.fix.css` (`.vs-act .td-tl__legend`), `dash/fuel.css` (`.lsl`, `.lsi em`, `.cflg`, `.odlg`, `.h24lg span`), `dash/temp/cards/TempTrend.tsx` (`leg`), `HumidityTrend.tsx`, `CoolingExpense.tsx` (`legend`), `Activity.tsx` (`LEGEND`)
- Commit: not committed yet
- Migration: none

### CP-33 · 18 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › Fuel Alert Summary: subtitle and first column heading
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, **Dashboard › Fuel tab**, the **Fuel Alert Summary** card (red bell
> badge; rows Fuel filling … Fuel sensor disconnected; columns Yesterday | Last 7 days | Last 30 days; Total alerts
> row):
> - Subtitle under the title: **"Count of fuel-related alerts generated during the selected period"** (was "Fuel
>   alerts over time by type"). Arabic: "عدد تنبيهات الوقود التي تم إنشاؤها خلال الفترة المحددة".
> - First column heading of the table: **"Alerts"** (was "Category"). Arabic: "التنبيهات" (was "الفئة").
> Title, rows, columns, counts, colours and the Total alerts row are unchanged. Grid View's Fuel Details popup has its
> own Fuel Alert Summary; since 18 Dec 2026 it has the same subtitle and "Alerts" heading (CP-40).

**Prototype reference** (for checking only, not to copy)
- Files: `dash/fuel/locales/en.ts`, `ar.ts` (`asum.sub`, `asum.category`), used in `dash/fuel/view.tsx` (Fuel Alert Summary card)
- Commit: not committed yet
- Migration: none

### CP-34 · 18 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › End of day Fuel Level Distribution (was Vehicles by Fuel Level)
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, **Dashboard › Fuel tab**, the card **"Vehicles by Fuel Level"** (blue
> fuel-pump icon, day dropdown Today / Yesterday / the last 30 dates, horizontal bars in the Overview tab's speed-card
> look):
> - **Title:** "End of day Fuel Level Distribution" (Arabic "توزيع مستوى الوقود في نهاية اليوم").
> - **Subtitle:** "Vehicles count categorized by fuel level percentage" for every day picked (Arabic "عدد المركبات
>   مصنفة حسب نسبة مستوى الوقود"); no more "Latest fuel level of each vehicle" / "Last fuel level recorded on <date>".
> - **Heading above the bars:** "Vehicles by fuel in tank (%)" (was "(L)").
> - **Percent, not litres:** each vehicle is counted by how full its tank is (fuel level as a percent of the tank,
>   rounded to a whole percent, 0–100), on the picked day: Today = latest reading, Yesterday = last reading of
>   yesterday, an earlier date = last reading of that day (same readings as before). **Five rows:** "0–20", "21–40",
>   "41–60", "61–80", "81–100" (both ends included: 20 % is in 0–20, 21 % in 21–40); the "100+" row is removed.
> - **Colours red to green** instead of orange, one colour per row from low to full: 0–20 red #E1181B, 21–40 orange
>   #F06A1D, 41–60 amber #F5A70A, 61–80 light green #5BAE3C, 81–100 green #0B9467. Each row's bar is a gradient of its
>   colour (full colour on the left, lighter on the right); the round badge is tinted in that colour.
> - **Fuel tank level icon** in the round badge between the range and the bar (instead of the fuel pump): a small
>   tank with a cap, filled in the row's colour to the row's level (1/5 full for 0–20 … full for 81–100).
> - **Axis on the left:** "Lower level" (and its down chevrons and top dot) in red, "Higher level" (and its bottom
>   dot) in green; the dotted line grey.
> - **Hover on a row:** "<range> %: N vehicles" and one line per vehicle "<plate> · <percent>% · <litres> L".
> Counts, day dropdown, bar lengths (longest = most vehicles), empty message and card size are unchanged. Demo fuel
> readings (labelled on the tab).

**Prototype reference** (for checking only, not to copy)
- Files: `dash/fuel/view.tsx` (`BANDS`, `pctOn`, `tankIc`, `vBands`), `dash/fuel.css` (`.fcl`, end), `dash/fuel/locales/en.ts` / `ar.ts` (`lv.*`)
- Commit: not committed yet
- Migration: none

### CP-35 · 18 Dec 2026 · GPS Vehicle Tracking · Dashboard › Overview tab › Vehicle Status Distribution title and Top 10 Overspeed Vehicles subtitle
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, **Dashboard › Overview tab**, change two card texts (text only):
> - The card **"Distribution Summary"** (subtitle "Vehicle status distribution overview", Total hours / Total
>   vehicles) is titled **"Vehicle Status Distribution"**. Arabic: "توزيع حالات المركبات" (was "ملخص التوزيع").
> - The card **"Top 10 Overspeed Vehicles"** has the subtitle **"Vehicles ranked by maximum speed and overspeed
>   occurrences"** (was "Vehicles with the highest overspeed recorded"). Arabic: "المركبات مرتبة حسب السرعة القصوى
>   وعدد مرات تجاوز السرعة".
> Everything else on both cards (subtitle of Vehicle Status Distribution, title of Top 10 Overspeed Vehicles, figures,
> colours, layout) is unchanged.

**Prototype reference** (for checking only, not to copy)
- Files: `dash/locales/en.ts`, `ar.ts` (`dist.title`, `osTop.subtitle`)
- Commit: not committed yet
- Migration: none

### CP-36 · 18 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › Real-Time Fuel Status: new subtitle, no legend under the map
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, **Dashboard › Fuel tab**, the **Real-Time Fuel Status** card (map / list
> switch at the top right):
> - **Subtitle**, in map and list view: only **"Track vehicle movements and Fuel status"** (Arabic "تتبع حركة المركبات
>   وحالة الوقود"). It was "Live position, tank level and fuel status · N vehicles need attention" (list view: "Live
>   tank level and fuel status · …"); the "N vehicles need attention" count is no longer shown anywhere on the card.
> - **Map view:** remove the status legend under the map (the row of coloured dots "Theft
> detected N", "Fuel drain N", "Sensor offline N", "No data N", "Normal N", "No fuel sensor N"). The map grows
> to fill the space the legend used. Nothing else changes: pin colours and icons, the "Demo positions" tag, the map
> controls, each pin's hover text and its click card, and the list view's table.

**Prototype reference** (for checking only, not to copy)
- Files: `dash/fuel/view.tsx` (Real-Time Fuel Status, `.lvmw`), `dash/fuel.css` (`.lvlg` rules removed), `dash/fuel/locales/en.ts` / `ar.ts` (`live.sub`, replaces `live.subMap` / `subList` / `needOne` / `needMany`)
- Commit: not committed yet
- Migration: none

### CP-37 · 18 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › Today Fuel Alerts (was Total Fuel Alerts): texts and times with seconds
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, **Dashboard › Fuel tab**, the card **"Total Fuel Alerts"** (red bell
> badge, red count badge on the right, a scrolling list of today's fuel alerts, newest first; each row: coloured icon
> tile, alert name in bold, a line under it, the time with a clock icon on the right):
> - **Title:** "Today Fuel Alerts" (Arabic "تنبيهات الوقود اليوم").
> - **Subtitle:** "Fuel-related alerts generated across all vehicles" (was "Today"; no "today" at the end; Arabic
>   "تنبيهات الوقود التي تم إنشاؤها لجميع المركبات").
> - **Time** with **seconds**: "10:03:00 AM" (was "10:03 AM"), in the same format as the Top 10 Fuel Theft Vehicles
>   footer.
> - **Row layout:** the time (clock icon + time) moves up to the **top line**, on the right of the alert name; the
>   "<plate> - <text>" line below takes the **full width** of the row (from the icon tile's right to the row's right
>   edge), cut with "…" only if still too long. The icon tile stays on the left, centred on both lines.
> - **The line under the alert name** is "<plate> - <text>" (a hyphen instead of "·"), the text per alert type:
>   - **Fuel Filling:** "Refilled from <litres before> L to <litres after> L" (e.g. "4821 RJA - Refilled from 10 L
>     to 30 L"; was "+135 L · 62% → 96%").
>   - **Fuel Theft:** "Drop from <litres before> L to <litres after> L" (e.g. "9071 RSG - Drop from 18 L to 12 L";
>     was "−24 L · 73% → 33%").
>   - **Fuel Drain:** "Fuel level <percent>% for <hours> h" (e.g. "Fuel level 9% for 22 h"; without hours only
>     "Fuel level 9%"; was "Level flat at 9% · 22 h").
>   - **Fuel High Consumption:** "Consumed <actual km/L> KMPL Vs <Mileage target> KMPL" (e.g. "Consumed 17 KMPL Vs
>     21 KMPL"; was "17 km/L vs 21 km/L target · +N L"): no "target" word, no litres, and no place in its hover.
>   - **Fuel Max Threshold:** "Increased to <tank level> L (max threshold <threshold> L)" (e.g. "Increased to 152 L
>     (max threshold 150 L)"; was "Tank at 96%").
>   - **Fuel Min Threshold:** "Decreased to <tank level> L (min threshold <threshold> L)" (e.g. "Decreased to 10 L
>     (min threshold 20 L)"; was "Level 9% · below 15%").
>   - **Fuel Sensor Disconnected:** unchanged, "No reading from the fuel sensor".
>   The max / min threshold in litres is the one that raised the demo alert: 95% (max) and 15% (min) of the vehicle's
>   tank. Litres are whole numbers with " L".
> - **Hover on the line:** only the line itself, "<plate> - <text>" (no place added).
> - **Hover on the subtitle:** the full subtitle (it is cut with "…" when the card is narrow). Every card on the Fuel
>   tab does the same for its subtitle.
> Arabic: "تمت إعادة التعبئة من … إلى …", "انخفاض من … إلى …", "مستوى الوقود …% لمدة … ساعة", "الاستهلاك … كم/لتر
> مقابل … كم/لتر", "ارتفع إلى … (الحد الأقصى …)", "انخفض إلى … (الحد الأدنى …)".
> Unchanged: which alerts are listed (only those whose time has passed), order, icons, colours, the count badge and
> the empty message. Demo fuel data (labelled on the tab).

**Prototype reference** (for checking only, not to copy)
- Files: `dash/fuel/view.tsx` (`faTxt`, `vAlerts`, `thWhen`), `dash/fuel/parts.tsx` (`Card` / `VCard` subtitle `title`), `dash/fuel.css` (`.fali` grid), `dash/fuel/locales/en.ts` / `ar.ts` (`fa.*`)
- Commit: not committed yet
- Migration: none

### CP-38 · 18 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Fuel vs Odometer: fuel consumed, Dashboard boxes, axis titles and legend
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, open a vehicle's **Fuel Details** popup, card **Fuel vs
> Odometer** (right half of the row under the Fuel Activity Timeline; period dropdown Today · Last 7 days · Last 30
> days · Last month, starting on Last 7 days). Make it look and read like the Dashboard Fuel tab's Fuel vs Odometer
> card (CP-27), for this one vehicle; title unchanged:
> - **Fuel consumed instead of fuel filled:** the left bars are the litres the vehicle **consumed** per day (Today: so
>   far today). The hover box's first row reads **"Consumed"** (Arabic "المستهلك"). The screen-reader text says "Fuel
>   consumed and odometer distance per day".
> - **Subtitle:** "Fuel consumed and odometer distance · <period>" with the period as dates only: "· 11 Dec 2026 – 17 Dec
>   2026" (Last 7 / 30 days, Last month), "· Today, 18 Dec 2026" for Today (Arabic "الوقود المستهلك والمسافة حسب عداد
>   المسافات"). It was "Fuel filled and distance driven per day, last 7 days".
> - **Figure boxes:** two boxes sharing the row equally, each **one line** (label left, value right, vertically
>   centred; a narrow label is cut with "…", the value always whole), in the Fuel Consumption & Refuelling boxes' look:
>   mint fill #EEF8F3, 1px #D3EDE0 outline, radius 10px, padding 9px 10px, labels 10.5px semibold grey, values bold 14px
>   dark, units 10.5px: **"Fuel consumed"** "229.5 L" (was "Total fuel filled") and **"Odometer distance"** "1,204 km".
>   No vehicle count box (one vehicle). The odometer range ("Odometer 18,200 → 19,404 km") stays in the distance box's
>   tooltip; the refuel count tooltip is removed.
> - **Axis titles** written upwards (11px, semibold, grey #6B7685): left **"Fuel (L)"** left of its numbers, right
>   **"Odometer distance (km)"** right of its numbers (Arabic "الوقود (لتر)", "مسافة العداد (كم)"); they replace the small
>   "Litres" / "km" titles above the chart. No X title (the period is in days). The **axis numbers** on both sides are
>   10px (were 11px); the day labels keep 11px. The chart is drawn at 588 × 188 so the plot keeps its size.
> - **Legend** (centred, 12px): **"Fuel consumed (L) · left axis"** and **"Odometer distance (km) · right axis"** (were
>   "Fuel filled (L)" and "Odometer (km)").
> - **Colours unchanged** (the popup's theme rule, CP-8): consumed bars deep teal (#1FA97A → #005965), odometer bars mint
>   (#9BE3C3 → #3FBF8C), green heading tile.
> - **Fuel Consumption vs Cost** (the next row) draws the same chart, so it gets the same axis titles written upwards:
>   left "Fuel (L)", right "Fuel cost (SAR)", and 10px axis numbers; its legend and data are unchanged; its boxes take the same one-line look (CP-42).
> Demo fuel data, labelled as the rest of the popup. No data change.

**Prototype reference** (for checking only, not to copy)
- Files: `grid/popups/FuelTrends.tsx` (`ODO_SIDES`, `OdoChart` axis titles, `days`, `odoSpan`, `odoCard` `.odtt`, `cSides`), `dash/fuel.css` (`.odtt`), `dash/fuel/locales` (`odo.*`), `grid/popups/locales/en.ts` / `ar.ts` (`fuel.odoChartAria`)
- Commit: not committed yet
- Migration: none

### CP-39 · 18 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Today Fuel Alerts (top row Alerts card)
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, open a vehicle's **Fuel Details** popup, the **Alerts** card on
> the right of the top row (red bell tile, count badge, "View all", the vehicle's fuel alerts of today, newest first).
> Make it like the Dashboard Fuel tab's **Today Fuel Alerts** card (CP-37), for this one vehicle:
> - **Title** "Today Fuel Alerts" (was "Alerts"; Arabic "تنبيهات الوقود اليوم"), **no subtitle** (was "Fuel · today");
>   unlike the Dashboard's card, which keeps its subtitle (the developer's request).
> - **Time with seconds:** "10:03:00 AM" (was "10:03").
> - **Description line** (the plate is not repeated: the popup is for one vehicle), per alert:
>   - Fuel Filling: "Refilled from <litres before> L to <litres after> L" (was "+135 L · 62% → 96% · <place>").
>   - Fuel Theft: "Drop from <litres before> L to <litres after> L".
>   - Fuel Drain: "Fuel level <percent>% for <hours> h" (without hours: "Fuel level <percent>%").
>   - Fuel Min Threshold: "Decreased to <tank level> L (min threshold <threshold> L)"; the threshold is the vehicle's
>     low-fuel threshold (% of the tank) in litres.
>   - Fuel Leakage keeps its own text (not an alert on the Dashboard).
>   Litres are the tank percentages × the vehicle's tank capacity, whole numbers with " L". The full text shows on hover
>   when it is cut.
> - **Row layout:** the time (clock icon + time) moves up to the **alert name's line**, on the right; the description
>   below takes the **full width** of the row (from the icon's right to the row's right edge), cut with "…" only if
>   still too long. The icon stays on the left, centred on both lines.
> Only the Fuel Details popup changes; Vehicle Details' Alerts card keeps its title, texts and layout. Count badge,
> "View all", colours, icons, order and the empty message are unchanged. Demo fuel data.

**Prototype reference** (for checking only, not to copy)
- Files: `grid/popups/FuelDetails.tsx` (`fuelTodayRows`, `alertsSub=''`), `grid/popups/Details.tsx` (`TopRow` `alertsTitle`, `timeOnTop`, no subtitle line when empty), `grid/popups/popups-details.css` (`.dt-ftop`), `dash/fuel/locales` (`fa.*`)
- Commit: not committed yet
- Migration: none

### CP-40 · 18 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › Fuel Alert Summary: subtitle and first column heading
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, open a vehicle's **Fuel Details** popup, card **Fuel Alert
> Summary**. As the Dashboard's card (CP-33):
> - Subtitle: **"Count of fuel-related alerts generated during the selected period"** (was "Fuel alerts over time by
>   type"; Arabic "عدد تنبيهات الوقود التي تم إنشاؤها خلال الفترة المحددة").
> - First column heading of the table: **"Alerts"** (was "Alert type"; Arabic "التنبيهات", was "نوع التنبيه").
> Rows, columns (Today | Last 7 days | Last 30 days), counts, colours and Total alerts are unchanged. The Temperature
> Alert Summary keeps its texts.

**Prototype reference** (for checking only, not to copy)
- Files: `grid/popups/locales/en.ts` / `ar.ts` (`fuel.asum.sub`, `fuel.asum.type`), used in `grid/popups/FuelAlertSummary.tsx`
- Commit: not committed yet
- Migration: none

### CP-41 · 18 Dec 2026 · GPS Vehicle Tracking · Dashboard › Fuel tab › top cards: no hover text
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, **Dashboard › Fuel tab**, the four cards in the top row (**Vehicles with
> Fuel Sensors**, **Total Fuel Consumed**, **Total Fuel Filled**, **Total Fuel Lost**; Today | Yesterday values) show
> **no hover tooltip** any more. Remove the explanation that appeared when the mouse was over a card (e.g. "Litres
> used today so far and yesterday by vehicles with a fuel sensor, and their cost (litres × each vehicle's fuel price
> per litre)"). The cards' titles, icons, values, SAR costs, colours and layout are unchanged.

**Prototype reference** (for checking only, not to copy)
- Files: `dash/fuel/view.tsx` (`K2`: the `tip` argument and the card's `title` removed)
- Commit: not committed yet
- Migration: none

### CP-42 · 18 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › one figure-box look for every widget
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, open a vehicle's **Fuel Details** popup. Every widget that has
> figure boxes above its chart uses **one box look**, the Dashboard Fuel tab's one-line box (as in Fuel vs Odometer,
> CP-38), with the same sizes and colours:
> - Box: mint fill #EEF8F3, 1px #D3EDE0 outline, radius 10px, padding 9px 10px; boxes 8px apart, sharing the row
>   equally (two per row).
> - One line: the **label** on the left (10.5px, semibold, grey #4B5563; cut with "…" when narrow), the **value** on the
>   right (bold 14px, dark #0B1B2B, always whole), units and costs after the value 10.5px semibold grey #6B7685.
> Widgets:
> 1. **Fuel Consumption & Refuelling:** "Fuel consumed 15.1 L - SAR 181", "Fuel refilled 0 L - SAR 0" (were 15px values
>    and 5px padding; now 14px and the same height as the others).
> 2. **Fuel vs Odometer:** "Fuel consumed 73.7 L", "Odometer distance 1,391 km" (unchanged; the reference look).
> 3. **Fuel Consumption vs Cost:** "Total fuel consumed 73.7 L", "Total fuel cost SAR 1,234.50" (were two lines, 15px
>    values in deep teal #0B6E58 / green #0B9467 on #E6F5EF / #E9F7F0).
> 4. **Fuel Expenses vs Idling Losses:** "Total fuel expenses SAR 216.00", "Total idling losses SAR 18.40" (same change
>    as 3).
> Labels, values, tooltips ("No fuel price set…" on the cost box, the odometer range on the distance box) and the charts
> are unchanged. In dark mode the boxes use the Dashboard's dark colours.

**Prototype reference** (for checking only, not to copy)
- Files: `grid/popups/popups-details.css` (`.fd-flow .h24st`), `grid/popups/FuelTrends.tsx` (`odoCard`, `costCard` `.odtt`), `grid/popups/FuelExpenses.tsx` (`box`, `.odtt`), `dash/fuel.css` (`.odtt`)
- Commit: not committed yet
- Migration: none

### CP-43 · 18 Dec 2026 · GPS Vehicle Tracking · Grid View › Fuel Details popup › two Dashboard widgets for one vehicle: Fuel Theft, Idle & Drain and Mileage vs Target
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Grid View, open a vehicle's **Fuel Details** popup. Add two widgets taken
> from the Dashboard Fuel tab and adapted to this one vehicle. They fill the two empty right halves (CP-8 order):
> - **Row 3 right, "Fuel Theft, Idle & Drain"** (the Dashboard's loss pie): subtitle "Share of this vehicle's fuel lost
>   or wasted, litres"; period dropdown Today · Last 7 days (default) · Last 30 days · Last month. Left: the glass pie
>   with the total in the middle ("litres lost") and % labels on the slices. Right: one row per slice, in the
>   Dashboard's row look: icon tile, name, change against the period before (▲ red more lost, ▼ green less, "New",
>   "No change"; the period before in the hover), litres and share %:
>   - Fuel theft: litres, its cost and the number of theft events ("SAR 25 · 2 events").
>   - Idle fuel: litres and its cost.
>   - High consumption: litres over the mileage target and their cost.
>   - Fuel drain (no slice, no fuel lost): hours the level stayed flat and the number of drain events.
>   With no loss in the period: "No fuel lost or wasted in this period." **Looks exactly like the Dashboard's card**
>   (an exception to the popup's green chart rule, CP-8): the Dashboard's colours for slices and icon tiles (theft red
>   #E1181B, idle violet #6D3FE0, high consumption amber #F59E0B, drain orange #E8590C, as gradients), the same 172px
>   glass pie, and a red heading icon tile.
> - **Row 5 right, "Mileage vs Target"** (the Dashboard's Vehicle Performance Based on Fuel, by day): subtitle "Daily
>   mileage against this vehicle's target · N of M days on target"; period dropdown Last 7 days (default) · Last 30
>   days · Last month. Two one-line boxes in the popup's box look (CP-42): "Assigned mileage 12 KMPL" and "Actual mileage
>   10.4 KMPL 87% ▼" (period distance ÷ fuel used; ▲ green above the target, ▼ red below, none at 100%). Chart: one bar
>   per day of the vehicle's KMPL (deep teal at or above the target, mint below), a dashed dark line at the target, Y
>   axis "Mileage (KMPL)" written upwards, dates under the bars (the last day "Yesterday"), the Dashboard's dark hover
>   box (date, actual KMPL with %, assigned KMPL). Legend under it: On or above target · Below target · Mileage target.
> Both use the popup's heading layout and are demo data, like the rest of the popup. English and Arabic texts.

**Prototype reference** (for checking only, not to copy)
- Files: `grid/popups/FuelLoss.tsx`, `grid/popups/FuelMileage.tsx`, `grid/popups/FuelSection.tsx`, `grid/popups/locales/en.ts` / `ar.ts` (`fuel.loss*`, `fuel.mvt*`), Dashboard source `dash/fuel/view.tsx` (`vLoss`, `vPerf`)
- Commit: not committed yet
- Migration: none

### CP-44 · 18 Dec 2026 · GPS Vehicle Tracking · Manage › Vehicle › Multi-Edit: no Fuel section, no Fuel data configuration
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, Manage › Vehicle: the vehicle's fuel fields belong to one vehicle, so they
> are shown only in **Add Vehicle** and **Edit Vehicle** (and View), never in **Multi-Edit** (several vehicles ticked
> in the grid › Multi-Edit):
> - The **Fuel** section ("Type of fuel", "Fuel tank capacity (litre)", "Mileage (km/L)", "Oil capacity (litre)") is
>   not shown in Multi-Edit, and its step is not in the form's step bar there. Multi-Edit never changes these values.
> - Tracking › Analog I/O (Analog type "Fuel Level Sensor (analog)") › Fuel monitoring: the **"Fuel data
>   configuration"** block (groups Fuel Filled, Fuel Theft, Fuel Drain, Fuel High Consumption with their fields) is not
>   shown in Multi-Edit. The rest of the Fuel monitoring block (sensor type, manufacturer, model, sensor ID, tank
>   shape, thresholds, consumption source, reporting interval, calibration status, Calibrate fuel) stays in Multi-Edit.
> - When Multi-Edit changes a Fuel monitoring field, each vehicle **keeps its own** Fuel data configuration values
>   (`refuelThreshold`, `fillWindow`, `theftThreshold`, `drainWindow`, `theftApplyWhen`, `drainMinLevel`,
>   `drainApplyWhen`, `minMileage`): only the fields changed in Multi-Edit are written to every ticked vehicle.
> - Add Vehicle and Edit Vehicle are unchanged: both blocks show and save as before (the Fuel section's fields are
>   optional, see CP-47).
> Data: unchanged tables (`gps.vehicle_details` for the Fuel section; the vehicle's fuel monitoring settings in
> `asset_info.fuelMonitoring`). Keep everything else in Multi-Edit as it is.

**Prototype reference** (for checking only, not to copy)
- Files: `manage/modules/defs.tsx` (Fuel section `noMulti`, vehicle `mergeMulti`), `manage/form/types.ts` (`SectionDef.noMulti`, `ModuleDef.mergeMulti`), `manage/form/ModuleForm.tsx` (sections filtered in Multi-Edit), `manage/modules/vehicleSections.tsx` (`TrackerPane` / `FuelMonitoring` `multi`: no `FuelDetection`)
- Commit: not committed yet
- Migration: none

### CP-45 · 18 Dec 2026 · GPS Vehicle Tracking · Manage › Fuel Pricing › price by date and time, Add / Edit form, Default price
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, **Manage › Fuel Pricing** (shown only to companies with Fuel Monitoring):
> - **Prices by date and time.** A city can have several fuel prices. Each price is used from its date and time until
>   the next price of that city starts; the price used for a vehicle is the city's latest price whose date and time
>   has passed. Before a city's first price starts, or when the city has no price, the **default price** is used (if
>   set). A vehicle's own price (Manage › Vehicle) still comes first.
> - **Grid:** columns in this order: **No.**, **Date** (bold, "15 Dec 2026"), **Time** ("12:00 AM", 12-hour with
>   AM / PM; a price saved without a time shows 12:00 AM), **Country**, **City**, **Fuel Type** (dot + "Fuel"),
>   **Price per Litre** (bold, "SAR 20.00 / L"), Actions (view, edit, delete). The "Effective From" column is gone.
>   Search placeholder "Search date, city or price...". The note line left of the search reads: "Each price is used
>   from its date and time until the next price starts. Before the first price, the default price is used."
> - **Default price chip** right of the note, before the search: wallet icon, "Default price", then the value
>   ("Not set" while none, else "SAR 1.66 / L") and a small "Set" (none) / "Edit" (set) tag. Orange outline and text
>   while not set, green once set. Users who can only view see the chip without the tag (disabled while not set).
>   Clicking it opens the **Default Fuel Price** side drawer: pencil icon tile, title "Default Fuel Price", subtitle
>   "Used before the first fuel price starts", one section **"Default Price"** (fuel icon) with **Country** (greyed,
>   the company's country), **Fuel Type** (greyed, "Fuel"), **Price per Litre (SAR)** * (placeholder "e.g. 1.66") in
>   one row, then **Notes** across the row (placeholder "Optional"). Footer **Reset** / **Save Changes**. Checks as the
>   price form: empty "Enter the price per litre.", 0 or less "Price must be more than 0.", over the country's maximum
>   "Price looks too high (max SAR 20.00 / L)." Save closes it with the toast "Default fuel price saved". One default
>   price per company (per country).
> - **Add Fuel Price / Edit Fuel Price drawer:** subtitle (Add) "Add the price per litre and when it starts"; section
>   "Fuel Price" with, row 1: **Date** * (date picker, today by default), **Time** * (time picker, the current time by
>   default), **Country** (greyed); row 2: **City** * (dropdown, placeholder "City"; every city of the country is
>   offered), **Fuel Type** (greyed, "Fuel"), **Price per Litre (SAR)** * ("e.g. 1.66"); row 3: **Notes** across the
>   form ("Optional"). Errors: "Select the date this price starts.", "Select the time this price starts.",
>   "Select a city.", the price checks above, and "This city already has a price starting at this date and time."
>   when the same city already has a price at exactly that date and time. View shows the same fields read-only.
> - Arabic texts: Date "التاريخ", Time "الوقت", City "المدينة", AM / PM "ص" / "م", Default price "السعر الافتراضي",
>   Not set "غير محدد", Set "تحديد", drawer title "سعر الوقود الافتراضي", subtitle "يُستخدم قبل بدء أول سعر وقود".
> Data: the price rows gain a start **time** (HH:mm) beside the start date; the default price (price per litre, notes)
> is stored per company. In the prototype both are browser demo settings (no table yet); in the main app use its fuel
> price table / API (add the time column and a default price record there). Every Add / Edit / Delete is still recorded
> for the Fuel Pricing Change Report. Keep the Fuel price pop-ups in Grid View, Alerts and Dashboard as they are.

**Prototype reference** (for checking only, not to copy)
- Files: `fuelpricing/Screen.tsx` (columns, `DefaultDrawer`, `PriceDrawer`), `fuelpricing/fuelpricing.css` (`.fp-def`, `.fp-span3`), `fuelpricing/locales/en.ts` / `ar.ts` (`col.*`, `field.*`, `def.*`), `shared/fuel.ts` (`FuelRate.time`, `rateStart`, `loadDefaultPrice` / `saveDefaultPrice` / `useDefaultFuelPrice`, `fuelCost` source `default`), `shared/fuelPriceLog.ts` (`time` in the snapshot), `shared/locales/en.ts` / `ar.ts` (`fuel.basisDefault`)
- Commit: not committed yet
- Migration: none

### CP-46 · 18 Dec 2026 · GPS Vehicle Tracking · Dashboard › Overview / Fuel / Temperature tabs in the header row
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, **Dashboard**: the tab row (Overview · Fuel · Temperature, with its note
> and, on the Fuel tab, the "Avg fuel price SAR … / L · Edit" chip) no longer sits in its own row under the Today
> Alerts strip. It moves into the **page header row**, right after the "Dashboard" title and its info icon, on one line
> (the same header place Grid View uses for its status pills and Reports for its report picker):
> - Tabs: one white box (1px light-grey outline, 8px corners, 2px inside padding) with **26px** total height; each tab
>   22px high, 12px side padding, 6px corners, icon 13px + label 12px bold; the selected tab has the green gradient
>   (#009863 → #005965) with white text. Same tabs as before (Fuel only with Fuel Monitoring), same remembered choice.
> - After the tabs, the grey 11px note: Overview "Fleet status and activity · Today, 18 Dec 2026", Fuel and Temperature
>   "Demo data".
> - Fuel tab, Company Admin only: the Avg fuel price chip follows the note, 26px high (its Edit button 20px), and opens
>   the same Fuel price pop-up.
> - The page content now starts with the Today Alerts strip (full width, as before), then the selected tab's cards.
> - Dark theme: the tabs, note and chip keep their dark colours in the header.
> Keep the header's search, language, bell and profile unchanged, and everything inside the tabs unchanged.

**Prototype reference** (for checking only, not to copy)
- Files: `dash/Screen.tsx` (tab row inside `HeaderSlot side="left"`, wrapper `.st-dash.dft-head`, hidden `.dft-tabrow` stub for the Today Alerts strip), `dash/dash.fix.css` (`.st-dash.dft-head` rules)
- Commit: not committed yet
- Migration: none

### CP-47 · 18 Dec 2026 · GPS Vehicle Tracking · Manage › Vehicle › Fuel section: no mandatory fields
- **IT number:** none
- **Developer:** Irfan
- **Status:** Not merged

**Prompt**
> In the customer app, GPS Vehicle Tracking, **Manage › Vehicle › Add Vehicle / Edit Vehicle**, section **Fuel**: none
> of its four fields is mandatory any more: "Type of fuel" (still always "Diesel" and greyed out), "Fuel tank capacity
> (litre)", "Mileage (km/L)" and "Oil capacity (litre)".
> - No red "*" after these labels, and no "… is required" message, on the field or on Save, when they are empty;
>   this applies with or without Fuel Monitoring and for every fuel type.
> - A vehicle saves with any of them empty; an empty field is stored as empty (null).
> - Kept: when a value is typed, "Fuel tank capacity" and "Mileage" must still be more than 0 ("Fuel Tank Capacity
>   must be more than 0." / "Mileage must be more than 0."); the placeholders stay "0".
> - The other required fields of the vehicle (Category, Plate number, Call sign, Model, Tracking type, and the device
>   manufacturer / model when tracking is not Dashcam) stay required.
> Data: `gps.vehicle_details` (`fuel_type`, `tank_capacity_l`, `mileage_km_l`, `oil_capacity_l`), unchanged columns.
> Keep everything else in the form as it is.

**Prototype reference** (for checking only, not to copy)
- Files: `manage/modules/defs.tsx` (Fuel section fields without `required` / `requiredIf`), `manage/modules/source.ts` (`saveVehicle` required list)
- Commit: not committed yet
- Migration: none
