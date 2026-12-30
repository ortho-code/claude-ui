# Changelog

This plugin's changes, in the form of [Keep a Changelog](https://keepachangelog.com).

## Unreleased

## 0.6.0 — 2026-12-30

### Added

- The pages claude publishes as artifacts, with its Artifact tool or from files through the artifacts MCP server, show on the session's row, counted, and in its options, and `has:claude-ui/artifacts/artifact` finds the sessions with one.
  Picking one opens it in the Editor, drawn from the file it was published from, or opens its page on claude.ai from the button beside it.
  A page in the Editor loads scripts, stylesheets and fonts only from its own folder and the hosts the plugin's README lists.
