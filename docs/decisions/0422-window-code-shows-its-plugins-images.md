# Window code shows its plugin's images

- **Date:** 2026-12-28
- **Area:** [What window code can load](../plugins.md#what-window-code-can-load)

## Decision

The content security policy of the app's window and of a plugin's window of its own lets images load from the folders of the plugins with window code, beside the scripts and stylesheets it let already.
A `fetch` and a WebSocket stay refused, to the network and to a plugin's own folder, and so do images, scripts and stylesheets from the web.
A plugin that needs the network asks from its main code, which runs on Node and hands the answer to its window code, or from its links script, whose links' facts window code reads.

## Why

An image file in a plugin's folder could not be shown: it had to be a `data:` address, or SVG written into the markup, though the stylesheet beside it loaded.
The policy holds for the whole window, so the network opened for one plugin would be open to every plugin's code there, which can read what the sessions hold, and to any markup a plugin draws.
It can be opened later without breaking a plugin, and could not be closed again.

## Turned down

- Requests from window code, to any address or to hosts a manifest names: the page's policy is set as the page loads, for every plugin at once, and can only be tightened after.
- Images from the web: each is a request that can carry what is on screen in its address.
