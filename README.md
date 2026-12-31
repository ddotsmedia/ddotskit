# DdotsKit

A browser toolkit by Ddotsmedia Technologies LLC that processes files on the user's own device.

This repository is at Phase 5, ready for the last checks in the [launch guide](docs/launch-guide.md). The website image pack, the 24 launch tools and 17 later ones work, for images, files, PDFs, tables, JSON, text and design. The [launch checklist](docs/launch-checklist.md) lists them. Nothing here deploys.

## Set up

You need Node 24 and pnpm 12.

```sh
pnpm install
pnpm dev         # the website, for development
pnpm build && pnpm preview   # the website with its security headers
pnpm admin       # the admin panel, see docs/admin-panel.md
pnpm check       # lint, types and tests
pnpm storybook   # design components
pnpm --filter @ddotskit/design build   # then open design/out/index.html
```

The browser tests and library trials also need Python 3 and Playwright's browsers:

```sh
pip install -r trials/requirements.txt -r apps/web/requirements.txt
pnpm --filter @ddotskit/trials exec playwright install
pnpm e2e         # the website, including Demonstrations A, B and C
pnpm trials      # the libraries
```

Set `SITE_URL` when building for a real domain. Without it, search engines are asked to stay away. Set `CHROME_PATH` to run the browser tests in an installed Chrome only.

## Layout

| Folder | Contents |
|---|---|
| `apps/web` | The website |
| `apps/admin` | The [admin panel](docs/admin-panel.md) of the owner |
| `packages/site` | The settings that the panel publishes and the website reads |
| `packages/tools` | Every tool, and the engine and workers that run them |
| `packages/codecs` | Reading, writing and checking images, ZIP files, PDFs, tables, JSON and colours |
| `packages/fixtures` | Synthetic test images and the website's sample files |
| `packages/registry` | What a tool must declare, and how tools are matched to files |
| `packages/engine` | Job states, recipes and file names |
| `packages/ui` | Design tokens and components |
| `design` | Screen designs, in English and Arabic |
| `trials` | Evidence for the library and security choices |
| `docs/launch-guide.md` | What is left before the launch, and how to deploy |
| `docs/hosting` | Settings for the web server |
| `docs/decisions` | Why each choice was made |
| `docs/launch-checklist.md` | Status of every tool |
