const { PHASE_PRODUCTION_SERVER } = require('next/constants')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { randomUUID } = require('node:crypto')

function buildIdentity(phase) {
  const configured = process.env.SAMEE3_BUILD_ID || process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA
  if (configured) return configured
  if (phase === PHASE_PRODUCTION_SERVER) {
    try { return readFileSync(join(__dirname, '.next', 'BUILD_ID'), 'utf8').trim() } catch { return 'development' }
  }
  // All build workers inherit the same value. A second build receives a new ID.
  const value = randomUUID()
  process.env.SAMEE3_BUILD_ID = value
  return value
}

module.exports = (phase) => {
  const appBuildId = buildIdentity(phase)
  /** @type {import('next').NextConfig} */
  const nextConfig = {
    reactStrictMode: true,
    env: { NEXT_PUBLIC_SAMEE3_BUILD_ID: appBuildId },
    generateBuildId: async () => appBuildId,
    poweredByHeader: false,
    images: { localPatterns: [{ pathname: '/**', search: '' }, { pathname: '/icon-192.png' }] },
    outputFileTracingIncludes: {
      '/api/mushaf-riwaya-image': ['./data/mushaf/**'],
      '/api/quran': ['./data/mushaf/*.text.json.gz'],
      // The compatibility page calls the Quran route directly in the same server function.
      '/api/legacy-quran': ['./data/mushaf/*.text.json.gz'],
      '/api/quran-now-playing': ['./data/mushaf/*.text.json.gz'],
    },
    typescript: { ignoreBuildErrors: false },
    webpack: (config, { isServer }) => {
      if (isServer) {
        const stub = join(__dirname, 'lib', 'firebase-server-stub.js')
        config.resolve.alias = {
          ...config.resolve.alias,
          'firebase/firestore': stub,
          'firebase/auth': stub,
          'firebase/analytics': stub,
          'firebase/app': stub,
        }
      }
      return config
    },
    async redirects() {
      // Static media comes straight from Cloudflare Pages: the media Worker is out of the path,
      // so a range request costs no Worker CPU at all.
      const mediaOrigin = process.env.SAMEE3_MEDIA_ORIGIN || 'https://samee3-media.pages.dev'
      // External audio (mp3quran, way2quran, ...) still goes through the media Worker: it needs the
      // host allowlist and the Referer/CORS handling a plain redirect cannot give.
      const mediaHost = process.env.SAMEE3_MEDIA_HOST || 'https://samee3-media-range.abo3bdalr7man5080.workers.dev'
      return [
        // Library audio never streams through Vercel: the Worker proxies it (allowlisted hosts only).
        { source: '/api/audio-proxy', has: [{ type: 'query', key: 'url', value: '(?<u>.+)' }], destination: mediaHost + '/audio-proxy?u=:u', permanent: false },
        // Adhkar MP3s go through our Range-slicing proxy: Pages ignores Range.
        { source: '/audio/adhkar/:path*', destination: '/api/adhkar-media/:path*', permanent: false },
        { source: '/visual-backgrounds/:path*', destination: mediaOrigin + '/visual-backgrounds/:path*', permanent: false },
      ]
    },
    async headers() {
      return [
        { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache, max-age=0, must-revalidate' }, { key: 'Service-Worker-Allowed', value: '/' }] },
        { source: '/manifest.json', headers: [{ key: 'Cache-Control', value: 'no-cache, max-age=0, must-revalidate' }] },
        { source: '/android/release.json', headers: [{ key: 'Cache-Control', value: 'no-store, max-age=0' }] },
        { source: '/app-downloads.json', headers: [{ key: 'Cache-Control', value: 'no-store, max-age=0' }] },
        { source: '/android/:file*.apk', headers: [{ key: 'Content-Type', value: 'application/vnd.android.package-archive' }, { key: 'Cache-Control', value: 'no-cache, max-age=0, must-revalidate' }] },
        // Legacy pages must not be cached permanently by an old proxy or device.
        { source: '/legacy/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=300' }] },
        { source: '/:path*', headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=(self), payment=(), usb=()' },
        ] },
      ]
    },
  }
  return nextConfig
}
