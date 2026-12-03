import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@zay/config", "@zay/js-sdk", "@zay/types", "@zay/ui", "@zay/utils"],
};

export default nextConfig;
