# The Editor shows a link's page under a policy its kind declares

- **Date:** 2026-12-09
- **Area:** [The `editor` type](../architecture/panels.md#the-editor-type)

## Decision

A page a link opens in the Editor (`opens.editor`) is a tab of the kind `page`, whatever plugin printed the link: shown from the file the link names, served under the `claude-ui-page:` scheme, and named in the Editor's words by what it is, a page and its file, never by what a plugin calls it.
Its content security policy lets it load from its own folder, and scripts, stylesheets and fonts from the hosts its link's kind declares in its manifest (`page`), each an https origin or a path under one; a kind that declares none loads from its own folder alone.
The artifacts plugin declares the hosts claude.ai lets an artifact load from, and Google Fonts, so an artifact loads as before.

## Why

Which hosts a page may load from is knowledge of the page, which the plugin that prints its links has; in the app it was knowledge of one plugin's pages, which every other plugin's page would have had to live with.
Declaring it per kind says it once, where a plugin describes the rest of its links, rather than on every link it prints.
A plugin already runs a script on the person's machine, so naming hosts its own pages may load from gives it no reach it did not have; the frame stays sandboxed with scripts alone, so a page still has no way to the app.

## Turned down

- The hosts per link, in `opens.editor`: the same list on every link of a kind.
- The app's fixed list, as before: the core would keep one plugin's knowledge, and a page of another plugin could load from hosts it never asked for.
- "document" for the kind: the Editor's code calls every tab's content a doc already.
