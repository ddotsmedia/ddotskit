# Launch guide

Everything that can be done without a decision, a device or an account of the owner is done. This page lists the rest, in order. **Nothing is deployed until the owner approves it.**

## 1. Decisions of the owner

- [ ] The name and domain, checked for trademarks in the UAE and the target countries
- [ ] Where the website is hosted. It is a folder of files and needs no database
- [ ] The licence of the public code, or a private repository. Without a licence, others may read the code but not use it
- [ ] A contact address and legal text (terms, company details) approved by a lawyer. Enter them in the [admin panel](admin-panel.md)
- [ ] Whether the admin panel runs on the server or only on your own computer

## 2. Checks that need people

- [ ] The [test on real phones](phone-test.md), on one iPhone and one Android phone
- [ ] A native Arabic speaker reviews every text. `pnpm --filter @ddotskit/web texts arabic-review.csv` writes them beside the English
- [ ] A walkthrough with a screen reader: VoiceOver on an iPhone or Mac, and NVDA on Windows

## 3. Deploy

```sh
pnpm install --frozen-lockfile
SITE_URL=https://example.com pnpm build
```

`SITE_URL` adds the sitemap, full addresses for shared links, and lets search engines in. Without it, the website asks them to stay away. Copy `apps/web/out` to the host:

- **nginx:** use [`hosting/nginx.conf`](hosting/nginx.conf). It was tested with nginx and the check below.
- **Cloudflare Pages:** `out/_headers` is read by itself. Turn off added scripts such as Web Analytics and Rocket Loader. This was not tested on Cloudflare.
- **Another host:** send the headers in `apps/web/scripts/policy.mjs`.

The promise that files cannot leave the device depends on the headers of `/engine/`. Check every new host, and check again after changing its settings:

```sh
node apps/web/scripts/check-host.mjs https://example.com
```

Publish a new version into a new folder and switch to it in one step. Keep the previous `_next/static` and `engine` files for a day, because open pages still ask for them. To go back, switch to the previous folder.

## 4. After the launch

- [ ] Open three tools on the real address, with the browser's network panel open
- [ ] Download a studio in Settings, turn on flight mode and use it
- [ ] Add the sitemap to Google Search Console and Bing Webmaster Tools
- [ ] Remove the "Draft translation" note from `ar.ts` after the review
