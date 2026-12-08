# claude-ui/artifacts

A plugin the app ships: the pages claude published with its Artifact tool, as links of the kind `artifact` on the sessions that published them.

It takes no options; `plugins` in the app's `settings.json` switches it off by its name, `claude-ui/artifacts`.

## What it shows

- It reads each session's calls of the Artifact tool with their results, and links each page published without an error once, at its latest publish.
- A session's artifacts show as a mark on its row that counts them and lists them on a press, by title and version, the one published last first, and as Artifacts in its options; the Artifact pill and `has:artifact` find the sessions with one.
- Picking one opens it in the Editor as a tab of its own, showing the page as the file it was published from is now; the button at the end of its item, and Open in browser in the tab's bar, open its page on claude.ai.
- The page may load scripts from cdnjs, jsDelivr's npm, unpkg, the Tailwind CDN and jQuery's, and stylesheets and fonts from Google Fonts, the hosts its kind declares.
- A page whose file changed after it was published says it may differ from the one on claude.ai, and one whose file is gone, as a session's scratchpad is cleared after a while, says so with Open in browser and reads quieter in the list.
