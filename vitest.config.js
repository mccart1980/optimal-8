import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.js"],
    // jsdom works through the app's whole style sheet each time a test asks
    // for a button by its role. Since brief 27 the sheet carries both themes,
    // so the heavier screen tests take several seconds: 30 s each, not 5.
    // 31 Dec: 60 s. On a slow shared runner the whole suite runs about 1.5 times
    // slower (the pure-maths tests too), and the tests that draw the app three
    // times over then pass 30 s. No assertion is changed by this.
    testTimeout: 60000,
    include: ["src/**/*.test.{js,jsx}"],
  },
});
