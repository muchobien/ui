import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "muchobien-ui",
    compatibilityDate: "2026-12-03",
    domains: ["ui.muchobien.dev"],
    assets: { notFoundHandling: "404-page" },
  },
});
