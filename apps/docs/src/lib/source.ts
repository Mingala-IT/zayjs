import { loader } from "fumadocs-core/source";
import { docs } from "@/.source";

const mdxSource = docs.toFumadocsSource();

export const source = loader({
  baseUrl: "/docs",
  source: {
    files:
      typeof mdxSource.files === "function"
        ? (mdxSource.files as () => typeof mdxSource.files)()
        : mdxSource.files,
  },
});
