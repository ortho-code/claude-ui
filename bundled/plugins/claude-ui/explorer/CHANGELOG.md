# Changelog

This plugin's changes, in the form of [Keep a Changelog](https://keepachangelog.com).

## Unreleased

## 0.6.0 — 2026-12-30

### Added

- The Explorer, moved here from the app, as a plugin the app ships.
  `plugins` in `settings.json` switches it off by its name, `claude-ui/explorer`, and a layout places it as `claude-ui/explorer/explorer`.

### Changed

- The repositories inside the folder the Explorer looks in are found when it first reads that folder, every hour while it is shown, and with **Find repositories again** at the end of the scope's menu, rather than on every read.
- The repositories inside the folder the Explorer looks in are found at any depth, where they were found only up to three folders down.
