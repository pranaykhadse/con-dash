import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // staleTimes keeps visited pages in the browser for 30s so back/forward and tab switching feel instant.
  // Every write goes through flash(), which purges this cache.
  experimental: { serverActions: { bodySizeLimit: "25mb" }, staleTimes: { dynamic: 30, static: 180 } },
};

export default nextConfig;
