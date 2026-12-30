# 2. WebAssembly encoder for WebP

**Decision.** Ship jSquash's WebP encoder.

**Why.** Safari's canvas returns a PNG when asked for WebP, without raising an error. Published browser data confirms this for desktop and iOS.

**Evidence.** The trial encodes in the isolated worker, then checks the file signature and decodes the result with the browser. On macOS it also expects WebKit's canvas to return PNG, so we learn if that changes. WebKit on Linux can write WebP, so it cannot stand in for Safari here.

**Consequences.** The SIMD build is about 126 KB compressed and loads only when needed. Every encoder result must be checked by signature, never by the type we asked for.
