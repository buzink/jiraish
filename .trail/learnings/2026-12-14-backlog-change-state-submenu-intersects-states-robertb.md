---
title: Backlog Change state submenu intersects states across selected types and rebuilds on open
author: RobertB
date: 2026-12-14
branch: main
id: l-57eaeb73
scope: repo
status: active
src: agent
touches:
  - README.md
  - public/app.js
  - public/index.html
  - public/styles.css
---

## Decided
- The backlog row context menu includes a "Change state" submenu that works for single and multi-selected items.
- For mixed-type bulk selections (such as User Story + Bug), the submenu intersects the Azure DevOps work-item-type state lists so only states valid for every selected type are shown, and PATCHes skip items already in the chosen state.
- Backlog row submenus re-render choices on each open rather than caching once, because multi-select updates (`renderBacklogSelection`) do not rebuild row DOM.

## Watch out
- Hovering a submenu trigger fires `mouseenter` immediately before a mouse `click`, so clicking a trigger right after hover used to toggle the submenu closed. `openedByHoverAt` ignores clicks immediately following hover-open while keeping keyboard toggles working.

## In the code
- `public/app.js`: `createBacklogRow`, `createBacklogRowSubmenu`, `sharedWorkItemTypeStates`, `backlogStateChoices`, `updateBacklogItemState`
- `public/styles.css`: `.backlog-row-submenu-option .issue-state-dot`, `.backlog-row-submenu-empty.is-error`
- `tests/backlog-state.test.cjs`: unit tests for state intersection, selection state, and bulk PATCH filtering
