# 011: Tools after the first 24

Status: accepted, 2026-12-31.

## Context

The owner asked for more tools. Each one has to meet the same definition of done as the first 24, and more tools must not make any page slower.

## Decisions

- **Pages load only their own tool.** `tool-uis.ts` names each view and settings panel through `next/dynamic`, and the workspace fetches them once the page is idle. The JavaScript budgets stay as they were, and `quality.spec.ts` checks them for two of the new pages too.
- **The PDF library stays in the worker.** Facts that pages need, such as paper sizes and the text of a page number, are in `codecs/pages`. Importing `codecs/pdf` or `codecs/picture-pdf` from a tool's plan would add over 200 kB to every page.
- **Secrets are edits, not settings.** Passwords, the content of a QR code, typed text and pasted checksums live in memory only. A recipe cannot contain them, because its schema has no place for them.
- **Passwords use AES-256.** The result is opened again with the password before it is offered. There is no choice of weaker kinds.
- **JPEG files go into a PDF unchanged** when a PDF can show them as they are. Notes such as the camera and the location are taken out first. Every other picture is drawn again.
- **QR codes use `uqr` 0.1.3** (MIT, no dependencies). It runs in the page, because a code takes milliseconds and holds no file.
- **Checks use other programs.** pypdf reads the numbers, passwords and pictures, Pillow compares turned pictures pixel by pixel, and zxing-cpp reads the QR codes.
- **The token decoder never says that a token is genuine.** That needs a key. The page says so next to the algorithm.
- **Texts are compared with the method of Myers**, in our own code of about 100 lines. Texts with almost nothing in common stop the search early and count as fully changed, so the page never hangs.
- **Sums are rounded to the decimals in the table**, so 0.1 and 0.2 make 0.3. Values that are not amounts are counted and reported, never guessed.

## Consequences

- A recipe for choosing columns contains the names of those columns. The tool says so.
- A PDF loses its PDF/A label when it is locked, because that standard does not allow passwords.
- Each studio's plans are one download (`workspace/families`). The list of all tools is fetched only when files move on to another tool, so a page grows with its own studio and not with the whole catalogue.
- **Clean photo copies are cut, not redrawn.** Photo details removes whole blocks from the file and leaves the picture data as it is. The only note that stays is the turn, because the picture would lie on its side without it. Unknown optional blocks go, so that a new kind of note cannot slip through.
- **Colour changes are calculated pixel by pixel.** Safari has no canvas filters, and the preview must match the finished file.
- **Parts use the endings .001, .002 and so on**, so the person who receives them does not need DdotsKit.
