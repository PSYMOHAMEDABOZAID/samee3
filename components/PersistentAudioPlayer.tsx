'use client'

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type MouseEvent as ReactMouseEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BookOpenText, ChevronDown, Headphones, Loader2, Minus, MoonStar, Pause, Play, Plus, SkipBack, SkipForward, Square, Volume2, X } from 'lucide-react'
import { appAudio, useAppAudio } from '@/lib/app-audio'

type MushafAudio = HTMLAudioElement & {
  __samee3Continue?: boolean
  __samee3Switching?: boolean
  __samee3Serial?: number
  __samee3Surah?: number
  __samee3ReciterId?: number
  __samee3ReciterName?: string
  __samee3Riwaya?: string
  __samee3CurrentAyah?: number | null
  __samee3Timings?: Array<{ ayah?: number; start_time?: number; end_time?: number }>
}
type MushafView = { src: string; playing: boolean; surah: number; reciter: string; position: number; duration: number; riwaya: string }

// Keep the last playback display across every route after the user starts audio.
// It is only UI state: no new audio element is created and no source is changed.
type LastVisiblePlayer = {
  pathname: string
  source: 'mushaf' | 'app'
  title: string
  subtitle: string
  section: string
  destination: string
  position: number
  duration: number
}

/**
 * The mini-player position is stored as viewport-relative coordinates, not raw
 * pixels. This keeps it reachable after orientation changes and screen resizing.
 * Mushaf and other pages have separate remembered positions for their layouts.
 */
const MINI_POSITION_KEY = 'samee3_miniplayer_position_v1'
const MINI_SESSION_KEY = 'samee3_mini_player_last_visible_v2'
type MiniContext = 'mushaf' | 'other'
type MiniPoint = { left: number; top: number }
type FractionalPosition = { x: number; y: number }
type MiniStore = Partial<Record<MiniContext, FractionalPosition>>
type MiniDrag = {
  id: number
  startX: number
  startY: number
  originLeft: number
  originTop: number
  moved: boolean
  current: MiniPoint
  bounds: { minLeft: number; maxLeft: number; minTop: number; maxTop: number }
}

function clamp(value: number, lower: number, upper: number) {
  return Math.min(upper, Math.max(lower, value))
}

function readMiniStore(): MiniStore {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(MINI_POSITION_KEY) || '{}')
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    return value as MiniStore
  } catch { return {} }
}

function validFraction(point: FractionalPosition | undefined): point is FractionalPosition {
  return !!point && Number.isFinite(point.x) && Number.isFinite(point.y) &&
    point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1
}

function saveMiniPosition(context: MiniContext, point: MiniPoint, bounds: MiniDrag['bounds']) {
  const travelX = Math.max(0, bounds.maxLeft - bounds.minLeft)
  const travelY = Math.max(0, bounds.maxTop - bounds.minTop)
  const normalized = {
    x: travelX ? clamp((point.left - bounds.minLeft) / travelX, 0, 1) : 0,
    y: travelY ? clamp((point.top - bounds.minTop) / travelY, 0, 1) : 0,
  }
  try {
    localStorage.setItem(MINI_POSITION_KEY, JSON.stringify({ ...readMiniStore(), [context]: normalized }))
  } catch { /* The draggable mini player still works if storage is blocked. */ }
}

function miniBounds(element: HTMLElement): MiniDrag['bounds'] {
  // Safe-area insets protect the iPhone home indicator and camera cutout.
  let safeTop = 0, safeRight = 0, safeBottom = 0, safeLeft = 0
  const probe = document.createElement('div')
  try {
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top);padding-right:env(safe-area-inset-right);padding-bottom:env(safe-area-inset-bottom);padding-left:env(safe-area-inset-left)'
    document.body.appendChild(probe)
    const styles = window.getComputedStyle(probe)
    safeTop = parseFloat(styles.paddingTop) || 0
    safeRight = parseFloat(styles.paddingRight) || 0
    safeBottom = parseFloat(styles.paddingBottom) || 0
    safeLeft = parseFloat(styles.paddingLeft) || 0
  } catch { /* Fallback to an ordinary small margin. */ }
  finally { probe.remove() }
  const minLeft = safeLeft + 8
  const minTop = safeTop + 8
  const maxLeft = Math.max(minLeft, window.innerWidth - element.offsetWidth - safeRight - 8)
  const maxTop = Math.max(minTop, window.innerHeight - element.offsetHeight - safeBottom - 8)
  return { minLeft, maxLeft, minTop, maxTop }
}

function restoreMiniPosition(context: MiniContext, element: HTMLElement): MiniPoint | null {
  const saved = readMiniStore()[context]
  if (!validFraction(saved)) return null
  const limits = miniBounds(element)
  return {
    left: limits.minLeft + saved.x * (limits.maxLeft - limits.minLeft),
    top: limits.minTop + saved.y * (limits.maxTop - limits.minTop),
  }
}


/** Keep the small player's display across a full-document navigation.
 * This restores only its title and origin, never resumes media automatically.
 * A user closing the widget with X clears this stored session immediately.
 */
function readMiniSession(): LastVisiblePlayer | null {
  if (typeof window === 'undefined') return null
  try {
    const item: unknown = JSON.parse(sessionStorage.getItem(MINI_SESSION_KEY) || 'null')
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null
    const value = item as Partial<LastVisiblePlayer>
    if (value.source !== 'mushaf' && value.source !== 'app') return null
    if (typeof value.title !== 'string' || typeof value.subtitle !== 'string' ||
        typeof value.section !== 'string' || typeof value.destination !== 'string' ||
        !value.destination.startsWith('/') || value.destination.startsWith('//')) return null
    return {
      pathname: typeof value.pathname === 'string' ? value.pathname : '',
      source: value.source,
      title: value.title.slice(0, 250),
      subtitle: value.subtitle.slice(0, 250),
      section: value.section.slice(0, 80),
      destination: value.destination,
      position: Number.isFinite(value.position) ? Math.max(0, Number(value.position)) : 0,
      duration: Number.isFinite(value.duration) ? Math.max(0, Number(value.duration)) : 0,
    }
  } catch { return null }
}

function clearMiniSession() {
  try { sessionStorage.removeItem(MINI_SESSION_KEY) } catch { /* private browsing */ }
}

function mushafElement(): MushafAudio | null {
  if (typeof window === 'undefined') return null
  return (window as Window & { __samee3PersistentAudio?: MushafAudio }).__samee3PersistentAudio || null
}

/**
 * A global, lightweight controller for three independent players:
 * the native mushaf Audio element, and the persistent adhkar/library queues.
 * No mushaf/Alafasy source URL, reciter, timing or queue is altered.
 */
