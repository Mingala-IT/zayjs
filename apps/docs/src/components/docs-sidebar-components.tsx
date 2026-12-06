"use client";

import type * as PageTree from "fumadocs-core/page-tree";
import { SidebarItem } from "fumadocs-ui/components/layout/sidebar";

export function DocsSidebarItem({ item }: { item: PageTree.Item }) {
  const tooltip = typeof item.description === "string" ? item.description : undefined;

  return (
    <SidebarItem
      href={item.url}
      external={item.external}
      icon={item.icon}
      title={tooltip}
    >
      {item.name}
    </SidebarItem>
  );
}
