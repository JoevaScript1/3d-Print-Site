import { defineConfig } from "vite";
import { ViteImageOptimizer } from "vite-plugin-image-optimizer";
import { fileURLToPath } from "node:url";

const page = (fileName) =>
  fileURLToPath(new URL(`./${fileName}`, import.meta.url));

export default defineConfig({
  server: {
    port: 5173,
    open: true,
  },
  plugins: [
    ViteImageOptimizer({
      jpg: { quality: 75 },
      jpeg: { quality: 75 },
      png: { quality: 75 },
    }),
  ],
  build: {
    rollupOptions: {
      input: {
        main: page("index.html"),
        success: page("success.html"),
        canceled: page("canceled.html"),
        formSuccess: page("form-success.html"),
      },
    },
  },
});
