---
name: solidcraft
description: Use David's self-hosted SolidCraft browser CAD to edit parametric designs and prepare printable exports.
---

# SolidCraft

## Shared projects

Always include fit models in SolidCraft (David, 2026-12-15). Put the mating
test pieces in a **Fit** tab in the same project. Keep the actual joint
profile and clearances at 1:1 scale. Show both pieces and attach the
matching test models as geometry-only 3MF files to that revision.

David wants every design available at https://dash.sso.gnez.do/solidcraft/.
Use one project per build. Show the complete object in one native design
tab. Keep mating parts such as spool sides A and B together as named
components in that tab. Arrange them so both are visible. Keep separately
editable accessories in their own tabs. Keep tab names short and distinct. Share one
project link, for example [Bambu 82mm Spool](https://dash.sso.gnez.do/solidcraft/?project=bambu-82mm-spool).
Use `&design=DESIGN` only when a specific tab should open first.

1. Find the existing project in the library. Use **＋ Design** on its card or
   **Share design** on a new local tab. Reopen the project on other devices
   to load newly added tabs. Each tab saves separately. Finish sketches and
   roll the timeline forward. Wait for **Live** before closing.
2. On nest follow the local agent procedure in
   `~/homelab/modules/solidcraft/solidcraft.md`. List the projects and designs
   first. A room is one design's storage key. Set the same `project` slug for
   siblings on creation. Read each revision before updating it. Resolve a
   conflict deliberately. Preserve concurrent edits.
3. Attach checked print files, previews and editable source to the matching
   revision under **Print files**. Keep an independent .sc export. Label
   mesh-only parts clearly. Editing a tab does not regenerate the print files.
4. Open the project in a fresh session. Check every tab, the saved geometry
   and the downloads. Verify that each edit reaches its own design and a
   second session receives the change. Use isolated copies for test edits.
   Allow extra time for large STEP imports. Report any sharing failure.

The embedded editor exposes `frame.contentWindow.solidcraft`. Use
`cad.execute('document.list', {})` and
`cad.execute('document.activate', {document_id})` on that API. Check the
active ID before exporting or changing a design. Import replaces the active
design and assigns a new ID. Recheck the list after import. The Live page
manages shared imports and sync.

For a mesh assembly use `file.insert_mesh` for each full-resolution part and
`occurrence.move` for placement. Keep the .sc archive for download. Use
`solidcraft-cli run assembly.sc --save assembly.json` for Live. An archive's
document.json can reference binary blobs that the shared editor cannot load.
Compact JSON without rounding coordinates. Verify both components and the
save size in an isolated browser round trip. Mesh components retain their
shape but do not recover parametric feature history.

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
