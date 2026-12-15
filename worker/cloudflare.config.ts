import { bindings, defineConfig } from "cf/config";

// Use an independent Worker for each protected preview generation. Older
// snapshots still point to the renderer and service they were created with.
const version = process.env.FLUID_PREVIEW_VERSION;
if (version && !["expanded", "atlas", "canvas"].includes(version)) throw new Error("Unknown Fluid preview");
const name = version ? "fluid-" + version + "-preview" : "fluid-preview";

// Bind only the existing preview database. Deploy with --no-provision.
export default defineConfig({
  worker: {
    name,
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
