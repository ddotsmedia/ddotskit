# 2. WebAssembly encoder for WebP

**Decision.** Ship jSquash's WebP encoder.

**Why.** Safari's canvas returns a PNG when asked for WebP, without raising an error. Published browser data confirms this for desktop and iOS.

**Evidence.** The trial encodes in the isolated worker, then checks the file signature and decodes the result with the browser. In WebKit it also expects the canvas to return PNG, so we learn if that changes. Run in Chrome so far; Firefox and WebKit run in GitHub Actions.

**Consequences.** The SIMD build is about 126 KB compressed and loads only when needed. Every encoder result must be checked by signature, never by the type we asked for.
