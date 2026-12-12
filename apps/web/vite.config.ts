import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Keep the 3D engine lazy and cacheable across changes to the artwork.
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            { name: "three-core", test: /[/\\]three[/\\]build[/\\]three\.core\.js$/ },
            { name: "three-webgl", test: /[/\\]three[/\\]build[/\\]three\.module\.js$/ }
          ]
        }
      }
    }
  },
  resolve: {
    alias: {
      "@impostor/domain": fileURLToPath(
        new URL("../../packages/domain/src/index.ts", import.meta.url)
      )
    }
  },
  server: {
    host: "127.0.0.1",
    port: 3400,
    strictPort: true,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:3401",
        ws: true
      }
    }
  },
  preview: {
    host: "127.0.0.1",
    port: 3400,
    strictPort: true
  }
});
