# claude-ui/artifacts

A plugin the app ships: the pages claude published with its Artifact tool, as links of the kind `artifact` on the sessions that published them.

- It reads each session's calls of the Artifact tool with their results, and links each page published without an error once, at its latest publish, the one published last first.
- A link opens its page in the Editor, drawn from the file it was published from, with its page on claude.ai as the way out.
- `has:artifact` finds the sessions with one.

It takes no options; `plugins` in the app's `settings.json` switches it off by its name, `claude-ui/artifacts`.
