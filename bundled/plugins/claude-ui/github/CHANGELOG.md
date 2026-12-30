# Changelog

This plugin's changes, in the form of [Keep a Changelog](https://keepachangelog.com).

## Unreleased

## 0.6.0 — 2026-12-30

### Added

- The pull requests on GitHub that your sessions link, and what GitHub says of each, moved here from the app, with the settings `prStatus` and `approvals` as its options `ask` and `approvals`.

### Changed

- A PR is always listed as `#7 · title` with its repository on the line under it, and a reason names it the same way, "PR #7 · Fix the login — merged", where a list of PRs of more than one repository, and reasons naming PRs of more than one, gave each as `owner/repo#7`.
- What GitHub last said of each PR is kept between launches, so a merged PR is not asked again after a restart.
- A change to the approvals a repository needs marks a PR it makes approved, as a change on GitHub would.
- A PR that changes while asking GitHub is switched off marks its sessions once asking is on again, where switching it off used to forget what was seen.
