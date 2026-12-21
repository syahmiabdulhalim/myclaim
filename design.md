# Design: GaMaWorks Insurance claims

The locked system. Every Hallmark run reads this first and the four screens share it. Change it on purpose; the file is the rule.

## System
- Genre: modern-minimal
- Shape: app screen (login, claimant, staff, manager), restyled with each screen's layout kept
- Theme: brand. GaMaWorks Insurance logo: the shield's green is the accent and the header field, the wordmark's navy is the ink (see "Brand and states" below)
- Axes: light/grotesk-sans/chromatic-green · posture: committed (the header bar is the one field of colour)

## Tokens
`frontend/src/tokens.css` is the source of truth (Tailwind 4 `@theme static`, so each is a utility: `bg-paper`, `text-ink`, `border-rule`). The roles:
```css
--color-paper: oklch(98.6% 0.003 262);  --color-paper-2: oklch(96.4% 0.005 262);  --color-paper-3: oklch(93.2% 0.008 262);
--color-ink: oklch(26% 0.035 262);  --color-ink-2: oklch(38% 0.03 262);  --color-muted: oklch(48% 0.022 262);
--color-rule: oklch(88.5% 0.008 262);  --color-rule-2: oklch(62% 0.014 262) (field edges, 3:1);
--color-accent: oklch(47% 0.085 158);  --color-accent-2: oklch(39% 0.075 158) (hover);  --color-accent-ink: oklch(99% 0.004 158);
--color-field: oklch(33% 0.06 160) (header bar);  --color-focus: oklch(52% 0.1 230);  --color-error / -success / -warn / -warn-ink as declared;
--font-display / --font-body: "IBM Plex Sans", ui-sans-serif, system-ui, sans-serif (400, 500, 600);  --font-mono: "IBM Plex Mono" (claim numbers only);
--radius-card: 6px;  --radius-control: 4px;  --shadow-card / -pop / -bar: ink-tinted lifts;  --rule-hair: 1px;
```
Type scale is the app scale (1.2 ratio from 16px). Figures that compare use tabular numerals.

## Where colour goes
Green means "act here": the primary button (one filled per screen region), the row's forward step (`.btn-next`, outlined), the current step on a claim's path, the active side bar item. Brick (`--color-error`, `.tag-alert`) means "this is late or urgent": High priority, an overdue SLA, a non-zero overdue count. Statuses are neutral tags, except Pending info (warn), Approved (good), Rejected (bad), Settled (ink).

## Controls
Component classes in `frontend/src/styles.css`, all eight states:
- `.btn` 40px, `.btn-sm` 32px · `.btn-primary` accent fill · `.btn-next` accent outline · `.btn-quiet` text · `.btn-danger` / `.btn-good` coloured text
- `.field` / `.field-sm` match the button heights; focus is an inset outline, never a border swap
- `.tag` (+ `-strong`, `-alert`, `-warn`, `-good`, `-bad`, `-quiet`), sentence case via `codeLabel()`
- `.table` sentence-case heads, horizontal rules only · `.panel` hairline surface on the `paper-2` page · `.entry` rows inside a panel, never a box in a box

## Motion
- Character: still in the app. Colour and a 1px press only, `--dur-micro`; skeleton rows breathe while loading. The about page alone has an entrance (see below). Reduced motion ends everything at once.

## Exports
`frontend/src/tokens.css` (Tailwind 4). DTCG or shadcn blocks on request.

## Signature and flow (unslop pass, 2026-12-21)

- The claim number is the stamp: `.table .id` sets it in IBM Plex Mono 500 (`--font-mono`) on every screen. Nothing else uses mono.
- Copy is sentence case with no trailing period on labels, buttons and one-line messages. Codes never show raw: run them through `codeLabel`.
- Lists link each claim to its file, `/claims/:id`: status path, what happened, requests for information, documents, history, and for staff the reserve ledger, triage and the actions. List rows keep only the first move (Pick up) and Open. Manager accounts live on their own page, `/manager/users`, under Users in the side bar.
- Signed in, the frame is the red header over a 240px side bar of places (by role) and the work area; under 64rem the side bar becomes a row of links under the header. Signed out (about, login) there is no side bar.
- Actions that cannot be undone (reject, settle) arm on the first click and commit on the second. No browser dialogs (`prompt`, `confirm`, `alert`).
- Submit buttons disable and say what is happening while the request runs, then a status line confirms the result.

## Components, icons and elevation (2026-12-21)

- Reusable pieces: `app-header` and `app-side-nav` (`src/app/layout/`), `app-table-card` (every data table sits in one; a `toolbar` slot holds search and filters), `app-icon` and `button[appIconBtn]`/`a[appIconBtn]` (`src/app/core/ui/`).
- Icons are Lucide paths (ISC) in `icon.component.ts`; add a name there to use a new one. Stroke 1.75, 16 to 18px, in the text colour; the side bar's active and hovered icons take the accent.
- Row actions are icon-only buttons with a required `label`: it is the accessible name and the tooltip on hover and keyboard focus. Primary and form actions keep their words, with an icon in front (Add user, Add entry, Upload a file, Pick up on the claim file).
- Elevation replaces the old flat rule: cards, table cards and icon buttons carry `--shadow-card`, tooltips `--shadow-pop`, the sticky red header and the side bar `--shadow-bar`. Shadows are ink-tinted, never coloured.
- There are no edit or delete actions: claims change only by status moves, and the ledger is append-only. The `edit` and `delete` icons exist for when such actions are built.

## Brand and states (2026-12-21)

- Brand: GaMaWorks Insurance. The logo's shield green is the accent and the header field, the wordmark's navy is the ink; neutrals carry a trace of the navy (hue 262). This replaces the earlier AIA red.
- The mark is redrawn as line SVG in `core/ui/logo-mark.component.ts` (and `public/favicon.svg`), stroked in `currentColor`: white on the green bar, accent green on sign-in.
- Overdue and High priority take `--color-error` (`.tag-alert`), never the accent: green reads as fine.
- Every table body has three states before its rows: skeleton rows on first load, a load error with Try again (`app-table-state`), and the empty message. A strip under the header says when the browser is offline.
