import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  root: "check", base: "./", plugins: [react()],
  define: { __BUILD__: JSON.stringify({ sha: "check", at: "" }) },
  build: { outDir: "../dist-check", emptyOutDir: true, rollupOptions: { input: "check/runner.html" } },
});
