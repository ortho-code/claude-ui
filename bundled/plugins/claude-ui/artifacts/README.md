# claude-ui/artifacts

A plugin the app ships: the pages claude published as artifacts, with its Artifact tool or the artifacts MCP server's `publish_files`, as links of the kind `artifact` on the sessions that published them.

It takes no options; `plugins` in the app's `settings.json` switches it off by its name, `claude-ui/artifacts`.

## What it shows

- It reads each session's calls of the Artifact tool and of `mcp__claude-artifacts__publish_files` with their results, and links each page published without an error once, at its latest publish.
- An artifact the MCP server's `publish_version` or `edit_version` published is not listed: no session here has called either.
- A session's artifacts show as a mark on its row that counts them and lists them on a press, by title and version, the one published last first, and as Artifacts in its options; the Artifact pill and `has:claude-ui/artifacts/artifact` find the sessions with one.
- Picking one opens it in the Editor as a tab of its own, showing the page as the file it was published from is now, or on claude.ai where no such file is known; the button at the end of its item, and Open in browser in the tab's bar, open its page on claude.ai.
- The page may load scripts from cdnjs, jsDelivr's npm, unpkg, the Tailwind CDN and jQuery's, and stylesheets and fonts from Google Fonts, the hosts its kind declares.
- A page whose file changed after it was published says it may differ from the one on claude.ai, and one whose file is gone, as a session's scratchpad is cleared after a while, says so with Open in browser and reads quieter in the list.

## How it works

**A session's artifacts come from its transcript** ([§ Links](../../../../docs/architecture/sessions.md#links)): main hands the plugin each session's calls of claude's Artifact tool with their results, and a call that publishes a page, with no action or `publish`, and neither an asset upload nor a start from a type, counts once its result comes back without an error in a record answering that call alone, carrying the page's `url` and the `path` it was published from, with its `title` and its version number (`seq`, which early publishes leave out: here, every one up to Claude Code 2.1.241); each artifact is linked once by its url, at its latest publish, the one published last first, and drawn as a mark on the row that lists them.
Over every transcript here (2026-12-02, Claude Code 2.1.219 to 2.1.330), each of the 119 records of a publish that succeeded, subagents' and forks' copies included, answered that call alone; Claude Code puts one `toolUseResult` on a record, so one answering several calls would say nothing.
The app asks on every listing whether the file each link's page is shown from is still on disk, and a link whose file is gone reads quieter; of those 119, two sources were left.
A `publish_files` call counts once its result comes back without an error, its first text part the artifact as JSON with its `url`, `title` and `seq`; its page is the file it served `as` `index.html`, and a republish that served no such file keeps the one an earlier publish named, as the server keeps the files a republish leaves out, while one with no such file before it opens on claude.ai only.
Over every transcript here (2026-12-10), the 6 results of a `publish_files` call each carried that JSON, and no session had called `publish_version` or `edit_version`.
A subagent's publish is not read.
