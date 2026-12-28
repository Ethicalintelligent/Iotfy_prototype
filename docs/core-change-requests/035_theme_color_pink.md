# Core change request 035: Pink primary theme colour

- **What** (migration `db/migrations/core/050_theme_color_pink.sql`): the check on
  `gps.user_settings.theme_color` also accepts `'Pink'` (was Green, Blue, Purple, Orange, Teal). No rows change.
- **Schema:** `gps` (existing table).
- **Why:** Heeba's request (28 Dec 2026, dev/heeba): a sixth theme colour, Pink (light #F08080 → dark
  #B85C6A), in Application Settings › Primary theme color.
- **Shared code:** `packages/ui` (`theme.ts` accent list, `tokens.css` `[data-accent='pink']`),
  `packages/auth` (swatch, colour names), `packages/data` generated types, `apps/customer-apps/index.html`
  (the no-flash theme script). Needs the core owner's approval, like every `packages/*` change.
- **Affects:** every application that offers the theme choice (the Customer Apps).
