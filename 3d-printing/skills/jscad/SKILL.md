---
name: jscad
description: Use David's self-hosted JSCAD browser editor for code-driven parametric models and printable exports.
---

# JSCAD

The web editor is `https://jscad.gnez.do` on nest's private LAN and permitted
tailnet clients. The editor executes JavaScript and renders in the browser;
the server hosts static app files and does not store a shared project library.
Use `@jscad/modeling` to define geometry and export `main` and optionally
`getParameterDefinitions`. The editor's **Shift-enter to update** hint is also
clickable; update after edits and verify the resulting model and parameters.

Save the editable `.js` source with the editor's **CTRL+S to save and update**
control and retain it in a private, backed-up workspace. The upstream save
path uses `showSaveFilePicker`; use a browser that supports the File System
Access API and verify the file was actually written. Reopen the source by
dragging it into the editor. Browser state alone is not cross-device storage.
Export STL or 3MF separately for slicing; meshes do not retain editable code.
Use the PancakeSlicer specialist skill for MK4S import and preparation. A
physical print needs separate authorization.

The `nest-share` publisher is useful for synthetic, non-sensitive examples but
not for private designs: its `files.sso.gnez.do` and `files.gnez.do` URLs serve
the same bytes, and the latter is accessible without SSO to admitted network
clients. It creates immutable snapshots, not a writable CAD project folder.

The local app bundles its core JSCAD libraries. External dependencies can
require jsDelivr; the optional upstream remote-file proxy is not installed. See
[the upstream editor README](https://github.com/hrgdavor/jscadui/tree/main/apps/jscad-web)
and the [JSCAD modeling documentation](https://jscad.app/docs/).

Before you hand a part to slicing, run [the load check](../load-check/SKILL.md). Do it while the shape is still easy to change: root fillets and ribs belong in the CAD model.
