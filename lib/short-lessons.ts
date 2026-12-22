// «دروس مختصرة» — data-driven section.
// To publish an episode: paste its YouTube video ID into `youtubeId` below.
// To add a whole new lesson later: append one object to SHORT_LESSONS.
// Progress + certificates are stored per lesson slug on the user's device.

export interface ShortLessonEpisode {
  n: number
  title: string
  /** YouTube video ID. Empty string = not published yet («قريبًا»). */
  youtubeId: string
}

export interface ShortLesson {
  slug: string
  title: string
  titleEn: string
  subtitle: string
  description: string
  /** Credit line shown on the lesson page (original series / book / sources). */
  credit: string
  originalUrl?: string
  /** Downloadable scientific material (e.g. MediaFire PDF). */
  materialUrl?: string
  materialLabel?: string
  episodes: ShortLessonEpisode[]
}

const seeraTitles = [
  'لماذا السيرة؟ والبداية الإبراهيمية',
  'النسب الشريف وعالم ينتظر النور',
  'مولد الهدى وصناعة الله لنبيه',
  'الزواج المبارك والكون يستعد',
  'بدء الوحي والدعوة السرية',
  'الجهر بالدعوة وهجرتا الحبشة',
  'حمزة وعمر… ثم عام الحزن',
  'الطائف والإسراء، ووصف الحبيب',
  'بيعتا العقبة: بذرة الدولة',
  'الهجرة: الصحبة والنجاة',
  'المدينة تشرق: المسجد والأذان والمؤاخاة',
  'بدء الغزوات والاستعداد لبدر',
  'بدر الكبرى وأبطال فوق الخيال',
  'بنو قينقاع ومقدمات أُحد',
  'أُحد: النصر ثم أصعب اللحظات',
  'حمراء الأسد والرجيع وبئر معونة وبنو النضير',
  'الخندق: الفكرة الذهبية والحرب النفسية',
  'بنو قريظة وحادثة الإفك',
  'دروس الإفك والحديبية',
  'رسائل إلى الملوك وغزوة ذي قرد',
  'خيبر وعمرة القضاء',
  'مؤتة وفتح مكة الأعظم',
  'إسلام قريش وحنين والطائف',
  'تبوك وتوبة كعب بن مالك',
  'حجة الوداع والرفيق الأعلى',
]

export const SHORT_LESSONS: ShortLesson[] = [
  {
    slug: 'seera',
    title: 'السيرة النبوية',
    titleEn: 'The Prophetic Biography (Seera)',
    subtitle: 'ملخص سلسلة السيرة النبوية للشيخ علاء حامد',
    description:
      'خمس وعشرون حلقة مختصرة، نحو عشر دقائق للحلقة، تلخّص سلسلة «السيرة النبوية» للشيخ علاء حامد من البداية الإبراهيمية إلى حجة الوداع ووفاة النبي ﷺ. الملخص لا يغني عن مشاهدة السلسلة الأصلية.',
    credit:
      'الكتاب المشروح في السلسلة الأصلية: «هذا الحبيب يا محب» للشيخ أبي بكر الجزائري، مع الاستعانة بـ«الرحيق المختوم» لصفي الرحمن المباركفوري. المصادر المعتمدة: القرآن الكريم، صحيح البخاري، صحيح مسلم، سيرة ابن هشام، زاد المعاد.',
    originalUrl: 'https://youtube.com/playlist?list=PLa4RNTLB5f-tnV8iZmeAmsWhRjv0lCpLb',
    materialUrl:
      'https://www.mediafire.com/file/wug46oehfpw3o6x/seera-summary-scientific-material-ar.pdf/file',
    materialLabel: 'تحميل المادة العلمية (109 صفحة PDF)',
    episodes: seeraTitles.map((title, i) => ({
      n: i + 1,
      title,
      youtubeId: [
        'LDYwqtyL1BA',
        'OEZQdqeWmvw',
        'K1oXdHskiYE',
        'yMnehwJzOmc',
        '21gnWMESNtk',
        'pi1GC6yQ-ZA',
        'Q6iuGh0y-t0',
        'z3u09tsJ0aI',
        'LkeZ9qFGBgg',
        'uU-hA7GK5sc',
        'fLqOM5OYSls',
        '1eZuo_qEWOg',
        'NFYziRZJoWY',
        '5PCZJNM0TZg',
        'o_IYrdYUWvU',
        'xxpfDuJOZnc',
        '-YUwM0EahQE',
        'rj2suwN6Jvk',
        'ZBQ-vNWw758',
        'N6zU4FIvLHU',
        '_NRFpBUFqx4',
        'YDYCJ_gCcg4',
        'lWfQzElgE14',
        '_3NuOaNlt2I',
        '46hUo4UnMHU',
      ][i] ?? '',
    })),
  },
]

export const getShortLesson = (slug: string) => SHORT_LESSONS.find((l) => l.slug === slug)

// ---------- progress + certificate (device-local) ----------
const progressKey = (slug: string) => `samee3_short_lessons_progress_v1:${slug}`
const certKey = (slug: string) => `samee3_short_lessons_cert_v1:${slug}`

export function loadWatched(slug: string): number[] {
  try {
    const raw = localStorage.getItem(progressKey(slug))
    const arr = raw ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'number') : []
  } catch {
    return []
  }
}

export function saveWatched(slug: string, watched: number[]) {
  try {
    localStorage.setItem(progressKey(slug), JSON.stringify(watched))
  } catch {}
}

export interface LessonCertificate {
  name: string
  code: string
  date: string // ISO date
}

export function loadCertificate(slug: string): LessonCertificate | null {
  try {
    const raw = localStorage.getItem(certKey(slug))
    if (!raw) return null
    const c = JSON.parse(raw)
    return c && c.name && c.code ? c : null
  } catch {
    return null
  }
}

export function saveCertificate(slug: string, cert: LessonCertificate) {
  try {
    localStorage.setItem(certKey(slug), JSON.stringify(cert))
  } catch {}
}

// Certificate code: SM-<base64url payload>.<checksum>. The payload carries
// slug|name|date so the verify page can decode and re-check it without a server.
const b64url = (s: string) =>
  btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64url = (s: string) =>
  decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))

function checksum(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0
  return h.toString(36).toUpperCase().padStart(6, '0').slice(-6)
}

export function makeCertificateCode(slug: string, name: string, date: string): string {
  const payload = b64url(`${slug}|${name}|${date}`)
  return `SM-${payload}.${checksum(payload + 'samee3')}`
}

export function parseCertificateCode(
  code: string,
): { slug: string; name: string; date: string } | null {
  try {
    const m = code.trim().match(/^SM-([A-Za-z0-9_-]+)\.([A-Z0-9]{6})$/)
    if (!m || checksum(m[1] + 'samee3') !== m[2]) return null
    const [slug, name, date] = unb64url(m[1]).split('|')
    if (!slug || !name || !date || !getShortLesson(slug)) return null
    return { slug, name, date }
  } catch {
    return null
  }
}
