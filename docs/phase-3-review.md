# Phase 3 review guide

Run the website as described in the [Phase 1 guide](phase-1-review.md), then open `/tools/`. Every tool has a **Try it with sample files** link.

## Evidence

`apps/web/e2e/documents.spec.ts` runs each tool in Chromium, Firefox and WebKit. Results are read by pypdf and openpyxl, not by the website's own code.

| Tool | What is checked |
|---|---|
| Merge PDF | Demonstration C: B1, A1, A2 with only A2 turned, by keyboard, with undo and redo, and unchanged originals. Also a file with a password and a signed file |
| Split a PDF | Page ranges, and refusal of ranges that do not exist |
| Rotate PDF pages | Quarter turns of the selected pages only |
| Reorder PDF pages | Dragging, a form that keeps its values, and the warning when pages leave |
| CSV to Excel | Arabic text in an old encoding, separators, and correcting both |
| Excel to CSV | An explicit choice of sheets |
| Remove duplicate rows | The review step, and rows a person keeps |
| Compare two tables | Demonstration B: every kind of result, all three rows for the repeated key, `001` as text, and formula-like text |

`privacy.spec.ts` checks that no file name, content or password is sent, logged or stored, and that every worker is blocked from the network.

## Known limits

- Dates in Excel files become text in the form 2026-12-31.
- Joining files drops bookmarks and form fields. The page says so first.
- Old Excel files (.xls) are not supported.
- Limits are provisional until they are measured on real phones.
