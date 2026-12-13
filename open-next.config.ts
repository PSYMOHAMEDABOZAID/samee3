// OpenNext Cloudflare configuration (defaults, written out explicitly).
// No adapter import here, so `next build` type-checks without the adapter installed.
export default {
  default: {
    override: {
      wrapper: "cloudflare-edge",
      converter: "edge",
      proxyExternalRequest: "fetch",
      incrementalCache: "dummy",
      tagCache: "dummy",
      queue: "dummy",
    },
  },
};
