// Server-side stub for Firebase client SDK: importing firebase/firestore on
// Cloudflare Workers triggers protobufjs code generation (EvalError) during
// SSR. Real Firebase usage happens in browser effects/handlers only.
const stub = new Proxy(function () {}, {
  get: (_t, prop) => (prop === Symbol.toPrimitive ? () => '' : stub),
  apply: () => stub,
});
module.exports = new Proxy({}, { get: () => stub });
