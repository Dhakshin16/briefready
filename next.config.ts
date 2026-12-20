import type { NextConfig } from "next";

// PAGES=1 builds a static copy for GitHub Pages (no server: the offline
// rule engine runs in the browser; AI mode needs the server deployment).
const pages = process.env.PAGES === "1";

const nextConfig: NextConfig = {
  // Static export does not support Cache Components yet.
  cacheComponents: !pages,
  partialPrefetching: !pages,
  devIndicators: false,
  // Lets the page skip the AI status check and RSC prefetches that a static host cannot answer.
  env: { NEXT_PUBLIC_STATIC_EXPORT: pages ? "1" : "" },
  ...(pages ? { output: "export" as const, basePath: "/briefready", trailingSlash: true, images: { unoptimized: true } } : {}),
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
