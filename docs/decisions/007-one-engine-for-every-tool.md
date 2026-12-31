# 007: One engine for every tool

Status: accepted, Phase 2.

## Decision

- A tool is data and one pure function. `defineTool` takes its manifest, a settings schema, defaults and `plan(files, settings)`, which returns the outputs with their names. It checks all of them when the module loads, so a malformed tool fails the build.
- `Session` runs any tool: adding and checking files, limits, undo, cancelling, retrying only what failed, exporting with a manifest. The website image pack is a workflow of four launch tools on the same engine, not a tool of its own.
- An output without a task is the original file under a new name or in a new place. Rename, Find duplicates and Create ZIP therefore need no run step and never load a picture.
- One worker bundle serves image and archive work, under the same policy that blocks the network.
- The website has one workspace. `apps/web/src/workspace/tool-uis.ts` lists what differs between tools: the settings panel, the main view, the samples.
- Names and search words are messages, not manifest fields, so both languages are checked by the same test.
- Lists of tools are built from the registry while the website is built. The home page loads no tool code.

## Choices worth knowing

- **Leaving duplicates out is not a setting.** A saved recipe could otherwise drop files that nobody has confirmed.
- **Crop stores shares of the picture**, not pixels, so one recipe fits pictures of different sizes. The numbers on screen are pixels, and typing them returns exactly those pixels.
- **Compress reports a miss** instead of failing. The person gets the smallest version, marked in the receipt and in the manifest.
- **Extract refuses** paths that leave their folder, links, encrypted entries and unknown compression, and names each one. It checks every file against its checksum.
- **The type of a file comes from its extension first**, because Windows reports ZIP and CSV files under types of its own. Pictures are identified by their content.

## Left for later

Saved favourites and recent tools, offline use, and writing results of other tools to a folder.
