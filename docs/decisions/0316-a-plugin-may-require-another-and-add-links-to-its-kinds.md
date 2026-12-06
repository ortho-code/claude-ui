# A plugin may require another, and add links to its kinds

- **Date:** 2026-12-06
- **Area:** [Links](../architecture/sessions.md#links)

## Decision

A plugin's `requires` names the plugins it needs, and its `links.adds` the kinds of theirs it prints links of; a plugin may declare kinds with no script of its own, so one plugin can declare a kind and everything its sources share, and others each print its links from a source of their own.
A plugin is in force only while every plugin it requires is: one whose requirement is switched off, missing, left out itself or in a loop with it is left out too, and the log says why; required plugins are read first, whatever their folders' names.
Each key of a kind is told of by one plugin: what a second plugin prints of a key another already tells of is left out, and the log notes it.
Requiring gives adding links to the required plugin's kinds, and nothing else.

## Why

One kind of link can come from more than one source, as PRs come from more than one forge, and to its reader it is still one kind: one mark, one pill, one field and one set of needs-you types; a plugin per source requiring a plugin that declares the kind keeps each source's code apart, lets a source be a plugin of your own, and switches one source off by its name.
Said in the manifest, a requirement tells the log, and later Settings, why a plugin is left out, which a requirement worked out from `adds` alone could only guess.
Plugin mistakes go to the log until Settings lists the plugins, as for every other plugin mistake ([0313](0313-plugins-of-your-own-add-kinds-of-link-and-any-is-switched-off-by-name.md)).

## Turned down

- One plugin with a folder per source: no requirement between plugins, but every source shipped inside the app, and none could be a plugin of your own.
- A plugin per source with a kind each: nothing shared, but two marks, two pills and two sets of needs-you types for what is one thing to its reader, and the queries in views written for the one kind broken.
- The requirement worked out from the kinds a plugin adds to: one field fewer, but nothing would say why a plugin needs another beyond its kinds.
- Two plugins telling of one key, the later one winning: what is known of a link would flip with the order runs end in.
