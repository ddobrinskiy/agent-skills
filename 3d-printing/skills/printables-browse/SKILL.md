---
name: printables-browse
description: Find, inspect and download 3D models from Printables for David; use when a 3D-printing task requires browsing Printables.
---

# Browse Printables

Find suitable models yourself, inspect the model page and files, and download the actual STL or 3MF when requested. Check dimensions, support requirements, material, printer compatibility and license where relevant. Identify the exact chosen file, and distinguish a 3D model from G-code already sliced for a specific printer and material. Do not claim a download succeeded without checking the file.

David prefers the `browse` tool from https://github.com/anomalyco/browse to operate Chromium. Use an existing paired browser and its available CLI or MCP tools. Browser sessions, network recordings and download URLs may contain credentials; do not expose them. If `browse` is unavailable or unpaired, investigate the actual environment and use an available browser fallback or explain the specific blocker; do not tell David to do routine searching and downloading.

On nest, the managed `simba-personal-browser` Chromium has a lifecycle broker and exclusive profile ownership. Follow the current homelab `AGENTS.md` and browser configuration, acquire the agent flow, and release only your own invocation. As of 2026-12-11 its configuration permits only the anti-captcha extension, so `browse` cannot pair without changing the browser service. Direct website requests from nest received HTTP 403, but Chromium successfully downloaded STL files from Printables. EasyPrint displayed a login screen in that browser profile. Verify the current state before relying on these observations.

When a repeatable client would help and a browser interaction is available, follow `~/.agents/skills/scrape-via-recorded-client/SKILL.md`; never save authentication-bearing HARs in a repository.

For a chosen model file, follow the sibling `../printables-download/SKILL.md` for the download and verification workflow.
