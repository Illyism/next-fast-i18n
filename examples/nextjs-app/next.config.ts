import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  trailingSlash: false,
  turbopack: {
    root: path.resolve(import.meta.dirname),
  },
};

export default nextConfig;
