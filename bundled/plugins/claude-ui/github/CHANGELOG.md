# Changelog

This plugin's changes, in the form of [Keep a Changelog](https://keepachangelog.com).

## Unreleased

### Added

- The plugin as a project of its own, with its own version, licence, readme and changelog.

### Changed

- A PR is listed as `#7 · title` with its repository on the line under it, and a reason names it the same way, "PR #7 · Fix the login — merged".
- What GitHub last said of each PR is kept between launches, so a merged PR is not asked again after a restart.
- A change to the approvals a repository needs marks a PR it makes approved, as a change on GitHub would.
- A PR that changes while asking GitHub is off, or while GitHub cannot be asked, marks its sessions once GitHub answers again, where switching asking off used to forget what was seen.
- A failure while looking for the PR a session created or posted on is in the app's log, where it hid what GitHub said of every PR.
