import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Edition = {
  id: string
  name: string
  source: string
  sourceUrl: string
  server: string
  surahIds: number[]
}
type Catalog = { reciter: string; editions: Edition[] }
type Mp3Moshaf = { id?: number; name?: string; server?: string; surah_list?: string }
type Mp3Reciter = { id?: number; name?: string; moshaf?: Mp3Moshaf[] }

const MP3_ENDPOINT = 'https://mp3quran.net/api/v3/reciters?language=ar&reciter=123'
const WAY_HOME = 'https://way2quran.com/ar/reciters/mishary-alafasy'
const WAY_MEDIA = 'https://media.way2quran.com/mishary-alafasy/'
// Verified 2026-12-16 against the live sources: every slug below exposes real
// audio files. 'ishaq-al-warraq-wa-idris-al-haddad-an-khalaf-al-bazzar' and
// 'ad-duri-an-abi-amr' were removed: their Way2Quran pages list zero MP3s and
// their media URLs return 404, so they must not be presented as available.
const WAY_READINGS: ReadonlyArray<{ slug: string; name: string }> = [
  { slug: 'hafs-an-asim', name: 'حفص عن عاصم — مرتل' },
  { slug: 'ad-duri-an-al-kisai', name: 'الدوري عن الكسائي' },
  { slug: 'warsh-an-nafi', name: 'ورش عن نافع' },
  { slug: 'khalaf-an-hamzah', name: 'خلف عن حمزة' },
  { slug: 'as-susi-an-abu-amr', name: 'السوسي عن أبي عمرو' },
  { slug: 'qunbul-an-ibn-kathir', name: 'قنبل عن ابن كثير' },
  { slug: 'ruways-an-yaqub-al-hadrami', name: 'رويس عن يعقوب الحضرمي' },
  { slug: 'ibn-dhakwan-an-ibn-amir', name: 'ابن ذكوان عن ابن عامر' },
  { slug: 'abi-al-harith-an-al-kisai', name: 'أبو الحارث عن الكسائي' },
  { slug: 'shubah-an-asim', name: 'شعبة عن عاصم' },
]

function allowServer(input: unknown): string | null {
  if (typeof input !== 'string') return null
  try {
    const url = new URL(input)
    if (url.protocol !== 'https:' || url.port || url.username || url.password) return null
    if (!/^([a-z0-9-]+\.)*mp3quran\.net$/i.test(url.hostname)) return null
    if (url.search || url.hash) return null
    return url.href.endsWith('/') ? url.href : `${url.href}/`
  } catch { return null }
}
function surahIds(input: unknown): number[] {
  if (typeof input !== 'string') return []
  return [...new Set(input.split(',').map(v => Number(v.trim()))
    .filter(n => Number.isInteger(n) && n >= 1 && n <= 114))].sort((a, b) => a - b)
}
const pad = (n: number) => String(n).padStart(3, '0')
const buildUrl = (edition: Edition, surah: number) => new URL(`${pad(surah)}.mp3`, edition.server).href

async function mp3quranEditions(): Promise<Edition[]> {
  const response = await fetch(MP3_ENDPOINT, {
    next: { revalidate: 3600 }, signal: AbortSignal.timeout(9000),
  })
  if (!response.ok) throw new Error(`MP3Quran: ${response.status}`)
  const data = await response.json() as { reciters?: Mp3Reciter[] }
  const reciter = (data.reciters || []).find(r => Number(r.id) === 123 && /العفاسي/.test(r.name || ''))
  if (!reciter) return []
  return (reciter.moshaf || []).flatMap(item => {
    const server = allowServer(item.server)
    const available = surahIds(item.surah_list)
    if (!server || typeof item.id !== 'number' || !Number.isInteger(item.id) || !available.length) return []
    return [{
      id: `mp3-${item.id}`,
      name: item.name || 'مصحف العفاسي',
      source: 'MP3Quran',
      sourceUrl: 'https://www.mp3quran.net/ar/afs',
      server,
      surahIds: available,
    }]
  })
}

