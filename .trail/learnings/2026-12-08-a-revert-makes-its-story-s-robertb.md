---
title: "A revert makes its story's older commits safe while newer work follows normal release rules"
author: RobertB
date: 2026-12-08
branch: main
id: l-4557e4bc
scope: repo
status: active
src: agent
touches:
  - public/app.js
  - public/index.html
---

## Decided
The user explicitly treats a commit whose message starts with the word Revert (case insensitive) as safe for ACC and PRD, even without a finished story. It also makes all older commits for its linked stories safe, across unrelated rows and older loaded pages. Newer commits for those stories still use the ordinary rules. Show a green Reverted status on the revert and covered story statuses.

## Tried and ruled out
Applying the existing whole-story grouping rule unchanged would let a newer unfinished commit invalidate the revert and its older history, undoing the requested exception. Exclude reverted story associations from both sides of that grouping check. For a commit linked to multiple stories, only the reverted associations bypass status checks; other stories must still be ready.

## Watch out
This is the user's release convention, not a reconstruction of Git patches: do not infer which lines a revert actually removes. Scope it to the repository's newest-first list and the leading word Revert in the commit message. Other rules for already deployed commits, AB#0000 and safeToDeploy remain intact. The browser check used local fixtures through Releases and Show more; it did not verify live GitHub or Azure DevOps data.

In the code: public/app.js latestCommitReversions, latestSafeCommitSha, createLatestCommitRow; regression checks: node --test tests/release-commits.test.cjs.