const SURAH_NAMES = [
  'الفاتحة', 'البقرة', 'آل عمران', 'النساء', 'المائدة', 'الأنعام',
  'الأعراف', 'الأنفال', 'التوبة', 'يونس', 'هود', 'يوسف', 'الرعد',
  'إبراهيم', 'الحجر', 'النحل', 'الإسراء', 'الكهف', 'مريم', 'طه',
  'الأنبياء', 'الحج', 'المؤمنون', 'النور', 'الفرقان', 'الشعراء',
  'النمل', 'القصص', 'العنكبوت', 'الروم', 'لقمان', 'السجدة',
  'الأحزاب', 'سبأ', 'فاطر', 'يس', 'الصافات', 'ص', 'الزمر',
  'غافر', 'فصلت', 'الشورى', 'الزخرف', 'الدخان', 'الجاثية',
  'الأحقاف', 'محمد', 'الفتح', 'الحجرات', 'ق', 'الذاريات',
  'الطور', 'النجم', 'القمر', 'الرحمن', 'الواقعة', 'الحديد',
  'المجادلة', 'الحشر', 'الممتحنة', 'الصف', 'الجمعة', 'المنافقون',
  'التغابن', 'الطلاق', 'التحريم', 'الملك', 'القلم', 'الحاقة',
  'المعارج', 'نوح', 'الجن', 'المزمل', 'المدثر', 'القيامة',
  'الإنسان', 'المرسلات', 'النبأ', 'النازعات', 'عبس', 'التكوير',
  'الانفطار', 'المطففين', 'الانشقاق', 'البروج', 'الطارق',
  'الأعلى', 'الغاشية', 'الفجر', 'البلد', 'الشمس', 'الليل',
  'الضحى', 'الشرح', 'التين', 'العلق', 'القدر', 'البينة',
  'الزلزلة', 'العاديات', 'القارعة', 'التكاثر', 'العصر',
  'الهمزة', 'الفيل', 'قريش', 'الماعون', 'الكوثر', 'الكافرون',
  'النصر', 'المسد', 'الإخلاص', 'الفلق', 'الناس',
] as const

const FLOATING_AYAH_KEY = 'samee3_floating_ayah_v2'
const FLOATING_AYAH_HINT_KEY = 'samee3_floating_ayah_hint_v1'
type FloatingAyah = { surah: number; ayah: number; text: string; riwaya: string; reciter?: string }
// Uniform scaling: the window width is the single source of truth. Every
// inner size (ayah font, surah title, riwaya line, controls, padding) is
// derived from width / base, so pinch/buttons shrink the WHOLE window
// proportionally — nothing stays large and nothing truncates.
const AYAH_BASE_WIDTH = 380
const AYAH_MIN_WIDTH = 140
const AYAH_MAX_WIDTH = 640
const RIWAYA_LABELS: Record<string, string> = {
  hafs: 'حفص عن عاصم', warsh: 'ورش عن نافع', qalun: 'قالون عن نافع',
  douri: 'الدوري عن أبي عمرو', sousi: 'السوسي عن أبي عمرو',
  shubah: 'شعبة عن عاصم', bazzi: 'البزي عن ابن كثير',
}
function arabicDigits(value: number) {
  return String(value).replace(/\d/g, digit => '٠١٢٣٤٥٦٧٨٩'[Number(digit)])
}
// Exact mushaf typography: the reader's text page uses 'Amiri Quran'; Bazzi and
// Sousi use their bundled KFGQPC-matched Samee3 fonts (see app/globals.css).
function mushafFontFamily(riwaya: string) {
  return riwaya === 'sousi' || riwaya === 'bazzi'
    ? `"Samee3-${riwaya}", 'Amiri Quran', serif`
    : `'Amiri Quran', 'Amiri', serif`
}

function activeAyahNumber(
  timings: Array<{ ayah?: number; start_time?: number; end_time?: number }>,
  seconds: number,
): number | null {
  if (!Number.isFinite(seconds)) return null
  for (let index = timings.length - 1; index >= 0; index -= 1) {
    const row = timings[index]
    const start = Number(row.start_time) / 1000
    if (!Number.isFinite(start) || start < 0 || seconds < start) continue
    const next = index + 1 < timings.length ? Number(timings[index + 1].start_time) / 1000 : Infinity
    const declaredEnd = Number(row.end_time) / 1000
    const end = Number.isFinite(declaredEnd) && declaredEnd > start ? Math.min(declaredEnd, next) : next
    if (seconds < end && Number(row.ayah) > 0) return Number(row.ayah)
    return null
  }
  return null
}

