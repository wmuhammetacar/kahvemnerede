# GOREV 107: LUUQ Service Ritual

## BEFORE audit (recorded before application edits)

2026-09-09. Evidence: `screenshots/gorev-107/before/`, 96 screenshots (13 routes at 390x844, 768x1024, 1024x768, 1366x768, 1440x900, 1920x1080 plus 18 named states). All are MOCKED UI evidence, not authenticated/backend regression. Disposable source mirror excludes the proxy; production proxy is untouched. Browser intercepts every API request, database URL points to closed port 1. Initial captures redirected protected pages to login and were rejected and replaced. Final capture output: `before: 96 mocked screenshots; 0 overflows; 0 page errors`.

Scores are subjective visual/heuristic assessment, not accessibility certification. Order: brand, premium, hierarchy, typography, spacing, composition, interaction, operations, responsive, consistency. Contact sheet and representative full-size screenshots inspected. Interaction/operations scores assess visible affordances only, not executed workflows.

| Screen | B | P | H | T | S | C | I | O | R | Co |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Login | 1 | 2 | 4 | 4 | 5 | 3 | 5 | 5 | 6 | 4 |
| Change password | 1 | 2 | 5 | 5 | 5 | 4 | 6 | 6 | 6 | 4 |
| Cashier empty | 1 | 3 | 5 | 5 | 5 | 4 | 6 | 6 | 7 | 5 |
| Cashier waiting | 1 | 3 | 5 | 5 | 5 | 4 | 6 | 7 | 7 | 5 |
| Cashier ready | 1 | 3 | 6 | 5 | 5 | 4 | 6 | 7 | 7 | 5 |
| Track entry | 2 | 3 | 5 | 5 | 5 | 4 | 5 | 6 | 7 | 5 |
| Track waiting | 2 | 2 | 6 | 5 | 5 | 4 | 4 | 6 | 7 | 5 |
| Track ready | 2 | 3 | 7 | 6 | 5 | 5 | 5 | 7 | 7 | 5 |
| Track completed | 1 | 2 | 4 | 4 | 5 | 4 | 5 | 6 | 7 | 3 |
| Display empty | 2 | 3 | 3 | 3 | 4 | 3 | 5 | 4 | 7 | 5 |
| Display ready | 2 | 3 | 5 | 5 | 5 | 4 | 5 | 6 | 7 | 5 |
| Display 12 orders | 2 | 3 | 5 | 4 | 5 | 4 | 5 | 5 | 7 | 5 |
| History | 1 | 3 | 5 | 4 | 5 | 4 | 6 | 6 | 7 | 4 |
| Reports | 1 | 3 | 4 | 4 | 4 | 3 | 6 | 6 | 7 | 4 |
| Branches | 1 | 3 | 5 | 4 | 5 | 4 | 6 | 6 | 7 | 4 |
| Staff | 1 | 3 | 4 | 5 | 5 | 4 | 6 | 6 | 7 | 4 |
| Settings | 1 | 3 | 4 | 4 | 4 | 3 | 6 | 6 | 7 | 4 |
| Legacy track | 1 | 2 | 5 | 5 | 5 | 4 | 5 | 6 | 7 | 4 |
| Legacy display | 1 | 2 | 5 | 5 | 5 | 4 | 5 | 6 | 7 | 4 |

Findings: generic coffee emoji rather than official identity; very narrow centered cashier workspace; small status numbers on 1920 display; excessive repeated rounded containers; dark low-contrast supporting text; separate admin pages lose navigation context; password visibility control excluded from keyboard sequence; viewport disables zoom. QR image is intentionally blocked in visual fixture, so broken QR preview is not a production finding.

## Safety boundary

No production database writes, deploy, commit or push. Do not touch API, Prisma, authentication/security/session/tenant contracts, order transitions, hooks/SSE architecture, report calculations. Keep Number+Enter, QR+Number, 8-second undo, notification opt-in. Existing business records are not renamed. Untracked environment file and SQL backup are not inspected or changed.

## Brand evidence

