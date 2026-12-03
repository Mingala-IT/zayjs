import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@zay/config", "@zay/types", "@zay/ui"],
};

export default nextConfig;
