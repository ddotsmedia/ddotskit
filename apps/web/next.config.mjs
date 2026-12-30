/** @type {import("next").NextConfig} */
export default {
  output: "export",
  trailingSlash: true,
  transpilePackages: ["@ddotskit/ui", "@ddotskit/engine", "@ddotskit/tools", "@ddotskit/codecs"],
  experimental: { globalNotFound: true },
};
