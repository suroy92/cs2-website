// @ts-check
import { defineConfig } from "astro/config";

/**
 * SITE_URL is used for canonical + Open Graph absolute URLs.
 * It's auto-detected on Vercel; set it yourself elsewhere.
 */
const site =
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
  "http://localhost:4321";

export default defineConfig({
  site,
  output: "static",
  trailingSlash: "ignore",
  build: { inlineStylesheets: "always" },
  image: { responsiveStyles: false },
  devToolbar: { enabled: false },
});
