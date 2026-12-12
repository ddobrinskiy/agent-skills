---
name: solidcraft
description: Use David's self-hosted SolidCraft browser CAD to edit parametric designs and prepare printable exports.
---

# SolidCraft

The private web app is `https://solidcraft.gnez.do`. Its WebAssembly engine runs
in the browser, not on nest. The server hosts static application files; it does
not keep a shared design library. Browser-local state belongs to that browser
profile, so save an editable design to storage with a known backup before
relying on it across devices. A mesh export is not a substitute for the design
and its feature history.

To inspect the visual workflow, open Sample Plate, select **Parameters**, and
edit a value. On version 0.62.0, changing `thickness` from `8 mm` to `10 mm`
rebuilt the plate and changed its Z extent from 22 to 24 mm. Use the resulting
STL or 3MF in PancakeSlicer; load its specialist skill for upload and MK4S
profiles. Slicing does not authorize a physical print.

In the browser use **File → Download design** for the editable `.sc` file,
and **File → Export → Mesh → STL** for the slicer. A test of this route on the
deployed 0.62.0 app produced an STL that PancakeSlicer sliced with the MK4S
profile. The browser does not automatically sync either file across devices.
`nest-share` is suitable for synthetic examples only: its ungated LAN/tailnet
hostname serves the same files as its SSO hostname.

The browser's `window.solidcraft` API drives the design in that exact tab. An
agent with JavaScript evaluation access can use `solidcraft.inspect({measure:
true})`, `solidcraft.execute(...)`, and `solidcraft.request('document.export')`.
The latter returns editable JSON in `text`; `document.import` takes that text
and replaces the active design without an unsaved-changes prompt. Preserve the
existing design before importing. See the [upstream browser API](https://github.com/tangency-labs/solidcraft/blob/v0.62.0/docs/browser-api.md).
The browser API is not an MCP network endpoint. Upstream's `solidcraft-cli mcp
--connect` bridge targets a desktop app; do not claim it connects to this tab.

For file-based agent work, the official 0.62.0 Linux CLI was verified against
upstream's release checksum on nest. It read the browser's exported JSON and
`solidcraft-cli run design.json --param 'thickness=10 mm' --out part.stl --save
edited.sc` rebuilt the model and produced an STL and editable `.sc` file. The
CLI is not installed as part of the static web service. Inspect the actual
model and parameters rather than assuming this example applies to another
part. The 0.62.0 `uvx` launcher on nest failed TLS certificate verification
while fetching its binary; the checksum-verified official archive worked.
