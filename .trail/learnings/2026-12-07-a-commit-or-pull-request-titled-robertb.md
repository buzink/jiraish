---
title: "A commit or pull request titled with AB#0000 counts as safe to release to ACC and PRD"
author: RobertB
date: 2026-12-07
branch: main
id: l-bee5f165
scope: repo
status: active
src: agent
touches:
  - public/app.js
  - public/index.html
---

## Decided
The user set the rule: on the Releases page ("Which commit is safe to release?"), a commit whose title or pull request title contains AB#0000 needs no work item and is safe to release. Unlike the safeToDeploy label (one step at a time), it is safe for both targets, ACC and PRD, also before the commit is on Acceptance. Any number of zeros matches (AB#0, AB#0000). It only applies to commits without a found work item: a real story on the commit or PR still decides.
The Status column shows "AB#0000" for such commits.

## Watch out
azureBoardIdsFromText drops ID 0, so these commits have no IDs; the marker is detected separately. Only the commit headline and PR titles are checked, not the commit body or PR branch name. trail check flags this change against the "environment rule", "title label" and "every safe commit" learnings; those are word overlaps, the change leaves them intact.

In the code: hasNoStoryMarker, loadLatestCommitsPage (noStoryMarker), latestSafeCommitSha, createLatestCommitRow in public/app.js; intro text in public/index.html.
