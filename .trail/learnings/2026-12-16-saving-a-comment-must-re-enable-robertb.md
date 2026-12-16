---
title: Saving a comment must re-enable the comment toolbar and view tabs
author: RobertB
date: 2026-12-16
branch: main
id: l-494c5809
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - public/app.js
  - public/index.html
---

## Decided
resetCommentComposer calls setCommentComposerBusy(false) so every composer control (input, view tabs Preview/HTML/Markdown, formatting buttons, Cancel, Save) is enabled again after a save.

## Watch out
After a successful save, resetCommentComposer hides the form before the submit handler's finally block runs, and that block only resets the busy state when the form is still visible. Before this fix the reset re-enabled the input and the Save/Cancel buttons by hand but not the tabs and formatting buttons, so after posting one comment the next new comment could be typed but Bold, lists, HTML and Markdown did nothing (the buttons were disabled). If you add a control to the composer, disable and enable it in setCommentComposerBusy only.

When testing in the Playwright browser, the old app.js stays cached under its ?v= query; bump the version in index.html (or route app.js to the file) before checking a fix.

In the code: resetCommentComposer, setCommentComposerBusy, submitWorkItemComment in public/app.js; script version in public/index.html.
