# Changelog

This plugin's changes, in the form of [Keep a Changelog](https://keepachangelog.com).

## Unreleased

### Added

- The tab bar, its order, its fold, Close tab, the open tabs put back at launch and the tab each project returns to, moved here from the app.
- The plugin as a project of its own, with its own version, licence, readme and changelog.
- `is:claude-ui/tabs/open` in a query, a session with a tab, which was the app's `is:working`, and the muted edge of a session's row while its tab has nothing running behind it.

### Changed

- Close tab sits after Finished in a session's menu; `sessionActions` in the settings can move it back.
