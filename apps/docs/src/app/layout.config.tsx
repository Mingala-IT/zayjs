import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared";
import { ZayLogo } from "@zay/ui";

export const baseOptions: BaseLayoutProps = {
  nav: {
    title: (
      <span className="inline-flex items-center gap-2 font-semibold tracking-tight">
        <ZayLogo size={24} />
        <span>ZayJS</span>
      </span>
    ),
  },
  githubUrl: "https://github.com/mingala-mm/zayjs",
  links: [
    {
      text: "Docs",
      url: "/docs",
      active: "nested-url",
    },
    {
      text: "SDK",
      url: "/docs/sdk",
    },
    {
      text: "Plugins",
      url: "/docs/plugins",
    },
    {
      text: "API",
      url: "/docs/reference/api-reference",
    },
  ],
};
