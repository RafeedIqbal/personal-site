import { bindings, defineConfig } from "cf/config";

// The Vite build defaults to production mode even for protected previews.
// Only an explicit Fluid release may bind the public database.
const target = process.env.FLUID_TARGET ?? "preview";
if (!["preview", "production"].includes(target)) throw new Error("Unknown Fluid target");
const production = target === "production";
const version = process.env.FLUID_PREVIEW_VERSION;
if (version && !["expanded", "atlas", "canvas"].includes(version)) throw new Error("Unknown Fluid preview");
const id = process.env.FLUID_D1_ID;
if (production && (version || !id?.trim()))
  throw new Error("Production requires FLUID_D1_ID and no FLUID_PREVIEW_VERSION");
const database = production ? "fluid-production" : "fluid-preview";
const name = version ? "fluid-" + version + "-preview" : database;

// Deploy prebuilt output with --no-provision after checking the binding.
export default defineConfig({
  worker: {
    name,
    compatibilityDate: "2026-12-01",
    entrypoint: "./index.ts",
    workersDev: true,
    previewUrls: false,
    env: {
      DB: bindings.d1({ name: database, id }),
      FLUID_WORKER_KEY: bindings.secret(),
      CHATGPT_API_KEY: bindings.secret(),
      CLAUDE_API_KEY: bindings.secret(),
      JEV_API_KEY: bindings.secret(),
    },
  },
});
