import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@zay/config", "@zay/types", "@zay/ui", "@zay/utils"],
};

export default nextConfig;
