# Working in this repository

- Never deploy, or add a deployment job, without the owner's approval. Each phase needs its own approval.
- Do not add placeholder tools. A tool is registered only when it works and its contract tests pass.
- File contents and file names must not leave the device, reach logs or appear in failure reasons.
- `packages/engine`, `registry`, `tools` and `codecs` must not import React, Next.js or website code. Lint enforces this.
- Code must run without `eval`. Keep Zod in `jitless` mode.
- `minimumReleaseAge` blocks packages younger than three days. Pick an older version instead of adding an exception.
- Run `pnpm e2e` after changing the website, a tool or a codec.
- Every visible text goes in both `apps/web/src/i18n/en.ts` and `ar.ts`.
- Run `pnpm check` before committing, and `pnpm trials` after changing anything in `trials` or a library it covers.
