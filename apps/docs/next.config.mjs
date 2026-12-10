import { createMDX } from "fumadocs-mdx/next";

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  transpilePackages: ["@zay/ui"],
  async redirects() {
    return [
      {
        source: "/docs/guides/custom-modules",
        destination: "/docs/custom-modules",
        permanent: true,
      },
    ];
  },
};

export default withMDX(config);
