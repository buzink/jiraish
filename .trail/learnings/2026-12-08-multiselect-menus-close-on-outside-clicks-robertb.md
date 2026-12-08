---
title: Multiselect menus close on outside clicks before other controls handle them
author: RobertB
date: 2026-12-08
branch: main
id: l-b15de1f9
scope: repo
status: active
src: agent
touches:
  - public/app.js
  - public/index.html
---

## Decided
Handle outside clicks for every multiselect in one document capture listener. Keep clicks inside the current menu untouched so selecting multiple options and using tag AND/OR controls still works.

## Tried and ruled out
Extending only the existing document bubble listener misses clicks on controls that stop propagation, including Create and other filter panels. Checking containment after a filter rerenders can also mistake a detached clicked checkbox for an outside click. Capture checks containment before those handlers run.

## Watch out
The Releases repository menu has no filter-menu class. Include the shared for-you-custom-tags-field details selector, which covers Releases and the For you tag, repository and author menus. Work-item tags use a custom control instead of details. Browser verification used temporary local fixture data without live API writes; selecting repository or author fixtures can hide the GitHub panel because no token is configured.

In the code: public/app.js document click listeners near the end; public/index.html app.js cache version.
