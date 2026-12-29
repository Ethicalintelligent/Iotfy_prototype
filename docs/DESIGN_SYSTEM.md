# EIT Smart Track Design System

**Every screen, component, product, app and generated HTML page follows this file**, except Customer Application UI built from a developer-provided design: there the provided design is the single source of truth (root `CLAUDE.md` §3a). It is the readable copy of the EIT Smart Track *Design System* file. The same values are in code in [`packages/ui/src/styles/tokens.css`](../packages/ui/src/styles/tokens.css); this file and that one always change together, in the same commit.

- **Components:** [`packages/ui/CATALOGUE.md`](../packages/ui/CATALOGUE.md) lists what to build with. This file says what those components look like.
- **Live view:** every component at **`/ui`** in customer-apps (http://localhost:5175/ui).

## 1. Rules (binding)

1. **Tokens only.** Every colour, font, font size, font weight, spacing value, radius, shadow, z-index, control height, icon size and animation timing is a `var(--token)` from this file. No raw `#hex`, `rgb()`, `px` font sizes, numeric `font-weight` or `z-index` numbers in any CSS or `style={{…}}` outside `tokens.css`.
2. **Only Design System colours.** No blends, no `color-mix()`, no opacity tricks to make a new shade, no "a bit lighter" variants. If a tint is needed, use one of the tints in §2.4.
3. **Nothing new without the Design System.** A value that is not here is not allowed. If a design really needs one, it is first added to the Design System file, then to `tokens.css` and this file (core owner's approval, see root `CLAUDE.md` §2).
4. **Products never style.** Products use `@iotify/ui` components and pass a **hue name** or **tone** (`hue="green"`, `tone="warn"`), never a colour. No CSS files in product folders.
5. **One colour per meaning, everywhere.** A vehicle status, an alert level or a chip tone has the same colour on markers, chips, legends, tables and charts.
6. **Light theme only** (`color-scheme: light`).

## 2. Colour

### 2.1 Brand

| Token | Value | Use |
|---|---|---|
| `--eit-green` | `#009863` | Primary brand colour, primary buttons |
| `--eit-teal` | `#005965` | Second brand colour (gradient end) |
| `--eit-mint` | `#03ad86` | Focus ring, highlighted chart bar, glow |
| `--eit-teal-deep` | `#016a64` | Deep teal accents |
| `--grad-brand` | green → teal, 90° | Primary button, brand logo square, green avatar |

### 2.2 Vehicle status (one colour per status)

| Token | Value | Status | Hue name |
|---|---|---|---|
| `--vs-running` | `#009863` | Running | `green` |
| `--vs-stop` | `#c3161a` | Stopped | `red` |
| `--vs-idle` | `#025efe` | Idle | `blue` |
| `--vs-overspeed` | `#f76c09` | Overspeed | `orange` |
| `--vs-towed` | `#07b1b4` | Towed | `teal` |
| `--vs-notrans` | `#2b333c` | No transmission | `black` |
| `--vs-ytt` | `#9aa3b2` | Yet to transmit | `grey` |

### 2.3 Hues (what products pass to components)

`slate` (`--eit-muted-dialog`), `green`, `red`, `blue`, `black`, `orange`, `teal`, `grey` (the status colours above), `purple` (`#7c4dff`, Medium priority), `amber` (`--warning`), `gold` (`#ffb020`), `silver` (`--vs-ytt`), `bronze` (`#e07b00`). Tokens: `--hue-<name>`. Tinted backgrounds for a hue come from §2.4 via `--hue-tint`, never from a blend.

### 2.4 Status, feedback and tints

| Token | Value | Use |
|---|---|---|
| `--success` | `#069d37` | Success text and icons |
| `--warning` | `#e3940e` | Warning text and icons |
| `--danger` | `#c3161a` | Error text, red icons |
| `--danger-strong` / `--eit-danger-strong` | `#d92d20` | Solid danger button (only inside a confirmation), error ring |
| `--info` | `#025efe` | Info text and icons |
| `--neutral-dot` | `#94a0af` | Neutral status dot |
| `--link` / `--link-hover` | `#0e7f5e` / `#0a5c4a` | Text links |
| `--kpi-ok` / `--kpi-warn` | `#028a6b` / `#b86e00` | KPI sub line |

Tints (background + its text colour; use them as pairs):

| Background | Value | Text on it | Value |
|---|---|---|---|
| `--tint-green` | `#e9f7f0` | `--on-tint-green` | `#05703a` |
| `--tint-blue` | `#e8f1ff` | `--on-tint-info` | `#2b4fa8` |
| `--tint-red` (`--eit-danger-tint`) | `#fdecec` | `--danger` | `#c3161a` |
| `--tint-amber` | `#fcf3e1` | `--on-tint-amber` / `--on-tint-note` | `#8a5400` / `#6b4100` |
| `--tint-violet` | `#f4ecfd` | `--hue-purple` | `#7c4dff` |
| `--tint-warn` | `#fff1dc` | `--on-tint-warn` | `#9a5b00` |
| `--tint-bad` | `#fde4e4` | `--on-tint-bad` | `#b4232a` |
| `--tint-info` | `#e6eeff` | `--on-tint-info` | `#2b4fa8` |

Gradients: `--grad-selected` (`#0e8f5e → #0b6e58 → #0a4f55`, selected tiles), `--grad-warning` (`#ffb020 → #e07b00`), `--grad-danger` (`#ff5a5f → #c3161a`). Avatar tones: `--tone-violet`, `--tone-blue`, `--tone-green`, `--tone-amber`.

### 2.5 Selection, hover, active

| Token | Value | Use |
|---|---|---|
| `--select-bg` | `#e8f5ef` | Selected row / card, data-grid header (`--grid-head`) |
| `--select-ring` | `#a9d8c3` | Selected ring, grid header line |
| `--select-icon` | `#12955f` | Tick / icon on a selected item |
| `--select-fg` | `#0b6e58` | Text on a selected item |
| `--active-bg` / `--active-fg` | `#e6f7ef` / `#00b368` | Active tab, pressed toggle |
| `--hover-fg` | `#007a47` | Text / icon on hover |
| `--hover-green` | `#f2fbf7` | Green hover background |
| `--menu-on` | `#e7f8ef` | Current menu item |
| `--surface-hover` | `#eef1f4` | Neutral hover background |

### 2.6 Text and surfaces

| Token | Value | Use |
|---|---|---|
| `--ink` | `#0b1b2b` | Main text |
| `--ink-950` | `#01152c` | Dialog titles |
| `--ink-soft` | `#4b5563` | Secondary text |
| `--muted-dialog` | `#5b6572` | Descriptions in dialogs |
| `--muted` / `--muted-1` | `#6b7685` / `#748093` | Grey labels, hints |
| `--page` | `#f7f8fa` | Page background |
| `--sub` | `#f9f9fb` | Subtle panels |
| `--white` | `#fff` | Always white: text and icons on green fills, switch knobs, slider thumbs |
| `--surface` | `#fff` | Cards, panels, tables (dark: `#121821`) |
| `--surface-elevated` | `#fff` | Dialogs, dropdowns, popovers, tooltips, toasts (dark: `#1e2733`) |
| `--input-bg` | `#fff` | Inputs, selects, search fields (dark: `#0f151c`) |
| `--border-strong` | `var(--eit-border-tabs)` | Hovered / focused borders (dark: `#344255`) |

### 2.7 Lines

| Token | Value | Use |
|---|---|---|
| `--border` | `#d7d8db` | General border |
| `--border-input` | `#d7dae0` | Inputs |
| `--border-chip` | `#d5dadf` | Chips |
| `--border-tabs` | `#c9ced6` | Tabs |
| `--border-map` | `#dce5e1` | Map frames |
| `--border-tile` | `#dde1e6` | Tiles |
| `--hairline` | `#e3e6ea` | Thin separators |
| `--card-ring` | `#e9ecef` | Card outline |
| `--divider` | `#eef0f2` | Row dividers |
| `--border-soft` | `#f2f4f6` | Very light lines |

### 2.8 Navigation rail, charts, map

Rail: `--nav-surface` `#01152c`, `--nav-rest` `#b3b9c0`, `--nav-heading` `#7d8794`, `--nav-hover` (white 8%), `--nav-divider` (white 10%), `--nav-active-icon` `#2fe0b4`.
Charts: `--chart-bar` `#b8e6da`, `--chart-bar-on` (mint), `--chart-value` `#5b6b7a`, `--chart-label` `#8a97a5`. Map background: `--map-bg` `#0d2a4a`.

### 2.9 Dark theme (Customer Apps)

Turned on with `<html data-theme="dark">` (Customer Apps only, since 10 Dec 2026; developer Britney). The **same token names** get dark values (`[data-theme='dark']` block at the end of `tokens.css`), so components never test the theme. The brand green and every status hue are kept, only lighter where they sit on dark. Depth comes from surface steps and borders more than from shadows. A `data-theme="light"` element inside a dark page gets the light values back. Sizes, radii, type, layers, the navigation rail (already dark) and the brand gradient are the same in both themes. Dark-only base styles in `base.css`: dark scrollbars, selection and autofill; `color-scheme: dark` for native controls.

| Role | Tokens | Dark value |
|---|---|---|
| Page background | `--page` | `#0b0f14` |
| Cards, panels | `--surface` | `#121821` |
| Nested panels, table header, hover row | `--sub`, `--surface-hover`, `--border-soft` | `#18202b` |
| Dialogs, dropdowns, popovers, tooltips | `--surface-elevated` | `#1e2733` |
| Inputs | `--input-bg` | `#0f151c` |
| Borders, dividers | `--border`, `--hairline`, `--divider`, `--card-ring`, `--eit-border-input/chip/map/tile` | `#263140` |
| Input and control edges | `--eit-border-input` (`--ring-input`), `--ring-control` | `#6b7b93` (3:1 or more on every surface, WCAG 1.4.11); card borders and dividers stay `#263140` (decorative) |
| Strong border (hover / focus) | `--border-strong`, `--eit-border-tabs` | `#8391a3` |
| Main text | `--ink`, `--ink-950` (via `--eit-ink-app/dialog`) | `#e6edf3` |
| Secondary text | `--ink-soft`, `--muted-dialog` | `#a3b1c2` |
| Muted text, captions, placeholders | `--muted`, `--muted-1`, `--chart-label` | `#8391a3` (4.7:1 or more on every surface) |
| Links, selected icon / text, active | `--link`, `--select-fg`, `--select-icon`, `--active-fg`, `--hover-fg` | `#2fe0b4` (hover `#03ad86`) |
| Selected / active background | `--select-bg`, `--active-bg`, `--menu-on` | `rgba(3,173,134,.14)` (ring `.45`, hover `.08`) |
| Success · warning · danger · info | `--success` · `--warning` · `--danger` (and `--eit-danger-strong`) · `--info` | `#22c55e` · `#f59e0b` · `#f87171` · `#38bdf8` (text and icons; 4.5:1 or more, also on their tints) |
| Fills that carry white text | `--danger-fill`, `--danger-fill-strong` · `--green-fill`, `--grad-brand` | `#c81e1e` · `#007a50` (gradient `#007a50` → `--eit-teal`); white text 5.4:1 or more. Light values: `--danger`, `--eit-danger-strong`, `--eit-green` (unchanged) |
| Tints (chip / note backgrounds) | `--tint-*` | the status colour at 14% alpha (violet 16%); their text (`--on-tint-*`) is the status colour |
| Vehicle status "No Transmit" | `--vs-notrans` | `#d0d7de` (black would vanish on dark) |
| Vehicle status "Stopped" | `--vs-stop` (also `--hue-red`) | `#ef4444` (`#c3161a` is under 3:1 on dark) |
| Chart bars (the chart theme) | `--chart-bar` · `--chart-bar-on` · `--chart-value` · `--chart-label` | `#1f7a66` · `#03ad86` · `#a3b1c2` · `#8391a3`; every series colour keeps at least 3:1 against `--surface` |
| Shadows | `--shadow-*` | `0 8px 24px rgba(0,0,0,.45)` (cards: `0 2px 10px rgba(0,0,0,.3)` + 1px `#263140` ring) |
| Scrim | `--scrim` | `rgba(0,0,0,.6)` |
| Pop-up glass in the side menu's navy (26 Dec 2026, Heeba): dialogs (`.ui-modal`), My Profile / Settings and the products' side and centre pop-ups | `--glass-navy-panel` · `-head` · `-foot` · `-card` · `-ring` · `-field` · `-scrim` · `-scrim-blur` (with `--glass-blur`) | `rgba(1,21,44,.8)` · `rgba(1,21,44,.45)` · `rgba(1,21,44,.88)` · `rgba(255,255,255,.045)` · `rgba(255,255,255,.08)` · `rgba(11,37,64,.75)` · `rgba(0,0,0,.45)` · `blur(3px)`; the light theme's glass, in navy |

### 2.10 Theme mode and accent colour (Customer Apps)

**Theme mode.** Application Settings offers **Light / Dark / System** (System follows the computer's
setting and changes with it). The choice applies at once: `packages/ui/src/theme.ts` sets
`<html data-theme>` (and `data-theme-mode`, `color-scheme`, `<meta name="theme-color">`), keeps it in
this browser (`localStorage`: `app-theme`, `app-primary`) and sends a `themechange` event. An inline
script in `apps/customer-apps/index.html` applies the same choice before the stylesheets load (no
flash; keep it in step with `theme.ts`). After sign-in the account's saved settings
(`gps.user_settings`) win once per sign-in. Only the Customer Apps offer the choice
(`<html data-theme-switch>`); the Admin Console and Partner Portal stay light and hide the Appearance
card. Nothing stored: dark and the EIT green.

**Accent colour** (`<html data-accent>`; none = the EIT green of §2.1). Each accent replaces the brand
tokens (`--eit-green`, `--eit-teal`, `--eit-mint`, the selection and active tokens, `--link`,
`--focus-ring`, `--glow-brand`, `--chart-bar` / `--chart-bar-on`, `--nav-active-icon`; in dark also
`--grad-brand` and `--green-fill`). Status colours (§2.2, §2.4) never change. GPS Vehicle Tracking and
Fleet Management keep their approved designs' brand colours.

| Accent | Light: button → gradient end · bright / focus · link | Dark: link · chart bar | Checked (white on button · gradient end · focus · link) |
|---|---|---|---|
| Green (default) | §2.1 values | §2.9 values | as §2.9 |
| Blue (28 Dec 2026) | `#3f78e0` → `#12317e` · `#6b9af0` · `#1d4ed8` | `#8ab4ff` · `#3a68bf` | 4.2:1 · 11.9:1 · 2.8:1 · 6.7:1 |
| Purple (red, 28 Dec 2026) | `#f45a3a` → `#9e1b1b` · `#f66b60` · `#b71c1c` | `#ff8a80` · `#a63a33` | 3.7:1 · 5.6:1 · 3.0:1 · 6.6:1 |
| Orange (28 Dec 2026) | `#f97316` → `#a8380c` · `#fa8938` · `#c2410c` | `#fdba74` · `#a8582a` | 2.8:1 · 6.5:1 · 2.4:1 · 5.2:1 |
| Teal (28 Dec 2026) | `#3f8dbd` → `#1d4157` · `#5fa8d6` · `#2b6a90` | `#8ec1e3` · `#2b5e7e` | 3.6:1 · 10.8:1 · 2.6:1 · 5.9:1 |
| Pink (28 Dec 2026; tints deeper 29 Dec) | `#f08080` → `#b85c6a` · `#e98c8c` · `#9e3f4e` | `#f4b3b3` · `#9a5560` | 2.4:1 · 4.4:1 · 2.4:1 · 7.0:1 |

24 Dec 2026 (Heeba): each accent's fills (button and gradient, bright tone, focus, glow; the dark gradients too) are exactly its Application Settings swatch (`SWATCHES` in `packages/auth/src/account/SettingsPanel.tsx`), so the colour picked is the colour shown; every accent gradient keeps a visible light → dark step (end at least 1.8:1 darker than the start, like the green's 2.2:1), so Purple and Orange end darker than first chosen (#8514db → #580d9c, #d18305 → #9c6204) and no longer look like a flat colour; links and selected text keep a darker shade of the same colour (4.5:1 or more). Orange and Teal buttons carry white text below 4.5:1, as the green button (3.7:1) does.

Light selection tints: blue `#e8f0ff`, purple `#fdecea`, orange `#fff2e8`, teal `#e5f7f7`, pink `#fbdede` (selected text
on them 6.6:1 or more). Dark selection tints: the bright tone at 28% (ring 60%, hover 8%; raised from 14–16% / 45% on 28 Dec 2026, Heeba: selected theme colours were too faint).

## 3. Typography

Font: **Instrument Sans** (`--font`), weights 400–700 loaded from Google Fonts.

| Token | Size | Use |
|---|---|---|
| `--text-xs` | 10px | Badges, tiny captions |
| `--text-sm` | 11px | Small grey text (`SmallText xs`), table meta |
| `--text-md` | 12px | Default UI text, labels, `SmallText` |
| `--text-note` | 12.5px | Use / avoid notes, toast descriptions |
| `--text-base` | 13px | Body copy, sub-headings, descriptions |
| `--text-lg` | 14px | Card titles, emphasised text |
| `--text-xl` | 16px | Dialog / drawer titles |
| `--text-h2` | 18px | Section heading (700, letter-spacing -0.01em) |
| `--text-kpi` | 24px | KPI numbers; page heading (600) |

| Token | Weight | Use |
|---|---|---|
| `--weight-regular` | 500 | Body text (the design's "regular" is 500) |
| `--weight-medium` | 600 | Labels, buttons, page heading |
| `--weight-bold` | 700 | Headings, KPI values |
| `--weight-heavy` | 800 | Rare emphasis (rank numbers) |

## 4. Spacing, radii, sizes

| Spacing | `--space-1` | `--space-2` | `--space-3` | `--space-4` | `--space-5` | `--space-6` | `--space-7` | `--space-8` |
|---|---|---|---|---|---|---|---|---|
| px | 4 | 6 | 8 | 10 | 12 | 16 | 20 | 24 |

| Radius | Value | Use |
|---|---|---|
| `--radius-xs` | 6px | Small chips, icon buttons |
| `--radius-input` | 7px | Inputs |
| `--radius-sm` | 8px | Buttons |
| `--radius-md` | 10px | Menus, small cards |
| `--radius-panel` | 12px | Panels, cards |
| `--radius-lg` / `--radius-tile` | 14px | Tiles |
| `--radius-xl` / `--radius-dialog` | 16px | Dialogs, drawers |
| `--radius-pill` | 999px | Pills |

Control heights: `--ctl-h-toolbar` 20, `--ctl-h-compact` 26, `--ctl-h-sm` 28, `--ctl-h-md` 32, `--ctl-h-default` 34, `--ctl-h-map` 36, `--ctl-h-lg` 40 (px). Buttons: `sm` 28, `md` 34, `lg` 40.
Icon sizes: `--icon-xs` 12, `--icon-sm` 14, `--icon-md` 16, `--icon-lg` 18, `--icon-xl` 20 (px).
Layout: `--rail-width` 56px, `--rail-width-open` 224px. Rail `look="grouped"` (EIT Smart Track sidebar, GPS Vehicle Tracking): `--rail-width-wide` 76px, `--rail-width-wide-open` 206px, 70px brand row with the EIT logo, 39px items (`--radius-sm`), full-width dividers between sections, 24/7 Support card at the bottom when open.

## 5. Elevation, rings, layers, motion

| Token | Use |
|---|---|
| `--shadow-hairline` | Barely lifted (chips, small tiles) |
| `--shadow-panel` | Panels |
| `--shadow-card-app` | App cards (shadow + 1px ring) |
| `--shadow-selected` | Selected tile |
| `--shadow-map-ctl` | Map buttons |
| `--shadow-dropdown` (= `--shadow-menu`, `--shadow-popover`) | Menus, popovers |
| `--shadow-toast` | Toasts |
| `--shadow-editbar` | Bottom edit bar |
| `--shadow-dialog` | Dialogs |
| `--focus-ring` (= `--ring-brand`) | Keyboard focus: inset 1.5px mint |
| `--ring-input` / `--ring-error` | Input outline / error outline (1.5px) |
| `--ring-control`, `--ring-card` | Control and card outlines |
| `--scrim` | `rgba(1,21,44,.45)` behind every overlay |
| `--glass-fill`, `--glass-blur` | Frosted map overlays |

**Layers (the only z-index values):** `--z-map-layer` 2, `--z-map-ctl` 4, `--z-sticky` 6, `--z-dropdown` 40, `--z-drawer-scrim` 59, `--z-drawer` 60, `--z-toast` 400, `--z-modal-scrim` 2000, `--z-modal` 2001, `--z-tooltip` 9999.

**Motion:** `--dur-fast` 0.15s (hover, press), `--dur-base` 0.3s (open, slide), `--ease-std` ease. Respect `prefers-reduced-motion`: no pulsing, scrolling or sliding when it is set.

## 6. Component look (summary)

The full list with props is in the catalogue; these are the visual rules every component keeps.

- **Buttons:** one primary per surface (brand gradient, white text); secondary for Cancel / Back; solid danger (`--danger-strong`) only inside a confirmation; heights 28 / 34 / 40.
- **Inputs:** white, `--ring-input`, `--radius-input`, mint `--focus-ring`; error = `--ring-error` + red helper text; read-only looks like plain text until **Edit**.
- **Cards and panels:** white, `--radius-panel`, `--shadow-card-app`; optional icon tile + title + grey subtitle.
- **Tables / data grids:** mint header (`--grid-head`), `--divider` rows, numbers right-aligned and tabular, 10 rows per page by default.
- **Chips and pills:** a tint + its text colour from §2.4, or a hue; `--radius-pill`.
- **Dialogs and drawers:** `--radius-dialog`, `--shadow-dialog`, `--scrim`; Esc and click outside close.
- **Toasts:** top right, at most 4, 4 s (errors 6 s, with Neon's exact error text).
- **Page header:** one thin row (~40px), title `--text-kpi` / 600; page actions sit next to the content, not in the header.
- **Demo data** is labelled as demo on the screen (root `CLAUDE.md` §8).

## 7. Checklist before finishing any UI change

- [ ] Component taken from `@iotify/ui` (or added there first, with a catalogue entry).
- [ ] No raw colour, font size, font weight, spacing, radius, shadow or z-index outside `tokens.css`.
- [ ] Colours come from tokens or hue names; no blends or new shades.
- [ ] Status colours match §2.2 everywhere on the screen.
- [ ] Focus ring visible, reduced motion respected.
- [ ] If a token was added or changed: Design System file, `tokens.css` and this file updated together.
