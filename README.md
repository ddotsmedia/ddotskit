# DdotsKit

A browser toolkit by Ddotsmedia Technologies LLC that processes files on the user's own device.

This repository is at Phase 1. The website image pack works: it resizes, converts, renames and zips a batch of photographs. Nothing here deploys.

## Set up

You need Node 24 and pnpm 12.

```sh
pnpm install
pnpm dev         # the website, for development
pnpm build && pnpm preview   # the website with its security headers
pnpm check       # lint, types and tests
pnpm storybook   # design components
pnpm --filter @ddotskit/design build   # then open design/out/index.html
```

The browser tests and library trials also need Python 3 and Playwright's browsers:

```sh
pip install -r trials/requirements.txt -r apps/web/requirements.txt
pnpm --filter @ddotskit/trials exec playwright install
pnpm e2e         # the website, including Demonstration A
pnpm trials      # the libraries
```

Set `CHROME_PATH` to run the browser tests in an installed Chrome only.

## Layout

| Folder | Contents |
|---|---|
| `apps/web` | The website |
| `packages/tools` | The website image pack: planning, worker and session |
| `packages/codecs` | Reading, writing and checking images and ZIP files |
| `packages/fixtures` | Synthetic test images |
| `packages/registry` | What a tool must declare, and how tools are matched to files |
| `packages/engine` | Job states, recipes and file names |
| `packages/ui` | Design tokens and components |
| `design` | Screen designs, in English and Arabic |
| `trials` | Evidence for the library and security choices |
| `docs/decisions` | Why each choice was made |
| `docs/launch-checklist.md` | Status of the 24 launch tools |