User explicitly authorized official assets from https://luuqcoffee.com/. Homepage and `style13.css` inspected. Source palette: dark #3B2A26, gold #C69C6D, terra #A44A3F, cream #F5E9DC, mid #5C3D2E. Official transparent PNG visually inspected: gold LUUQ lettering, COFFEE ROASTERY, crescent motif, 370x189, 4067 bytes. No invented logo, photos or brand history. Product adaptation uses warm neutral surfaces and deep natural ready state rather than copying marketing gradients/video.

## Resumed verification (2026-09-09)

Fresh checks against the current worktree:

- `pnpm typecheck`: passed.
- `pnpm lint`: passed.
- `git diff --check`: passed.
- `pnpm exec vitest run tests/unit/validations.test.ts tests/unit/security.test.ts tests/unit/logo-security.test.ts tests/unit/backend-release.test.ts tests/unit/backend-reports.test.ts`: 5 files, 92 tests passed. These suites use validation functions or mocked database access.
- Vitest emitted a non-failing warning about future Vite native config loading of ESM syntax in `vitest.config.ts`; no configuration change was made as part of UI verification.

Existing evidence inspected, not rerun in this continuation:

- `screenshots/gorev-107b/results.json`: all 6 mocked captures passed, with no recorded browser errors, blocked requests or horizontal/vertical overflow. Covers empty/busy cashier at 1366x768, waiting/ready customer at 390x844, and 3/9-order displays at 1920x1080. This is fixture evidence, not backend or authentication coverage, and was not regenerated against the current worktree.
- `test-results/luuq-regression/.last-run.json`: records `passed` and no failed test IDs, but contains no test count or source revision. Do not treat this alone as a fresh full regression result. The associated config excludes `display-connection-limit.spec.ts`.

No build, database-backed unit suites (`orders`, `branch`), E2E run, production database access, deploy, commit or push was performed in this continuation. A fresh isolated backend/E2E run and current-worktree browser verification remain necessary before claiming full release verification. Existing environment and backup files were left untouched.

## Service usability pass (2026-09-09, subsequent session)

Current-source manual preview runs at `http://localhost:3081/login`, bound to localhost, using only the existing test database on port 5450. Login and `/api/health` were verified successfully. The production app on 3080 was not rebuilt or modified during this pass. No seed, reset or migration was run.

Reproduced and fixed:

- Keyboard-only cashier entry lost focus after the first successful submission: the input was disabled while the handler tried to focus it. The input is now read-only during submission, retaining focus without accepting edits to an in-flight number. The form exposes its busy state. Existing submission guards are unchanged.
- Guest tracking did not expose loss of the live connection. Waiting, ready and completed views now show a restrained status notice while disconnected, explaining that the last received state is shown and updates may be delayed. The waiting view no longer promises immediate updates during disconnection. This uses the existing hook's `connected` value; SSE, polling and notification behavior are unchanged.

Fresh verification:

- `pnpm exec playwright test --config scripts/luuq-ui.config.ts`: 5 passed. Tests cover 20 keyboard-only entries plus duplicate feedback/focus, a 30-order cashier with oldest-first waiting order and independently scrolling queues, mobile waiting/ready disconnection and recovery, and all 12 pickup tiles within a 1920x1080 viewport.
- Tests run against the disposable port-3108 mirror with database access disabled. All API requests are intercepted, unexpected requests are rejected and browser errors fail assertions. These are mocked UI tests, not authenticated end-to-end order or database verification.
- Screenshots in `test-results/luuq-ui/` inspected for the 30-order cashier, both mobile disconnected states and the 12-order display. Inter download failed in the disposable build, so visual evidence uses the font fallback and is not an exact production-font comparison. Actual across-room legibility still requires an on-site check.
- `pnpm typecheck`, `pnpm lint`: passed. The same 5 database-free Vitest suites: 92 tests passed.
- The existing backend E2E rapid-entry test now types through the keyboard and asserts focus instead of using `fill`, which would conceal this regression. That backend E2E suite was not rerun in this pass.

To rerun mocked UI checks, start `node scripts/luuq-preview.mjs` in one terminal, then run `pnpm exec playwright test --config scripts/luuq-ui.config.ts`. After source edits, synchronize the disposable copy with `node scripts/luuq-preview.mjs --sync`. The auth-bypass mirror is localhost-only and is not the user-facing manual preview.
