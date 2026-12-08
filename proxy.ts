import { NextResponse, type NextRequest } from 'next/server'

/**
 * Temporary switch for the standalone audio library.
 * Set to true to restore the existing /audio page and its API endpoints.
 * The main Mushaf and Adhkar paths are intentionally excluded.
 */
const AUDIO_LIBRARY_ENABLED = true

const AUDIO_LIBRARY_API_PATHS = [
  '/api/audio-library',
  '/api/audio-proxy',
  '/api/alafasy-riwayat',
] as const

function isPathOrChild(pathname: string, basePath: string): boolean {
  return pathname === basePath || pathname.startsWith(`${basePath}/`)
}

// Static MP3s and JSON are served directly. Only CORS preflight requests
// enter the existing Adhkar handler, so regular audio streaming keeps native Range support.
export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  if (!AUDIO_LIBRARY_ENABLED) {
    // Replace only the standalone library landing page. Keep its original
    // implementation in app/audio/page.tsx so it can be restored instantly.
    if (pathname === '/audio' || pathname === '/audio/') {
      return NextResponse.rewrite(new URL('/audio-paused', request.url))
    }

    // Block catalogue requests, library MP3 proxying, and the additional
    // Alafasy-riwayat catalogue/stream endpoint before their route handlers run.
    if (AUDIO_LIBRARY_API_PATHS.some((basePath) => isPathOrChild(pathname, basePath))) {
      return NextResponse.json(
        {
          ok: false,
          disabled: true,
          error: 'المكتبة الصوتية متوقفة مؤقتًا وستعود قريبًا بإذن الله.',
        },
        {
          status: 503,
          headers: {
            'Cache-Control': 'no-store',
            'X-Samee3-Audio-Library': 'disabled',
          },
        },
      )
    }
  }

  // Library audio is served by the free Cloudflare Worker, never streamed through Vercel.
  if (AUDIO_LIBRARY_ENABLED && request.method !== 'OPTIONS' && pathname === '/api/audio-proxy') {
    const source = request.nextUrl.searchParams.get('url')
    if (source) {
      const mediaHost = process.env.SAMEE3_MEDIA_HOST || 'https://samee3-media-range.abo3bdalr7man5080.workers.dev'
      const download = request.nextUrl.searchParams.get('download') === '1' ? '&download=1' : ''
      return NextResponse.redirect(`${mediaHost}/audio-proxy?u=${encodeURIComponent(source)}${download}`, 307)
    }
  }

  if (request.method !== 'OPTIONS') return NextResponse.next()

  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
      'Access-Control-Allow-Headers': 'Range, Content-Type, If-Range, If-None-Match',
      'Access-Control-Max-Age': '86400',
    },
  })
}

export const config = {
  matcher: [
    '/audio',
    '/audio/',
    '/api/audio-library/:path*',
    '/api/audio-proxy/:path*',
    '/api/alafasy-riwayat/:path*',
    { source: '/audio/adhkar/:path*', has: [{ type: 'header', key: 'access-control-request-method' }] },
    { source: '/data/adhkar-audio/:path*', has: [{ type: 'header', key: 'access-control-request-method' }] },
  ],
}
