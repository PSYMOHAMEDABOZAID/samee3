import type { RiwayaId } from './Samee3DataAdapter'

export const MUSHAF_PAGE_CACHE = 'samee3-mushaf-pages-v2'
/*
 * صفحة المصحف وفهرس القراءة ملفات ثابتة تُبنى مسبقًا في public/quran-data
 * (scripts/build-quran-static.mjs) وتُقدَّم كأصول ثابتة على الحافة، فلا يشغّل
 * قراءة الصفحة الـWorker ولا يعيد قراءة المصحف كله في كل طلب.
 */
export const pageDataUrl = (riwaya: RiwayaId, page: number) => `/quran-data/${riwaya}/${page}.json`
/*
 * رسم صفحة حفص (~600 كيلوبايت) ملف ثابت مضغوط في public/quran-svg، يخدمه
 * الحافة بلا تشغيل الـWorker. بقية الروايات المطبوعة ما زالت من الراوت.
 */
export const pageSvgUrl = (riwaya: RiwayaId, page: number) =>
  riwaya === 'hafs' ? `/api/mushaf-svg-hafs?page=${page}&v=3` : `/api/mushaf-svg?riwaya=${riwaya}&page=${page}&v=6`
export const pageImageUrl = (riwaya: RiwayaId, page: number) => `/api/mushaf-riwaya-image?riwaya=${riwaya}&page=${page}&v=5`
export const readingMapUrl = (riwaya: RiwayaId) => `/quran-data/${riwaya}/index.json`

/** الإصدارات السابقة خزّنت نفس البيانات تحت مفاتيح /api/quran. */
const legacyPageDataUrl = (riwaya: RiwayaId, page: number) => `/api/quran?riwaya=${riwaya}&page=${page}&v=6`
const legacyReadingMapUrl = (riwaya: RiwayaId) => `/api/quran?riwaya=${riwaya}&mode=index&v=1`

/** قراءة الصفحة من الذاكرة مع احترام ما نزّله إصدار أقدم. */
export async function matchPageCache(cache: Cache, riwaya: RiwayaId, page: number): Promise<Response | undefined> {
  return (await cache.match(pageDataUrl(riwaya, page))) || (await cache.match(legacyPageDataUrl(riwaya, page)))
}

/** فهرس القراءة من الذاكرة مع احترام ما نزّله إصدار أقدم. */
export async function matchReadingMapCache(cache: Cache, riwaya: RiwayaId): Promise<Response | undefined> {
  return (await cache.match(readingMapUrl(riwaya))) || (await cache.match(legacyReadingMapUrl(riwaya)))
}

const VERSIONS: Record<string, { version: string; part: number }> = {
  '/api/quran': { version: '6', part: 1 },
  '/api/mushaf-svg': { version: '6', part: 2 },
  '/api/mushaf-riwaya-image': { version: '5', part: 4 },
}
const RIWAYAT = new Set(['hafs', 'warsh', 'qalun', 'douri', 'shubah', 'sousi', 'bazzi'])

/** A previous schema or a different query is not a completed current page. */
export function cachedPagePart(value: string, origin: string): { riwaya: RiwayaId; page: number; part: number } | null {
  try {
    const url = new URL(value, origin)
    // رسم صفحة حفص من الملف الثابت: /api/mushaf-svg-hafs?page=<n>&v=1
    if (url.pathname === '/api/mushaf-svg-hafs') {
      const page = Number(url.searchParams.get('page'))
      if (url.origin !== origin || url.searchParams.get('v') !== '3' ||
        !Number.isInteger(page) || page < 1 || page > 604) return null
      return { riwaya: 'hafs', page, part: 2 }
    }
    // الملفات الثابتة: /quran-data/<riwaya>/<page>.json
    const staticPage = url.pathname.match(/^\/quran-data\/([a-z]+)\/(\d+)\.json$/)
    if (staticPage) {
      const page = Number(staticPage[2])
      if (url.origin !== origin || !RIWAYAT.has(staticPage[1]) || !Number.isInteger(page) || page < 1 || page > 604) return null
      return { riwaya: staticPage[1] as RiwayaId, page, part: 1 }
    }
    const definition = VERSIONS[url.pathname]
    const riwaya = url.searchParams.get('riwaya') || ''
    const page = Number(url.searchParams.get('page'))
    if (url.origin !== origin || !definition || !RIWAYAT.has(riwaya) ||
      url.searchParams.get('v') !== definition.version || url.searchParams.has('mode') ||
      !Number.isInteger(page) || page < 1 || page > 604) return null
    return { riwaya: riwaya as RiwayaId, page, part: definition.part }
  } catch { return null }
}

