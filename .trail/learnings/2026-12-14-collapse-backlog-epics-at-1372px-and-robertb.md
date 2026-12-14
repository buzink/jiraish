---
title: Collapse backlog epics at 1372px and anchor sr-only table headers
author: RobertB
date: 2026-12-14
branch: main
id: l-e7513a55
scope: repo
status: active
src: agent
touches:
  - public/app.js
  - public/index.html
  - public/styles.css
---

## Decided
- Collapse the Backlog Epics & features panel behind `#backlogHierarchyToggle` at `max-width: 1372px` (`72px` main padding + `300px` sidebar + `16px` gap + `966px` table `min-width` + `2px` border + `16px` scrollbar headroom) via a dedicated `backlogCollapseQuery`, instead of waiting for `mobileLayoutQuery` (`560px`). Otherwise the table clips between `1355px` and `861px` and drops below an expanded two-column epics panel between `860px` and `561px`.
- Keep `.backlog-table-wrap` horizontally scrollable on mobile (`<= 560px`), give `.backlog-table-wrap` and `.backlog-table th` `position: relative`, give `.backlog-content` `min-width: 0`, and wrap `.backlog-group > header` on small screens so sprint titles are never crushed or clipped.

## Tried and ruled out
- Keeping `backlogHierarchyToggle` inside `applyMobileDisclosures(mobileLayoutQuery)`: resizing across `560px` would reopen or fight the `1372px` backlog collapse state.
- Relying on `html, body { overflow-x: hidden; }` alone on mobile: without `position: relative` on `.backlog-table-wrap` / `.backlog-table th`, `<span class="sr-only">Actions</span>` (`position: absolute`) escapes the scrollable table into the initial containing block and expands the mobile layout viewport (`window.innerWidth` and `documentElement.scrollWidth`) to `796px` on a `390px` screen.

## Watch out
- Keep `backlogCollapseQuery` in `public/app.js` and `@media (max-width: 1372px)` in `public/styles.css` in sync whenever `.backlog-table` `min-width` or `.backlog-layout` sidebar width changes (`tests/backlog-responsive.test.cjs` enforces this).

In the code: `public/app.js` (`backlogCollapseQuery`, `applyBacklogSidebarDisclosure`, `selectBacklogFeature`), `public/styles.css` (`.backlog-content`, `.backlog-table-wrap`, `.backlog-table th`, `@media (max-width: 1372px)`, `@media (max-width: 560px)`), `public/index.html` (`?v=` cache versions), `tests/backlog-responsive.test.cjs`.
