const ORIGIN = 'https://samee3-media.pages.dev'
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges',
  'Access-Control-Allow-Headers': 'Range, Content-Type, If-Range, If-None-Match',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
}

function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec((header || '').trim())
  if (!m || (m[1] === '' && m[2] === '')) return null
  let s, e
  if (m[1] === '') {
    const n = Number(m[2])
    if (n === 0) return 'bad'
    s = Math.max(0, size - n)
    e = size - 1
  } else {
    s = Number(m[1])
    e = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1)
  }
  if (s >= size || s > e) return 'bad'
  return { s, e }
}

function slice(body, start, end) {
  const reader = body.getReader()
  let pos = 0
  return new ReadableStream({
    async pull(controller) {
      while (true) {
        const { done, value } = await reader.read()
        if (done) { controller.close(); return }
        const next = pos + value.byteLength
        if (next <= start) { pos = next; continue }
        const a = Math.max(0, start - pos)
        const b = Math.min(value.byteLength, end + 1 - pos)
        if (b > a) controller.enqueue(value.subarray(a, b))
        pos = next
        if (pos > end) { reader.cancel(); controller.close() }
        return
      }
    },
    cancel() { reader.cancel() },
  })
}

const AUDIO_HOSTS = new Set(['quran.tv', 'ar.assabile.com', 'www.assabile.com', 'lecture-h9afefaff7fjc2h3.z01.azurefd.net', 'audio.islamweb.net', 'audio.islamweb.org', 'd1.islamhouse.com', 'archive.org', 'www.archive.org', 'server03.quran-uni.com', 'media.way2quran.com'])
function audioHostOk(h) {
  h = h.toLowerCase()
  return AUDIO_HOSTS.has(h) || /^(?:[a-z0-9-]+\.)*mp3quran\.net$/.test(h) || /^ia\d+\.us\.archive\.org$/.test(h) || /^dn\d+\.ca\.archive\.org$/.test(h)
}

async function audioProxy(request, url) {
  const raw = url.searchParams.get('u') || url.searchParams.get('url') || ''
  let cur
  try { cur = new URL(raw) } catch { return new Response('Bad url', { status: 400, headers: CORS }) }
  if (cur.protocol !== 'https:' || cur.port || cur.username || cur.password || !audioHostOk(cur.hostname)) return new Response('Source not allowed', { status: 403, headers: CORS })
  const rangeHeader = request.headers.get('Range')
  const validRange = rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader) ? rangeHeader : null
  let res
  try {
    for (let hop = 0; hop < 5; hop++) {
      const h = new Headers({ 'User-Agent': 'Mozilla/5.0 (compatible; SAMEE3)', 'Accept': 'audio/*,*/*;q=0.8', 'Accept-Encoding': 'identity' })
      if (validRange) h.set('Range', validRange)
      const ir = request.headers.get('If-Range')
      if (ir) h.set('If-Range', ir)
      if (/islamweb|azurefd/.test(cur.hostname)) { h.set('Referer', 'https://audio.islamweb.net/'); h.set('Origin', 'https://audio.islamweb.net') }
      else if (/islamhouse/.test(cur.hostname)) { h.set('Referer', 'https://islamhouse.com/'); h.set('Origin', 'https://islamhouse.com') }
      res = await fetch(cur, { method: request.method, headers: h, redirect: 'manual' })
      if (res.status >= 300 && res.status < 400 && res.headers.get('Location')) {
        const n = new URL(res.headers.get('Location'), cur)
        if (n.protocol !== 'https:' || !audioHostOk(n.hostname)) return new Response('Redirect not allowed', { status: 502, headers: CORS })
        cur = n
        continue
      }
      break
    }
  } catch (e) {
    return new Response('Source unreachable', { status: 502, headers: CORS })
  }
  if (!res || (res.status !== 200 && res.status !== 206 && res.status !== 304 && res.status !== 416)) return new Response('Source error', { status: res ? (res.status === 404 ? 404 : 502) : 502, headers: CORS })
  const type = (res.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase()
  if (res.status !== 304 && res.status !== 416 && type && !(type.startsWith('audio/') || ['application/octet-stream', 'binary/octet-stream', 'application/ogg', 'video/mp4', 'video/webm'].includes(type))) return new Response('Not audio', { status: 502, headers: CORS })
  const headers = new Headers(CORS)
  headers.set('Content-Type', type && type.startsWith('audio/') ? type : 'audio/mpeg')
  headers.set('Cache-Control', 'public, max-age=3600')
  headers.set('Accept-Ranges', 'bytes')
  headers.set('X-Content-Type-Options', 'nosniff')
  for (const k of ['Content-Length', 'Content-Range', 'ETag', 'Last-Modified']) { const v = res.headers.get(k); if (v) headers.set(k, v) }
  if (url.searchParams.get('download') === '1') headers.set('Content-Disposition', 'attachment; filename="samee3-audio.mp3"')
  if (res.status === 304 || res.status === 416) return new Response(null, { status: res.status, headers })
  if (request.method === 'HEAD') return new Response(null, { status: res.status, headers })
  const size = Number(res.headers.get('Content-Length'))
  if (validRange && res.status === 200 && size > 0) {
    const r = parseRange(validRange, size)
    if (r === 'bad') { headers.set('Content-Range', 'bytes */' + size); return new Response(null, { status: 416, headers }) }
    if (r) {
      headers.set('Content-Range', `bytes ${r.s}-${r.e}/${size}`)
      headers.set('Content-Length', String(r.e - r.s + 1))
      return new Response(slice(res.body, r.s, r.e), { status: 206, headers })
    }
  }
  return new Response(res.body, { status: res.status, headers })
}

export default {
  async fetch(request) {
    const url = new URL(request.url)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...CORS, 'Access-Control-Max-Age': '86400' } })
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: CORS })
    if (url.pathname === '/audio-proxy') return audioProxy(request, url)
    if (!/^\/(audio\/adhkar|visual-backgrounds)\//.test(url.pathname)) return new Response('Not found', { status: 404, headers: CORS })

    const upstream = await fetch(ORIGIN + url.pathname, {
      headers: { 'Accept-Encoding': 'identity' },
      cf: { cacheEverything: true, cacheTtl: 2592000 },
    })
    if (!upstream.ok) return new Response(null, { status: upstream.status, headers: CORS })

    const size = Number(upstream.headers.get('Content-Length'))
    const headers = new Headers(CORS)
    headers.set('Content-Type', upstream.headers.get('Content-Type') || 'application/octet-stream')
    headers.set('Cache-Control', 'public, max-age=2592000')
    headers.set('Accept-Ranges', 'bytes')
    const etag = upstream.headers.get('ETag')
    if (etag) headers.set('ETag', etag)

    if (!size) return new Response(request.method === 'HEAD' ? null : upstream.body, { status: 200, headers })

    const ifRange = request.headers.get('If-Range')
    const range = ifRange && ifRange !== etag ? null : parseRange(request.headers.get('Range'), size)
    if (range === 'bad') {
      headers.set('Content-Range', 'bytes */' + size)
      return new Response(null, { status: 416, headers })
    }
    if (!range) {
      headers.set('Content-Length', String(size))
      return new Response(request.method === 'HEAD' ? null : upstream.body, { status: 200, headers })
    }
    headers.set('Content-Range', `bytes ${range.s}-${range.e}/${size}`)
    headers.set('Content-Length', String(range.e - range.s + 1))
    if (request.method === 'HEAD') return new Response(null, { status: 206, headers })
    return new Response(slice(upstream.body, range.s, range.e), { status: 206, headers })
  },
}

