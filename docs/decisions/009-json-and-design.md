# 009: JSON and design tools

Status: accepted, Phase 4.

## Decision

- JSON is read by our own parser. `JSON.parse` rounds long numbers, moves keys that look like numbers, hides repeated keys and does not reliably say where an error is.
- `@cfworker/json-schema` checks schemas, because it needs no `eval`. Ajv writes code while it runs, which our security policy blocks. The package ships without its licence text, so a copy from its repository is in `apps/web/licences`.
- JSON work runs in a worker of its own. Palettes and icons use the files worker, which already opens pictures.
- The contrast checker is a tool without files. It uses the same settings, recipes and undo as every other tool, and has nothing to run.

## Choices worth knowing

- **Nothing is ever fetched for a schema.** A reference to another address is refused with an explanation. A schema has to be complete in one file.
- **Text can be corrected in the page.** The corrected text takes the place of the file in this session. The original on the device is not changed.
- **A list inside a record needs an explicit answer** when JSON becomes a table: one row for each item, one column for each item, one joined cell, or JSON text. The preview shows the result.
- **Contrast ratios are rounded down**, so a colour pair that misses a level never looks as if it reaches it. Suggested colours change one colour as little as possible, in the OKLCH colour space.
- **The Android icon that can be cut to a circle has its own padding.** The other icons keep the space that the person chose.
- **Safe areas are guides.** They are never drawn on the finished image. Sizes and areas were checked in December 2026, and platforms change them.

## Limits

JSON: 50 files, 20 MB each, 100 MB together, 500 levels. A table: 1,000,000 cells. Text can be edited in the page up to 500 kB. They are provisional until measured on real phones.
