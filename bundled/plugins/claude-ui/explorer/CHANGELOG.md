# Changelog

This plugin's changes, in the form of [Keep a Changelog](https://keepachangelog.com).

## Unreleased

### Added

- The Explorer as a plugin the app ships, a project of its own, with its own version, licence, readme and changelog.
  `plugins` in `settings.json` switches it off by its name, `claude-ui/explorer`, and a layout places it as `claude-ui/explorer/explorer`.

### Changed

- The repositories inside the folder the Explorer looks in are found when it first reads that folder, every hour while it is shown, and with **Find repositories again** at the end of the scope's menu, rather than on every read.
- The repositories inside the folder the Explorer looks in are found at any depth, where they were found only up to three folders down.
