# The windows connect only where a page may load from

- **Date:** 2026-12-29
- **Area:** [What a window can connect to](../architecture/window.md#what-a-window-can-connect-to)

## Decision

The app's windows can connect to the hosts that a page shown in the Editor may load from, by its link's kind ([0330](0330-the-editor-shows-a-links-page-under-a-policy-its-kind-declares.md)), and to where Chromium fetches a spelling dictionary, and nowhere else but this machine itself.
WebRTC is kept to what goes through the session's proxy, and that proxy is a script of the app's own that leads nowhere for every other host.
A host is let past as a page that may load from it is opened, by the way the system goes there at that moment, so a machine behind a proxy still loads those pages.

## Why

The content security policies refuse requests from window code and from a page in the Editor, but Chromium has no policy for WebRTC, so both could send what they read to any address.
A page in the Editor is HTML a session wrote, which runs scripts from the web and can read the files of its folder.
No release has carried the window API yet, so no plugin can have come to depend on it; closed later, it could break one.

## Turned down

- Saying in the documentation that window code should not use it: that holds a plugin's author to it, but not a page.
- The policy's `webrtc 'block'`: Chromium 150 does not know the directive and lets WebRTC through.
- Taking `RTCPeerConnection` out of the window: an empty frame hands out a new one.
- Refusing UDP alone: WebRTC goes on over TCP.
- One fixed proxy with a list of hosts that pass it by: those would be reached directly, which fails on a machine that needs a proxy.
