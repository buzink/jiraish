---
title: A commit with a work item is only safe to release when every commit of that work item in the list is safe
author: RobertB
date: 2026-12-07
branch: main
cost: { minutes: 1, tokens: 117742 }
id: l-134f5714
scope: repo
status: active
src: agent
touches:
  - public/app.js
---

## Decided
The user set the rule for "Which commit is safe to release?" on the Releases page: a story's or bug's commits go together. Example: d9574038 (story 8439, Ready for release to accept) was marked Latest safe ACC, while a newer commit of 8439 (13625f6b) sat above an unsafe commit (8321, Test on dev). Releasing d9574038 would ship half of 8439, so the safe run now ends just below it.
In the code: latestSafeCommitSha in public/app.js first finds the safe run from the oldest commit up as before, then shrinks it until no commit in the run shares a work item with a commit above it. Repeat until stable, since a shorter run can split another work item.

## Watch out
Commits already on the target environment stay safe (earlier learning), so they never shrink the run. Only commits loaded in the list count: a newer commit of the story beyond "Show more" is not seen. AB#0000 and safeToDeploy commits have no work items, so the rule does not touch them.
