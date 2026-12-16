import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Almost every page reads the session cookie, so pages render per request (no Cache Components / static shells).
  poweredByHeader: false,
  // No other site may show these pages in a frame (clickjacking); no MIME sniffing; no full URLs leaked to other sites.
  // The shop Mini App (/shop/…) is the exception: Telegram Web shows Mini Apps in a frame, so only it may.
  async headers() {
    const common = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ];
    return [
      {
        source: "/:path((?!shop/).*)",
        headers: [{ key: "X-Frame-Options", value: "DENY" }, { key: "Content-Security-Policy", value: "frame-ancestors 'none'" }, ...common],
      },
      {
        source: "/shop/:path*",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'self' https://web.telegram.org" }, ...common],
      },
    ];
  },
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
