# Docket — design direction

> Built from the project's own workflows. Every control calls a real endpoint; the v2 backend endpoints are additive.

## Who it is for and what they decide
- **Member** — "What do I do next, and what is already late?" They only ever move *their own* tasks one step forward.
- **Manager** — "Who is on what, what is late, and what do I assign next?" They add tasks, set repeats, read the report.

## Personality
Focused · precise · calm · tactile · quietly editorial.

## Visual premise: a working docket on paper
A docket is the list of things that must be dealt with, kept in order of urgency. The interface is that sheet: warm paper
surfaces, ink-black type, hairline rules instead of boxes, and one rule that never changes — **every task is in one of three
stages, and only its assignee moves it forward.**

## Hierarchy of the main screen (Docket)
1. **What is late / due today** — the list is grouped by urgency (Overdue, Today, Next 7 days, Later, Done), not by status.
2. **The next action** — one plain button per row ("Start" / "Finish"), only where the user is allowed to act.
3. **Everything else** — assignee, priority, repeat, stage word — in a quiet second line.

## Signature details
- **Stage glyph** — an empty, half-filled and filled circle. It is the same mark in the logo, rows, board lanes, the task sheet
  and the report, so the product's single rule is visible everywhere.
- **Priority is not status** — priority is three ascending bars (shape + word), stage is the circle (shape + word),
  lateness is vermilion text with an alert mark. They never share a colour or a shape.
- **Ledger report** — stage counts as ruled ledger lines with proportional hairline bars and a summed total, not stat cards.

## Tokens
| Role | Value | Notes |
|---|---|---|
| Paper / Sheet / Sunk | `#F2EEE4` / `#FBF9F3` / `#E8E2D3` | page / working surface / hover & wells |
| Ink / Ink-2 / Ink-3 | `#1D1B17` / `#4A453A` / `#625C4D` | text 14.8 / 8.2 / 5.7 : 1 on paper |
| Rule / Rule-strong | `#D6CFBF` / `#8C8370` | hairlines / control outlines (3.2 : 1) |
| Action | `#1D1B17` on `#FBF9F3` | typewriter-black primary button, 16.3 : 1 |
| To Do / In progress / Done | `#4A453A` / `#8A5200` / `#2A6339` | each ≥ 5.5 : 1 on paper |
| Late | `#AE2E16` (tint `#F6E2DB`) | ≥ 5.2 : 1 |
| Focus ring | `#1F4FD1` | 2 px, offset 2 px, on every interactive element |
| Type | Newsreader (display) + IBM Plex Sans (UI) | tabular numerals for dates and counts |
| Radius | 3 px controls, 6 px sheets and dialogs | no pills, no shadows except layers (sheet, dialog) |

## Design-system v2 refinements
The editorial-ledger direction is kept; v2 sharpens the craft rather than rebooting:
- **Paper with depth** — a fixed, barely-there warm grain on `body` plus a translucent, blurred masthead so content
  scrolls beneath the rule.
- **Type scale** — added `--t-2xs`, `--t-3xl`, `--tracking-caps` and a clamp-sized display page title; task titles
  use Newsreader on the docket and board so the list reads like a printed register.
- **Editorial labels** — every small heading/label uses the same tracked uppercase `.eyebrow` treatment; facts and
  ledger headers share it.
- **Tactile controls** — inputs have an inset hairline and soft focus halo; buttons lift by one pixel, press down on
  activation, and keep a visible focus ring. Primary action stays typewriter black.
- **Ruled surfaces** — login intro has a faint rule line every 2.6 rem, the summary uses middle-dot separators, and
  sheets/dialogs use the new `--lift-sm` / `--lift` layers.
- **Shared badges** — `.badge` plus late/done/doing/blocked variants for the v2 features (dependencies, activity,
  workload, share links).
- **Motion tokens** — `--dur-fast`, `--dur`, `--dur-slow`; all still collapse under `prefers-reduced-motion`.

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
