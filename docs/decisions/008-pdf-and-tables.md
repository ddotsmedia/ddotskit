# 008: PDF and table tools

Status: accepted, Phase 3.

## Decision

- PDF and table work run in workers of their own, built from the same loop as the files worker. A person who resizes a picture never downloads the PDF library. Every worker has the policy that blocks the network.
- `@cantoo/pdf-lib` writes PDFs and pdf.js draws the page previews. Drawing happens in the page's own memory and nothing is fetched except pdf.js's own fonts and character maps, from this website.
- `read-excel-file` and `write-excel-file` handle workbooks. CSV is read and written by our own code, because the encoding, the separator and text that looks like a number all have to be shown and corrected.
- Work that a person does on the content, such as moving a page or keeping a duplicate row, is an *edit*, not a setting. Edits have undo and redo and are never part of a recipe.

## Choices worth knowing

- **A PDF that keeps all its pages is edited, not copied**, so bookmarks and forms survive. When pages leave or files join, a new document is built, and the page says what will be lost before anything is made.
- **Nothing from the other pages stays inside a split file.** Objects that no page refers to are removed.
- **Signatures are never claimed to survive.** Any change breaks a signature, so the page explains this first and the copy carries no broken signature.
- **A password is asked for, used in the worker and not kept.** The new copy has no password, and the page says so.
- **Table cells stay text unless they are plainly numbers.** `001` is not `1`. Text that a spreadsheet would run as a formula is stored as text in Excel files and marked in CSV files.
- **Compare sets repeated keys aside** before it compares any value, and lists every one of their rows.
- **Every workbook and PDF is opened again after writing** and checked before it is offered.

## Limits

PDF: 50 files, 100 MB each, 300 MB together, 1,000 pages. Tables: 20 files, 30 MB each, 1,000,000 cells. They are provisional until measured on real phones.
