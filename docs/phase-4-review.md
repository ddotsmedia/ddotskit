# Phase 4 review guide

Run the website as described in the [Phase 1 guide](phase-1-review.md), then open `/tools/`. Every tool that takes files has a **Try it with sample files** link.

## Evidence

`apps/web/e2e/developer.spec.ts` and `design.spec.ts` run each tool in Chromium, Firefox and WebKit. Results are read by Python's own modules and Pillow, not by the website's code.

| Tool | What is checked |
|---|---|
| Format JSON | The marked place of an error, correcting it in the page, a 20-digit number that keeps every digit, and the order of keys |
| Validate JSON | Problems with their line and rule, and no request for a remote reference |
| Compare JSON | Changed values, changed types and missing keys, by position and by key |
| JSON to CSV | All four choices for lists, long numbers, Arabic text and formula-like text |
| Image palette | The colours of a drawing and their share of its area |
| Contrast checker | The WCAG formula, written a second time in the test, and suggestions that pass |
| Favicon generator | Sizes, formats and transparency of every icon, and links that match the files |
| Social media images | Moving with the keyboard and pointer, zoom, and undo of a whole drag |

`privacy.spec.ts` checks that pasted text is not sent, logged or stored, and that the JSON worker is blocked from the network.

## Known limits

- A JSON Schema that is spread over several files cannot be used.
- Colours with transparency are refused, because contrast depends on what lies behind them.
- Picking a colour from the screen works in Chrome and Edge only. The button is hidden elsewhere.
