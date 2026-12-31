# 010: Offline studios, shortcuts and hosting

Status: accepted, Phase 5.

- **A studio is downloaded only when a person asks for it.** Until then no service worker is registered. The service worker is 60 lines of our own code instead of the planned Serwist, because it needs only two rules: files with a fingerprint come from the cache, and everything else comes from the network first.
- **A new version is downloaded completely before it replaces the old one**, so a studio never mixes two versions.
- **The cached workers keep their security policy.** A test reads it while the connection is off.
- **Each page carries its own Content Security Policy** in the HTML, because its script fingerprints differ from page to page. Hosts need only a few fixed headers, listed in `apps/web/scripts/policy.mjs`.
- **Favourite and recent tools** store the names of tools only. They are deleted with all other data.
- **Without `SITE_URL`, search engines are turned away**, so a test copy is never listed by accident.

Not built: filters for input and output format in the catalogue. Search finds formats, and the home page already offers only the tools that fit the chosen files.
