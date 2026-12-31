# Phase 5 review guide

Phase 5 adds what the website needs before a launch. It adds no tools and deploys nothing. What is left is in the [launch guide](launch-guide.md).

| Part | Where to see it | Evidence |
|---|---|---|
| Studios that work offline | Settings, "Use offline" | `launch.spec.ts` turns the connection off and uses a tool that was never opened |
| Installable app | The browser's install button, in both languages | Manifests in `apps/web/public`; installing on a phone is in the [phone test](phone-test.md) |
| Favourite and recent tools | The star on a tool, then `/tools/` | `launch.spec.ts`; `privacy.spec.ts` checks that only names of tools are stored |
| Security rules in every page | The first lines of a page's source | `launch.spec.ts` runs `check-host.mjs` against the built website |
| Search and share previews | Build with `SITE_URL` | `launch.spec.ts` checks that a build without it turns search engines away |

## Known limits

- The nginx settings were tested on nginx with a test certificate. Cloudflare Pages was not tested.
- The Arabic text is a draft until a native speaker reviews it.
- No real phone was used.
