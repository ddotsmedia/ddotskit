import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/node_modules", "**/.next", "**/out", "**/storybook-static", "**/results", "trials/site/public", "design/src", "**/next-env.d.ts"] },
  js.configs.recommended,
  tseslint.configs.strict,
  { rules: { "@typescript-eslint/no-non-null-assertion": "off" } },
  {
    files: ["trials/**", "design/*.mjs"],
    languageOptions: { globals: { process: "readonly", URL: "readonly" } },
  },
  {
    // The engine and tools must keep working without the website around them.
    files: ["packages/{engine,registry,tools,codecs}/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["react", "react-dom", "react/*", "next", "next/*", "@ddotskit/ui", "@ddotskit/web"], message: "This package cannot depend on website code." }] },
      ],
      "no-restricted-globals": ["error", "fetch", "XMLHttpRequest", "WebSocket", "EventSource"],
    },
  },
);
