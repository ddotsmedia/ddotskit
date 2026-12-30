# Phase 1 review guide

## Try it

```sh
pnpm install
pnpm build
pnpm preview     # http://localhost:4180
```

Use the preview, not `pnpm dev`, to check privacy. Only the preview sends the security headers.

## Demonstration A

`apps/web/e2e/demonstration-a.spec.ts` runs it, and `check_pack.py` decodes every exported image with Pillow, independently of the website's code. To repeat it by hand, choose the 19 images in `packages/fixtures/images/pack` and the one in `pack/again`, then add `edge/damaged.jpg` for the second part.

## Not verified

- Memory and speed on a real iPhone and a real Android phone.
- Behaviour with a screen reader, beyond automated checks.
- The Arabic text, which needs a native reviewer.
- The security headers on a real host, because nothing is deployed.

## Known limits

- HEIC, AVIF, GIF and SVG files are refused with a reason.
- iPhones limit the size of a canvas, so a very tall image at a large width can fail. It is reported, and the other images are kept.
- There is no offline mode yet.

## Roll back

Revert the merge commit. Nothing is deployed and no data on a server changes. Recipes saved while testing stay in that browser until Settings, Delete all DdotsKit data.
