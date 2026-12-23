---
name: printables-browse
description: Search Printables, evaluate models, download CAD and mesh files, and verify them. Use browse by default.
---

# Browse Printables

Use `browse` by default for every Printables search, inspection and download. On nest, read the homelab AGENTS.md and current browser configuration. The managed `simba-personal-browser` has exclusive profile ownership. Acquire the agent flow through the lifecycle broker before using either browse or CDP. Reuse an invocation only if this session owns it. If another caller owns it, wait. Never take over the profile. The agent flow loads Browse and Anti-Captcha. The paired extension reconnects automatically when the local relay and browser are running. Keep the relay on loopback. Close your tabs and release only the invocation you acquired when finished.

Run `browse tabs` to start the relay, then `browse status` to check the extension. An empty tab list alone does not establish pairing. When connected, use `browse navigate` and `browse snapshot --tab <id>` to inspect the model and its Files page. Use your own tabs. Close them when finished.

Check the author, printer and hardware revision, dimensions, material, supports and license. Keep the source URL, author and exact filename with the model. For CAD work prefer STEP or the native design. For printing distinguish STL and 3MF from pre-sliced G-code. Download the chosen file when requested.

## If browse is unavailable

Check the installed CLI and available browser connections. Use an available browser fallback. Handle the search and download yourself whenever access permits. Report a concrete blocker if access fails.

For the managed CDP fallback, open the model’s `/files` page in your own tab. Check the filename, set `Browser.setDownloadBehavior` to the browser’s Downloads directory and click the matching `[data-testid=download-file]` button. Close your tab and release only your own invocation, including on failure.

The unauthenticated GraphQL endpoint `https://api.printables.com/graphql/` can list model files even if the website blocks raw HTTP requests. For example, POST JSON with `query { print(id: 1017175) { name user { publicUsername } stls { id name fileSize } } }`. The `stls` collection can also contain 3MF files. The `getDownloadLink` mutation may return `ok: false` even when metadata works; do not treat that as a successful download.

Keep cookies, download URLs and credentials private. For a repeatable client with browser access, follow `~/.agents/skills/scrape-via-recorded-client/SKILL.md`. Keep authentication-bearing HARs out of repositories.

## Verify the file

Check the file size against the listing, identify the actual format and inspect the contents. Check STEP bodies and units before using them as fit references. Preserve 3MF negative volumes, modifiers and printer settings or verify their conversion before slicing. Store files persistently when needed. Report success only after verification. Never start a print without authorization.

Before you hand a part to slicing, run [the load check](../load-check/SKILL.md). Check the author's orientation too.