export default function PersistentAudioPlayer() {
  const playback = useAppAudio()
  const pathname = usePathname() || '/'
  const track = playback.queue[playback.index]
  const [mushaf, setMushaf] = useState<MushafView | null>(null)
  const [message, setMessage] = useState('')
  const [dismissed, setDismissed] = useState(false)
  const [lastVisible, setLastVisible] = useState<LastVisiblePlayer | null>(null)
  const [sessionRestored, setSessionRestored] = useState(false)
  const previousPathnameRef = useRef(pathname)
  const [collapsed, setCollapsed] = useState(true)
  const [mushafExpanded, setMushafExpanded] = useState(false)
  const [timerUntil, setTimerUntil] = useState<number | null>(null)
  const [now, setNow] = useState(0)
  const miniButtonRef = useRef<HTMLButtonElement | null>(null)
  const miniDragRef = useRef<MiniDrag | null>(null)
  const ignoreClickUntilRef = useRef(0)
  const [miniPoint, setMiniPoint] = useState<MiniPoint | null>(null)
  const [draggingMini, setDraggingMini] = useState(false)
  const [ayahWindowOn, setAyahWindowOn] = useState(false)
  const [ayahWindowWidth, setAyahWindowWidth] = useState(380)
  const [ayahWindowPoint, setAyahWindowPoint] = useState<MiniPoint | null>(null)
  const [currentAyah, setCurrentAyah] = useState<FloatingAyah | null>(null)
  const [lastAyah, setLastAyah] = useState<FloatingAyah | null>(null)
  const [ayahHintDismissed, setAyahHintDismissed] = useState(true)
  const [viewportWidth, setViewportWidth] = useState(AYAH_BASE_WIDTH)
  const [viewportHeight, setViewportHeight] = useState(800)
  const ayahTextsRef = useRef<Map<string, Map<number, string>>>(new Map())
  const ayahDragRef = useRef<{ id: number; startX: number; startY: number; lastY: number; originLeft: number; originTop: number; scrollEl: HTMLElement | null } | null>(null)
  const ayahSectionRef = useRef<HTMLElement | null>(null)
  const ayahWidthRef = useRef(380)
  const ayahOnRef = useRef(false)
  const ayahPointRef = useRef<MiniPoint | null>(null)
  const currentAyahRef = useRef<FloatingAyah | null>(null)
  const ayahPointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const ayahPinchRef = useRef<{ distance: number; width: number } | null>(null)

  // A persistent Next.js layout preserves React state during client navigation.
  // Some PWA routes still cause a full reload, so restore the last mini UI too.
  useEffect(() => {
    const saved = readMiniSession()
    if (saved) {
      setLastVisible(previous => previous ?? saved)
      setCollapsed(true)
      setMushafExpanded(false)
    }
    setSessionRestored(true)
  }, [])

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(FLOATING_AYAH_KEY) || 'null')
      if (saved && typeof saved === 'object') {
        const value = saved as { on?: unknown; width?: unknown; scale?: unknown; point?: unknown; lastAyah?: unknown }
        if (value.on === true) setAyahWindowOn(true)
        if (typeof value.width === 'number' && Number.isFinite(value.width)) {
          setAyahWindowWidth(Math.min(AYAH_MAX_WIDTH, Math.max(AYAH_MIN_WIDTH, value.width)))
        }
        // Legacy saved `scale` is intentionally ignored: width alone now
        // drives uniform scaling, fixing old mismatched width/font pairs.
        const point = value.point as { left?: unknown; top?: unknown } | null
        if (point && typeof point.left === 'number' && typeof point.top === 'number' &&
          Number.isFinite(point.left) && Number.isFinite(point.top)) {
          setAyahWindowPoint({ left: point.left, top: point.top })
        }
        const last = value.lastAyah as Partial<FloatingAyah> | null
        if (last && Number.isInteger(last.surah) && Number.isInteger(last.ayah) &&
          Number(last.surah) >= 1 && Number(last.surah) <= 114 && Number(last.ayah) >= 1 &&
          typeof last.text === 'string' && typeof last.riwaya === 'string') {
          setLastAyah({
            surah: Number(last.surah), ayah: Number(last.ayah),
            text: last.text.slice(0, 4000), riwaya: last.riwaya.slice(0, 24),
            reciter: typeof last.reciter === 'string' ? last.reciter.slice(0, 120) : '',
          })
        }
      }
      setAyahHintDismissed(localStorage.getItem(FLOATING_AYAH_HINT_KEY) === '1')
    } catch { /* Floating ayah window is optional. */ }
  }, [])

  useEffect(() => {
    const update = () => {
      const vv = window.visualViewport
      setViewportWidth(Math.round(vv?.width || window.innerWidth))
      setViewportHeight(Math.round(vv?.height || window.innerHeight))
    }
    update()
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
    window.visualViewport?.addEventListener('resize', update)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
      window.visualViewport?.removeEventListener('resize', update)
    }
  }, [])
  useEffect(() => { ayahWidthRef.current = ayahWindowWidth }, [ayahWindowWidth])
  useEffect(() => { ayahOnRef.current = ayahWindowOn }, [ayahWindowOn])
  useEffect(() => { ayahPointRef.current = ayahWindowPoint }, [ayahWindowPoint])

  const saveAyahWindow = (on: boolean, width: number, point = ayahWindowPoint, last = lastAyah) => {
    try { localStorage.setItem(FLOATING_AYAH_KEY, JSON.stringify({ on, width, scale: width / AYAH_BASE_WIDTH, point, lastAyah: last })) } catch { /* optional */ }
  }
  const dismissAyahHint = () => {
    setAyahHintDismissed(true)
    try { localStorage.setItem(FLOATING_AYAH_HINT_KEY, '1') } catch { /* optional */ }
  }
  const toggleAyahWindow = () => {
    dismissAyahHint()
    setAyahWindowOn(previous => {
      saveAyahWindow(!previous, ayahWindowWidth)
      return !previous
    })
  }
  const resizeAyahWindow = (factor: number) => {
    setAyahWindowWidth(previous => {
      const maxWidth = Math.min(AYAH_MAX_WIDTH, window.innerWidth * 0.96)
      const next = Math.min(maxWidth, Math.max(AYAH_MIN_WIDTH, Math.min(previous, maxWidth) * factor))
      saveAyahWindow(ayahWindowOn, next)
      return next
    })
  }

  useEffect(() => {
    if (!sessionRestored) return
    try {
      if (lastVisible) sessionStorage.setItem(MINI_SESSION_KEY, JSON.stringify(lastVisible))
      else clearMiniSession()
    } catch { /* session storage is optional */ }
  }, [lastVisible, sessionRestored])

  useEffect(() => {
    const readTimer = () => {
      setNow(Date.now())
      try {
        const value: unknown = JSON.parse(localStorage.getItem('samee3_sleep_timer_v1') || 'null')
        const until = value && typeof value === 'object' ? (value as { until?: unknown }).until : null
        setTimerUntil(typeof until === 'number' && Number.isFinite(until) && until > Date.now() ? until : null)
      } catch { setTimerUntil(null) }
    }
    readTimer()
    const interval = window.setInterval(readTimer, 10000)
    window.addEventListener('samee3:sleep-timer-changed', readTimer)
    window.addEventListener('storage', readTimer)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('samee3:sleep-timer-changed', readTimer)
      window.removeEventListener('storage', readTimer)
    }
  }, [])

  useEffect(() => {
    let attached: MushafAudio | null = null
    let recoveryTimer: number | undefined
    let recoveryUrl = ''
    let recoveryCount = 0
    const onTemporaryError = () => {
      const element = attached
      if (!element || element.__samee3ReciterId === 9000123 ||
        element.__samee3Continue !== true || element.__samee3Switching ||
        element.error?.code !== 2 || navigator.onLine === false) return
      const url = element.currentSrc || element.src
      if (!url || url.startsWith('blob:')) return
      if (url !== recoveryUrl) { recoveryUrl = url; recoveryCount = 0 }
      if (recoveryCount >= 2 || recoveryTimer) return
      recoveryCount += 1
      recoveryTimer = window.setTimeout(() => {
        recoveryTimer = undefined
        if (mushafElement() !== element || element.__samee3Continue !== true ||
          element.__samee3Switching || element.ended ||
          (element.currentSrc || element.src) !== url || navigator.onLine === false) return
        const position = Number.isFinite(element.currentTime) ? element.currentTime : 0
        try {
          if (position > 0) element.addEventListener('loadedmetadata', () => {
            if (Number.isFinite(element.duration) && position < element.duration - 1) {
              try { element.currentTime = position } catch { /* source is not seekable */ }
            }
          }, { once: true })
          element.load()
          void element.play().catch(() => {
            setMessage('تعذر الاستكمال تلقائيًا. اضغط تشغيل من المصحف.')
          })
        } catch { setMessage('تعذر استعادة التلاوة. افتح المصحف للمحاولة مجددًا.') }
      }, recoveryCount * 3000)
    }
    const snapshot = () => {
      const element = mushafElement()
      if (element !== attached) {
        attached?.removeEventListener('play', snapshot)
        attached?.removeEventListener('pause', snapshot)
        attached?.removeEventListener('ended', snapshot)
        attached?.removeEventListener('error', snapshot)
        attached?.removeEventListener('error', onTemporaryError)
        if (recoveryTimer) clearTimeout(recoveryTimer)
        recoveryTimer = undefined
        recoveryUrl = ''
        recoveryCount = 0
        attached = element
        attached?.addEventListener('play', snapshot)
        attached?.addEventListener('pause', snapshot)
        attached?.addEventListener('ended', snapshot)
        attached?.addEventListener('error', snapshot)
        attached?.addEventListener('error', onTemporaryError)
      }
      if (!element || !element.getAttribute('src')) {
        setMushaf(previous => previous === null ? previous : null)
        return
      }
      const playing = !element.paused && !element.ended
      const next = {
        src: element.getAttribute('src') || '',
        playing,
        surah: Number(element.__samee3Surah || 0),
        reciter: element.__samee3ReciterName || 'تلاوة المصحف',
        position: Number.isFinite(element.currentTime) ? Math.max(0, element.currentTime) : 0,
        duration: Number.isFinite(element.duration) ? Math.max(0, element.duration) : 0,
        riwaya: element.__samee3Riwaya || 'hafs',
      }
      // Keep React updates low, even when a long recording is playing.
      setMushaf(previous => previous &&
        previous.src === next.src && previous.playing === next.playing &&
        previous.surah === next.surah && previous.reciter === next.reciter &&
        Math.floor(previous.position) === Math.floor(next.position) &&
        Math.floor(previous.duration) === Math.floor(next.duration) && previous.riwaya === next.riwaya
        ? previous : next)
      if (playing) {
        // Prevent two unrelated players from playing simultaneously.
        // Exclude 'riwayat' entirely: existing Alafasy behavior is untouched.
        const current = appAudio.getSnapshot()
        if (current.scope === 'library' || current.scope === 'adhkar') {
          const other = appAudio.element()
          if (other && !other.paused) appAudio.stop(current.scope)
        }
      }
    }
    snapshot()
    const interval = window.setInterval(snapshot, 1800)
    document.addEventListener('visibilitychange', snapshot)
    window.addEventListener('pageshow', snapshot)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', snapshot)
      window.removeEventListener('pageshow', snapshot)
      attached?.removeEventListener('play', snapshot)
      attached?.removeEventListener('pause', snapshot)
      attached?.removeEventListener('ended', snapshot)
      attached?.removeEventListener('error', snapshot)
      attached?.removeEventListener('error', onTemporaryError)
      if (recoveryTimer) clearTimeout(recoveryTimer)
    }
  }, [])

  // The same persistent widget is used throughout the site. Inside the Mushaf
  // it starts as a small icon in the unused lower-right area, not on the verses.
  const isMushafPage = pathname === '/mushaf' || pathname.startsWith('/mushaf/')

  useEffect(() => {
    if (isMushafPage) setMushafExpanded(false)
  }, [isMushafPage])

  // Floating ayah window: follows the exact reciter timings already attached
  // to the persistent mushaf audio element. Mohamed's final correction: it
  // shows everywhere when toggled on, including inside the Mushaf itself.
  // The window is a user toggle, not a side effect of playback: once ON it
  // stays visible across sections, inside the Mushaf, after pausing, and
  // after reopening the PWA (showing the last ayah until recitation resumes).
  // Before this fix it silently vanished whenever no mushaf audio element
  // with a src existed, so users could not tell whether it worked at all.
  const showAyahWindow = ayahWindowOn
  useEffect(() => {
    if (!showAyahWindow || !mushaf?.src || !mushaf.surah) return
    let cancelled = false
    const surah = mushaf.surah
    const riwaya = mushaf.riwaya || 'hafs'
    const cacheKey = `${riwaya}:${surah}`
    const loadTexts = async () => {
      if (ayahTextsRef.current.has(cacheKey)) return
      try {
        const response = await fetch(`/api/quran-now-playing?riwaya=${encodeURIComponent(riwaya)}&surah=${surah}`)
        if (!response.ok) return
        const data = await response.json() as { ayahs?: Array<{ number: number; text: string }> }
        const map = new Map<number, string>()
        for (const row of Array.isArray(data.ayahs) ? data.ayahs : []) {
          if (Number.isInteger(row.number) && typeof row.text === 'string' && row.text.trim()) {
            map.set(row.number, row.text.trim())
          }
        }
        if (!cancelled && map.size) ayahTextsRef.current.set(cacheKey, map)
      } catch { /* Keep showing surah/ayah from player state without text. */ }
    }
    void loadTexts()
    // Offline / transient API failure must not leave the window text-less
    // forever: retry while it is open and whenever connectivity returns.
    const retry = window.setInterval(() => { void loadTexts() }, 15000)
    const onOnline = () => { void loadTexts() }
    window.addEventListener('online', onOnline)
    try { void document.fonts?.load(`28px ${mushafFontFamily(riwaya).split(',')[0]}`) } catch { /* font-display handles it */ }
    const tick = () => {
      const element = mushafElement()
      if (!element || Number(element.__samee3Surah || 0) !== surah) return
      const ayah = activeAyahNumber(element.__samee3Timings || [], element.currentTime) ||
        (Number(element.__samee3CurrentAyah || 0) > 0 ? Number(element.__samee3CurrentAyah) : null)
      if (!ayah) return
      const text = ayahTextsRef.current.get(cacheKey)?.get(ayah) || ''
      const reciter = element.__samee3ReciterName || ''
      const previous = currentAyahRef.current
      if (previous && previous.surah === surah && previous.ayah === ayah &&
        previous.text === text && previous.riwaya === riwaya) return
      const next = { surah, ayah, text, riwaya, reciter }
      currentAyahRef.current = next
      setCurrentAyah(next)
      if (text) {
        setLastAyah(next)
        saveAyahWindow(true, ayahWidthRef.current, ayahPointRef.current, next)
      }
    }
    tick()
    const interval = window.setInterval(tick, 150)
    return () => {
      cancelled = true
      window.clearInterval(interval)
      window.clearInterval(retry)
      window.removeEventListener('online', onOnline)
    }
  }, [showAyahWindow, mushaf?.surah, mushaf?.riwaya, mushaf?.src])

  // After closing with X, stay hidden until a genuinely new playback starts.
  useEffect(() => {
    if (mushaf?.playing || playback.playing) setDismissed(false)
  }, [mushaf?.playing, playback.playing])

  // Playing once makes the mini-player available throughout the app, even after
  // pause or stop. Merely visiting a route or setting a timer does not reveal it.
  const appSessionActive = Boolean(track && (playback.playing || playback.loading))
  const liveMushaf = Boolean(mushaf?.src && mushaf.playing && !appSessionActive)
  const liveActive = liveMushaf || appSessionActive
  const liveSection = liveMushaf ? 'المصحف' : playback.scope === 'adhkar' ? 'الأذكار' :
    playback.scope === 'riwayat' ? 'روايات القرآن' : 'المكتبة الصوتية'
  const liveTitle = liveMushaf
    ? (mushaf?.surah && SURAH_NAMES[mushaf.surah - 1]
      ? `سورة ${SURAH_NAMES[mushaf.surah - 1]}` : 'تلاوة القرآن الكريم')
    : (track?.title || 'مشغل سميع')
  const liveSubtitle = liveMushaf ? (message || mushaf?.reciter || 'القرآن الكريم') :
    (playback.error || track?.subtitle || 'المصحف · الأذكار · المكتبة الصوتية')
  const liveDestination = liveMushaf ? '/mushaf' : (playback.href || '/audio')
  const livePosition = liveMushaf ? (mushaf?.position || 0) : playback.position
  const liveDuration = liveMushaf ? (mushaf?.duration || 0) : playback.duration

  // Moving between sections collapses the player to its small draggable button.
  // Keep its snapshot and dismissed state unchanged across route changes.
  useEffect(() => {
    if (previousPathnameRef.current !== pathname) {
      previousPathnameRef.current = pathname
      setCollapsed(true)
      setMushafExpanded(false)
    }
  }, [pathname])

  useEffect(() => {
    if (!liveActive) return
    setLastVisible(previous => {
      const next: LastVisiblePlayer = {
        pathname,
        source: liveMushaf ? 'mushaf' : 'app',
        title: liveTitle,
        subtitle: liveSubtitle,
        section: liveSection,
        destination: liveDestination,
        position: livePosition,
        duration: liveDuration,
      }
      if (previous && Object.keys(next).every(key =>
        previous[key as keyof LastVisiblePlayer] === next[key as keyof LastVisiblePlayer])) return previous
      return next
    })
  }, [liveActive, liveMushaf, pathname, liveTitle, liveSubtitle, liveSection, liveDestination, livePosition, liveDuration])

  const retained = !liveActive ? lastVisible : null
  const showMushaf = liveActive ? liveMushaf : retained?.source === 'mushaf'
  const playing = liveActive ? (liveMushaf || playback.playing) : false
  const loading = liveActive && !liveMushaf && playback.loading
  const active = liveActive || Boolean(retained)
  const section = liveActive ? liveSection : retained?.section || liveSection
  const displayTitle = liveActive ? liveTitle : retained?.title || liveTitle
  const displaySubtitle = liveActive ? liveSubtitle : retained?.subtitle || liveSubtitle
  const destination = liveActive ? liveDestination : retained?.destination || liveDestination
  const position = liveActive ? livePosition : retained?.position || 0
  const duration = liveActive ? liveDuration : retained?.duration || 0
  const hasAudioControls = Boolean(showMushaf ? mushaf?.src : track)
  const timeRemaining = timerUntil === null ? 0 : Math.max(0, timerUntil - now)
  const timerText = timeRemaining > 0 ? `${Math.ceil(timeRemaining / 60000)} د` : 'المؤقت'
  const isCompact = collapsed || (isMushafPage && !mushafExpanded)
  // The small circular player is always reachable (draggable, 48px) so the
  // floating-ayah toggle inside it can always be found and reopened. It used
  // to appear only after something had played, which hid the whole feature.
  const canShow = true

  // Publish how much extra bottom clearance page content needs so the
  // fixed player never covers the end of a page (globals.css adds this
  // on top of the BottomNav clearance). Compact button sits above the
  // nav; the expanded card is taller. Mushaf is full-screen: no padding.
  useEffect(() => {
    const clearance = !canShow || dismissed || isMushafPage
      ? '0px'
      : isCompact ? '64px' : '164px'
    document.documentElement.style.setProperty('--samee3-player-clearance', clearance)
    return () => {
      document.documentElement.style.removeProperty('--samee3-player-clearance')
    }
  }, [canShow, dismissed, isCompact, isMushafPage])

  const miniContext: MiniContext = isMushafPage ? 'mushaf' : 'other'

  useEffect(() => {
    if (!isCompact) return
    const reposition = () => {
      const button = miniButtonRef.current
      if (!button || miniDragRef.current) return
      // No stored position means the existing lower-right default is retained.
      setMiniPoint(restoreMiniPosition(miniContext, button))
    }
    reposition()
    window.addEventListener('resize', reposition)
    window.addEventListener('orientationchange', reposition)
    window.visualViewport?.addEventListener('resize', reposition)
    return () => {
      window.removeEventListener('resize', reposition)
      window.removeEventListener('orientationchange', reposition)
      window.visualViewport?.removeEventListener('resize', reposition)
    }
  }, [isCompact, miniContext])

  const beginMiniDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (miniDragRef.current) return // Ignore a second finger during a drag.
    const rectangle = event.currentTarget.getBoundingClientRect()
    const limits = miniBounds(event.currentTarget)
    miniDragRef.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originLeft: rectangle.left,
      originTop: rectangle.top,
      moved: false,
      current: { left: rectangle.left, top: rectangle.top },
      bounds: limits,
    }
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* Older Safari falls back to native pointer events. */ }
  }

  const moveMiniDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const gesture = miniDragRef.current
    if (!gesture || gesture.id !== event.pointerId) return
    const dx = event.clientX - gesture.startX
    const dy = event.clientY - gesture.startY
    if (!gesture.moved && Math.hypot(dx, dy) < 7) return
    if (!gesture.moved) {
      gesture.moved = true
      setDraggingMini(true)
    }
    const next = {
      left: clamp(gesture.originLeft + dx, gesture.bounds.minLeft, gesture.bounds.maxLeft),
      top: clamp(gesture.originTop + dy, gesture.bounds.minTop, gesture.bounds.maxTop),
    }
    gesture.current = next
    setMiniPoint(next)
  }

  const finishMiniDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const gesture = miniDragRef.current
    if (!gesture || gesture.id !== event.pointerId) return
    miniDragRef.current = null
    if (gesture.moved) {
      // A swipe must NEVER turn into a click that expands the player.
      ignoreClickUntilRef.current = Date.now() + 250
      saveMiniPosition(miniContext, gesture.current, gesture.bounds)
      setMiniPoint(gesture.current)
    }
    setDraggingMini(false)
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }
    } catch { /* Pointer capture may have been released by the browser. */ }
  }

  const tapMiniPlayer = (event: ReactMouseEvent<HTMLButtonElement>) => {
    if (Date.now() < ignoreClickUntilRef.current) {
      event.preventDefault()
      event.stopPropagation()
      return
    }
    expandPlayer()
  }

  const stopMushaf = () => {
    const audio = mushafElement()
    if (!audio) return
    // Respect the existing Quran auto-next and user-stop safety contract.
    audio.__samee3Continue = false
    audio.__samee3Switching = false
    audio.__samee3Serial = Number(audio.__samee3Serial || 0) + 1
    audio.pause()
    setMushaf(previous => previous ? { ...previous, playing: false } : null)
  }
  const toggleMushaf = () => {
    const audio = mushafElement()
    if (!audio?.getAttribute('src')) return
    setMessage('')
    if (!audio.paused) { stopMushaf(); return }
    // iOS requires user interaction to resume a suspended Audio element.
    audio.__samee3Continue = true
    void audio.play().catch(() => {
      audio.__samee3Continue = false
      setMessage('تعذر استكمال التلاوة. افتح المصحف واضغط تشغيل.')
    })
  }
  const toggleAudio = () => {
    if (showMushaf) toggleMushaf()
    else if (track) appAudio.toggle()
  }
  const stopAudio = () => {
    if (liveActive) {
      setLastVisible({
        pathname,
        source: liveMushaf ? 'mushaf' : 'app',
        title: liveTitle,
        subtitle: liveSubtitle,
        section: liveSection,
        destination: liveDestination,
        position: livePosition,
        duration: liveDuration,
      })
    }
    if (showMushaf) stopMushaf()
    else if (track) appAudio.stop()
  }
  const closePlayer = () => {
    // X is the only action that dismisses the widget across all pages.
    clearMiniSession()
    stopAudio()
    setLastVisible(null)
    setDismissed(true)
    setCollapsed(false)
    setMushafExpanded(false)
  }
  const expandPlayer = () => {
    setCollapsed(false)
    if (isMushafPage) setMushafExpanded(true)
  }
  const minimizePlayer = () => {
    if (isMushafPage) setMushafExpanded(false)
    else setCollapsed(true)
  }
  const seekAudio = (seconds: number) => {
    if (!Number.isFinite(seconds) || duration <= 0) return
    if (!showMushaf) { appAudio.seek(seconds); return }
    const audio = mushafElement()
    if (!audio || !Number.isFinite(audio.duration)) return
    try { audio.currentTime = Math.max(0, Math.min(seconds, audio.duration)) } catch { /* not seekable */ }
  }
  const formatSeconds = (value: number) => {
    const n = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
    return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`
  }
  const openTimer = () => window.dispatchEvent(new Event('samee3:open-sleep-timer'))

  const ayahMatches = currentAyah && mushaf?.src && currentAyah.surah === mushaf.surah &&
    currentAyah.riwaya === (mushaf.riwaya || 'hafs') ? currentAyah : null
  const ayahDisplay = ayahMatches || (!mushaf?.src ? lastAyah : null)
  const ayahSurah = mushaf?.src && mushaf.surah ? mushaf.surah : (ayahDisplay?.surah || 0)
  const ayahRiwaya = mushaf?.src ? (mushaf.riwaya || 'hafs') : (ayahDisplay?.riwaya || 'hafs')
  const ayahReciter = mushaf?.src ? mushaf.reciter : (ayahDisplay?.reciter || '')
  const ayahEffectiveWidth = Math.min(ayahWindowWidth, viewportWidth * 0.96)
  const u = ayahEffectiveWidth / AYAH_BASE_WIDTH
  const ayahFontSize = Math.max(13, (ayahDisplay && ayahDisplay.text.length > 420 ? 21 :
    ayahDisplay && ayahDisplay.text.length > 220 ? 24 : 27) * u)
  const ayahControlSize = Math.max(30, 32 * u)
  // A point saved on a taller/wider screen (or before rotation) must never
  // strand the window off-screen with its header unreachable.
  const ayahClampedPoint = ayahWindowPoint ? {
    left: clamp(ayahWindowPoint.left, 4, Math.max(4, viewportWidth - ayahEffectiveWidth - 4)),
    top: clamp(ayahWindowPoint.top, 4, Math.max(4, viewportHeight - 140)),
  } : null

  // iOS Safari reports pinch as proprietary gesture events on some versions
  // and may not deliver two pointer events to the frame; handle both paths.
  // Ctrl+wheel resizes on desktop. Listeners are non-passive so the page
  // itself does not zoom while the window is being resized.
  useEffect(() => {
    const el = ayahSectionRef.current
    if (!el || !showAyahWindow) return
    let gestureWidth = 0
    const onGestureStart = (event: Event) => {
      event.preventDefault()
      gestureWidth = ayahWidthRef.current
    }
    const onGestureChange = (event: Event) => {
      event.preventDefault()
      const scale = Number((event as Event & { scale?: number }).scale || 1)
      if (!gestureWidth || !Number.isFinite(scale) || scale <= 0) return
      const maxWidth = Math.min(AYAH_MAX_WIDTH, window.innerWidth * 0.96)
      setAyahWindowWidth(clamp(gestureWidth * scale, AYAH_MIN_WIDTH, maxWidth))
    }
    const onGestureEnd = (event: Event) => {
      event.preventDefault()
      saveAyahWindow(ayahOnRef.current, ayahWidthRef.current, ayahPointRef.current)
    }
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return
      event.preventDefault()
      const maxWidth = Math.min(AYAH_MAX_WIDTH, window.innerWidth * 0.96)
      const next = clamp(ayahWidthRef.current * (event.deltaY < 0 ? 1.08 : 1 / 1.08), AYAH_MIN_WIDTH, maxWidth)
      setAyahWindowWidth(next)
      saveAyahWindow(ayahOnRef.current, next, ayahPointRef.current)
    }
    el.addEventListener('gesturestart', onGestureStart)
    el.addEventListener('gesturechange', onGestureChange)
    el.addEventListener('gestureend', onGestureEnd)
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      el.removeEventListener('gesturestart', onGestureStart)
      el.removeEventListener('gesturechange', onGestureChange)
      el.removeEventListener('gestureend', onGestureEnd)
      el.removeEventListener('wheel', onWheel)
    }
    // saveAyahWindow reads refs for width/point; re-binding per render is wasteful.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAyahWindow])

  // One-finger drag anywhere on the frame (a vertical drag inside a long,
  // scrollable ayah scrolls the text instead); two-finger pinch anywhere
  // resizes width + mushaf font together, smoothly, like a photo.
  const ayahPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    ayahPointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* older Safari */ }
    if (ayahPointersRef.current.size === 2) {
      const [a, b] = [...ayahPointersRef.current.values()]
      ayahPinchRef.current = {
        distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        width: ayahEffectiveWidth,
      }
      ayahDragRef.current = null
    } else if (ayahPointersRef.current.size === 1) {
      const frame = ayahSectionRef.current
      const rectangle = frame?.getBoundingClientRect()
      const target = event.target as HTMLElement | null
      const scrollEl = target?.closest?.('[data-ayah-scroll]') as HTMLElement | null
      if (rectangle) ayahDragRef.current = {
        id: event.pointerId, startX: event.clientX, startY: event.clientY,
        lastY: event.clientY,
        originLeft: rectangle.left, originTop: rectangle.top,
        scrollEl: scrollEl && scrollEl.scrollHeight > scrollEl.clientHeight + 4 ? scrollEl : null,
      }
    }
  }
  const ayahPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (!ayahPointersRef.current.has(event.pointerId)) return
    ayahPointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const pinch = ayahPinchRef.current
    if (pinch && ayahPointersRef.current.size >= 2) {
      const [a, b] = [...ayahPointersRef.current.values()]
      const ratio = Math.hypot(a.x - b.x, a.y - b.y) / pinch.distance
      const maxWidth = Math.min(AYAH_MAX_WIDTH, window.innerWidth * 0.96)
      setAyahWindowWidth(clamp(pinch.width * ratio, AYAH_MIN_WIDTH, maxWidth))
      return
    }
    const gesture = ayahDragRef.current
    if (!gesture || gesture.id !== event.pointerId) return
    const dy = event.clientY - gesture.lastY
    gesture.lastY = event.clientY
    // Long ayah: vertical finger movement scrolls the text while it can
    // still scroll that way; at the edge it falls through to window drag.
    // (touch-action:none previously made long ayat impossible to scroll.)
    if (gesture.scrollEl && Math.abs(event.clientY - gesture.startY) > Math.abs(event.clientX - gesture.startX)) {
      const el = gesture.scrollEl
      const canScroll = dy < 0
        ? el.scrollTop < el.scrollHeight - el.clientHeight - 1
        : el.scrollTop > 0
      if (canScroll) { el.scrollTop -= dy; return }
    }
    const width = Math.min(viewportWidth * 0.96, ayahWindowWidth)
    setAyahWindowPoint({
      left: clamp(gesture.originLeft + event.clientX - gesture.startX, 4, Math.max(4, viewportWidth - width - 4)),
      top: clamp(gesture.originTop + event.clientY - gesture.startY, 4, Math.max(4, viewportHeight - 140)),
    })
  }
  const ayahPointerEnd = (event: ReactPointerEvent<HTMLElement>) => {
    ayahPointersRef.current.delete(event.pointerId)
    if (ayahPointersRef.current.size < 2 && ayahPinchRef.current) {
      ayahPinchRef.current = null
      saveAyahWindow(ayahWindowOn, ayahWindowWidth)
    }
    if (ayahDragRef.current?.id === event.pointerId) {
      ayahDragRef.current = null
      saveAyahWindow(ayahWindowOn, ayahWindowWidth)
    }
  }

  const ayahKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    const step = event.shiftKey ? 48 : 16
    const rect = ayahSectionRef.current?.getBoundingClientRect()
    const move = (dx: number, dy: number) => {
      if (!rect) return
      const next = {
        left: clamp(rect.left + dx, 4, Math.max(4, viewportWidth - ayahEffectiveWidth - 4)),
        top: clamp(rect.top + dy, 4, Math.max(4, viewportHeight - 140)),
      }
      setAyahWindowPoint(next)
      saveAyahWindow(ayahWindowOn, ayahWindowWidth, next)
    }
    if (event.key === 'ArrowLeft') { event.preventDefault(); move(-step, 0) }
    else if (event.key === 'ArrowRight') { event.preventDefault(); move(step, 0) }
    else if (event.key === 'ArrowUp') { event.preventDefault(); move(0, -step) }
    else if (event.key === 'ArrowDown') { event.preventDefault(); move(0, step) }
    else if (event.key === '+' || event.key === '=') { event.preventDefault(); resizeAyahWindow(1.18) }
    else if (event.key === '-' || event.key === '_') { event.preventDefault(); resizeAyahWindow(1 / 1.18) }
    else if (event.key === 'Escape') { event.preventDefault(); toggleAyahWindow() }
  }

  const floatingAyah = showAyahWindow ? (
    <section
      ref={ayahSectionRef}
      dir="rtl"
      tabIndex={0}
      aria-label="نافذة الآية العائمة: اسحب للتحريك، قرّب أو بعّد إصبعين للتكبير والتصغير، أو استخدم الأسهم و+ و-"
      onPointerDown={ayahPointerDown} onPointerMove={ayahPointerMove}
      onPointerUp={ayahPointerEnd} onPointerCancel={ayahPointerEnd}
      onKeyDown={ayahKeyDown}
      style={{
        width: `${ayahEffectiveWidth}px`,
        borderRadius: `${26 * u}px`,
        touchAction: 'none',
        ...(ayahClampedPoint
          ? { left: `${ayahClampedPoint.left}px`, top: `${ayahClampedPoint.top}px`, right: 'auto', bottom: 'auto', transform: 'none' }
          : {}),
      }}
      className="fixed bottom-[calc(8rem+env(safe-area-inset-bottom))] left-1/2 z-[300] -translate-x-1/2 cursor-grab select-none overflow-hidden border border-[#c9a45c] bg-[#fffdf7] text-[#171b20] shadow-[0_22px_55px_rgba(23,50,60,0.32)] ring-1 ring-[#e8d9b8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15586e] active:cursor-grabbing"
    >
      <style>{`@keyframes samee3-ayah-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}`}</style>
      <div className="pointer-events-none absolute border border-[#e3cea7]" style={{ inset: `${5 * u}px`, borderRadius: `${21 * u}px` }} aria-hidden="true" />
      <div
        className="relative flex items-center"
        style={{ gap: `${4 * u}px`, padding: `${Math.max(6, 12 * u)}px ${Math.max(8, 16 * u)}px ${4 * u}px` }}
      >
        <span aria-hidden="true" className="shrink-0 text-[#a86e2e]" style={{ fontSize: `${15 * u}px` }}>❧</span>
        <p className="min-w-0 flex-1 text-center font-bold text-[#392b1e]"
          style={{ fontFamily: `'Aref Ruqaa', 'Amiri', serif`, fontSize: `${Math.max(12, 17 * u)}px`, lineHeight: `${Math.max(18, 28 * u)}px` }}>
          {ayahSurah ? <>سورة {SURAH_NAMES[ayahSurah - 1] || ''}</> : 'نافذة الآية العائمة'}
          {ayahDisplay ? <span className="text-[#9b7638]"> · الآية {arabicDigits(ayahDisplay.ayah)}</span> : null}
        </p>
        <span aria-hidden="true" className="shrink-0 text-[#a86e2e]" style={{ fontSize: `${15 * u}px` }}>☙</span>
        <button type="button" onClick={() => resizeAyahWindow(1 / 1.18)} aria-label="تصغير نافذة الآية" title="تصغير"
          onPointerDown={event => event.stopPropagation()}
          style={{ width: `${ayahControlSize}px`, height: `${ayahControlSize}px` }} className="flex shrink-0 items-center justify-center rounded-full text-[#92754a] hover:bg-[#f6efdf]">
          <Minus size={Math.max(14, 16 * u)} />
        </button>
        <button type="button" onClick={() => resizeAyahWindow(1.18)} aria-label="تكبير نافذة الآية" title="تكبير"
          onPointerDown={event => event.stopPropagation()}
          style={{ width: `${ayahControlSize}px`, height: `${ayahControlSize}px` }} className="flex shrink-0 items-center justify-center rounded-full text-[#92754a] hover:bg-[#f6efdf]">
          <Plus size={Math.max(14, 16 * u)} />
        </button>
        <button type="button" onClick={toggleAyahWindow} aria-label="إغلاق نافذة الآية" title="إغلاق النافذة"
          onPointerDown={event => event.stopPropagation()}
          style={{ width: `${ayahControlSize}px`, height: `${ayahControlSize}px` }} className="flex shrink-0 items-center justify-center rounded-full text-[#8b6a50] hover:bg-[#fff0e8]">
          <X size={Math.max(14, 16 * u)} />
        </button>
      </div>
      <p className="relative text-center font-bold text-[#9a7850]"
        style={{ padding: `0 ${16 * u}px`, fontSize: `${Math.max(9, 11 * u)}px`, lineHeight: `${Math.max(13, 16 * u)}px` }}>
        {RIWAYA_LABELS[ayahRiwaya] || ayahRiwaya}{ayahReciter ? ` · ${ayahReciter}` : ''}
        {!mushaf?.src && ayahDisplay ? ' · آخر آية' : ''}
      </p>
      <div
        data-ayah-scroll="true"
        aria-live="polite"
        className="relative max-h-[42vh] overflow-y-auto overscroll-contain"
        style={{ padding: `${4 * u}px ${Math.max(10, 20 * u)}px ${8 * u}px` }}
      >
        <span aria-hidden="true" className="block text-center text-[#b48d4e]" style={{ fontSize: `${20 * u}px`, lineHeight: `${20 * u}px` }}>۞</span>
        <p
          key={ayahDisplay ? `${ayahDisplay.riwaya}:${ayahDisplay.surah}:${ayahDisplay.ayah}` : 'waiting'}
          dir="rtl"
          className="text-center"
          style={{
            fontFamily: mushafFontFamily(ayahRiwaya),
            fontSize: `${ayahFontSize}px`,
            lineHeight: 2.15,
            textAlign: 'justify',
            textAlignLast: 'center',
            overflowWrap: 'break-word',
            padding: `${4 * u}px 0`,
            animation: 'samee3-ayah-in .35s ease both',
          }}
        >
          {ayahDisplay?.text
            ? <>{ayahDisplay.text} <span className="whitespace-nowrap text-[#98743c]" style={{ fontSize: '0.72em' }}>﴿{arabicDigits(ayahDisplay.ayah)}﴾</span></>
            : ayahDisplay
              ? `الآية ${arabicDigits(ayahDisplay.ayah)} من سورة ${SURAH_NAMES[ayahDisplay.surah - 1] || ''}`
              : mushaf?.src && mushaf.surah
                ? `التلاوة شغّالة من سورة ${SURAH_NAMES[mushaf.surah - 1] || ''}، والآية هتظهر هنا مع التزامن`
                : 'شغّل أي تلاوة من المصحف، وهتظهر الآية اللي بتتلى هنا وتتحرك مع القارئ في كل أقسام التطبيق'}
        </p>
      </div>
      {!mushaf?.src && (
        <p className="relative text-center" style={{ paddingBottom: `${Math.max(6, 8 * u)}px` }}>
          <Link href="/mushaf" onPointerDown={event => event.stopPropagation()}
            className="inline-flex min-h-[36px] items-center rounded-full bg-[#15586e] px-4 text-[13px] font-extrabold text-white">
            افتح المصحف وشغّل التلاوة
          </Link>
        </p>
      )}
      {u >= 0.55 && (
        <p className="relative text-center font-bold text-[#b49b6d]"
          style={{ paddingBottom: `${10 * u}px`, fontSize: `${Math.max(9, 10 * u)}px`, lineHeight: `${14 * u}px` }}>
          اسحب للتحريك · قرّب أو بعّد إصبعين للتكبير والتصغير
        </p>
      )}
    </section>
  ) : null

  const ayahHint = !ayahWindowOn && !ayahHintDismissed && Boolean(mushaf?.src && mushaf.playing) ? (
    <div dir="rtl" role="status"
      className="fixed bottom-[calc(10.6rem+env(safe-area-inset-bottom))] right-3 z-[302] w-[calc(100%-24px)] max-w-[272px] rounded-2xl border border-[#e3cea7] bg-[#fffdf7] p-3 text-[#392b1e] shadow-[0_14px_36px_rgba(23,50,60,0.28)]">
      <p className="text-[13px] font-extrabold leading-6">جرّب نافذة الآية العائمة</p>
      <p className="mt-0.5 text-[12px] leading-5 text-slate-600">
        هتوريك الآية اللي بتتلى دلوقتي فوق أي قسم في التطبيق، وتقدر تسحبها وتكبّرها وتصغّرها بإصبعين.
      </p>
      <div className="mt-2 flex items-center gap-2">
        <button type="button" onClick={toggleAyahWindow}
          className="min-h-[38px] flex-1 rounded-full bg-[#15586e] px-3 text-[13px] font-extrabold text-white active:scale-95">
          فعّل نافذة الآية
        </button>
        <button type="button" onClick={dismissAyahHint} aria-label="إخفاء تلميح نافذة الآية"
          className="min-h-[38px] rounded-full border border-[#e8d9bd] bg-[#fbf4e8] px-3 text-[13px] font-extrabold text-[#85632f] active:scale-95">
          مش دلوقتي
        </button>
      </div>
    </div>
  ) : null

  // Closing the player (X) stops audio and hides the player, but must not
  // silently kill a floating-ayah window the user explicitly turned on;
  // the window has its own close button.
  if (dismissed) return <>{floatingAyah}</>
  if (!canShow) return <>{floatingAyah}</>

  if (isCompact) {
    return (<>
      {floatingAyah}
      {ayahHint}
      <button type="button"
        ref={miniButtonRef}
        onClick={tapMiniPlayer}
        onPointerDown={beginMiniDrag}
        onPointerMove={moveMiniDrag}
        onPointerUp={finishMiniDrag}
        onPointerCancel={finishMiniDrag}
        aria-label={active ? 'مشغل سميع ونافذة الآية العائمة: اضغط للتكبير أو اسحب لتحريكه' : 'مشغل سميع ونافذة الآية العائمة ومؤقت القراءة: اضغط للفتح أو اسحب للتحريك'}
        title="مشغل سميع ونافذة الآية العائمة: اضغط للفتح، أو اسحب لتحريك الدائرة"
        dir="rtl"
        draggable={false}
        style={{
          touchAction: 'none',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          cursor: draggingMini ? 'grabbing' : 'grab',
          ...(miniPoint ? { left: `${miniPoint.left}px`, top: `${miniPoint.top}px`, right: 'auto', bottom: 'auto' } : {}),
        }}
        className={`fixed right-3 z-[301] flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-full border border-[#dfc99d] bg-[#fffdf8] px-3 text-[#15586e] shadow-[0_7px_24px_rgba(20,64,62,0.2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15586e] ${
          draggingMini ? 'scale-[1.06] shadow-2xl' : 'transition-transform active:scale-95'
        } ${
          isMushafPage
            ? 'bottom-[calc(3.5rem+env(safe-area-inset-bottom))]'
            : 'bottom-[calc(6.7rem+env(safe-area-inset-bottom))]'
        }`}
      >
        <Headphones size={22} strokeWidth={2} aria-hidden="true" />
        {timeRemaining > 0 && <span className="text-[11px] font-extrabold" dir="ltr">{timerText}</span>}
        {active && playing && <span aria-hidden="true" className="absolute -left-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white bg-[#2b9a76]" />}
      </button>
    </>)
  }

  return (<>
    {floatingAyah}
    {ayahHint}
    <aside
      dir="rtl"
      aria-label="مشغل سميع الموحد ومؤقت القراءة"
      className={`fixed left-3 right-3 z-[301] mx-auto w-[calc(100%-24px)] max-w-[540px] overflow-hidden rounded-[24px] border border-[#e3cea7] bg-[#fffdf9]/[0.98] text-[#153f48] shadow-[0_12px_35px_rgba(12,49,63,0.19)] backdrop-blur-xl ${
        isMushafPage
          ? 'bottom-[calc(3.6rem+env(safe-area-inset-bottom))]'
          : 'bottom-[calc(6.7rem+env(safe-area-inset-bottom))]'
      }`}
    >
      <div className="flex min-h-[65px] items-center gap-2 px-3 pt-2.5 pb-2">
        <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] bg-[#f5ead4] text-[#9f7635]">
          {playing || loading ? <Volume2 size={22} /> : <Square size={18} /> }
        </span>

        {active ? (
          <Link href={destination} className="min-w-0 flex-1" aria-label={`العودة إلى ${section}`}>
            <p className="truncate text-[13px] font-extrabold leading-6">{displayTitle}</p>
            <p className="truncate text-[11px] font-medium text-slate-500">{displaySubtitle}</p>
          </Link>
        ) : (
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-extrabold">مشغل سميع</p>
            <p className="truncate text-[11px] text-slate-500">المصحف والأذكار والمكتبة الصوتية</p>
          </div>
        )}

        {active && hasAudioControls && <>
          <button type="button" onClick={toggleAudio}
            aria-label={playing || loading ? 'إيقاف الصوت مؤقتًا' : 'استكمال التشغيل'}
            title={playing || loading ? 'إيقاف مؤقت' : 'تشغيل'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-[#15586e] text-white transition active:scale-95"
          >
            {loading ? <Loader2 size={20} className="animate-spin" /> : playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
          </button>
          <button type="button" onClick={stopAudio}
            aria-label="إيقاف الصوت" title="إيقاف الصوت"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] border border-[#edd6d0] bg-[#fff4f0] text-[#a44633] transition active:scale-95"
          >
            <Square size={15} fill="currentColor" />
          </button>
        </>}

        <button type="button" onClick={minimizePlayer} aria-label="تصغير المشغل" title="تصغير المشغل"
          className="flex h-9 w-8 shrink-0 items-center justify-center rounded-xl text-[#92754a] transition hover:bg-[#f6efdf]">
          <ChevronDown size={19} />
        </button>
        <button type="button" onClick={closePlayer} aria-label="إغلاق المشغل وإيقاف الصوت" title="إغلاق المشغل"
          className="flex h-9 w-8 shrink-0 items-center justify-center rounded-xl text-[#8b6a50] transition hover:bg-[#fff0e8]">
          <X size={18} />
        </button>
      </div>

      {active && hasAudioControls && <div className="flex items-center gap-2 border-t border-[#f0e6d4] px-3 pt-2.5 text-[11px] font-medium text-[#71808a]" dir="ltr">
        <span className="w-10 text-center tabular-nums">{formatSeconds(position)}</span>
        <input type="range" min={0} max={Math.max(1, duration)} step={1}
          value={Math.min(Math.max(0, position), Math.max(1, duration))}
          disabled={!duration}
          onChange={event => seekAudio(Number(event.target.value))}
          aria-label="تغيير موضع التلاوة" className="min-w-0 flex-1 accent-[#15586e] disabled:opacity-40" />
        <span className="w-10 text-center tabular-nums">{formatSeconds(duration)}</span>
      </div>}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#f0e6d4] px-3 py-2">
        <span className="rounded-full bg-[#f0f6f5] px-2.5 py-1 text-[11px] font-bold text-[#236073]">{active ? section : 'أدوات القراءة'}</span>
        <div className="flex min-w-0 items-center gap-1">
          {active && hasAudioControls && !showMushaf && playback.queue.length > 1 && <>
            <button type="button" onClick={() => appAudio.next(-1)} aria-label="التسجيل السابق" title="السابق"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#15586e] hover:bg-[#e9f1ee]">
              <SkipBack size={17} />
            </button>
            <button type="button" onClick={() => appAudio.next(1)} aria-label="التسجيل التالي" title="التالي"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#15586e] hover:bg-[#e9f1ee]">
              <SkipForward size={17} />
            </button>
          </>}
          {<button type="button" onClick={toggleAyahWindow}
            aria-pressed={ayahWindowOn}
            aria-label={ayahWindowOn ? 'إيقاف نافذة الآية العائمة' : 'تشغيل نافذة الآية العائمة'}
            title="نافذة الآية العائمة"
            className={`flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-extrabold transition active:scale-95 ${ayahWindowOn ? 'border-[#15586e] bg-[#15586e] text-white' : 'border-[#e8d9bd] bg-[#fbf4e8] text-[#85632f]'}`}>
            <BookOpenText size={16} aria-hidden="true" />
            <span>نافذة الآية</span>
          </button>}
          <button type="button" onClick={openTimer} aria-label="ضبط مؤقت إيقاف القراءة والصوت" title="مؤقت القراءة"
            className="flex min-h-9 items-center gap-1.5 rounded-full border border-[#e8d9bd] bg-[#fbf4e8] px-3 text-xs font-extrabold text-[#85632f] transition active:scale-95">
            <MoonStar size={16} aria-hidden="true" />
            <span>{timerText}</span>
          </button>
        </div>
      </div>
    </aside>
  </>)
}