# Changelog

This plugin's changes, in the form of [Keep a Changelog](https://keepachangelog.com).

## Unreleased

### Added

- The pages claude publishes as artifacts, with its Artifact tool or from files through the artifacts MCP server, show on the session's row, counted, and in its options, and `has:claude-ui/artifacts/artifact` finds the sessions with one.
  Picking one opens it in the Editor, drawn from the file it was published from, or opens its page on claude.ai from the button beside it.
- The plugin as a project of its own, with its own version, licence, readme and changelog.
- Its kind declares the hosts an artifact loads scripts, stylesheets and fonts from, so a page opened in the Editor loads as it did.
