import { defineConfig } from "wxt";
import tailwindcss from "@tailwindcss/vite";
import { config } from "./config";

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  vite: () => ({ plugins: [tailwindcss()] }),
  manifest: {
    name: "Secret Share",
    description:
      "Share text, links and temporary images across your signed-in devices.",
    minimum_chrome_version: "116",
    permissions: ["sidePanel", "storage", "contextMenus"],
    host_permissions: [
      `${new URL(config.supabaseUrl).origin}/*`,
      `${new URL(config.webUrl).origin}/*`,
    ],
    optional_host_permissions: ["https://*/*", "http://*/*"],
    icons: {
      16: "icon/16.png",
      32: "icon/32.png",
      48: "icon/48.png",
      128: "icon/128.png",
    },
    action: { default_title: "Secret Share" },
  },
});
