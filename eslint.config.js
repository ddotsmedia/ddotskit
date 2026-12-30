import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/node_modules", "**/.next", "**/out", "**/storybook-static", "**/results", "trials/site/public", "apps/web/public", "design/src", "**/next-env.d.ts"] },
  js.configs.recommended,
  tseslint.configs.strict,
  { rules: { "@typescript-eslint/no-non-null-assertion": "off" } },
  {
    files: ["trials/**", "design/*.mjs", "apps/web/scripts/**"],
    languageOptions: { globals: { process: "readonly", URL: "readonly" } },
  },
  { files: ["apps/web/src/**/*.tsx", "packages/ui/src/**/*.tsx"], extends: [reactHooks.configs.flat.recommended] },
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
