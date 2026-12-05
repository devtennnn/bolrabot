import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Almost every page reads the session cookie, so pages render per request (no Cache Components / static shells).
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
