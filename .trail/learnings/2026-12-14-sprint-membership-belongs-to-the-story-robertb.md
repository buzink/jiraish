---
title: Sprint membership belongs to the story or bug itself
author: RobertB
date: 2026-12-14
branch: main
id: l-35175af0
scope: repo
status: active
src: agent
touches:
  - public/app.js
  - public/index.html
---

## Decided
The user requires the sprint page and its type filter to show only stories and bugs whose own iteration matches the selected sprint. A task in that sprint must not pull in its parent from another sprint. Match the exact iteration path case-insensitively; a child iteration is not the selected sprint. Keep the existing story aliases from the sprint review (User Story, Product Backlog Item, Requirement).

## Tried and ruled out
Using every target from the Azure iteration relationship response admits tasks and out-of-sprint parents. Hiding tasks only at card rendering would leave incorrect filters and totals, so filter before caching and parent loading.

## Watch out
The shared iteration loader also feeds multi-sprint selections, reviews and roadmap data. Type options are derived from those items, and pruneFilters removes stale Task selections. Browser verification was blocked by the unavailable browser access host; regression tests use mocked Azure responses.

In the code: public/app.js fetchIterationStories, SPRINT_ITEM_TYPES, getFilterOptions, pruneFilters; tests/sprint-items.test.cjs.