async function wayEdition(reading: { slug: string; name: string }): Promise<Edition | null> {
  try {
    const pageUrl = `${WAY_HOME}?recitationSlug=${encodeURIComponent(reading.slug)}`
    const response = await fetch(pageUrl, {
      next: { revalidate: 21600 }, signal: AbortSignal.timeout(9000),
    })
    if (!response.ok) return null
    const html = await response.text()
    if (html.length > 4_000_000) return null
    const normalized = html.replace(/\\u002F/gi, '/').replace(/\\\//g, '/').replace(/&amp;/g, '&')
    const pattern = /https:\/\/media\.way2quran\.com\/mishary-alafasy\/([a-z0-9-]+)\/(\d{3})\.mp3/gi
    const matches = [...normalized.matchAll(pattern)]
    const available = [...new Set(matches
      .filter(match => match[1] === reading.slug)
      .map(match => Number(match[2]))
      .filter(n => n >= 1 && n <= 114))].sort((a, b) => a - b)
    if (!available.length) return null
    return {
      id: `way-${reading.slug}`,
      name: reading.name,
      source: 'الطريق إلى القرآن',
      sourceUrl: pageUrl,
      server: `${WAY_MEDIA}${reading.slug}/`,
      surahIds: available,
    }
  } catch { return null }
}

function dedupeSameAudioServer(editions: Edition[]): Edition[] {
  // A URL to the same server/directory is not a different recording.
  // Keep the first publisher and never fabricate a different riwaya.
  const seen = new Set<string>()
  return editions.filter(item => {
    const key = item.server.replace(/\/+$/, '/').toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/**
 * Safeguard against a provider aliasing one recording under another riwaya
 * label (e.g. serving the Hafs MP3 as Shu'bah or Warsh).
 * Matching names or durations do NOT prove two recitations identical.
 * A matching 32 KiB byte sequence from the middle of the SAME surah is very
 * strong evidence the source actually exposes the same MP3 under two labels.
 * Every non-Hafs edition is compared with the Hafs reference on a surah both
 * carry (Al-Baqarah when available, otherwise the edition's first surah);
 * editions sharing a name are also compared with each other. If either
 * provider rejects a partial Range request, KEEP both entries (fail open,
 * never falsely remove). This fetches only 32 KiB per sample.
 * Verified 2026-12-16: no live edition is a byte copy of Hafs; the only copy
 * found was Way2Quran's own Hafs, byte-identical to MP3Quran's Hafs, which
 * this check already suppresses. This proves non-duplication only; it does
 * not by itself certify that a label's reading is the named riwaya.
 */
async function sampleAudio(edition: Edition, surah: number): Promise<Uint8Array | null> {
  if (!edition.surahIds.includes(surah)) return null
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 3500)
  try {
    const response = await fetch(buildUrl(edition, surah), {
      cache: 'no-store',
      headers: { Range: 'bytes=131072-163839' },
      signal: controller.signal,
    })
    if (response.status !== 206 ||
      !/^bytes 131072-163839\//i.test(response.headers.get('content-range') || '') ||
      Number(response.headers.get('content-length') || 0) > 32768) {
      await response.body?.cancel().catch(() => undefined)
      return null
    }
    const bytes = new Uint8Array(await response.arrayBuffer())
    return bytes.byteLength === 32768 ? bytes : null
  } catch { return null }
  finally { clearTimeout(timeout) }
}
function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.byteLength === b.byteLength && a.every((value, i) => value === b[i])
}
const isHafs = (edition: Edition) => /حفص/.test(edition.name)
const probeSurah = (edition: Edition) =>
  edition.surahIds.includes(2) ? 2 : edition.surahIds[0]
async function removeConfirmedCopies(editions: Edition[]): Promise<Edition[]> {
  const redundant = new Set<string>()
  const hafsRefs = editions.filter(isHafs)
  if (!hafsRefs.length) return editions
  // Cache one Hafs reference sample per surah actually needed.
  const refSamples = new Map<number, Promise<Uint8Array | null>>()
  const hafsSample = (surah: number) => {
    if (!refSamples.has(surah)) {
      const ref = hafsRefs.find(e => e.surahIds.includes(surah))
      refSamples.set(surah, ref ? sampleAudio(ref, surah) : Promise.resolve(null))
    }
    return refSamples.get(surah)!
  }
  await Promise.all(editions.map(async (edition, index) => {
    const surah = probeSurah(edition)
    if (!surah) return
    const [sample, reference] = await Promise.all([
      sampleAudio(edition, surah),
      hafsSample(surah),
    ])
    if (!sample || !reference || !equalBytes(sample, reference)) return
    if (!isHafs(edition)) {
      // A supposed other-riwaya recording byte-identical to Hafs is NOT a
      // distinct performance; keep Hafs and suppress the mislabeled alias.
      redundant.add(edition.id)
      return
    }
    // Duplicate Hafs: prefer the first publisher in catalog order. Do not
    // remove a partial edition containing surahs its replacement lacks.
    const earlier = editions.slice(0, index)
      .find(e => isHafs(e) && edition.surahIds.every(id => e.surahIds.includes(id)))
    if (earlier) redundant.add(edition.id)
  }))
  // Same-name editions from different sources (e.g. two Duri 'an al-Kisa'i
  // sets) may both stay only while they are genuinely different recordings;
  // a byte-identical later copy whose surahs are covered earlier is dropped.
  const byName = new Map<string, Edition[]>()
  for (const edition of editions) {
    if (redundant.has(edition.id)) continue
    const key = edition.name.replace(/\s*-\s*مرتل\s*$/, '').trim()
    byName.set(key, [...(byName.get(key) || []), edition])
  }
  for (const group of byName.values()) {
    if (group.length < 2) continue
    for (let i = 1; i < group.length; i++) {
      const edition = group[i]
      const surah = edition.surahIds.find(id => group[0].surahIds.includes(id))
      if (!surah || !edition.surahIds.every(id => group[0].surahIds.includes(id))) continue
      const [sample, first] = await Promise.all([
        sampleAudio(edition, surah),
        sampleAudio(group[0], surah),
      ])
      if (sample && first && equalBytes(sample, first)) redundant.add(edition.id)
    }
  }
  return editions.filter(item => !redundant.has(item.id))
}

let cached: { value: Catalog; expires: number } | null = null
async function getCatalog(): Promise<Catalog> {
  if (cached && Date.now() < cached.expires) return cached.value
  const [official, other] = await Promise.all([
    mp3quranEditions().catch((): Edition[] => []),
    Promise.all(WAY_READINGS.map(wayEdition)),
  ])
  const combined = dedupeSameAudioServer([
    ...official,
    ...other.filter((item): item is Edition => item !== null),
  ])
  const editions = await removeConfirmedCopies(combined)
  if (!editions.length && cached) return cached.value
  const result = { reciter: 'مشاري راشد العفاسي', editions }
  if (editions.length) cached = { value: result, expires: Date.now() + 30 * 60_000 }
  return result
}

const errorResponse = (message: string, status: number) =>
  NextResponse.json({ error: message }, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })

export async function GET(request: NextRequest): Promise<Response> {
  const params = request.nextUrl.searchParams
  const resolve = params.get('resolve')
  const stream = params.get('stream')
  if (!resolve && !stream) {
    const catalog = await getCatalog()
    return catalog.editions.length
      ? NextResponse.json(catalog, { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=300' } })
      : errorResponse('مصادر التلاوات غير متاحة مؤقتًا.', 503)
  }
  const surah = Number(params.get('surah'))
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) return errorResponse('رقم السورة غير صحيح.', 400)
  const editionId = resolve || stream || ''
  const catalog = await getCatalog()
  const edition = catalog.editions.find(e => e.id === editionId && e.surahIds.includes(surah))
  if (!edition) return errorResponse('السورة غير متاحة في هذا المصحف.', 404)
  const source = buildUrl(edition, surah)
  const path = `/api/alafasy-riwayat?stream=${encodeURIComponent(edition.id)}&surah=${surah}`
  if (resolve) return NextResponse.json({
    audioUrl: path, sourceUrl: edition.sourceUrl, directUrl: source,
  }, { headers: { 'Cache-Control': 'no-store' } })

  // Stream through the free media Worker instead of Vercel, so audio costs no Vercel bandwidth.
  if (!params.get('inline')) {
    const mediaHost = process.env.SAMEE3_MEDIA_HOST || 'https://samee3-media-range.abo3bdalr7man5080.workers.dev'
    const target = `${mediaHost}/audio-proxy?u=${encodeURIComponent(source)}${params.get('download') === '1' ? '&download=1' : ''}`
    return NextResponse.redirect(target, 307)
  }
  const range = request.headers.get('range')
  if (range && !/^bytes=\d*-\d*$/.test(range)) return errorResponse('مدى الملف غير صحيح.', 416)
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 18000)
    let upstream: Response
    try {
      upstream = await fetch(source, {
        cache: 'no-store',
        headers: range ? { Range: range, Accept: 'audio/mpeg,audio/*' } : { Accept: 'audio/mpeg,audio/*' },
        signal: controller.signal,
        redirect: 'follow',
      })
    } finally { clearTimeout(timer) }
    const destination = new URL(upstream.url)
    const allowed = /^(?:[a-z0-9-]+\.)*mp3quran\.net$/i.test(destination.hostname) ||
      destination.hostname === 'media.way2quran.com'
    if (!allowed || destination.protocol !== 'https:' || !upstream.ok || !upstream.body) {
      await upstream.body?.cancel().catch(() => undefined)
      return errorResponse('الملف الصوتي غير متاح من المصدر.', 502)
    }
    const mime = upstream.headers.get('content-type') || ''
    if (mime.includes('text/html') || mime.includes('application/json')) {
      await upstream.body.cancel().catch(() => undefined)
      return errorResponse('المصدر أرجع صفحة بدل الملف الصوتي.', 502)
    }
    const headers = new Headers({
      'Content-Type': mime.startsWith('audio/') ? mime : 'audio/mpeg',
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
      'Accept-Ranges': upstream.headers.get('accept-ranges') || 'bytes',
    })
    for (const key of ['content-length', 'content-range']) {
      const value = upstream.headers.get(key)
      if (value) headers.set(key, value)
    }
    if (params.get('download') === '1') {
      headers.set('Content-Disposition',
        `attachment; filename="Alafasy-${edition.id.replace(/[^a-zA-Z0-9_-]/g, '')}-${pad(surah)}.mp3"`)
    }
    return new Response(upstream.body, { status: upstream.status === 206 ? 206 : 200, headers })
  } catch {
    return errorResponse('تعذر الاتصال بمصدر الصوت. حاول مرة أخرى.', 502)
  }
}
