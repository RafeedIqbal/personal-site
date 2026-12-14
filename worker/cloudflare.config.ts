import { bindings, defineConfig } from "cf/config";

// This project intentionally deploys to an independent preview name and database.
// Existing resources are bound explicitly. Deploy with --no-provision.
export default defineConfig({
  worker: {
    name: process.env.FLUID_PREVIEW_VERSION === "expanded" ? "fluid-expanded-preview" : "fluid-preview",
    compatibilityDate: "2026-12-01",
    entrypoint: "./index.ts",
    workersDev: true,
    previewUrls: false,
    env: {
      DB: bindings.d1({ name: "fluid-preview", id: process.env.FLUID_D1_ID }),
      FLUID_WORKER_KEY: bindings.secret(),
      CHATGPT_API_KEY: bindings.secret(),
      CLAUDE_API_KEY: bindings.secret(),
      JEV_API_KEY: bindings.secret(),
    },
  },
});
