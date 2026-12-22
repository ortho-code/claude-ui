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
- Now's Not now lists the sessions of the set-aside plugin, `is:claude-ui/set-aside/set-aside`, by its sort `claude-ui/set-aside/due`, and its sections hide its bookmark, `claude-ui/set-aside/set-aside`, since set aside is a plugin of its own.
  With that plugin switched off, Not now holds only the sessions whose reasons do not ask for you now, read or held back by another plugin, and says why.
