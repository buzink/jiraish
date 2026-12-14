---
title: Sprint board stories sort by Azure DevOps StackRank or BacklogPriority
author: RobertB
date: 2026-12-14
branch: main
id: l-03720fe9
scope: repo
status: active
src: agent
touches:
  - public/app.js
  - public/index.html
  - public/styles.css
  - tests/sprint-items.test.cjs
---

## Decided
- `fetchIterationStories` requests `Microsoft.VSTS.Common.StackRank` and `Microsoft.VSTS.Common.BacklogPriority`, normalizes them to `backlogOrder` in `normalizeWorkItem`, and sorts sprint stories ascending by `backlogOrder` (unranked items last, preserving relative order on ties).
- Backlog reorder actions (`moveSprintItemsToBacklogTop`, `dropBacklogItems`, `moveBacklogItemToPosition`) also sync `state.stories` and clear `state.iterationStoriesCache` via `applyReorderedBacklogIdsLocally` so switching to the Sprint board reflects the new order immediately.

## Tried and ruled out
- Relying on the order returned by `GET /_apis/wit/workitems?ids=...`: Azure DevOps returns batch work items sorted by `System.Id` ascending, which overwrote the backlog order on every sprint load or refresh.
- Calling the requirement backlog endpoint on every sprint load: adds extra API requests and omits Closed items, whereas adding `StackRank` and `BacklogPriority` to the existing `fields` query needs zero extra requests.

## Watch out
- `Number(null)` and `Number("")` evaluate to `0` in JS, while `0` is a valid rank; guard against `null`, `undefined`, and `""` before parsing `backlogOrder`.
- Verified with unit tests and Playwright fixture reload where `/wit/workitems` returns items sorted by ID ascending; live Azure DevOps was not queried directly.

In the code: public/app.js (`fetchIterationStories`, `normalizeWorkItem`, `applyReorderedBacklogIdsLocally`), tests/sprint-items.test.cjs.
