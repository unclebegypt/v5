import { defineConfig } from "astro/config";
import { AstroPWAIntegration } from "@vite-pwa/astro";
export default defineConfig({
  trailingSlash: "always",
  devToolbar: { enabled: false },
  integrations: [
    AstroPWAIntegration({
      registerType: "autoUpdate",
      injectRegister: "script",
      manifest: {
        name: "UNCLE.B — Men's Grooming",
        short_name: "UNCLE.B",
        theme_color: "#101010",
        background_color: "#101010",
        display: "standalone",
        start_url: "/",
        scope: "/",
        icons: [192, 512].map((n) => ({
          src: "/icon-" + n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
          purpose: "any maskable",
        })),
      },
      generateSW: {
        navigateFallback: null,
        globPatterns: [
          "index.html",
          "ar/index.html",
          "_astro/*.{css,js,woff2}",
          "media/{barrel,madinaty-region,press-station,press-outlaw,press-outlaw-sm,press-paper,press-saloon,press-saloon-east,press-saloon-west}.webp",
          "media/{door,wild-west}.jpeg",
          "media/{story-window,header-wordmark}.jpg",
          "media/{station-color,gang-centered,portraits-color,shop-color}.webp",
          "media/services/*.webp",
          "gallery/06-{960,1440}.webp",
          "media/*.{svg,png,ttf}",
          "icon-180.png",
          "registerSW.js",
        ],
        ignoreURLParametersMatching: [/^src$/],
      },
    }),
  ],
});
