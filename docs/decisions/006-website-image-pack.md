# 6. How the website image pack is built

**Decision.**

- The four launch operations I01, I03, F01 and F03 run as one fixed workflow. They are not offered as separate tools yet.
- One worker decodes a photograph once and makes every width from it. Each finished image is reopened and compared with the plan before its dot fills.
- Up to three workers run at a time, limited by an estimate of decoded pixels. Phones and devices with 4 GB of memory or less use one.
- Retrying or continuing starts a new job that keeps every finished image.
- The worker is a separate file served with `default-src 'none'`. The page downloads the WebP encoder and hands it over, and only when the browser cannot write WebP itself.
- Each worker compiles its own copy of that encoder. Sharing one compiled copy crashed the page in WebKit on macOS in about 1 of 20 busy runs, inside WebKit's own code (`CalleeGroup::tryReserveCalleeForInstall`).
- The interface uses plain CSS and the browser's own controls. Tailwind, Radix, Lucide and next-intl from the plan were not needed.
- Each language has its own pages, so a visitor downloads one language only.

**Why.** Chrome's own WebP encoder is faster than WebAssembly, and Safari has none. Browser controls bring keyboard and screen reader support without adding JavaScript.

**Consequences.**

- The network block depends on response headers. Whichever host is chosen must send the ones in `apps/web/scripts/serve.mjs`, and a deployment must check them.
- Files produced by Chrome and Safari differ slightly in size, because the encoders differ.
- Results live in memory. Closing the page loses them, so the page warns first.
- The limits of 200 files, 60 MB and 60 million pixels are provisional until they are measured on real phones.
