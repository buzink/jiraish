---
title: Keep local preview servers reachable after the chat turn ends
author: RobertB
date: 2026-12-14
branch: main
id: l-6c9aac9d
scope: repo
status: active
src: agent
touches:
  - README.md
---

## Decided
Local preview servers shared with the user must stay reachable after the assistant ends its turn. Start them independently of the chat process, then verify the URL from a separate command before sharing it. The user explicitly asked to keep this lesson in this repository.

## Tried and ruled out
A foreground Python HTTP server was reachable during the turn but stopped before the user opened the link. A second attempt with nohup and disown also disappeared before a subsequent request. A successful HTTP response in the starting tool call does not prove that the server survives the chat process lifecycle.

## Watch out
On this macOS setup, launchctl submit started a server outside the chat process lifecycle. A later command confirmed that launchd still listed its PID and that the URL returned HTTP 200 with the exact prototype HTML. Use an explicit directory, loopback binding and a unique job label; retain the label so the preview can be stopped when no longer needed. HTTP verification does not replace checking the actual UI in a browser.

In the code: README.md documents serving the static public directory. For the separate release-help prototypes, the working command was launchctl submit -l nl.jiraish.release-help-preview -o /private/tmp/jiraish-release-help-server.log -e /private/tmp/jiraish-release-help-server-error.log -- /opt/homebrew/Caskroom/miniconda/base/bin/python3 -m http.server 8081 --bind 127.0.0.1 --directory /private/tmp/jiraish-release-help-prototypes. Verify http://127.0.0.1:8081/ from another tool call and compare its response with the intended HTML. Stop this job with launchctl remove nl.jiraish.release-help-preview when the preview is no longer needed.
