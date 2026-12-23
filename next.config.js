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
    webpack: (config, { isServer, webpack }) => {
      if (!isServer) {
        // Next's own client runtime ships logical assignment (Chrome 85+) even with a
        // Chrome 80 browserslist target. Rewrite the emitted member-expression form
        // to the equivalent Chrome 80 syntax so old TV WebViews can parse chunks.
        config.plugins.push({
          apply(compiler) {
            compiler.hooks.compilation.tap('Samee3LegacySyntax', (compilation) => {
              compilation.hooks.processAssets.tap(
                { name: 'Samee3LegacySyntax', stage: webpack.Compilation.PROCESS_ASSETS_STAGE_REPORT },
                (assets) => {
                  const member = String.raw`[A-Za-z_$][\w$]*(?:\[[^\]\n]+\]|\.[A-Za-z_$][\w$]*)+`
                  const rhs = String.raw`(?:[A-Za-z_$][\w$]*(?:\([^()\n]*\))?|\d+|true|false|null)`
                  const transforms = [
                    [new RegExp(`(${member})\\?\\?=(${rhs})`, 'g'), '($1??($1=$2))'],
                    [new RegExp(`(${member})\\|\\|=(${rhs})`, 'g'), '($1||($1=$2))'],
                    [new RegExp(`(${member})&&=(${rhs})`, 'g'), '($1&&($1=$2))'],
                  ]
                  for (const [name, asset] of Object.entries(assets)) {
                    if (!name.endsWith('.js')) continue
                    let source = asset.source().toString()
                    const before = source
                    for (const [regex, replacement] of transforms) source = source.replace(regex, replacement)
                    if (source !== before) compilation.updateAsset(name, new webpack.sources.RawSource(source))
                  }
                },
              )
            })
          },
        })
      }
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
      // Stale APK filenames linked by older builds/pages (never published,
      // 404 in logs) redirect to the currently published APK. The target is
      // read from release.json so it follows future releases automatically.
      let apkPath = '/android/Samee3-1.1.0.apk'
      try {
        const release = JSON.parse(readFileSync(join(__dirname, 'public/android/release.json'), 'utf8'))
        if (/^\/android\/[A-Za-z0-9._-]+\.apk$/.test(release.apkPath || '')) apkPath = release.apkPath
      } catch { /* keep the fallback above */ }
      const staleApks = ['/android/Samee3-1.1.1.apk', '/android/Samee3-Lite-1.1.1.apk']
        .filter((source) => source !== apkPath)
        .map((source) => ({ source, destination: apkPath, permanent: false }))
      return [
        ...staleApks,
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
