---
title: Release instructions use the existing CMS configuration field
author: RobertB
date: 2026-12-14
branch: main
id: l-589045d8
scope: repo
status: active
src: agent
touches:
  - README.md
  - public/app.js
  - public/index.html
---

## Decided
The user identified the release notes field as “Configuratie en releasestappen (CMS, AddSearch, etc.)”. Show its content for both stories and bugs using the existing HTML field rather than creating a new release notes field.

In the code: Azure DevOps WISH exposes this field as Custom.ConfiguratieCMS, named “Configuratie CMS” in the field metadata for both User Story and Bug. normalizeWorkItemDetail maps it to releaseNotesHtml and renderWorkItemDetail displays it through the existing rich-content renderer.

## Tried and ruled out
Searching field metadata for release or release notes finds nothing. The visible form label differs from the field metadata name, so searching only for the visible wording misses the existing field.

## Watch out
Keep the original field reference unchanged. This request is for displaying the existing field, not creating a new Azure DevOps field or changing its content.
