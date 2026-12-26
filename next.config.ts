import type { NextConfig } from "next";

// Every page depends on the signed-in user and the language cookie, so pages
// are rendered per request and Cache Components is left off.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
