import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

process.env.WRANGLER_LOG_PATH ??= fileURLToPath(new URL("./.wrangler/test-logs/", import.meta.url));

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: {
        // Vitest 5 checks node:inspector.url() when loading source maps.
        compatibilityFlags: ["enable_nodejs_inspector_module"],
        bindings: { APP_ENV: "local", ALLOWED_ORIGINS: "https://impostor.localhost" }
      }
    })
  ],
  resolve: {
    alias: {
      "@impostor/domain": fileURLToPath(
        new URL("../../packages/domain/src/index.ts", import.meta.url)
      )
    }
  },
  test: { include: ["tests/**/*.test.ts"], fileParallelism: false, testTimeout: 10000 }
});
