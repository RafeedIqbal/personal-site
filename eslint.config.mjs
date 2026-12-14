import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "worker/.cloudflare/**",
    "**/.next/**",
    "node_modules/**",
    "**/node_modules/**",
    "out/**",
    "output/fluid/**",
    "**/out/**",
    "build/**",
    "**/build/**",
    "next-env.d.ts",
    "id8-src/**",
    // Agent skill bundles are tooling, not application source.
    ".agents/skills/**",
    ".claude/skills/**",
  ]),
]);

export default eslintConfig;
