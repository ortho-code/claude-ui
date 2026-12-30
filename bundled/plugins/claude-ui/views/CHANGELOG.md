# Changelog

This plugin's changes, in the form of [Keep a Changelog](https://keepachangelog.com).

## Unreleased

## 0.6.0 — 2026-12-30

### Added

- The views Unfinished, which was called Everything, Recent, Finished and Now, moved here from the app, as `claude-ui/views/<id>`.

### Changed

- Finished no longer puts pinned sessions first: a finished session shows no pin, so its rows are in the order they were last worked on.
  Unfinished still does, through its `floats`.
- Review is gone, with the app's Keep; the app's `UPGRADING.md` gives it as a view of your own.
- With the set-aside plugin switched off, Now's Not now holds only the sessions whose reasons do not ask for you now, read or held back by another plugin, and says why.
