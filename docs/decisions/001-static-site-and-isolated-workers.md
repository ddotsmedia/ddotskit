# 1. Static site with isolated workers

**Decision.** Export the website as static files. Process files only in workers served with `connect-src 'none'`.

**Why.** Without a server there is nowhere to upload to. The worker's own policy also stops a faulty or compromised library from sending data.

**Evidence.** `trials/browser/libraries.spec.ts` tries fetch, XHR, EventSource, WebSocket and importScripts from the worker. All are refused and the server receives nothing. An exported Next.js page runs with inline scripts allowed only by fingerprint. Run in Chrome so far; Firefox and WebKit run in GitHub Actions.

**Consequences.** The page compiles WebAssembly and passes it to the worker, because the worker cannot download it. The host must support custom headers. Styles still need `'unsafe-inline'`, because interface libraries set inline styles.
