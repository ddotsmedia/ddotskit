# 4. PDF library

**Decision.** Use the `@cantoo/pdf-lib` fork.

**Why.** The original has had no release since November 2021.

**Evidence.** Demonstration C's page order and rotation are confirmed by pypdf. Files that pypdf encrypted with AES-256, AES-128 and RC4 open with the right password and refuse a wrong one.

**Consequences.** The library is about 257 KB compressed, so it loads only for PDF work. Signed documents have not been tested. The Phase 3 work must detect them and warn before export.
