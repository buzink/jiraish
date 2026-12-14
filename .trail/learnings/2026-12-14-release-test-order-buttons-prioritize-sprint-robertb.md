---
title: Release test-order buttons prioritize sprint stories by closed multi-commit milestones
author: RobertB
date: 2026-12-14
branch: main
id: l-c7d2c4f0
scope: repo
status: active
src: agent
touches:
  - public/app.js
  - public/index.html
  - public/styles.css
---

## Decided
- The safe-to-release card on Releases has two buttons in the top-right (`Order ACC tests` and `Order PRD tests`), each opening a preview and confirmation dialog before saving order changes to Azure DevOps.
- Per repository, `releaseTestOrderMilestones` scans upward from `latestSafeCommitSha` and forms the smallest closed commit intervals so a story with multiple commits stays grouped with every story between its commits (mirroring `latestSafeCommitSha` and excluding reverted associations and already-deployed commits).
- Across multiple selected repositories, `releaseTestOrderStories` greedily schedules whichever next milestone requires the fewest additional untested stories.
- Within each affected sprint, `buildSprintReleaseTestOrderPlan` moves blocking stories to the top of that sprint in optimal test order using `PATCH /{team}/_apis/work/workitemsorder`, anchored against the team's requirement backlog IDs intersected with `fetchIterationStories` so other sprints keep their order.

## Tried and ruled out
- Combining ACC and PRD into a single button without confirmation: the user explicitly chose separate ACC and PRD buttons with a confirmation dialog before writing to Azure DevOps.

## Watch out
- The buttons stay disabled until commits and deployment environments finish loading, since `latestSafeCommitSha` depends on `entry.environments`.
- Unlinked commits without `safeToDeploy`, `storyOverride`, or `AB#0000` are hard blockers; commits above them are not reordered and a warning is shown in the dialog.
- Verified with local fixture data via Playwright (light/dark themes, multi-commit grouping, simulated `workitemsorder` PATCH) and unit tests; live Azure DevOps and GitHub calls were not executed.

In the code: public/app.js (`releaseTestOrderMilestones`, `releaseTestOrderStories`, `buildSprintReleaseTestOrderPlan`, `openReleaseTestOrderDialog`, `applyReleaseTestOrder`), public/index.html (`#latestCommitsOrderAcc`, `#latestCommitsOrderPrd`, `#releaseTestOrderDialog`), public/styles.css (`.release-test-order-*`), tests/release-test-order.test.cjs.
