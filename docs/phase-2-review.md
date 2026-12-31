# Phase 2 review guide

Run the website as described in the [Phase 1 guide](phase-1-review.md), then open `/tools/`.

Every tool has a **Try it with sample files** link, so each one can be checked without choosing files.

## Evidence

`apps/web/e2e/tools.spec.ts` runs each tool in Chromium, Firefox and WebKit. Results are read by Python's ZIP reader and Pillow, not by the website's own code:

| Tool | What is compared |
|---|---|
| Resize | Format and size, with the proportions locked and unlocked |
| Crop | Every pixel against Pillow's own crop of the same area |
| Convert | Format, removed camera details, and the colour behind transparent areas |
| Compress | Size in bytes against the limit, and the note when a limit cannot be met |
| Rename | Names, checksums and dates |
| Find duplicates | What was left out, and that nothing is left out before confirmation |
| Create ZIP | Folders, checksums, dates and compression |
| Extract ZIP | Archives with paths outside their folder, a link, a damaged entry and too many files |

## Known limits

- Saving to a folder works in Chrome and Edge on computers. Elsewhere each file is downloaded.
- Find duplicates reads each file into memory to fingerprint it, so its limit is 200 MB for each file.
- File and total limits are provisional until they are measured on real phones.
- The sitemap is written only when `SITE_URL` is set, because it needs the final domain.
