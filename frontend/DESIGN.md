# Docket — design direction: Night Dispatch

> Built from the project's own workflows. Every control calls a real endpoint; the v2 backend endpoints are additive.

## Who it is for and what they decide
- **Member** — "What do I do next, and what is already late?" They only ever move *their own* tasks one step forward.
- **Manager** — "Who is on what, what is late, and what do I assign next?" They add tasks, set repeats, read the report.

## Personality
Nocturnal · exact · composed · legible · quietly editorial. A working register kept on a night desk, not a dashboard.

## Visual premise
A docket is the list of things that must be dealt with, kept in order of urgency. **Night Dispatch** renders that idea as
a flat ink-and-bone register: warm soot/graphite surfaces, bone text, hairline rules instead of cards, mono indices, and
one highlighter-lime signal reserved for action, focus and the live mark. The organising rule never changes —
**every task is in one of three stages, and only its assignee moves it forward.**

What the look deliberately avoids: purple/blue gradients, glass blur, rounded bubbles, pill buttons, floating cards,
ornamental grids, glowing orbs, emoji, generic metric tiles and decorative charts. Depth is reserved for things that
actually sit above the page (task sheet, dialogs, toast); everything on the register is flat stock separated by rules.

## Hierarchy of the main screen (Docket)
1. **What is late / due today** — the list is grouped by urgency (Overdue, Today, Next 7 days, Later, Done), not by status.
2. **The next action** — one plain button per row ("Start" / "Finish"), only where the user is allowed to act.
3. **Everything else** — assignee, priority, repeat, stage word — in a quiet second line.

## Signature: Project Pulse
The task register is a living structure under pressure, so the page header carries a **Project Pulse**: one thin
vertical beat per task, ordered left to right from **overdue → blocked → in progress → to do → done**.

- **Encoding** — beat height encodes stage pressure (late tallest, then in progress, to do, done lowest); tone repeats the
  stage colour that is already paired with a glyph and word everywhere else; **blocked** is a hollow beat (outline only)
  so dependency pressure is visible without adding another colour.
- **Deterministic** — pure function `projectPulse(tasks, now)` in `frontend/src/domain/taskView.js`; ties sort by due
  date, title, then id, so the strip never reshuffles for identical data or between renders.
- **Honest** — it is not a chart of unsupported precision and it never replaces conventional counts. The exact numbers
  sit directly underneath in the `.summary` line (open, late, members), and the strip exposes one accessible
  `role="img"` label: `Project pulse: X open, Y late, Z blocked, W done.` A caption reads `Pulse`, appending `N blocked`
  only when blocked > 0. It is one small inline SVG-free flex strip, redrawn with CSS only (no animation library).
- **Twice** — the same component appears in the Workspace page header and on the public shared-project header so
  readers and managers read the same shape.
- Kept because it answers "where is the pressure?" in under a second without duplicating the report, and because its
  sorted beats make task pressure feel like a living register rather than a decorative sparkline.

## Signature details
- **Stage glyph** — an empty, half-filled and filled circle. It is the same mark in the logo, rows, board lanes, the
  task sheet and the report, so the product's single rule is visible everywhere. Info panels punch the glyph out with
  `--bg`, never white.
- **Three-beat brand mark** — a compact framed mark with three vertical stage beats (hollow, half, solid) beside the
  Docket wordmark, followed by a small lime square as the register's "live" tick.
- **Priority is not status** — priority is three ascending bars (shape + word), stage is the circle (shape + word),
  lateness is vermilion text with an alert mark. They never share a colour or a shape.
- **Index rail** — desktop navigation is a quiet left rail (`INDEX`) with CSS-counter indices `01 Docket … 05 Report`;
  active items get a lime hairline and a dark well, not a pill. On tablets it becomes a top register bar, on phones a
  bottom index with icon + word.
- **Ruled register report** — stage counts as ruled ledger lines with proportional hairline bars and a summed total, not
  stat cards; the stage ring is a stamped dial with a flat dial and hairline ring; the 7-day completion columns are
  plain bars that share a baseline.
- **Working sheet** — the task panel is a single sheet with a stage-coloured top rule, mono section labels and ruled
  comment entries; the dialog family uses a lime top lip.

