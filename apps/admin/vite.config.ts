import path from "node:path";
import { PORTS } from "@zay/config";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { zayAdminPlugins } from "./zay-plugins.vite";

const adminPort = Number(process.env.ADMIN_PORT ?? PORTS.admin);

export default defineConfig({
  envPrefix: ["VITE_", "ZAY_SERVER_URL"],
  plugins: [react(), tailwindcss(), zayAdminPlugins()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    host: true,
    port:
      Number.isInteger(adminPort) && adminPort > 0 ? adminPort : PORTS.admin,
  },
});
