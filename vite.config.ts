import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
import { staticAssetsAdapter } from "@vinext/cloudflare/cache/static-assets-adapter";

export default defineConfig({
  plugins: [
    vinext({
      // Read-only page cache backed by Workers Static Assets: the ASSETS binding every
      // Worker already has, so no KV namespace is needed. Writes are no-ops and a new
      // deployment replaces the cache contents, which suits a static Quran site.
      cache: { data: staticAssetsAdapter() },
    }),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
});
