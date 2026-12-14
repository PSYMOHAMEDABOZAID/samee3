export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const revalidate = 0

/**
 * Adhkar section/item MP3s live on Cloudflare Pages, which ignores Range
 * (200 full body, no Accept-Ranges) — seeking/progressive download suffer.
 * Proxy here and slice the stream ourselves when upstream returns 200 to a
 * Range request, answering a proper 206.
 */
const MEDIA_ORIGIN = process.env.SAMEE3_MEDIA_ORIGIN || 'https://samee3-media.pages.dev'
const SAFE_PATH = /^[a-z0-9-]+(?:\/[a-z0-9-]+)*\.mp3$/i

function parseRange(value: string | null, total: number): { start: number; end: number } | 'invalid' | null {
  if (!value) return null
  const match = /^bytes=(\d*)-(\d*)$/i.exec(value.trim())
  if (!match || (!match[1] && !match[2])) return 'invalid'
  let start: number
  let end: number
  if (match[1]) {
    start = Number(match[1])
    end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1
  } else {
    const suffix = Number(match[2])
    if (!suffix) return 'invalid'
    start = Math.max(0, total - suffix)
    end = total - 1
  }
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= total) return 'invalid'
  return { start, end }
}

/** Yield only bytes [start, end] of the upstream stream. */
function sliceStream(body: ReadableStream<Uint8Array>, start: number, end: number): ReadableStream<Uint8Array> {
  const reader = body.getReader()
  let position = 0
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) { controller.close(); return }
        const chunkStart = position
        position += value.byteLength
        if (position <= start) continue
        const from = Math.max(0, start - chunkStart)
        const to = Math.min(value.byteLength, end - chunkStart + 1)
        if (to > from) controller.enqueue(value.subarray(from, to))
        if (position > end) {
          await reader.cancel().catch(() => undefined)
          controller.close()
        }
        return
      }
    },
    async cancel(reason) { await reader.cancel(reason).catch(() => undefined) },
  })
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  const segments = (await params).path || []
  const path = segments.join('/')
  if (!SAFE_PATH.test(path) || path.includes('..')) {
    return new Response(JSON.stringify({ ok: false, error: 'مسار صوتي غير صالح.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    })
  }

  const range = request.headers.get('Range')
  const upstream = await fetch(`${MEDIA_ORIGIN}/audio/adhkar/${path}`, {
    headers: range ? { Range: range, 'Accept-Encoding': 'identity' } : { 'Accept-Encoding': 'identity' },
    cache: 'no-store',
    signal: request.signal,
  }).catch(() => null)
  if (!upstream || !upstream.body || (upstream.status !== 200 && upstream.status !== 206)) {
    return new Response(JSON.stringify({ ok: false, error: 'التسجيل غير متاح حاليًا.' }), {
      status: upstream?.status === 404 ? 404 : 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    })
  }

  const headers = new Headers({
    'Content-Type': upstream.headers.get('Content-Type') || 'audio/mpeg',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=2592000',
    Vary: 'Range',
  })
  const etag = upstream.headers.get('ETag')
  if (etag) headers.set('ETag', etag)

  // Upstream honoured Range already.
  if (upstream.status === 206) {
    const contentRange = upstream.headers.get('Content-Range')
    const length = upstream.headers.get('Content-Length')
    if (contentRange) headers.set('Content-Range', contentRange)
    if (length) headers.set('Content-Length', length)
    return new Response(upstream.body, { status: 206, headers })
  }

  const total = Number(upstream.headers.get('Content-Length') || 0)
  const parsed = total > 0 ? parseRange(range, total) : null
  if (parsed === 'invalid') {
    await upstream.body.cancel().catch(() => undefined)
    headers.set('Content-Range', `bytes */${total}`)
    return new Response(null, { status: 416, headers })
  }
  if (!parsed) {
    if (total > 0) headers.set('Content-Length', String(total))
    return new Response(upstream.body, { status: 200, headers })
  }

  headers.set('Content-Range', `bytes ${parsed.start}-${parsed.end}/${total}`)
  headers.set('Content-Length', String(parsed.end - parsed.start + 1))
  return new Response(sliceStream(upstream.body, parsed.start, parsed.end), { status: 206, headers })
}
