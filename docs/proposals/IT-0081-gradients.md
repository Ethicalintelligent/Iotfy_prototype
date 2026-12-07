# Proposal: wider, consistent use of the existing gradients (IT-0081)

**For:** the core owner (packages/ui, packages/app-kit, `docs/DESIGN_SYSTEM.md`) and the owners of each app.
**From:** aravind, 5 Dec 2026. **Status:** proposal, nothing applied outside the Partner Portal.

## Why
A requirement asked for "modern, subtle gradients across the whole application" while keeping the Vehicle Tracking template, its status colours and readable data screens. Project rules (root `CLAUDE.md` §3) allow only Design System values, and shared components and other apps belong to their owners. So this lists what exists and proposes where the existing gradients could also be used. No new colours are proposed.

## Gradients that already exist (`packages/ui/src/styles/tokens.css`, `DESIGN_SYSTEM.md`)
| Token | Colours | Used today for |
|---|---|---|
| `--grad-brand` | `--eit-green` → `--eit-teal`, 90° | Primary buttons, brand logo square, green avatar |
| `--grad-selected` (`--eit-grad-selected`) | `#0e8f5e` → `#0b6e58` → `#0a4f55` | Selected tiles |
| `--grad-warning`, `--grad-danger` | amber, red | Warning / danger tiles |
| `--tone-violet`, `--tone-blue`, `--tone-green`, `--tone-amber` | soft two-stop tones | Avatars |

## Proposed additional uses (existing tokens only)
| Where | Today | Proposal | Owner |
|---|---|---|---|
| Selected side-menu item (AppShell rail) | Mint background | `--grad-selected` with white icon and text | core (app-kit) |
| Selected summary card (`ak-hwkpi.is-on`, Admin Console and Partner Portal inventories) | Mint ring | `--grad-selected` background, white label and value | core (app-kit) |
| `IconTile variant="solid"` in dashboard summary cards | Flat hue | Matching `--tone-*` gradient per hue | core (ui) |
| Selected solution / product cards (wizards, My apps) | Mint ring | `--grad-selected` border-top strip (3 px) only | core (ui) |

## Kept unchanged on purpose
- Tables, inputs, filters, drawers and data-heavy pages stay flat (readability).
- Status colours (vehicle status, alert severity, connectivity) never become gradients.
- Customer Application screens follow their approved designs (§3a); they change only if their designs do.
- MVTS Partner screens follow the "MVTS - Configuration (28)" design, which already has its own gradients.

## If approved
One change in `packages/ui` / `packages/app-kit` plus the matching lines in `DESIGN_SYSTEM.md`; every app picks it up at once, so no app edits its own styles.
