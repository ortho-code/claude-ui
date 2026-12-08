# An artifact shows from its source in a sandboxed frame

- **Date:** 2026-12-02
- **Partly replaced** by [0312](0312-artifacts-are-a-plugin-the-app-ships.md) on 2026-12-03: main gives a frame for a page a link the session's plugins last printed opens in the Editor, not for a publish its transcript records.
- **Partly replaced** by [0330](0330-the-editor-shows-a-links-page-under-a-policy-its-kind-declares.md) on 2026-12-09: the page is a link's page of any kind, and the hosts it may load scripts, stylesheets and fonts from are those its kind declares, the artifacts plugin declaring the ones here.
- **Area:** [The `editor` type](../architecture/panels.md#the-editor-type)

## Decision

A session's artifacts, the pages claude published with its Artifact tool, are reached from the session's row and its menu, as its PRs are: a mark counting them, which lists them, and Artifacts in its menu.
Each opens in the Editor as a tab of its own, beside the files, and its page is drawn there from the local file it was published from, not from claude.ai.
The page is served to the Editor's frame by main, under an address scheme only the app's windows load, from the folder that file is in: the page and the files beside it and below it load, a link out of that folder by `..` or a symbolic link does not, and main gives a frame only for an artifact the session's transcript records publishing, at an address naming a random token rather than the folder.
The frame is sandboxed with scripts allowed and nothing else, so the page runs in an origin of its own with no way to the app, to the window around it, to its own top window or to open a new one.
Every response carries a content security policy of the page's own: scripts from its folder, inline, and from the hosts claude.ai lets an artifact load them from (cdnjs, jsDelivr's npm, unpkg, Tailwind's play CDN and jQuery's); stylesheets from its folder, inline and from Google Fonts, fonts from its folder, `data:` and Google Fonts; images and media from its folder, `data:` and `blob:`; requests to its folder only; workers from its folder and `blob:`; no frames and no form posts.
A link on the page to a file in its folder opens that file in the frame, and the window's own policy lets the frame load nothing else; Open in browser in the tab's bar, and the button at the end of the artifact's item in the lists, open its page on claude.ai.
The page shows the file as it is now, so a file changed after the publish says the page may differ from the one on claude.ai, and a file no longer on disk says so, with Open in browser.

## Why

claude.ai's own page needs the user's claude.ai login in the app's Electron, which the app has no business holding, and drawing it in a frame of the app's would make claude.ai's page a part of the window.
The local file is what claude wrote and is often still being worked on, so seeing it beside the session is the point; most sources sit in a session's scratchpad, which is cleared later, so an older artifact opens in the browser.
An artifact is HTML a session wrote, which runs scripts and loads them from CDNs, so it is treated as untrusted: the window's own policy allows only the app's own files, and a frame drawn from the page's text in the window inherits that policy, so its scripts would not run; an address of its own gives the page a policy of its own, allowing the hosts claude.ai lets an artifact load from, and lets the files beside it load.
Requests and images are kept to the page's folder so what it reads from that folder has fewer ways out; a script, stylesheet or font host could still be asked for an address carrying data, as on claude.ai.

## Turned down

- claude.ai's own page in the app, logged in: the user's claude.ai login inside Electron.
- The page's text in a `srcdoc` frame: the window's policy blocks its scripts, and its relative files do not load.
- Links on the page opening in the browser: a page could open browser tabs without a press, and it needs a way out of the sandbox for popups; Open in browser covers the page itself for now.
- The artifacts as a group in the Explorer's This session: kept for later, since an artifact is about a file; the session's row and menu are where its other links already are.
