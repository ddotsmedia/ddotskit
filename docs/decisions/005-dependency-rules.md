# 5. Dependency rules

**Decision.** Pin exact versions, refuse releases younger than three days, and block install scripts.

**Why.** Most hijacked packages are found within days, and several of our libraries publish almost daily.

**Consequences.** TypeScript stays on 6.0 until typescript-eslint supports 7. FFmpeg's browser core is GPL-licensed, so later media work starts with Mediabunny. JSON validation will use a library that does not generate code.
