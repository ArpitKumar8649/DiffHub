import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// We extend the existing @lovable.dev config wrapper.
// Do not manually add plugins like `react()` or `TanStackRouterVite()`
// here as the wrapper already includes them and it will cause duplicate plugin errors.
export default defineConfig({
  vite: {
    build: {
      // The wrapper handles outDir (dist/client and dist/server) automatically for TanStack Start
      chunkSizeWarningLimit: 2000,
      rollupOptions: {
        output: {
          manualChunks: {
            "monaco-editor": ["@monaco-editor/react"],
            "d3": ["d3"],
            "vendor": [
              "react",
              "react-dom",
              "@tanstack/react-router",
              "@tanstack/react-query"
            ]
          }
        }
      }
    },
    server: {
      // In development, proxy API calls to the local Express backend to avoid CORS issues
      proxy: {
        "/api": {
          target: "http://localhost:3001",
          changeOrigin: true
        }
      }
    }
  }
});
