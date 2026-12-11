---
name: printables-download
description: Retrieve and verify a chosen model file from Printables using SIMBA's browser or the site's public metadata API.
---

# Download a Printables model

Use this after identifying the model and the particular STL or 3MF needed. Check that the design fits David's MK4S; a model sliced for a different printer or material is not ready-to-print G-code. Keep the source URL, author and filename with the downloaded model. A 3MF can contain negative volumes, modifiers and embedded printer settings: preserve them or verify any conversion before slicing.

The unauthenticated GraphQL endpoint `https://api.printables.com/graphql/` can list model files even if the website blocks raw HTTP requests. For example, POST JSON with `query { print(id: 1017175) { name user { publicUsername } stls { id name fileSize } } }`. The `stls` collection can also contain 3MF files. The `getDownloadLink` mutation may return `ok: false` even when metadata works; do not treat that as a successful download.

For an actual download, prefer David's requested `browse` tool if paired; otherwise use SIMBA's managed Chromium through CDP. Follow the homelab browser lifecycle and exclusive-profile rules: acquire the agent flow, operate only your own tabs, close your own tab, and release only your own invocation. If an existing invocation belongs to your current session, reuse it without disturbing other flows. Open the model's `/files` page, inspect the displayed filename, set CDP `Browser.setDownloadBehavior` to the browser's Downloads directory, and click the desired `[data-testid=download-file]` button. Browser cookies and downloaded URLs may contain credentials; do not print or save them in a repository. If the flow is owned by someone else, wait instead of taking their profile.

Verify the downloaded file exists, has the expected size and type, and inspect its contents before use. Store the file somewhere persistent when it needs to survive `/tmp` cleanup. Do not send it to the printer without the user's authorization.
