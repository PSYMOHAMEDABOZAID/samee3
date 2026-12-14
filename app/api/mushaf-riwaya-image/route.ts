import { NextRequest, NextResponse } from 'next/server'
import { gunzipSync } from 'node:zlib'
import index from '@/data/mushaf/index.json'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/*
 * Cloudflare Workers have no filesystem: the previous implementation read
 * data/mushaf/<riwaya>.pack and <riwaya>.glyphs.gz with node:fs, which
 * always failed in production (HTTP 500). The same files are fetched over
 * HTTPS instead. raw.githubusercontent honours Range requests (verified
 * 206), so only the requested page slice of the ~7.7MB pack downloads.
 * Override with SAMEE3_MUSHAF_DATA_BASE when data moves to assets/R2.
 */
const DATA_BASE = (
  process.env.SAMEE3_MUSHAF_DATA_BASE ||
  'https://raw.githubusercontent.com/PSYMOHAMEDABOZAID/samee3/main/data/mushaf'
).replace(/\/+$/, '')

const glyphCache = new Map<string, Promise<Record<string, string>>>()
function glyphs(riwaya: 'sousi' | 'bazzi') {
  let cached = glyphCache.get(riwaya)
  if (!cached) {
    cached = fetch(`${DATA_BASE}/${riwaya}.glyphs.gz`).then(async (response) => {
      if (!response.ok) throw new Error(`Glyphs HTTP ${response.status}`)
      const data = Buffer.from(await response.arrayBuffer())
      return JSON.parse(gunzipSync(data).toString('utf8')) as Record<string, string>
    })
    glyphCache.set(riwaya, cached)
    cached.catch(() => glyphCache.delete(riwaya))
  }
  return cached
}

async function fetchPageSlice(riwaya: 'sousi' | 'bazzi', offset: number, length: number): Promise<Buffer> {
  const response = await fetch(`${DATA_BASE}/${riwaya}.pack`, {
    headers: { Range: `bytes=${offset}-${offset + length - 1}` },
  })
  if (response.status !== 206 && response.status !== 200) throw new Error(`Pack HTTP ${response.status}`)
  const data = Buffer.from(await response.arrayBuffer())
  const slice = response.status === 206 ? data : data.subarray(offset, offset + length)
  if (slice.length !== length) throw new Error('Incomplete local page')
  return slice
}

export async function GET(request: NextRequest) {
  const riwaya = request.nextUrl.searchParams.get('riwaya'), page = Number(request.nextUrl.searchParams.get('page'))
  if ((riwaya !== 'sousi' && riwaya !== 'bazzi') || !Number.isInteger(page) || page < 1 || page > 604) return NextResponse.json({ error: 'الرواية أو الصفحة غير صالحة.' }, { status: 400 })
  const entry = index[riwaya][page - 1]
  try {
    const data = await fetchPageSlice(riwaya, entry.offset, entry.length)
    let svg = gunzipSync(data).toString('utf8')
    const shapes = await glyphs(riwaya)
    const used = Array.from(new Set(svg.match(/g[0-9a-f]{20}/g) || []))
    const definitions = used.map((key) => { if (!shapes[key]) throw new Error('Missing glyph'); return shapes[key] }).join('')
    svg = svg.replace('<defs>', `<defs>${definitions}`)
    // Approved mushaf writing is black: the source pack colours the words
    // that differ from Hafs red/blue/magenta, which is not the printed
    // mushaf. Normalise every coloured fill to the page ink.
    svg = svg.replace(/fill="(#[0-9a-fA-F]{6})"/g, (match, color: string) =>
      color.toLowerCase() === '#000000' ? match : 'fill="#111111"',
    )
    return new NextResponse(svg, { headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      'X-Samee3-Page': String(page), 'X-Samee3-Riwaya': riwaya,
    } })
  } catch (error) {
    console.error('Local riwaya page:', riwaya, page, error)
    return NextResponse.json({ error: 'تعذر فتح الصفحة المحلية. أعد المحاولة.' }, { status: 500, headers: { 'Cache-Control': 'no-store' } })
  }
}
