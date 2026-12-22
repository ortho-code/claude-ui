# Changelog

This plugin's changes, in the form of [Keep a Changelog](https://keepachangelog.com).

## Unreleased

### Added

- The views Unfinished, Recent, Finished, Review and Now, which the app shipped as its own, as a plugin of their own, `claude-ui/views/<id>`.

### Changed

- Finished no longer puts pinned sessions first: a finished session shows no pin, so its rows are in the order they were last worked on.
  Unfinished still does, through its `floats`.
- Unfinished floats the pinned sessions of the pins plugin, `is:claude-ui/pins/pinned`, and Now's sections hide its star, `claude-ui/pins/pin`, since pins are a plugin of their own.
- Review is gone, with the app's Keep; the app's `UPGRADING.md` gives it as a view of your own.
