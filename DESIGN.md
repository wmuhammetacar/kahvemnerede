# LUUQ Service Ritual

Register: product. Design guidance: Impeccable and Emil Kowalski.

## Scene and direction

Guests glance at a phone in a warmly lit cafe while cashiers repeatedly enter guest names under counter lighting. Managers scan service performance on a tablet or desktop; customers read their names from across the room. The current user direction extends the reference's warm black surfaces, gold actions and cream text to every screen, with deep green reserved for ready status.

Restrained palette adapted from the official brand: warm black, muted gold and cream. The official gold logo retains its original proportions. Tenant name, logo, messages and selected color retain priority on public surfaces. The cashier is name-only: no product selection, cart, prices or summary tiles. A guest's full name is the order key; same-name guests stay separate and are told apart by order time. Entry and scrollable queues fill the workspace.

## Source of truth

- `src/app/globals.css`: shared tokens, controls, page structure and responsive rules.
- `src/app/coffee-reference.css`: current application-wide dark/gold token overrides, shared sidebar, authentication and guest surfaces. Imported after globals, including in the global error boundary.
- `src/components/page-heading.tsx`: operational page title, section, description and actions.
- `src/components/panel-nav.tsx`: shared navigation and active-page semantics, including cashier links.
- `src/components/ritual.tsx`: official logo and authentication shell.
- `src/components/public-branding.tsx`: tenant identity on light and dark guest surfaces.

New screens use these primitives rather than inventing another palette or control style. Tailwind is used for composition; semantic utilities resolve to the same CSS variables. Do not reintroduce raw `stone-*`, `amber-*` or `emerald-*` UI colors. Operational pages use the full available width and a shared 225px sidebar (170px on tablet), switching to a three-column navigation grid on phones. QR print output stays light.

## Tokens and roles

| Role | Token / usage |
| --- | --- |
| Page background | `--surface-base`, `bg-canvas` |
| Raised input / editor | `--surface-raised`, `bg-paper` |
| Secondary layer | `--surface-soft`, `bg-soft` |
| Main / supporting text | `--text-primary`, `--text-secondary`, `text-ink`, `text-muted` |
| Dividers | `--border-soft`, `border-line` |
| Primary action | `--action-primary` (gold), `--action-hover` (light gold), dark action text |
| Focus / text links | `--focus-ring`, `--luuq-accent` (gold) |
| Waiting / ready / danger | `--status-waiting`, `--status-ready`, `--status-danger` |
| Status backgrounds | `--surface-warning`, `--surface-success`, `--surface-danger` |
| Operational width | Available viewport minus shared sidebar and page gutters |
| Gutter | `--page-gutter`: 32px desktop, 16px mobile |
| Controls | `--control-height`: at least 44px; 8px shared control radius |

Shared tokens use OKLCH. Status is always accompanied by text. Tenant color presets use lighter foregrounds on dark surfaces. True white is reserved for QR code reproduction and print.

## Typography and spacing

Inter with native sans fallback for controls, navigation, operational headings and data. Georgia for guest editorial headings and the authentication brand statement; no additional display-font download. Numbers use tabular figures. Operational page headings are 28px desktop and 24px mobile, body and supporting copy 14–16px, eyebrow labels 11px. Avoid uppercase control labels and monospace prose.

Compose using the four-pixel spacing scale. Page headings separate context from actions, filters precede results, and lists use dividers instead of nested cards. Settings use two-column fields on larger screens and one column on phones. Navigation wraps into a predictable three-column mobile grid.

## Component vocabulary

- Actions: `btn` plus `btn-primary`, `btn-ghost`, `btn-ready` or `btn-danger`; `btn-sm` retains the 44px touch target.
- Forms: `field-label`, `field-input`. Inputs use 16px text to avoid mobile focus zoom; disabled and invalid states share tokens.
- Feedback: `notice notice-danger|success|warning`, with `role="alert"` or `role="status"` as appropriate.
- Loading: static `skeleton` shapes with an accessible loading label. Busy buttons retain readable action text.
- Data: `data-table`, `report-section`, `chart-column`, `chart-bar`; chart axes share a baseline and bars expose text alternatives.
- Range selection: `segmented-control` with `aria-pressed`.
- Print: `print-card`, with screen-only navigation and content hidden.

The same vocabulary covers login, password changes, cashier, history, reports, branches, staff, settings, tracking, pickup display, missing branch links, 404 and global errors.

## Interaction and motion

Cashier and keyboard actions are instant. Rare status entry and toast transitions use transform/opacity only, 150–180ms, with `cubic-bezier(.22, 1, .36, 1)`. Respect reduced motion. No decorative gradients, breathing ornaments, asymmetric cards or custom scrollbars. Focus stays visible, zoom stays enabled, and mobile targets are at least 44px high.

Preserve Name+Enter, branch QR plus the guest's name, eight-second undo, explicit notification permission and the live connection recovery flow. The cashier queue and tracking screens show each guest's full name with the order time, never a number. The public pickup display shortens to first given name plus surname initial ("Ayşe Y.") for privacy while still disambiguating same-name guests by order time.

## Verification

`tests/ui/design-system.spec.ts` covers nine routes at 390, 768 and 1440px, active navigation, overflow, control target sizes and keyboard use of the inline branch editor. `tests/ui/service.spec.ts` covers 20 consecutive keyboard-created names, a 30-order scrollable queue, mobile connection loss/recovery and twelve pickup names on a 1920×1080 display. `tests/ui/customer-lookup.spec.ts` covers name validation, single-match redirect and same-name disambiguation.

These run against `scripts/luuq-preview.mjs` using isolated API fixtures. Screenshots are written to `test-results/luuq-ui/`; QR screenshots use an explicitly labelled fixture rather than a real branch QR. These checks validate UI behavior, not live backend integration or a complete accessibility audit.

The suite is split by risk: `pnpm test` runs mocked unit tests with no database, `pnpm test:integration` runs the real-database order and branch tests against a guarded `*_test` database, `pnpm test:ui` runs the isolated browser suite including `tests/ui/a11y.spec.ts` axe scans of nine routes, and `pnpm test:e2e` spins up a disposable database, seeds it, builds and runs the end-to-end flows. `scripts/test-db-guard.ts` refuses production database URLs, and `pnpm test:coverage` enforces the coverage floor.

Earlier brand provenance and task evidence: `docs/GOREV-107.md`.
