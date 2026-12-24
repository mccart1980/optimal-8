import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { execSync } from "node:child_process";

/* which copy this is, for Settings: the commit it was built from, and when */
const commit = () => {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try { return execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch (e) { return ""; }
};

export default defineConfig(({ mode }) => {
  const native = mode === "native";
  if(native && loadEnv(mode,process.cwd(),"VITE_").VITE_FIGHTER_ACCOUNT_ENDPOINT) throw new Error("Before enabling a real account endpoint, review and replace the offline privacy manifest and release-data disclosures.");
  return {
  define: { __BUILD__: JSON.stringify({ sha: commit().slice(0, 7), at: new Date().toISOString() }) },
  base: native ? "/" : "/optimal-8/",
  build: { outDir: native ? "dist-native" : "dist", rolldownOptions: { output: { strictExecutionOrder: true, codeSplitting: { groups: [
    { name: "vendor", test: /node_modules/, priority: 20, maxSize: 400000 },
    { name: "fighter", test: /[\/]src[\/]/, priority: 10, maxSize: 400000 },
  ] } } } },
  plugins: [
    react(),
    ...(!native ? [VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      includeAssets: ["icons/apple-touch-icon.png", "icons/favicon-32.png"],
      manifest: {
        name: "Optimal Fighter",
        short_name: "Fighter",
        description: "Optimal Fighter — the strength and conditioning companion.",
        id: "/optimal-8/",
        start_url: "/optimal-8/",
        scope: "/optimal-8/",
        display: "standalone",
        orientation: "portrait",
        theme_color: "#0C0D10",
        background_color: "#0C0D10",
        lang: "en",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,svg,webmanifest}", "bench-studio-v4/*.{mp4,jpg}", "studio/**/*.{mp4,jpg}",
          // (brief 79) the new figures' small pictures and the 3D athlete's body map: small, kept with the app
          "thumbs-1/*.jpg", "athlete-map-1/*.{webp,png}", "timekeeper/*.mp3"],
        // the rotatable 3D exercises (public/studio3d, a page of its own shown in a frame): not stored when the app is
        // installed (about 1 MB an exercise, and the library is growing), but each one is kept once it has been looked
        // at, so it opens again with no connection. Its page must never be answered with the app's own page.
        globIgnores: ["**/node_modules/**/*", "**/studio3d/**", "**/google/**", "**/uniform/**"],
        navigateFallbackDenylist: [/\/studio3d\//],
        runtimeCaching: [{
          urlPattern: /\/studio3d\//,
          handler: "CacheFirst",
          options: { cacheName: "studio3d", expiration: { maxEntries: 600 }, cacheableResponse: { statuses: [200] } },
        }, {
          // the Google studio clips: kept the first time each is watched, not at install (several MB in all)
          urlPattern: /\/google\//,
          handler: "CacheFirst",
          options: { cacheName: "google-clips", expiration: { maxEntries: 800 }, cacheableResponse: { statuses: [200] } },
        }, {
          // (brief 80) the uniform studio clips: kept the first time each is watched, not at install
          urlPattern: /\/uniform\//,
          handler: "CacheFirst",
          options: { cacheName: "uniform-clips", expiration: { maxEntries: 1200 }, cacheableResponse: { statuses: [200] } },
        }],
        navigateFallback: "/optimal-8/index.html",
        cleanupOutdatedCaches: true,
        // the app is one file of about 2.1 MB since brief 61: let it be stored for offline use (the default stops at 2 MiB)
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        clientsClaim: true,
        skipWaiting: true,
      },
    })] : []),
  ],
  };
});
