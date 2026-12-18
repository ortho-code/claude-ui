# Changelog

This plugin's changes, in the form of [Keep a Changelog](https://keepachangelog.com).

## Unreleased

### Added

- `claude-ui/pull-requests/pr.state:new-commits` finds the sessions linking a PR you reviewed that has commits since, and `claude-ui/pull-requests/pr.state:review-asked` one whose request for your review stands.
- A PR's needs-you type is a query over the PR, in the words of the query field, which `needsYou` in `settings.json` can change by its full name, such as `"claude-ui/pull-requests/pr.conflict": { "when": "claude-ui/pull-requests/pr.state:conflict -claude-ui/pull-requests/pr.state:draft" }`, together with the state it must come from and whether its reasons go once the PR leaves that state.
- `claude-ui/pull-requests/pr.state:review-required` finds the sessions linking a PR that awaits the reviews its repository needs, and `claude-ui/pull-requests/pr.forge:github` one on GitHub.
- The plugin as a project of its own, with its own version, licence, readme and changelog.

### Changed

- The needs-you category Ready to merge is the plugin's, so it goes when the plugin is switched off.