## Tokens (`frontend/src/styles/tokens.css`, v3)
| Role | Value | Notes |
|---|---|---|
| Page / Rail / Surface / Sheet / Sunk | `#0c0f0d` / `#0a0d0b` / `#121613` / `#111512` / `#0e120f` | soot stock, flat |
| Ink / Ink-2 / Ink-3 / Ink-4 | `#f4f1e6` / `#c9cdc1` / `#a4ada1` / `#858e84` | 16.4 / 11.7 / 8.3 / 5.5 : 1 on page |
| Rule-soft / Rule / Rule-strong | `#1b221c` / `#29332b` / `#5f7263` | hairlines / control outlines (≥ 3 : 1) |
| Signal / Signal-hover / on-signal | `#d4f258` / `#e2fa82` / `#0b0f0a` | one highlighter-lime; 15.4 : 1 on signal |
| To Do / In progress / Done | `#8ec5e8` / `#f0b64d` / `#74c9a2` | each ≥ 8 : 1 on page; always shape + word too |
| Late / Late-strong | `#ff6b5e` / `#ff9b90` | strong text ≥ 8 : 1 |
| Focus ring | `var(--signal)` | 2 px, offset 2–3 px on every interactive element |
| Type | Bricolage Grotesque Variable (display) · Instrument Sans Variable (UI) · JetBrains Mono Variable (indices, dates, counts) | self-hosted via `@fontsource-variable/*` |
| Radius | 4 px controls, 6 px sheets/dialogs, 1–2 px beat/bar ends | no pills (`--r-pill` exists only as a legacy alias); no balloon cards |
| Motion | `--dur-fast` 120 ms, `--dur` 180 ms, `--dur-slow` 260 ms; ease-out | all collapse under `prefers-reduced-motion: reduce` |

Legacy token names (`--paper`, `--sheet`, `--sunk`, `--action`, `--focus`, `--glow`…) are kept as aliases mapped to the
Night Dispatch palette so no component references an undefined variable.

## Layout and responsive behaviour
- **Large desktop (≥ 961 px)** — fixed 15 rem left index rail; page content flows in one wide register; the task sheet
  sits as a sticky second column on wide screens.
- **Laptop** — sheet becomes a right-side drawer over the register with a scrim, full-height and scrollable.
- **Tablet (≤ 960 px)** — rail collapses to a sticky top register bar (brand, index tabs, tools); sheet is a drawer.
- **Phone (≤ 720 px)** — top bar keeps only brand and icon tools with accessible names; the `.views` nav docks to the
  bottom edge (bottom edge at the viewport bottom, `min-height: 4rem`), quick-add stacks into single-column fields, the
  filter panel is collapsible behind a **Filters** toggle, board lanes become a horizontal snap strip, the task sheet
  takes the full viewport width, and the toast lifts above the bottom nav. Docket rows recompose into a
  `stage / main / due+action` grid with no horizontal page scroll.
- **Touch** — header tools and nav targets grow to 44 px minimum on coarse pointers; the search `/` key hint is hidden.

## Accessibility
- WCAG 2.2 AA target: visible 2 px focus ring on every interactive element (including segmented radios and title
  buttons), 4.5 : 1 text contrast, ≥ 3 : 1 control boundaries.
- Information is never encoded by colour alone: stage = glyph + word + colour; priority = bars + word; blocked = badge
  with icon + text; late = alert icon + words; Project Pulse = ordered shape + accessible summary.
- Motion respects `prefers-reduced-motion`; dialogs are native `<dialog>`; toasts announce errors as alerts; skip link
  to the main content on every app page; reduced-chrome focus mode keeps a labelled quiet strip.
- axe-core (WCAG 2.1 A/AA on live dev pages) is part of the E2E suite and covers login, Docket, task sheet, board,
  inbox, report, workload, palette, share dialog, focus mode and the shared public page.

## Information architecture
`Docket` (grouped list) · `Board` (three stage lanes) · `Inbox` (notifications) · `Report` (managers only) ·
`Workload` (managers only). Project, filters, view, the open task, command palette, toast and focus mode live in
`Workspace`, so opening or closing a task never resets the user's context.
- **Task panel** carries the v2 activity timeline, dependency editor for managers, reopen action and repeat undo.
- **Command palette** (`Ctrl/⌘+K`) is the keyboard index over views, manager actions and tasks.
- **Share** (managers) opens a modal dialog for 7-day read-only links; `/s/:token` is a public, login-free read-only page.
- **Focus mode** (`f`) narrows the page to the Docket or Board and replaces masthead chrome with a quiet strip; `Esc`
  leaves it after closing any open sheet.

Deliberate omissions: creating projects or changing project members/settings (the API does not support them), monthly
recurrence, a project-wide activity feed (history is per task), moving a task backwards through the ordinary stage
action (reopening a Done task is the explicit Reopen/Undo action), and search/filters on the server (they run on the
loaded project tasks; workload and report come from their own manager endpoints).