/** Bound SVG/text memory while retaining persistent downloads in Cache Storage. */
export function rememberPage<T>(cache: Map<string, T>, key: string, value: T, limit = 24): T {
  cache.delete(key)
  cache.set(key, value)
  while (cache.size > limit) {
    const oldest = cache.keys().next().value
    if (oldest === undefined) break
    cache.delete(oldest)
  }
  return value
}

/** The timeout covers the body as well as response headers (including Safari). */
export async function fetchMushafJson(url: string, init: RequestInit = {}): Promise<unknown> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 20000)
  try {
    const response = await fetch(url, { cache: 'force-cache', ...init, signal: controller.signal,
      headers: { Accept: 'application/json' } })
    if (!response.ok) throw new Error('تعذر تحميل بيانات المصحف. أعد المحاولة عند توفر الاتصال.')
    return await response.json()
  } finally { clearTimeout(timeout) }
}

/*
 * رسم الصفحة المطبوعة ~٦٠٠ كيلوبايت، و٦٠٤ صفحات بلا ضغط تقارب ٣٥٠
 * ميجابايت في Cache Storage فتتجاوز حصة سفاري على الآيفون ويفشل الحفظ.
 * تُحفظ مضغوطة gzip (~٨٠ ميجابايت للمصحف كله) تحت نفس الرابط مع ترويسة
 * تميّزها، والقراءة تفك الضغط. المتصفحات بلا CompressionStream تحفظ
 * النص كما هو.
 */
export const GZIP_HEADER = 'x-samee3-gzip'

export async function readCachedJson(response: Response): Promise<unknown> {
  if (response.headers.get(GZIP_HEADER) === '1' && typeof DecompressionStream !== 'undefined' && response.body) {
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'))
    return JSON.parse(await new Response(stream).text())
  }
  return response.json()
}

/*
 * إحداثيات مسارات رسم الصفحة تحمل ٦ خانات عشرية لا تراها العين، لكن
 * مسارات الحروف نفسها إحداثيات نسبية صغيرة (أقل من وحدة غالبًا):
 * تقريبها لخانة واحدة يمحو الحروف وتبقى زخارف أرقام الآيات وحدها
 * (صفحة ٤٠٢ على آيفون محمد). لذلك تُقرَّب الأرقام الكبيرة فقط لخانة
 * واحدة، والصغيرة لخانتين تحفظان شكل الحرف (فحص بصري صفحة ٤٠٢)، داخل d فقط.
 */
export function compactSvgArt(svg: string): string {
  return svg.replace(/(\s)d="([^"]*)"/g, (_m, space: string, d: string) =>
    `${space}d="${d.replace(/-?\d+\.\d+/g, (n) => {
      const value = Number(n)
      const places = Math.abs(value) >= 10 ? 1 : 2
      const rounded = Math.round(value * 10 ** places) / 10 ** places
      return String(rounded)
    })}"`)
}

export async function storeJsonCompressed(cache: Cache, url: string, data: unknown): Promise<void> {
  const value = data && typeof data === 'object' && typeof (data as { svg?: unknown }).svg === 'string'
    ? { ...(data as object), svg: compactSvgArt((data as { svg: string }).svg) }
    : data
  const text = JSON.stringify(value)
  if (typeof CompressionStream !== 'undefined') {
    try {
      const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))
      const body = await new Response(stream).blob()
      if (body.size < text.length) {
        await cache.put(url, new Response(body, {
          headers: { 'Content-Type': 'application/json', [GZIP_HEADER]: '1' },
        }))
        return
      }
    } catch (error) {
      if ((error as { name?: string })?.name === 'QuotaExceededError') throw error
      /* fall through to plain storage */
    }
  }
  await cache.put(url, new Response(text, { headers: { 'Content-Type': 'application/json' } }))
}

export const isQuotaError = (error: unknown): boolean =>
  (error as { name?: string } | null)?.name === 'QuotaExceededError' ||
  /quota/i.test(String((error as { message?: string } | null)?.message || ''))
