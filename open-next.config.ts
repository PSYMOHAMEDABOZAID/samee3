import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Prerendered pages are served from Workers Static Assets instead of being
// re-rendered in the Worker on every request (the previous "dummy"
// incremental cache caused 25-42ms median CPU on static pages, over the
// free plan's 10ms/invocation limit). The cache is read-only: routes that
// revalidate simply re-fetch, same as with the dummy cache before.
// Cache interception is intentionally left off (Next 16 segment-prefetch
// issues upstream); the static-assets cache alone removes re-rendering.
// defineCloudflareConfig defaults match the previous hand-rolled config
// (cloudflare-node wrapper, external middleware, node:crypto external).
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
});
