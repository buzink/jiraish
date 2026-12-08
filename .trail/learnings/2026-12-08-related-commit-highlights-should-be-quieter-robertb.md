---
title: Related commit highlights should be quieter than the hovered row
author: RobertB
date: 2026-12-08
branch: main
id: l-92a40c79
scope: repo
status: active
src: agent
touches:
  - public/index.html
  - public/styles.css
---

## Decided
Use subtle neutral gray for related unsafe commits and soft blue-gray for the hovered row because the user found equally strong blue highlights confusing: the pointer location and story relationships need different emphasis. Preserve green on safe rows because it communicates release safety.

## Tried and ruled out
Equal saturated blue on both kinds of row was too intense and obscured which row the pointer was actually over.

## Watch out
Keep story matching unchanged because this request only changes visual hierarchy. Checked Releases with local fixtures in both themes and pointer exit.

In the code: public/styles.css latest-commits-table hover and is-story-hovered rules; public/index.html stylesheet cache version.
