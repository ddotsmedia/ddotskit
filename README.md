# DdotsKit

A browser toolkit by Ddotsmedia Technologies LLC that processes files on the user's own device.

This repository is at Phase 0. It holds the contracts, design system and library trials that the tools will be built on. No tool is available yet, and nothing here deploys.

## Set up

You need Node 24 and pnpm 12.

```sh
pnpm install
pnpm check       # lint, types and tests
pnpm storybook   # design components
pnpm --filter @ddotskit/design build   # then open design/out/index.html
```

The library trials also need Python 3 and Playwright's browsers:

```sh
pip install -r trials/requirements.txt
pnpm --filter @ddotskit/trials exec playwright install
pnpm trials
```

Set `CHROME_PATH` to run the browser trials in an installed Chrome only.

## Layout

| Folder | Contents |
|---|---|
| `packages/registry` | What a tool must declare, and how tools are matched to files |
| `packages/engine` | Job states and recipes |
| `packages/ui` | Design tokens and components |
| `design` | Screen designs, in English and Arabic |
| `trials` | Evidence for the library and security choices |
| `docs/decisions` | Why each choice was made |
| `docs/launch-checklist.md` | Status of the 24 launch tools |
