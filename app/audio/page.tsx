'use client'
import { collectedAlafasyLibraryReciter } from '@/lib/quran/alafasy-collected'

import { KHUTBAH_SCHOLARS, libraryAudioSource } from '@/lib/audio-catalog'
// SAMEE3_ALAFASY_RIWAYAT_V3
import { alafasyFullMushafsForRiwaya, extendRiwayatWithAlafasy } from '@/lib/alafasy-five-mushafs'
import { extraRecitersForRiwaya } from '@/lib/extra-quran-recitations'
import { appAudio, useAppAudio } from '@/lib/app-audio'
import type { LibraryPlayerItem as PlayerItem } from '@/lib/persistent-player'
import { addToPlaylist, createPlaylist, deletePlaylist, readPlaylists, recordPlay, removeFromPlaylist, topListened, type ListenEntry, type Playlist } from '@/lib/user-audio-lists'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from 'react'
import Link from 'next/link'
// SAMEE3_ALAFASY_TAB_IN_AUDIO_V1
import dynamic from 'next/dynamic'
// Lazy: keep the Alafasy riwayat player out of the audio library's first load
// (heavy pages crashed the Android WebView renderer on open).
const AlafasyRiwayatContent = dynamic(() => import('./alafasy-riwayat/AlafasyRiwayatContent'), { ssr: false })
import {
  ArrowDownToLine,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Clock3,
  Download,
  FileArchive,
  Headphones,
  Library,
  ListMusic,
  ListPlus,
  Loader2,
  MoreHorizontal,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Search,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react'

type Riwaya = {
  id: number
  name: string
}

type Moshaf = {
  id: number
  name: string
  server: string
  surah_total: number
  rewaya_id?: number
  moshaf_type: number
  surah_list: string
}

type Reciter = {
  id: number
  name: string
  letter?: string
  moshaf: Moshaf[]
}

type Surah = {
  id: number
  name: string
  start_page?: number
  end_page?: number
  makkia?: number
  type?: number
}

type RadioStation = {
  id: number
  name: string
  url: string
}

type SunnahBook = {
  id: string
  name: string
  records: number
  synthetic?: boolean
  source?: string
}

type LibraryAudio = {
  id: string
  title: string
  subtitle: string
  audioUrl: string
  sourceName: string
  authorName?: string
  section: 'ruqyah' | 'khutbah' | 'sunnah'
  duration?: number
  downloadable?: boolean
  isStream?: boolean
  sourceUrl?: string
  image?: string | null
  bookId?: string
  record?: number
  isSynthetic?: boolean
}

type OfflineRecord = {
  key: string
  title: string
  subtitle: string
  blob: Blob
  savedAt: number
  item?: PlayerItem
}

type TabKey = 'quran' | 'alafasy' | 'radios' | 'ruqyah' | 'khutbah' | 'sunnah' | 'playlists'

type AudioTransferOptions = {
  signal?: AbortSignal
  onProgress?: (received: number, total: number | null) => void
  maxBytes?: number
}

const MP3QURAN_API = 'https://mp3quran.net/api/v3'
const AUDIO_LIBRARY_API = '/api/audio-library'
const SAMEE3_QURAN_AUDIO_CACHE = 'samee3-audio-v2'
const AUDIO_CATALOG_KEY = 'samee3_audio_saved_catalog_v1'
const API_CATALOG_PREFIX = 'samee3_audio_api_v1:'

const AUDIO_CACHE_NAMES = [
  SAMEE3_QURAN_AUDIO_CACHE,
  'samee3-v2-audio',
  'samee-audio-v2',
  'samee3-quran-audio-v1',
]

const MAX_AUDIO_FILE_BYTES = 180 * 1024 * 1024
const AUDIO_TRANSFER_ATTEMPTS = 4
const AUDIO_STALL_MS = 35000

const FAVORITE_RECITER_NAMES = [
  'مشاري راشد العفاسي',
  'محمود خليل الحصري',
  'محمد صديق المنشاوي',
  'ماهر المعيقلي',
  'عبد الباسط عبد الصمد',
  'عبد الرحمن السديس',
  'ياسر الدوسري',
  'هزاع البلوشي',
  'سعد الغامدي',
]

function normalizeArabic(value: unknown) {
  return (typeof value === 'string' ? value : '')
    .toLowerCase()
    .replace(/[ًٌٍَُِّْـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim()
}

function pad3(value: number) {
  return String(value).padStart(3, '0')
}

function arabicDigits(value: string | number) {
  return String(value).replace(/\d/g, digit => '٠١٢٣٤٥٦٧٨٩'[Number(digit)])
}

// Arabic count agreement: ١ تسجيل / ٢ تسجيلان / ٣–١٠ تسجيلات / ١١+ تسجيلًا
function countLabel(n: number, one: string, two: string, few: string, many: string) {
  if (n === 1) return one
  if (n === 2) return two
  if (n >= 3 && n <= 10) return few
  return many
}

function formatDuration(seconds: number | undefined) {
  if (!Number.isFinite(seconds) || !seconds || seconds <= 0) return '٠٠:٠٠'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${arabicDigits(String(mins).padStart(2, '0'))}:${arabicDigits(String(secs).padStart(2, '0'))}`
}

function getMoshafForRiwaya(reciter: Reciter, riwaya: Riwaya) {
  const normalized = normalizeArabic(riwaya.name)
  return reciter.moshaf.find(moshaf =>
    moshaf.rewaya_id
      ? Number(moshaf.rewaya_id) === riwaya.id
      : normalizeArabic(moshaf.name).includes(normalized)
  ) || null
}

function detectFileExtension(url: string) {
  try {
    const match = new URL(url).pathname.match(/\.([a-z0-9]{2,5})$/i)
    return match?.[1]?.toLowerCase() || 'mp3'
  } catch {
    return 'mp3'
  }
}

function safeFileName(value: string) {
  return value.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim().slice(0, 100)
}

function isMobileAudioDevice() {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

function getOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('samee-audio-library', 1)
    let expired = false

    const timer = window.setTimeout(() => {
      expired = true
      reject(new Error('تعذر فتح مخزن الصوت على الجهاز.'))
    }, 8000)

    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('audio')) {
        request.result.createObjectStore('audio', { keyPath: 'key' })
      }
    }

    request.onsuccess = () => {
      window.clearTimeout(timer)
      if (expired) {
        request.result.close()
        return
      }
      request.result.onversionchange = () => request.result.close()
      resolve(request.result)
    }

    request.onerror = () => {
      window.clearTimeout(timer)
      reject(request.error || new Error('تعذر فتح مخزن الصوت.'))
    }
  })
}

async function offlineRequest<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await getOfflineDb()
  return new Promise<T>((resolve, reject) => {
    try {
      const tx = db.transaction('audio', mode)
      const request = action(tx.objectStore('audio'))

      tx.oncomplete = () => {
        db.close()
        resolve(request.result)
      }

      tx.onabort = tx.onerror = () => {
        db.close()
        reject(tx.error || new Error('تعذر إتمام حفظ الصوت.'))
      }
    } catch (error) {
      db.close()
      reject(error)
    }
  })
}

async function putOffline(record: OfflineRecord) {
  await offlineRequest('readwrite', store => store.put(record))
}

async function getOffline(key: string): Promise<OfflineRecord | null> {
  return (await offlineRequest<OfflineRecord | undefined>('readonly', store => store.get(key))) || null
}

async function deleteOffline(key: string) {
  await offlineRequest('readwrite', store => store.delete(key))
}

// SAMEE3_AUDIO_STABILITY_2026_11
async function listOffline(): Promise<OfflineRecord[]> {
  const db = await getOfflineDb()

  const index = new Map(
    readAudioCatalog().map(item => [
      offlineKeyFor(item),
      item,
    ])
  )

  return new Promise((resolve, reject) => {
    const rows: OfflineRecord[] = []

    try {
      const tx = db.transaction('audio', 'readonly')
      const request = tx.objectStore('audio').openKeyCursor()

      request.onsuccess = () => {
        const cursor = request.result

        if (!cursor) return

        const key = String(cursor.primaryKey)
        const item = index.get(key)

        rows.push({
          key,
          title: item?.title || 'تسجيل محفوظ',
          subtitle: item?.subtitle || '',
          savedAt: 0,
          item,
          blob: new Blob(),
        })

        cursor.continue()
      }

      tx.oncomplete = () => {
        db.close()
        resolve(rows)
      }

      tx.onabort = tx.onerror = () => {
        db.close()
        reject(
          tx.error || new Error('تعذر فهرسة الصوت المحفوظ.')
        )
      }
    } catch (error) {
      db.close()
      reject(error)
    }
  })
}

function offlineKeyFor(item: PlayerItem) {
  return item.kind === 'quran'
    ? `quran:${item.reciterId}:${item.riwayaId}:${item.surahId}`
    : `library:${item.libraryId}`
}

function isPlayerItem(value: unknown): value is PlayerItem {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<PlayerItem>
  return (item.kind === 'quran' || item.kind === 'library') &&
    typeof item.title === 'string' &&
    typeof item.subtitle === 'string' &&
    typeof item.reciterName === 'string' &&
    typeof item.audioUrl === 'string'
}

function readAudioCatalog(): PlayerItem[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(AUDIO_CATALOG_KEY) || '[]')
    return Array.isArray(parsed) ? parsed.filter(isPlayerItem) : []
  } catch {
    return []
  }
}

function rememberAudio(item: PlayerItem, remove = false) {
  try {
    const entries = readAudioCatalog().filter(entry =>
      item.audioUrl
        ? entry.audioUrl !== item.audioUrl
        : offlineKeyFor(entry) !== offlineKeyFor(item)
    )

    if (!remove) entries.push(item)
    localStorage.setItem(AUDIO_CATALOG_KEY, JSON.stringify(entries))
  } catch {}
}

function recordPlayer(record: OfflineRecord): PlayerItem {
  if (isPlayerItem(record.item)) return record.item
  const parts = record.key.split(':')
  const catalog = readAudioCatalog().find(item => offlineKeyFor(item) === record.key)
  if (catalog) return catalog

  return {
    kind: parts[0] === 'quran' ? 'quran' : 'library',
    title: record.title || 'تسجيل محفوظ',
    subtitle: record.subtitle || '',
    audioUrl: '',
    reciterName: 'تسجيل محفوظ على الجهاز',
    ...(parts[0] === 'quran'
      ? { reciterId: Number(parts[1]), riwayaId: Number(parts[2]), surahId: Number(parts[3]) }
      : { libraryId: parts.slice(1).join(':') }),
  }
}

function isCompleteAudio(response: Response): boolean {
  const type = response.headers.get('content-type') || ''
  return response.status === 200 &&
    !response.headers.has('content-range') &&
    !/text\/|json|xml/i.test(type) &&
    response.headers.get('content-length') !== '0'
}

async function findCachedAudio(url: string): Promise<Response | null> {
  if (!url || typeof caches === 'undefined') return null

  try {
    const existing = await caches.keys()

    for (const name of AUDIO_CACHE_NAMES) {
      if (!existing.includes(name)) continue
      const response = await (await caches.open(name)).match(url)
      if (response && isCompleteAudio(response)) return response
    }
  } catch {}

  return null
}

async function hasLegacyOpaque(url: string): Promise<boolean> {
  if (!url || typeof caches === 'undefined' || !navigator.serviceWorker?.controller) return false

  try {
    const names = await caches.keys()
    for (const name of AUDIO_CACHE_NAMES.filter(entry => names.includes(entry))) {
      if ((await (await caches.open(name)).match(url))?.type === 'opaque') return true
    }
  } catch {}

  return false
}

async function getSavedBlob(item: PlayerItem, maxBytes?: number): Promise<Blob | null> {
  const checkSize = (size: number) => {
    if (maxBytes !== undefined && size > maxBytes) {
      throw new Error('الملف المضغوط كبير جدًا لذاكرة الجهاز. استخدم «حفظ المصحف دون نت» لتنزيل السور بالتتابع.')
    }
  }

  if (item.kind === 'quran') {
    const cached = await findCachedAudio(item.audioUrl)
    if (cached) {
      // Do not materialize a huge cached MP3 into WebKit's JS heap.
      // Online playback uses a streaming <audio src> instead.
      const size = Number(cached.headers.get('content-length') || 0)
      if (!size || !Number.isSafeInteger(size) ||
          (maxBytes !== undefined && size > maxBytes)) {
        void cached.body?.cancel().catch(() => undefined)
        return null
      }
      let blob: Blob | null = null
      try { blob = await cached.blob() } catch {}
      if (blob?.size) {
        checkSize(blob.size)
        return blob
      }
    }
  }

  let record: OfflineRecord | null = null
  try { record = await getOffline(offlineKeyFor(item)) } catch {}

  if (record?.item && record.item.audioUrl !== item.audioUrl) return null
  if (record?.blob instanceof Blob && record.blob.size) {
    checkSize(record.blob.size)
    return record.blob
  }

  return null
}

async function hasSavedAudio(item: PlayerItem): Promise<boolean> {
  if (item.kind === 'quran') {
    const cached = await findCachedAudio(item.audioUrl)
    if (cached) {
      void cached.body?.cancel().catch(() => undefined)
      return true
    }
  }

  try {
    // IndexedDB getKey avoids deserializing a multi-megabyte MP3 just to
    // display a saved/checkmark state.
    const key = offlineKeyFor(item)
    const existing = await offlineRequest<IDBValidKey | undefined>(
      'readonly', store => store.getKey(key)
    )
    return existing !== undefined
  } catch {
    return false
  }
}

function abortTransferError(): Error {
  return new Error('تم إلغاء التنزيل.')
}

async function sleepBeforeRetry(milliseconds: number, signal?: AbortSignal) {
  if (signal?.aborted) throw abortTransferError()

  await new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, milliseconds)

    const onAbort = () => {
      window.clearTimeout(timeout)
      reject(abortTransferError())
    }

    signal?.addEventListener('abort', onAbort, { once: true })
    if (signal?.aborted) onAbort()
  })
}

async function fetchAudioBlob(url: string, options: AudioTransferOptions = {}): Promise<Blob> {
  if (!url || navigator.onLine === false) {
    throw new Error('لا يوجد اتصال لتنزيل هذا الملف الصوتي.')
  }

  const maxBytes = Math.min(
    options.maxBytes ?? MAX_AUDIO_FILE_BYTES,
    (isMobileAudioDevice() ? 64 : 180) * 1024 * 1024
  )

  const sizeError = () => new Error(
    options.maxBytes !== undefined
      ? 'الملف المضغوط كبير جدًا لذاكرة الجهاز. استخدم «حفظ المصحف دون نت» لتنزيل السور بالتتابع.'
      : 'حجم التسجيل أكبر من الحد الآمن لذاكرة الجهاز. يمكنك تنزيله من رابط المصدر.'
  )

  if (maxBytes <= 0) throw sizeError()

  const chunks: Uint8Array[] = []
  let received = 0
  let total: number | null = null
  let validator: string | null = null
  let mime = 'audio/mpeg'
  let lastError: Error = new Error('تعذر تنزيل التسجيل.')

  for (let attempt = 0; attempt < AUDIO_TRANSFER_ATTEMPTS; attempt += 1) {
    if (options.signal?.aborted) throw abortTransferError()

    const controller = new AbortController()
    let stallTimer: number | null = null
    let fatal = false
    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null
    const onExternalAbort = () => controller.abort()

    options.signal?.addEventListener('abort', onExternalAbort, { once: true })

    const refreshStall = () => {
      if (stallTimer !== null) window.clearTimeout(stallTimer)
      stallTimer = window.setTimeout(() => controller.abort(), AUDIO_STALL_MS)
    }

    try {
      const headers = new Headers()

      if (received > 0) {
        headers.set('Range', `bytes=${received}-`)
        if (validator && new URL(url, location.href).origin === location.origin) {
          headers.set('If-Range', validator)
        }
      }

      refreshStall()

      const response = await fetch(libraryAudioSource(url), {
        headers,
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        signal: controller.signal,
      })

      refreshStall()

      if (response.status === 429 || response.status >= 500) {
        throw new Error(`المصدر مشغول (${response.status}).`)
      }

      if (!response.ok) {
        fatal = true
        throw new Error(`رفض مصدر الصوت التنزيل (${response.status}).`)
      }

      if (response.status !== 200 && response.status !== 206) {
        fatal = true
        throw new Error('المصدر لم يرجع ملفًا صوتيًا كاملًا.')
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase()

      if (/(?:text\/html|application\/(?:json|xml))/.test(contentType)) {
        fatal = true
        throw new Error('المصدر أرجع صفحة أو رسالة خطأ بدل الصوت.')
      }

      if (contentType.startsWith('audio/')) mime = contentType.split(';')[0]

      if (response.status === 206) {
        const parsed = response.headers.get('content-range')?.match(/^bytes (\d+)-(\d+)\/(\d+)$/i)

        if (!parsed || Number(parsed[1]) !== received) {
          fatal = true
          throw new Error('المصدر أرجع جزءًا غير مطابق من الملف.')
        }

        total = Number(parsed[3])

        if (Number(parsed[2]) >= total) {
          fatal = true
          throw new Error('حجم المقطع الصوتي غير صحيح.')
        }
      } else {
        if (received > 0) {
          chunks.length = 0
          received = 0
          options.onProgress?.(0, total)
        }

        const headerLength = response.headers.get('content-length')
        total = headerLength && /^\d+$/.test(headerLength) ? Number(headerLength) : null
      }

      const nextValidator = response.headers.get('etag') || response.headers.get('last-modified')

      if (response.status === 206 && validator && nextValidator && validator !== nextValidator) {
        chunks.length = 0
        received = 0
        total = null
        validator = nextValidator
        throw new Error('تغيّر الملف في المصدر؛ إعادة التنزيل من البداية.')
      }

      if (nextValidator && !validator) validator = nextValidator

      if (total !== null && (!Number.isSafeInteger(total) || total > maxBytes)) {
        fatal = true
        throw sizeError()
      }

      if (!response.body) throw new Error('المصدر لم يوفر بيانات صوتية للقراءة.')

      reader = response.body.getReader()

      for (;;) {
        if (options.signal?.aborted) throw abortTransferError()
        const piece = await reader.read()
        if (piece.done) break
        if (!piece.value?.byteLength) continue

        received += piece.value.byteLength

        if (received > maxBytes || (total !== null && received > total)) {
          fatal = true
          throw received > maxBytes ? sizeError() : new Error('حجم الملف الصوتي غير صالح.')
        }

        chunks.push(piece.value)
        options.onProgress?.(received, total)
        refreshStall()
      }

      if (received === 0) throw new Error('الملف الصوتي فارغ.')
      if (total !== null && received !== total) {
        throw new Error('اتصال التنزيل انتهى قبل اكتمال حجم التسجيل.')
      }

      return new Blob(chunks as BlobPart[], { type: mime })
    } catch (error) {
      lastError = error instanceof Error ? error : new Error('تعذر تنزيل الصوت.')
      if (options.signal?.aborted) throw abortTransferError()
      if (fatal) throw lastError
      if (attempt === AUDIO_TRANSFER_ATTEMPTS - 1) break
    } finally {
      if (stallTimer !== null) window.clearTimeout(stallTimer)
      options.signal?.removeEventListener('abort', onExternalAbort)
      controller.abort()

      if (reader) {
        void reader.cancel().catch(() => undefined)
        try { reader.releaseLock() } catch {}
      }
    }

    await sleepBeforeRetry(600 * (attempt + 1) * (attempt + 1), options.signal)
  }

  throw lastError
}

async function storeAudio(
  item: PlayerItem,
  options: AudioTransferOptions = {}
): Promise<'saved' | 'existing'> {
  if (item.isStream) throw new Error('البث المباشر لا يمكن حفظه.')
  if (options.signal?.aborted) throw abortTransferError()

  if (await hasSavedAudio(item)) {
    rememberAudio(item)
    return 'existing'
  }

  const blob = await fetchAudioBlob(item.audioUrl, options)
  if (options.signal?.aborted) throw abortTransferError()

  if (item.kind === 'quran' && item.audioUrl && typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(SAMEE3_QURAN_AUDIO_CACHE)

      await cache.put(item.audioUrl, new Response(blob, {
        status: 200,
        headers: {
          'Content-Type': blob.type || 'audio/mpeg',
          'Content-Length': String(blob.size),
        },
      }))

      rememberAudio(item)
      return 'saved'
    } catch {}
  }

  await putOffline({
    key: offlineKeyFor(item),
    title: item.title,
    subtitle: item.subtitle,
    blob,
    savedAt: Date.now(),
    item,
  })

  rememberAudio(item)
  return 'saved'
}

function catalogObject(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function catalogText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function catalogUrl(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) return ''

  try {
    const url = new URL(value, location.href)
    return !url.username && !url.password &&
      (url.protocol === 'https:' || (url.origin === location.origin && url.protocol === 'http:'))
      ? url.href
      : ''
  } catch {
    return ''
  }
}

function sanitizeAudioCatalog(url: string, value: unknown): Record<string, unknown> {
  const data = catalogObject(value)
  if (!data || data.ok === false) throw new Error('تعذر تحميل قائمة صوتية صالحة.')

  const path = new URL(url, location.href).pathname

  const rows = <T,>(
    key: string,
    parse: (row: Record<string, unknown>) => T | null,
    required = true
  ): T[] => {
    const raw = data[key]

    if (!Array.isArray(raw)) {
      if (required) throw new Error('بيانات القائمة غير مكتملة.')
      return []
    }

    const clean: T[] = []

    for (const value of raw) {
      const row = catalogObject(value)
      const parsed = row ? parse(row) : null
      if (parsed) clean.push(parsed)
    }

    if (required && raw.length && !clean.length) throw new Error('بيانات القائمة غير صالحة.')
    return clean
  }

  const named = (row: Record<string, unknown>) => {
    const id = Number(row.id)
    const name = catalogText(row.name)
    return Number.isInteger(id) && id > 0 && name ? { id, name } : null
  }

  if (path.endsWith('/riwayat')) {
    return { riwayat: rows('riwayat', named) }
  }

  if (path.endsWith('/suwar')) {
    return {
      suwar: rows('suwar', row => {
        const item = named(row)

        return item && item.id <= 114 ? {
          ...item,
          start_page: Number(row.start_page) || undefined,
          end_page: Number(row.end_page) || undefined,
          makkia: Number.isFinite(Number(row.makkia)) ? Number(row.makkia) : undefined,
          type: Number.isFinite(Number(row.type)) ? Number(row.type) : undefined,
        } : null
      }),
    }
  }

  if (path.endsWith('/radios')) {
    return {
      radios: rows('radios', row => {
        const item = named(row)
        const radioUrl = catalogUrl(row.url)
        return item && radioUrl ? { ...item, url: radioUrl } : null
      }),
    }
  }

  if (path.endsWith('/reciters')) {
    return {
      reciters: rows<Reciter>('reciters', row => {
        const item = named(row)
        if (!item || !Array.isArray(row.moshaf)) return null

        const moshaf: Moshaf[] = []

        for (const value of row.moshaf) {
          const entry = catalogObject(value)
          if (!entry) continue

          const id = Number(entry.id)
          const server = catalogUrl(entry.server)

          const surah_list = catalogText(entry.surah_list)
            .split(',')
            .map(Number)
            .filter(surahId => Number.isInteger(surahId) && surahId >= 1 && surahId <= 114)
            .join(',')

          if (!Number.isInteger(id) || id < 1 || !server || !surah_list) continue

          moshaf.push({
            id,
            server,
            surah_list,
            name: catalogText(entry.name),
            rewaya_id: Number(entry.rewaya_id) || undefined,
            surah_total: surah_list.split(',').length,
            moshaf_type: Number(entry.moshaf_type) || 0,
          })
        }

        return moshaf.length ? { ...item, moshaf } : null
      }),
    }
  }

  if (path === AUDIO_LIBRARY_API) {
    const parseItem = (row: Record<string, unknown>): LibraryAudio | null => {
      const id = catalogText(row.id)
      const title = catalogText(row.title)
      const audioUrl = catalogUrl(row.audioUrl)

      if (!id || !title || !audioUrl || !['ruqyah', 'khutbah', 'sunnah'].includes(String(row.section))) {
        return null
      }

      return {
        id,
        title,
        audioUrl,
        section: row.section as LibraryAudio['section'],
        subtitle: catalogText(row.subtitle),
        sourceName: catalogText(row.sourceName),
        authorName: catalogText(row.authorName),
        sourceUrl: catalogUrl(row.sourceUrl) || undefined,
        duration: Number.isFinite(Number(row.duration)) ? Math.max(0, Number(row.duration)) : undefined,
        isStream: row.isStream === true,
        downloadable: row.downloadable !== false,
        bookId: catalogText(row.bookId) || undefined,
        record: Number(row.record) || undefined,
        isSynthetic: row.isSynthetic === true,
      }
    }

    const params = new URL(url, location.href).searchParams
    const bookList = params.get('section') === 'sunnah' && !params.get('book')

    return {
      ok: true,
      items: rows('items', parseItem, !bookList),
      extras: rows('extras', parseItem, false),
      books: rows('books', (row): SunnahBook | null => {
        const id = catalogText(row.id)
        const name = catalogText(row.name)

        return id && name ? {
          id,
          name,
          records: Math.max(0, Number(row.records) || 0),
          synthetic: row.synthetic === true,
          source: catalogText(row.source),
        } : null
      }, bookList),
      hasMore: data.hasMore === true,
      nextStart: Number.isSafeInteger(Number(data.nextStart)) && Number(data.nextStart) > 0
        ? Number(data.nextStart)
        : undefined,
    }
  }

  throw new Error('قائمة صوتية غير معروفة.')
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const key = `${API_CATALOG_PREFIX}${url}`
  let cached: T | undefined

  try {
    const raw = localStorage.getItem(key)
    if (raw) cached = sanitizeAudioCatalog(url, JSON.parse(raw)) as T
  } catch {
    try { localStorage.removeItem(key) } catch {}
  }

  if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError')

  if (navigator.onLine === false) {
    if (cached !== undefined) return cached
    throw new Error('هذه القائمة لم تُحفظ على الجهاز بعد.')
  }

  const controller = new AbortController()
  const abort = () => controller.abort()
  signal?.addEventListener('abort', abort, { once: true })
  const timer = window.setTimeout(abort, 20000)

  try {
    const response = await fetch(url, { cache: 'no-store', signal: controller.signal })
    if (!response.ok) throw new Error(`Request failed: ${response.status}`)

    const data = sanitizeAudioCatalog(url, await response.json()) as T
    try { localStorage.setItem(key, JSON.stringify(data)) } catch {}
    return data
  } catch (error) {
    if (!signal?.aborted && cached !== undefined) return cached
    throw error
  } finally {
    window.clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}

function AudioAvatar({
  size = 'md',
  playing = false,
}: {
  size?: 'sm' | 'md' | 'lg' | 'player'
  playing?: boolean
}) {
  const sizeClass = {
    sm: 'w-12 h-12 rounded-2xl',
    md: 'w-full h-full rounded-2xl',
    lg: 'w-28 h-28 sm:w-36 sm:h-36 rounded-full',
    player: 'w-14 h-14 sm:w-16 sm:h-16 rounded-2xl',
  }[size]

  const iconSize = { sm: 20, md: 32, lg: 42, player: 24 }[size]

  return (
    <div
      className={`${sizeClass} relative overflow-hidden bg-gradient-to-br from-[#175E67] via-[#11474E] to-[#0D383E] border border-mushaf-gold/30 shadow-lg flex items-center justify-center`}
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(217,119,6,0.18),transparent_60%)]" />

      <div className="relative z-10 flex flex-col items-center justify-center gap-1">
        <Headphones size={iconSize} className="text-mushaf-gold" strokeWidth={1.7} />

        <div className="flex items-end gap-[3px] h-4 mt-1">
          {[8, 13, 18, 11, 16, 9, 14].map((height, index) => (
            <span
              key={index}
              className={`w-[3px] rounded-full bg-white/90 ${playing ? 'animate-pulse' : ''}`}
              style={{ height: `${height}px`, animationDelay: `${index * 80}ms` }}
            />
          ))}
        </div>
      </div>

      {playing && (
        <div className="absolute inset-0 rounded-[inherit] ring-2 ring-mushaf-gold/50 animate-pulse" />
      )}
    </div>
  )
}

function SectionIcon({ type }: { type: TabKey }) {
  if (type === 'quran') return <BookOpen size={20} />
  if (type === 'alafasy') return <Headphones size={20} />
  if (type === 'ruqyah') return <Sparkles size={20} />
  if (type === 'radios') return <Radio size={20} />
  if (type === 'khutbah') return <Library size={20} />
  if (type === 'playlists') return <ListMusic size={20} />
  return <Library size={20} />
}

function ActionButton({
  icon,
  label,
  onClick,
  disabled = false,
}: {
  icon: ReactNode
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-2 rounded-xl border border-mushaf-border/40 bg-white px-3 py-2 text-xs font-bold text-mushaf-dark transition hover:border-mushaf-teal hover:text-mushaf-teal disabled:cursor-not-allowed disabled:opacity-45"
      title={label}
      aria-label={label}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  )
}

export default function AudioPage() {
  const [riwayat, setRiwayat] = useState<Riwaya[]>([])
  const [reciters, setReciters] = useState<Reciter[]>([])
  const [surahs, setSurahs] = useState<Surah[]>([])
  const [radios, setRadios] = useState<RadioStation[]>([])

  const [khutbahScholarId, setKhutbahScholarId] = useState('')
  const [khutbahHasMore, setKhutbahHasMore] = useState(false)
  const [khutbahNextPage, setKhutbahNextPage] = useState(2)
  const [libraryItems, setLibraryItems] = useState<LibraryAudio[]>([])
  const [sunnahBooks, setSunnahBooks] = useState<SunnahBook[]>([])
  const [sunnahExtras, setSunnahExtras] = useState<LibraryAudio[]>([])
  const [selectedSunnahBookId, setSelectedSunnahBookId] = useState<string | null>(null)
  const [sunnahHasMore, setSunnahHasMore] = useState(false)
  const [sunnahNextStart, setSunnahNextStart] = useState(1)
  const [selectedRuqyahId, setSelectedRuqyahId] = useState<string | null>(null)
  const [libraryLoading, setLibraryLoading] = useState(false)
  const [libraryUnavailable, setLibraryUnavailable] = useState(false)
  const [libraryError, setLibraryError] = useState('')

  const [selectedRiwaya, setSelectedRiwaya] = useState<Riwaya | null>(null)
  const [selectedReciter, setSelectedReciter] = useState<Reciter | null>(null)
  const [selectedMoshaf, setSelectedMoshaf] = useState<Moshaf | null>(null)
  const [selectedSurah, setSelectedSurah] = useState<Surah | null>(null)

  const [activeTab, setActiveTab] = useState<TabKey>('quran')
  const [search, setSearch] = useState('')
  const [riwayaSearch, setRiwayaSearch] = useState('')
  const [surahSearch, setSurahSearch] = useState('')
  const [showRiwayat, setShowRiwayat] = useState(false)
  const [showReciters, setShowReciters] = useState(false)
  const [showSurahs, setShowSurahs] = useState(false)
  const [showMorePlayer, setShowMorePlayer] = useState(false)
  // SAMEE3_AUDIO_LITE_V1: Android WebView (the published 1.1.2 app) can have
  // its renderer killed by memory pressure on this page, which closes the
  // whole app because 1.1.2 has no onRenderProcessGone handler. Lite mode is
  // a server-side workaround that needs no app update: staged loading, no
  // automatic cache scan, no automatic heavy tab restore, paginated lists.
  const [liteMode, setLiteMode] = useState(false)
  const liteRef = useRef(false)
  const [recitersRequested, setRecitersRequested] = useState(false)
  const [reciterLimit, setReciterLimit] = useState(24)
  const [surahLimit, setSurahLimit] = useState(30)
  const [savedLimit, setSavedLimit] = useState(20)
  const [libraryLimit, setLibraryLimit] = useState(30)

  const [loading, setLoading] = useState(true)
  const [recitersLoading, setRecitersLoading] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')

  const playback = useAppAudio()
  const libraryActive = playback.scope === 'library'
  const player = libraryActive ? playback.queue[playback.index]?.library || null : null
  const queue = libraryActive ? playback.queue.flatMap(track => track.library ? [track.library] : []) : []
  const queueIndex = libraryActive ? playback.index : -1
  const isPlaying = libraryActive && playback.playing
  const progress = libraryActive ? playback.position : 0
  const duration = libraryActive ? playback.duration : 0
  const playbackRate = playback.rate, volume = playback.volume, isMuted = playback.muted
  const repeatMode = playback.repeat
  const setPlaybackRate = (rate: number) => appAudio.settings({ rate })
  const setVolume = (value: number) => appAudio.settings({ volume: value })
  const setIsMuted = (value: boolean | ((previous: boolean) => boolean)) => appAudio.settings({ muted: typeof value === 'function' ? value(appAudio.getSnapshot().muted) : value })
  const setRepeatMode = (value: typeof repeatMode | ((previous: typeof repeatMode) => typeof repeatMode)) => appAudio.settings({ repeat: typeof value === 'function' ? value(appAudio.getSnapshot().repeat) : value })

  const [offlineKeys, setOfflineKeys] = useState<Set<string>>(new Set())
  const [sharedQuranUrls, setSharedQuranUrls] = useState<Set<string>>(new Set())
  const [savedItems, setSavedItems] = useState<PlayerItem[]>([])
  const [playlists, setPlaylists] = useState<Playlist[]>([])
  const [topPlays, setTopPlays] = useState<ListenEntry[]>([])
  const [newPlaylistName, setNewPlaylistName] = useState('')
  const [isOffline, setIsOffline] = useState(false)
  const [showSaved, setShowSaved] = useState(false)

  const operationBusyRef = useRef(false)
  const indexRequestRef = useRef(0)
  const baseRequestRef = useRef(0)
  const libraryRequestRef = useRef(0)
  const baseAbortRef = useRef<AbortController | null>(null)
  const libraryAbortRef = useRef<AbortController | null>(null)
  const toastTimerRef = useRef<number | undefined>(undefined)


  const [offlineBusyKey, setOfflineBusyKey] = useState<string | null>(null)
  const [zipBusy, setZipBusy] = useState(false)
  const [quranZipProgress, setQuranZipProgress] = useState(0)
  const [batchKind, setBatchKind] = useState<'zip' | 'offline' | null>(null)
  const [batchStatus, setBatchStatus] = useState('')

  const batchAbortRef = useRef<AbortController | null>(null)
  const audioRef = { current: libraryActive ? appAudio.element() : null }
  const contextReady = useRef(false)
  // SAMEE3_AUDIO_LIBRARY_STABLE_V1: persisted browser navigation, not audio/file storage.
  const rememberedSelection = useRef<{
    riwaya?: number; reciter?: number; moshaf?: number; surah?: number
  } | null>(null)
  const restoredReader = useRef(false)
  const restoredSurah = useRef(false)

  const notify = useCallback((message: string) => {
    window.clearTimeout(toastTimerRef.current)
    setToast(message)
    toastTimerRef.current = window.setTimeout(() => setToast(''), 3800)
  }, [])

  useEffect(() => { if (libraryActive && playback.error) notify(playback.error) }, [libraryActive, playback.error, notify])

  const loadOfflineIndex = useCallback(async () => {
    const requestId = ++indexRequestRef.current
    const records = await listOffline().catch(() => [] as OfflineRecord[])
    const items = new Map<string, PlayerItem>()
    const urls = new Set<string>()
    const catalog = new Map(readAudioCatalog().map(item => [item.audioUrl, item]))

    if (requestId !== indexRequestRef.current) return

    for (const record of records) {
      const item = recordPlayer(record)
      items.set(item.audioUrl || offlineKeyFor(item), item)
    }

    if (typeof caches !== 'undefined') {
      try {
        const names = await caches.keys()

        for (const name of AUDIO_CACHE_NAMES.filter(entry => names.includes(entry))) {
          const cache = await caches.open(name)

          let scanned = 0
          for (const request of await cache.keys()) {
            if (requestId !== indexRequestRef.current) return
            // Yield regularly so a large offline cache never blocks the
            // renderer in one long task (Android WebView kill risk).
            scanned += 1
            if (scanned % 40 === 0) await new Promise(resolve => setTimeout(resolve, 0))
            if (!/\.mp3(?:$|\?)/i.test(request.url)) continue

            // Cache.keys() is metadata-only. Avoid hundreds of Cache.match()
            // calls and never touch cached audio bodies during initial render.
            urls.add(request.url)
            if (items.has(request.url)) continue

            const known = catalog.get(request.url)
            const match = new URL(request.url).pathname.match(/\/(\d{3})\.mp3$/i)
            const surahId = match ? Number(match[1]) : undefined

            items.set(request.url, {
              ...(known || {
                kind: 'quran',
                title: surahId ? `سورة رقم ${arabicDigits(surahId)}` : 'تلاوة محفوظة',
                subtitle: 'محفوظة من المصحف',
                audioUrl: request.url,
                reciterName: 'تلاوة محفوظة على الجهاز',
                surahId,
              }),
              legacyOpaque: false,
            })
          }
        }
      } catch {}
    }

    if (requestId !== indexRequestRef.current) return
    setOfflineKeys(new Set(records.map(record => record.key)))
    setSharedQuranUrls(urls)
    setSavedItems(Array.from(items.values()))
  }, [])

  const loadBaseLibrary = useCallback(async (lite = false) => {
    const requestId = ++baseRequestRef.current
    baseAbortRef.current?.abort()

    const controller = new AbortController()
    baseAbortRef.current = controller

    setLoading(true)
    setError('')

    try {
      // Lite (Android WebView): fetch sequentially and skip the radios list
      // entirely (it only feeds a counter) to keep peak memory low.
      const riwayatData = await fetchJson<{ riwayat: Riwaya[] }>(
        `${MP3QURAN_API}/riwayat?language=ar`,
        controller.signal
      )
      const surahsData = await fetchJson<{ suwar: Surah[] }>(
        `${MP3QURAN_API}/suwar?language=ar`,
        controller.signal
      )
      const radiosData = lite
        ? { radios: [] as RadioStation[] }
        : await fetchJson<{ radios: RadioStation[] }>(
            `${MP3QURAN_API}/radios?language=ar`,
            controller.signal
          ).catch(() => ({ radios: [] as RadioStation[] }))

      if (requestId !== baseRequestRef.current || controller.signal.aborted) return

      const nextRiwayat = extendRiwayatWithAlafasy(
        Array.isArray(riwayatData.riwayat) ? riwayatData.riwayat : []
      )
      const nextSurahs = Array.isArray(surahsData.suwar) ? surahsData.suwar : []
      const radioList = Array.isArray(radiosData.radios) ? radiosData.radios : []

      const preferredRiwaya = nextRiwayat.find(item =>
        normalizeArabic(item.name).includes(normalizeArabic('حفص'))
      ) || nextRiwayat[0] || null

      setRiwayat(nextRiwayat)
      setSurahs(nextSurahs)
      setRadios(radioList)
      setSelectedRiwaya(current =>
        nextRiwayat.find(entry => entry.id === current?.id) || preferredRiwaya
      )
    } catch (err) {
      if (requestId !== baseRequestRef.current || controller.signal.aborted) return
      console.error('Audio base library error:', err)
      setError('تعذر تحميل مكتبة القرآن حاليًا.')
    } finally {
      if (requestId === baseRequestRef.current) setLoading(false)
    }
  }, [])

  const loadLibraryContent = useCallback(
    async (
      tab: Exclude<TabKey, 'quran'>,
      bookId?: string,
      start = 1,
      append = false
    ) => {
      const requestId = ++libraryRequestRef.current
      libraryAbortRef.current?.abort()

      const controller = new AbortController()
      libraryAbortRef.current = controller

      setLibraryLoading(true)
      setLibraryUnavailable(false)
      setLibraryError('')

      try {
        const params = new URLSearchParams({ section: tab })

        if (bookId) params.set(tab === 'khutbah' ? 'scholar' : 'book', bookId)
        if (tab === 'khutbah') params.set('page', String(start))

        type LibraryResult = {
          ok?: boolean
          items?: LibraryAudio[]
          books?: SunnahBook[]
          extras?: LibraryAudio[]
          error?: string
          hasMore?: boolean
          nextStart?: number
        }
        let result: LibraryResult
        if (bookId && tab === 'sunnah') {
          // Workers subrequest budget: one API call can only fetch ~5 upstream
          // records, so a limit=50 call returned just the first 5. Page through
          // 5-record chunks (one retry each) until 50 items are collected.
          const collected: LibraryAudio[] = []
          let cursor = start
          let hasMore = false
          for (let chunk = 0; chunk < 10; chunk += 1) {
            const chunkParams = new URLSearchParams(params)
            chunkParams.set('start', String(cursor))
            chunkParams.set('limit', '5')
            let part: LibraryResult | null = null
            for (let attempt = 0; attempt < 2 && !part; attempt += 1) {
              try {
                const candidate = await fetchJson<LibraryResult>(
                  `${AUDIO_LIBRARY_API}?${chunkParams.toString()}`,
                  controller.signal,
                )
                if (candidate.ok !== false && (candidate.items?.length || attempt === 1)) part = candidate
              } catch {
                if (attempt === 1 && !collected.length) throw new Error('Library request failed')
              }
              if (!part) await new Promise(resolve => setTimeout(resolve, 700))
            }
            if (!part) break
            collected.push(...(part.items || []))
            hasMore = Boolean(part.hasMore)
            cursor = Number(part.nextStart || cursor + 5)
            if (!hasMore) break
          }
          result = { ok: true, items: collected, hasMore, nextStart: cursor }
        } else {
          result = await fetchJson<LibraryResult>(`${AUDIO_LIBRARY_API}?${params.toString()}`, controller.signal)
        }

        if (requestId !== libraryRequestRef.current) return
        if (result.ok === false) throw new Error(result.error || 'Library request failed')

        if (tab === 'sunnah' && !bookId) {
          setSunnahBooks(Array.isArray(result.books) ? result.books : [])
          setSunnahExtras(Array.isArray(result.extras) ? result.extras : [])
          setSelectedSunnahBookId(null)
          setLibraryItems([])
          setSunnahHasMore(false)
          setSunnahNextStart(1)
        } else {
          const items = Array.isArray(result.items) ? result.items : []

          setLibraryItems(previous => append
            ? [...previous, ...items.filter(item => !previous.some(old => old.id === item.id))]
            : items
          )

          if (tab === 'khutbah') {
            setKhutbahHasMore(Boolean(result.hasMore))
            setKhutbahNextPage(Number(result.nextStart || start + 1))
          }

          if (tab === 'ruqyah') setSelectedRuqyahId(items[0]?.id || null)

          if (tab === 'sunnah' && bookId) {
            setSunnahHasMore(Boolean(result.hasMore))
            setSunnahNextStart(Number(result.nextStart || start + 50))
          }
        }
      } catch (err) {
        if (requestId !== libraryRequestRef.current) return

        console.error('Audio library content error:', err)
        if (!append) setLibraryItems([])
        setLibraryUnavailable(true)

        setLibraryError(
          tab === 'sunnah'
            ? 'تعذر تحميل كتب السنة الصوتية حاليًا.'
            : tab === 'khutbah'
              ? 'تعذر تحميل أرشيف الخطب الصوتية حاليًا.'
              : 'تعذر تحميل مكتبة الرقية الصوتية حاليًا.'
        )
      } finally {
        if (requestId === libraryRequestRef.current) setLibraryLoading(false)
      }
    },
    []
  )

  useEffect(() => {
    // Detect the published Android app's WebView (and other low-memory
    // devices) before doing any heavy work.
    const ua = navigator.userAgent || ''
    const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
    const lite = /Android/i.test(ua) && (/\bwv\b/i.test(ua) || /Version\/[\d.]+/i.test(ua))
      || (typeof deviceMemory === 'number' && deviceMemory > 0 && deviceMemory <= 2)
    liteRef.current = lite
    setLiteMode(lite)

    let offlineIndexTimer = 0
    let bootTimer = 0
    if (lite) {
      // Let the light shell paint first, then load lists sequentially.
      // No automatic offline-cache scan at all in lite mode: it runs only
      // when the user opens «المحفوظ على الجهاز» (that button already
      // triggers loadOfflineIndex). This removes the main renderer-kill
      // trigger on the published 1.1.2 app without needing an app update.
      bootTimer = window.setTimeout(() => { void loadBaseLibrary(true) }, 350)
    } else {
      void loadBaseLibrary()
      const scheduleOfflineIndex = () => { void loadOfflineIndex() }
      if (typeof window.requestIdleCallback === 'function') {
        offlineIndexTimer = window.requestIdleCallback(scheduleOfflineIndex, { timeout: 8000 })
      } else {
        offlineIndexTimer = window.setTimeout(scheduleOfflineIndex, 4000)
      }
    }

    try {
      const saved = JSON.parse(localStorage.getItem('samee3_audio_view_v2') || '{}') as {
        tab?: string; scholar?: string; book?: string;
        riwaya?: number; reciter?: number; moshaf?: number; surah?: number
      }
      // Quran selection is stored separately: the existing tab persistence
      // is deliberately left unchanged to avoid source-drift failures.
      let quranSaved: { riwaya?: number; reciter?: number; moshaf?: number; surah?: number } = {}
      try {
        quranSaved = JSON.parse(localStorage.getItem('samee3_audio_quran_view_v3') || '{}')
      } catch {}
      rememberedSelection.current = {
        riwaya: Number(quranSaved.riwaya || saved.riwaya) || undefined,
        reciter: Number(quranSaved.reciter || saved.reciter) || undefined,
        moshaf: Number(quranSaved.moshaf || saved.moshaf) || undefined,
        surah: Number(quranSaved.surah || saved.surah) || undefined,
      }

      if (lite) {
        // Never auto-restore a heavy tab in lite mode; start on the light
        // Quran tab and let the user open sections deliberately.
        setActiveTab('quran')
      } else if (saved.tab === 'alafasy') {
        setActiveTab('alafasy')
      } else if (['ruqyah', 'khutbah', 'sunnah'].includes(saved.tab ?? '')) {
        const tab = saved.tab as Exclude<TabKey, 'quran'>
        const scholar = KHUTBAH_SCHOLARS.some(item => item.id === saved.scholar)
          ? saved.scholar as string
          : ''
        const book = typeof saved.book === 'string' ? saved.book : null

        setActiveTab(tab)
        setKhutbahScholarId(scholar)
        setSelectedSunnahBookId(book)

        void loadLibraryContent(
          tab,
          tab === 'khutbah' ? scholar || undefined : tab === 'sunnah' ? book || undefined : undefined
        )
      }
    } catch {}

    contextReady.current = true
    return () => { if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(offlineIndexTimer); window.clearTimeout(offlineIndexTimer); window.clearTimeout(bootTimer) }
  }, [loadBaseLibrary, loadOfflineIndex, loadLibraryContent])

  useEffect(() => {
    if (!contextReady.current) return

    try {
      localStorage.setItem('samee3_audio_view_v2', JSON.stringify({
        tab: activeTab,
        scholar: khutbahScholarId,
        book: selectedSunnahBookId,
      }))
    } catch {}
  }, [activeTab, khutbahScholarId, selectedSunnahBookId])

  // SAMEE3_AUDIO_LIBRARY_STABLE_V1: persist Quran selections independently of the existing tab state.
  // This does not read or delete any downloaded audio caches or IndexedDB data.
  useEffect(() => {
    if (!contextReady.current || activeTab !== 'quran' || !riwayat.length) return
    const previous = rememberedSelection.current
    // Never overwrite remembered data with empty initial state before recovery.
    if (previous?.riwaya && selectedRiwaya?.id !== previous.riwaya &&
        !restoredReader.current) return
    if (previous?.reciter && !restoredReader.current) return
    if (previous?.surah && !restoredSurah.current) return
    try {
      localStorage.setItem('samee3_audio_quran_view_v3', JSON.stringify({
        riwaya: selectedRiwaya?.id,
        reciter: selectedReciter?.id,
        moshaf: selectedMoshaf?.id,
        surah: selectedSurah?.id,
      }))
    } catch {}
  }, [activeTab, riwayat.length, selectedRiwaya?.id, selectedReciter?.id,
      selectedMoshaf?.id, selectedSurah?.id])

  useEffect(() => {
    if (!contextReady.current || !riwayat.length || activeTab !== 'quran') return
    const desired = rememberedSelection.current?.riwaya
    if (!desired || selectedRiwaya?.id === desired) return
    const match = riwayat.find(row => row.id === desired)
    if (match) setSelectedRiwaya(match)
  }, [riwayat, selectedRiwaya?.id, activeTab])

  useEffect(() => {
    if (restoredReader.current || activeTab !== 'quran') return
    const wanted = rememberedSelection.current
    if (!wanted?.reciter || !wanted?.riwaya ||
        !selectedRiwaya || selectedRiwaya.id !== wanted.riwaya) return
    const reciter = reciters.find(row => row.id === wanted.reciter)
    if (!reciter) return
    const moshaf = reciter.moshaf.find(row => row.id === wanted.moshaf)
      || getMoshafForRiwaya(reciter, selectedRiwaya)
    if (!moshaf) return
    restoredReader.current = true
    setSelectedReciter(reciter)
    setSelectedMoshaf(moshaf)
    setShowReciters(false)
    // Lite: do not auto-open the 114-surah grid on entry.
    setShowSurahs(!liteRef.current)
  }, [reciters, selectedRiwaya, activeTab])

  useEffect(() => {
    if (restoredSurah.current || activeTab !== 'quran') return
    const wanted = rememberedSelection.current
    if (!selectedMoshaf || !wanted?.surah || selectedRiwaya?.id !== wanted.riwaya) return
    const surah = surahs.find(row => row.id === wanted.surah)
    if (!surah) return
    restoredSurah.current = true
    setSelectedSurah(surah)
  }, [selectedMoshaf, selectedRiwaya?.id, surahs, activeTab])

  useEffect(() => {
    const update = () => {
      const offline = navigator.onLine === false
      setIsOffline(offline)
      if (offline) setShowSaved(true)
    }

    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)

    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
      indexRequestRef.current += 1
      libraryRequestRef.current += 1
      baseRequestRef.current += 1
      baseAbortRef.current?.abort()
      libraryAbortRef.current?.abort()
      batchAbortRef.current?.abort()
      window.clearTimeout(toastTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!selectedRiwaya) return
    // Lite: do not fetch/process the full reciters catalog until the user
    // actually opens the reciter picker (or a previous selection exists).
    if (liteMode && !recitersRequested && !rememberedSelection.current?.reciter) return

    const activeRiwaya = selectedRiwaya
    let cancelled = false
    const controller = new AbortController()

    async function loadReciters() {
      setRecitersLoading(true)
      setError('')

      try {
        const result = await fetchJson<{ reciters: Reciter[] }>(
          `${MP3QURAN_API}/reciters?language=ar&rewaya=${encodeURIComponent(activeRiwaya.id)}`,
          controller.signal
        )

        if (cancelled) return

        const nextReciters: Reciter[] = Array.isArray(result.reciters)
          ? result.reciters
            .filter((reciter: Reciter) => Array.isArray(reciter.moshaf) && reciter.moshaf.length > 0)
            .map((reciter: Reciter) => ({
              ...reciter,
              moshaf: reciter.moshaf.filter(moshaf =>
                typeof moshaf.server === 'string' &&
                typeof moshaf.surah_list === 'string' &&
                moshaf.surah_list.length > 0
              ),
            }))
            .filter((reciter: Reciter) => reciter.moshaf.length > 0 && getMoshafForRiwaya(reciter, activeRiwaya) !== null)
          : []

        // SAMEE3 COLLECTED ALAFASY: only expose this Hafs recording as a separate reciter.
        if (normalizeArabic(activeRiwaya.name).includes(normalizeArabic('حفص'))) {
          nextReciters.unshift(collectedAlafasyLibraryReciter(activeRiwaya.id))
        }
        // SAMEE3_ALAFASY_RIWAYAT_V3: verified recordings only.
        for (const edition of alafasyFullMushafsForRiwaya(activeRiwaya)) {
          if (!nextReciters.some(existing => existing.id === edition.id)) nextReciters.push(edition)
        }
        // SAMEE3_EXTRA_RECITATIONS_V1: public recordings outside the MP3Quran catalog.
        for (const extra of extraRecitersForRiwaya(activeRiwaya)) {
          if (!nextReciters.some(existing => existing.id === extra.id)) nextReciters.push(extra)
        }
        // Precompute favorite ranks once instead of normalizing names inside
        // every sort comparison (long main-thread task on weak WebViews).
        const favoriteNeedles = FAVORITE_RECITER_NAMES.map(name => normalizeArabic(name))
        const favoriteRank = new Map<number, number>()
        for (const reciter of nextReciters) {
          const normalized = normalizeArabic(reciter.name)
          favoriteRank.set(reciter.id, favoriteNeedles.findIndex(name => normalized.includes(name)))
        }
        nextReciters.sort((a, b) => {
          if (a.id === 9000123) return -1
          if (b.id === 9000123) return 1
          const aIndex = favoriteRank.get(a.id) ?? -1
          const bIndex = favoriteRank.get(b.id) ?? -1
          if (aIndex !== -1 && bIndex === -1) return -1
          if (aIndex === -1 && bIndex !== -1) return 1
          if (aIndex !== -1 && bIndex !== -1) return aIndex - bIndex
          return a.name.localeCompare(b.name, 'ar')
        })

        setReciters(nextReciters)
      } catch (err) {
        if (cancelled) return
        console.error('Reciters request error:', err)
        // SAMEE3_ALAFASY_RIWAYAT_FALLBACK_V3
        const fallback = alafasyFullMushafsForRiwaya(activeRiwaya)
        setReciters(fallback)
        if (fallback.length === 0) setError('تعذر تحميل قراء الرواية المحددة.')
      } finally {
        if (!cancelled) setRecitersLoading(false)
      }
    }

    void loadReciters()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [selectedRiwaya, liteMode, recitersRequested])

  const supportedSurahIds = useMemo(() => {
    if (!selectedMoshaf?.surah_list) return new Set<number>()

    return new Set(
      selectedMoshaf.surah_list.split(',').map(item => Number(item.trim())).filter(Boolean)
    )
  }, [selectedMoshaf])

  const availableSurahs = useMemo(
    () => surahs.filter(surah => supportedSurahIds.has(surah.id)),
    [surahs, supportedSurahIds]
  )

  const visibleReciters = useMemo(() => {
    const query = normalizeArabic(search)
    return query ? reciters.filter(reciter => normalizeArabic(reciter.name).includes(query)) : reciters
  }, [reciters, search])

  const filteredRiwayat = useMemo(() => {
    const query = normalizeArabic(riwayaSearch)
    return query ? riwayat.filter(item => normalizeArabic(item.name).includes(query)) : riwayat
  }, [riwayat, riwayaSearch])

  const visibleSurahs = useMemo(() => {
    const query = normalizeArabic(surahSearch)

    return query
      ? availableSurahs.filter(surah =>
        normalizeArabic(surah.name).includes(query) || String(surah.id).includes(query)
      )
      : availableSurahs
  }, [availableSurahs, surahSearch])

  const filteredLibraryItems = useMemo(() => {
    const query = normalizeArabic(search)

    const bySection = libraryItems.filter(item => {
      if (activeTab === 'ruqyah') return item.section === 'ruqyah'
      if (activeTab === 'khutbah') return item.section === 'khutbah'
      if (activeTab === 'sunnah') return item.section === 'sunnah'
      return false
    })

    return query
      ? bySection.filter(item =>
        normalizeArabic(`${item.title} ${item.subtitle} ${item.authorName || ''}`).includes(query)
      )
      : bySection
  }, [activeTab, libraryItems, search])

  const quranQueue = useMemo<PlayerItem[]>(() => {
    if (!selectedRiwaya || !selectedReciter || !selectedMoshaf) return []

    return availableSurahs.map(surah => ({
      kind: 'quran',
      title: surah.name,
      subtitle: selectedRiwaya.name,
      audioUrl: `${selectedMoshaf.server.replace(/\/?$/, '/')}${pad3(surah.id)}.mp3`,
      reciterName: selectedReciter.name,
      surahId: surah.id,
      reciterId: selectedReciter.id,
      riwayaId: selectedRiwaya.id,
      moshafId: selectedMoshaf.id,
      isStream: false,
    }))
  }, [availableSurahs, selectedMoshaf, selectedReciter, selectedRiwaya])

  const refreshLists = useCallback(() => {
    setPlaylists(readPlaylists())
    setTopPlays(topListened(8))
  }, [])

  useEffect(() => {
    if (activeTab === 'playlists') refreshLists()
  }, [activeTab, refreshLists])

  const startPlayer = useCallback(
    async (_item: PlayerItem, nextQueue: PlayerItem[], nextIndex: number, autoplay = true) => {
      recordPlay(_item)
      appAudio.start({ scope: 'library', href: '/audio', index: nextIndex, autoplay,
        queue: nextQueue.map(item => ({ url: item.audioUrl, title: item.title, subtitle: item.reciterName, library: item })) })
    }, []
  )

  const selectRiwaya = (riwaya: Riwaya) => {
    rememberedSelection.current = null
    restoredReader.current = true
    restoredSurah.current = true
    audioRef.current?.pause()
    appAudio.stop('library')
    setSelectedRiwaya(riwaya)
    setSelectedReciter(null)
    setSelectedMoshaf(null)
    setSelectedSurah(null)
    setSearch('')
    setRiwayaSearch('')
    setShowRiwayat(false)
    setRecitersRequested(true)
    setReciterLimit(24)
    setShowReciters(true)
    setShowSurahs(false)
  }

  const selectReciter = (reciter: Reciter) => {
    rememberedSelection.current = null
    restoredReader.current = true
    restoredSurah.current = true
    if (!selectedRiwaya) return
    audioRef.current?.pause()

    const moshaf = getMoshafForRiwaya(reciter, selectedRiwaya)

    if (!moshaf) {
      notify('لا يوجد تسجيل مطابق للرواية المختارة لهذا القارئ. اختر قارئًا آخر.')
      return
    }

    appAudio.stop('library')
    setSelectedReciter(reciter)
    setSelectedMoshaf(moshaf)
    setSelectedSurah(null)
    setSearch('')
    setSurahLimit(30)
    setShowReciters(false)
    setShowSurahs(true)
  }

  const playSurah = async (surah: Surah) => {
    if (!selectedRiwaya || !selectedReciter || !selectedMoshaf) return

    const index = quranQueue.findIndex(item => item.surahId === surah.id)
    const item = quranQueue[index]
    if (!item) return

    setSelectedSurah(surah)

    if (
      player?.kind === 'quran' &&
      player.surahId === surah.id &&
      player.reciterId === selectedReciter.id &&
      audioRef.current
    ) {
      if (audioRef.current.paused) {
        await audioRef.current.play().catch(() => {})
      } else {
        audioRef.current.pause()
      }
      return
    }

    await startPlayer(item, quranQueue, index, true)
  }

  const playLibraryItem = async (item: LibraryAudio) => {
    const queueItems = filteredLibraryItems.map(entry => ({
      kind: 'library' as const,
      title: entry.title,
      subtitle: entry.subtitle,
      audioUrl: entry.audioUrl,
      reciterName: entry.authorName || entry.subtitle,
      libraryId: entry.id,
      sourceName: entry.sourceName,
      isStream: entry.isStream,
    }))

    let index = queueItems.findIndex(entry => entry.libraryId === item.id)

    if (index === -1) {
      queueItems.push({
        kind: 'library',
        title: item.title,
        subtitle: item.subtitle,
        audioUrl: item.audioUrl,
        reciterName: item.authorName || item.subtitle,
        libraryId: item.id,
        sourceName: item.sourceName,
        isStream: item.isStream,
      })
      index = queueItems.length - 1
    }

    if (player?.kind === 'library' && player.libraryId === item.id) {
      await togglePlayer()
      return
    }

    await startPlayer(queueItems[index], queueItems, index, true)
  }

  const togglePlayer = async () => { if (player) appAudio.toggle() }
  const closePlayer = () => appAudio.stop('library')
  const seekTo = (value: number) => appAudio.seek(value)
  const goQueue = async (offset: number) => {
    appAudio.next(offset)
    const item = appAudio.getSnapshot().queue[appAudio.getSnapshot().index]?.library
    const surah = availableSurahs.find(entry => entry.id === item?.surahId)
    if (surah) setSelectedSurah(surah)
  }

  const downloadDirect = async (url: string, suggestedName: string, isStream = false) => {
    if (isStream) {
      notify('البث المباشر ليس ملفًا ثابتًا للتنزيل.')
      return
    }

    if (operationBusyRef.current) {
      notify('انتظر انتهاء التنزيل الحالي.')
      return
    }

    operationBusyRef.current = true
    setOfflineBusyKey(`download:${url}`)

    const controller = new AbortController()
    batchAbortRef.current = controller

    try {
      const known = savedItems.find(item => item.audioUrl === url)
      const cached = await findCachedAudio(url)

      const blob = (known ? await getSavedBlob(known) : null) ??
        (cached ? await cached.blob() : await fetchAudioBlob(url, { signal: controller.signal }))

      if (controller.signal.aborted) return

      const downloadUrl = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = downloadUrl
      anchor.download = `${safeFileName(suggestedName)}.${detectFileExtension(url)}`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 10000)
    } catch {
      if (controller.signal.aborted) return

      if (url && navigator.onLine !== false) {
        window.open(url, '_blank', 'noopener,noreferrer')
        notify('تعذر تنزيل الملف برمجيًا. يمكنك تنزيله من رابط المصدر إن سمح المتصفح.')
      } else {
        notify('لا توجد نسخة متاحة للتنزيل دون اتصال.')
      }
    } finally {
      operationBusyRef.current = false
      batchAbortRef.current = null
      setOfflineBusyKey(null)
    }
  }

  const saveOfflinePlayer = async (item: PlayerItem) => {
    if (operationBusyRef.current) {
      notify('انتظر انتهاء العملية الحالية.')
      return
    }

    if (item.isStream) {
      notify('البث المباشر لا يمكن حفظه.')
      return
    }

    operationBusyRef.current = true
    setOfflineBusyKey(offlineKeyFor(item))

    const controller = new AbortController()
    batchAbortRef.current = controller

    try {
      await storeAudio(item, { signal: controller.signal })
      await loadOfflineIndex()
      notify('اكتمل حفظ الصوت للاستماع دون إنترنت.')
    } catch (error) {
      console.warn('Offline save failed:', error)
      notify('لم يكتمل الحفظ. تحقق من الاتصال والمساحة؛ وقد يمنع المصدر تنزيل الصوت.')
    } finally {
      setOfflineBusyKey(null)
      operationBusyRef.current = false
      batchAbortRef.current = null
    }
  }

  const removeOfflinePlayer = async (item: PlayerItem) => {
    if (operationBusyRef.current) {
      notify('انتظر انتهاء العملية الحالية.')
      return
    }

    operationBusyRef.current = true
    setOfflineBusyKey(offlineKeyFor(item))

    try {
      if (item.kind === 'quran' && item.audioUrl && typeof caches !== 'undefined') {
        const names = await caches.keys()

        for (const name of AUDIO_CACHE_NAMES.filter(entry => names.includes(entry))) {
          await (await caches.open(name)).delete(item.audioUrl)
        }
      }

      const legacy = await getOffline(offlineKeyFor(item)).catch(() => null)
      if (legacy) await deleteOffline(offlineKeyFor(item))
      rememberAudio(item, true)
      await loadOfflineIndex()
      notify('تم حذف النسخة المحفوظة.')
    } catch {
      await loadOfflineIndex()
      notify('تعذر إتمام الحذف. حاول مرة أخرى.')
    } finally {
      setOfflineBusyKey(null)
      operationBusyRef.current = false
    }
  }

  const stopQuranBatch = () => {
    batchAbortRef.current?.abort()
    setBatchStatus('جارٍ إيقاف التنزيل دون حذف ما اكتمل حفظه…')
  }

  const downloadQuranZip = async () => {
    if (operationBusyRef.current) {
      notify('انتظر انتهاء العملية الحالية.')
      return
    }

    if (!selectedReciter || !selectedRiwaya || !quranQueue.length) {
      notify('اختر القارئ والرواية أولًا.')
      return
    }

    operationBusyRef.current = true
    const controller = new AbortController()
    batchAbortRef.current = controller

    setBatchKind('zip')
    setZipBusy(true)
    setQuranZipProgress(0)
    setBatchStatus('تجهيز ملف ZIP…')

    try {
      const { default: JSZip } = await import('jszip')
      const zip = new JSZip()
      const total = quranQueue.length
      const failed: string[] = []
      let added = 0
      let estimatedZipBytes = 0
      const zipMemoryLimit = (isMobileAudioDevice() ? 64 : 256) * 1024 * 1024

      for (let index = 0; index < total; index += 1) {
        if (controller.signal.aborted) throw abortTransferError()

        const item = quranQueue[index]
        setBatchStatus(`تجهيز ${arabicDigits(index + 1)} من ${arabicDigits(total)}: ${item.title}`)

        try {
          const remaining = zipMemoryLimit - estimatedZipBytes

          const blob = await getSavedBlob(item, remaining) ??
            await fetchAudioBlob(item.audioUrl, {
              signal: controller.signal,
              maxBytes: remaining,
            })

          if (controller.signal.aborted) throw abortTransferError()
          estimatedZipBytes += blob.size

          if (estimatedZipBytes > zipMemoryLimit) {
            throw new Error('الملف المضغوط كبير جدًا لذاكرة هذا الجهاز. استخدم «حفظ المصحف دون نت» لتنزيل التلاوات بأمان وبشكل متدرج.')
          }

          zip.file(`${pad3(item.surahId || index + 1)} - ${safeFileName(item.title)}.mp3`, blob)
          added += 1
        } catch (error) {
          if (controller.signal.aborted) throw abortTransferError()

          if (error instanceof Error && error.message.includes('الملف المضغوط كبير جدًا')) {
            throw error
          }

          failed.push(item.title)
        }

        setQuranZipProgress(Math.round(((index + 1) / total) * 90))
      }

      if (!added) throw new Error('لم يمكن تجهيز أي سورة.')
      if (failed.length) zip.file('السور-غير-المضمنة.txt', failed.join('\n'))

      setBatchStatus('جارٍ تجميع ملف ZIP النهائي…')

      const content = await zip.generateAsync(
        { type: 'blob', compression: 'STORE', streamFiles: true },
        metadata => {
          if (controller.signal.aborted) throw abortTransferError()
          setQuranZipProgress(90 + Math.round(metadata.percent / 10))
        }
      )

      if (controller.signal.aborted) throw abortTransferError()

      const blobUrl = URL.createObjectURL(content)
      const anchor = document.createElement('a')
      anchor.href = blobUrl
      anchor.download = `${safeFileName(`تلاوات ${selectedReciter.name} - ${selectedRiwaya.name} - ${added} سورة`)}.zip`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10000)

      notify(
        failed.length
          ? `تم تجهيز ${arabicDigits(added)} سورة؛ تعذر تضمين ${arabicDigits(failed.length)}.`
          : `تم تجهيز ${arabicDigits(added)} سورة في ZIP.`
      )
    } catch (error) {
      notify(
        controller.signal.aborted
          ? 'تم إيقاف تجهيز ZIP.'
          : error instanceof Error ? error.message : 'تعذر إنشاء ZIP. تحقق من المساحة.'
      )
    } finally {
      setZipBusy(false)
      setBatchKind(null)
      setBatchStatus('')
      setQuranZipProgress(0)
      batchAbortRef.current = null
      operationBusyRef.current = false
    }
  }

  const saveWholeQuranOffline = async () => {
    if (operationBusyRef.current) {
      notify('انتظر انتهاء العملية الحالية.')
      return
    }

    if (!quranQueue.length) {
      notify('اختر القارئ والرواية أولًا.')
      return
    }

    operationBusyRef.current = true
    const controller = new AbortController()
    batchAbortRef.current = controller

    setBatchKind('offline')
    setZipBusy(true)
    setQuranZipProgress(0)

    const total = quranQueue.length
    let completed = 0
    let saved = 0
    let skipped = 0
    let failed = 0
    let nextIndex = 0

    const network = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string }
    }).connection

    const constrained = network?.saveData ||
      network?.effectiveType === '2g' ||
      network?.effectiveType === 'slow-2g'

    const workerCount = constrained || isMobileAudioDevice() ? 1 : 2

    const updateStatus = () => {
      setQuranZipProgress(Math.round(completed / total * 100))
      setBatchStatus(
        `اكتمل ${arabicDigits(completed)} من ${arabicDigits(total)} — جديد ${arabicDigits(saved)}، موجود سابقًا ${arabicDigits(skipped)}، تعذّر ${arabicDigits(failed)}`
      )
    }

    const worker = async () => {
      while (!controller.signal.aborted) {
        const index = nextIndex++
        if (index >= total) return
        const item = quranQueue[index]

        try {
          const result = await storeAudio(item, { signal: controller.signal })
          if (result === 'existing') skipped += 1
          else saved += 1
        } catch (error) {
          if (controller.signal.aborted) return
          console.warn('SAMEE3 audio download:', item.title, error)
          failed += 1
        } finally {
          completed += 1
          updateStatus()
        }
      }
    }

    try {
      updateStatus()
      await Promise.all(Array.from({ length: Math.min(workerCount, total) }, () => worker()))
      await loadOfflineIndex()

      if (controller.signal.aborted) {
        notify(`توقف التنزيل. محفوظ ${arabicDigits(saved + skipped)} سورة، ويمكنك الاستكمال بإعادة الضغط لاحقًا.`)
      } else {
        notify(
          failed
            ? `جاهز ${arabicDigits(saved + skipped)} من ${arabicDigits(total)}. فشل ${arabicDigits(failed)}؛ إعادة المحاولة تتخطى المحفوظ.`
            : `اكتمل تجهيز ${arabicDigits(total)} سورة للاستماع دون إنترنت.`
        )
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'تعذر حفظ المصحف الصوتي.')
    } finally {
      setZipBusy(false)
      setBatchKind(null)
      setBatchStatus('')
      setQuranZipProgress(0)
      batchAbortRef.current = null
      operationBusyRef.current = false
    }
  }

  const resetSelection = () => {

    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.removeAttribute('src')
      audioRef.current.load()
    }

    appAudio.stop('library')
    setSelectedReciter(null)
    setSelectedMoshaf(null)
    setSelectedSurah(null)
    setShowRiwayat(false)
    setShowReciters(false)
    setShowSurahs(false)
  }

  const tabTitle: Record<TabKey, string> = {
    quran: 'القرآن الكريم',
    alafasy: 'مصحف روايات مشاري راشد العفاسي',
    ruqyah: 'الرُّقية الشرعية',
    khutbah: 'الخطب والدروس',
    sunnah: 'كتب السنة الصوتية',
    playlists: 'قوائمي والأكثر استماعًا',
    radios: 'الإذاعات القرآنية',
  }

  const tabDescription: Record<TabKey, string> = {
    quran: 'تلاوات كاملة مع تشغيل وتنزيل وحفظ للاستماع دون إنترنت.',
    alafasy: 'روايات العفاسي الكاملة والجزئية مع الاستماع والحفظ والتنزيل.',
    ruqyah: 'مصادر الرقية المتاحة صوتيًا مع مشغل موحّد للمكتبة.',
    khutbah: 'الخطب والدروس الصوتية التي يعيدها مصدر المكتبة المتاح.',
    sunnah: 'كتب الحديث والشروح والسلاسل الصوتية المتاحة في المصدر.',
    playlists: 'قوائم تشغيل خاصة بيك وأكثر ما استمعت إليه. محفوظة على جهازك فقط.',
    radios: 'إذاعات قرآنية ببث مباشر من مصدر المكتبة الصوتية.',
  }

  const currentOffline = player
    ? player.kind === 'quran'
      ? offlineKeys.has(offlineKeyFor(player)) || sharedQuranUrls.has(player.audioUrl)
      : offlineKeys.has(offlineKeyFor(player))
    : false

  return (
    <div className="min-h-screen bg-mushaf-paper pb-44" dir="rtl">

      <header className={`sticky top-0 z-40 border-b border-mushaf-border/25 ${liteMode ? 'bg-mushaf-paper' : 'bg-mushaf-paper/90 backdrop-blur-xl'}`}>
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-4">
          <Link href="/" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-mushaf-teal shadow-sm" aria-label="العودة للرئيسية">
            <ArrowRight size={23} />
          </Link>

          <div className="min-w-0 flex-1 text-center">
            <div className="flex items-center justify-center gap-2">
              <Headphones className="text-mushaf-gold" size={22} />
              <h1 className="truncate text-xl font-black text-mushaf-dark">المكتبة الصوتية</h1>
            </div>
            <p className="mt-1 text-xs font-medium text-gray-500">مكتبة سميع — القرآن والرقية وكتب الحديث والخطب</p>
          </div>

          <button type="button" onClick={resetSelection} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-mushaf-teal shadow-sm transition hover:bg-mushaf-paper" title="إعادة الاختيار" aria-label="إعادة الاختيار">
            <RotateCcw size={19} />
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 py-6">
        {loading && (
          <p role="status" className="mb-4 text-center text-sm font-bold text-mushaf-teal">جاري تحميل القوائم...</p>
        )}

        {isOffline && (
          <p role="status" className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-7 text-amber-900">
            أنت دون اتصال. افتح «المحفوظ على الجهاز» للاستماع إلى الملفات المحفوظة على هذا الجهاز.
          </p>
        )}

        <section className="relative overflow-hidden rounded-[2rem] border border-mushaf-gold/20 bg-gradient-to-br from-[#175E67] via-[#124A51] to-[#0D383E] p-5 text-white shadow-[0_20px_60px_rgba(13,56,62,0.18)] sm:p-7">
          {!liteMode && (<>
            <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full bg-white/5 blur-3xl" />
            <div className="absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-mushaf-gold/10 blur-3xl" />
          </>)}

          <div className="relative z-10 grid items-center gap-6 lg:grid-cols-[auto_1fr_auto]">
            <div className="flex justify-center">
              <div className="rounded-full border-4 border-mushaf-gold/80 p-1 shadow-2xl">
                <AudioAvatar size="lg" playing={isPlaying} />
              </div>
            </div>

            <div className="min-w-0 text-center lg:text-right">
              <p className="mb-2 text-xs font-black uppercase tracking-wider text-mushaf-gold">{player ? 'الاستماع الآن' : 'مكتبة سميع'}</p>
              <h2 className="truncate text-2xl font-black sm:text-3xl">{player?.reciterName || selectedReciter?.name || 'مكتبة التلاوات والصوتيات'}</h2>
              <p className="mt-2 truncate text-lg font-bold text-white/80">{player?.title || tabTitle[activeTab]}</p>
              <p className="mt-2 text-sm leading-7 text-white/60">{player?.subtitle || tabDescription[activeTab]}</p>

              {player?.sourceName && (
                <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-4 py-2 text-xs font-bold">
                  <Radio size={15} className="text-mushaf-gold" />
                  {player.sourceName}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-1">
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-center">
                <p className="text-[10px] text-white/50">القراء</p>
                <p className="mt-1 text-lg font-black">{arabicDigits(reciters.length)}</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-center">
                <p className="text-[10px] text-white/50">السور المتاحة</p>
                <p className="mt-1 text-lg font-black">{selectedMoshaf ? arabicDigits(availableSurahs.length) : '—'}</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-center">
                <p className="text-[10px] text-white/50">دون نت</p>
                <p className="mt-1 text-lg font-black">{arabicDigits(savedItems.length)}</p>
              </div>

              <button type="button" onClick={() => setActiveTab('radios')} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-center transition hover:bg-white/10" aria-label="فتح تبويب الإذاعات">
                <p className="text-[10px] text-white/50">الإذاعات</p>
                <p className="mt-1 text-lg font-black">{radios.length ? arabicDigits(radios.length) : '—'}</p>
              </button>
            </div>
          </div>
        </section>

        <section className="mt-5 rounded-3xl border border-mushaf-border/30 bg-white p-4 shadow-sm">
          <button
            type="button"
            onClick={() => { setShowSaved(value => !value); void loadOfflineIndex() }}
            className="flex w-full items-center justify-between gap-3 text-right font-black text-mushaf-teal"
            aria-expanded={showSaved}
          >
            <span className="flex items-center gap-2">
              <WifiOff size={20} />
              المحفوظ على الجهاز ({arabicDigits(savedItems.length)})
            </span>
            <ChevronDown size={19} className={showSaved ? 'rotate-180' : ''} />
          </button>

          {showSaved && (savedItems.length ? (
            <div className="mt-4 grid max-h-[32rem] gap-3 overflow-y-auto sm:grid-cols-2">
              {savedItems.slice(0, savedLimit).map(item => {
                const identity = item.audioUrl || offlineKeyFor(item)
                const active = player && (player.audioUrl || offlineKeyFor(player)) === identity

                return (
                  <article key={identity} className="flex items-center gap-3 rounded-2xl bg-mushaf-paper p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-black text-mushaf-dark">{item.title}</p>
                      <p className="mt-1 truncate text-xs text-gray-500">{item.reciterName} · {item.subtitle}</p>
                      {item.legacyOpaque && <p className="mt-1 text-[10px] text-amber-700">نسخة قديمة؛ إن تعذر تشغيلها أعد حفظها أثناء الاتصال.</p>}
                    </div>

                    <button
                      type="button"
                      aria-label={`تشغيل ${item.title}`}
                      onClick={() => active ? void togglePlayer() : void startPlayer(item, savedItems, savedItems.indexOf(item), true)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mushaf-teal text-white"
                    >
                      {active && isPlaying ? <Pause size={17} /> : <Play size={17} />}
                    </button>

                    <button
                      type="button"
                      aria-label={`حذف النسخة المحفوظة من ${item.title}`}
                      disabled={zipBusy || offlineBusyKey !== null}
                      onClick={() => void removeOfflinePlayer(item)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-mushaf-gold disabled:opacity-40"
                    >
                      <Trash2 size={16} />
                    </button>
                  </article>
                )
              })}
              {savedItems.length > savedLimit && (
                <button type="button" onClick={() => setSavedLimit(value => value + 20)} className="rounded-2xl bg-mushaf-paper py-3 text-sm font-black text-mushaf-teal sm:col-span-2">
                  عرض المزيد من المحفوظ ({arabicDigits(savedItems.length - savedLimit)} متبقٍ)
                </button>
              )}
            </div>
          ) : (
            <p className="mt-4 text-sm leading-7 text-gray-500">لا توجد ملفات ظاهرة في المخزن. اتصل بالإنترنت، واختر تسجيلًا ثم اضغط «حفظ دون نت». النسخ القديمة لم تُحذف.</p>
          ))}
        </section>

        {player && (
          <div className="sticky top-[4.75rem] z-40 mt-5">
            <div className="mx-auto max-w-6xl overflow-hidden rounded-[2rem] border border-mushaf-gold/30 bg-gradient-to-br from-[#175E67] via-[#124A51] to-[#0D383E] text-white shadow-[0_24px_80px_rgba(13,56,62,0.42)]">
              <div className="border-b border-white/10 px-4 py-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-white/60">
                    <ListMusic size={14} />
                    <span>{queue.length ? `${arabicDigits(queueIndex + 1)} من ${arabicDigits(queue.length)}` : 'المشغل'}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {currentOffline && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-mushaf-gold/15 px-2 py-1 text-[10px] font-black text-mushaf-gold">
                        <WifiOff size={12} /> دون إنترنت
                      </span>
                    )}

                    <button type="button" onClick={() => setShowMorePlayer(value => !value)} className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10" aria-label="خيارات المشغل">
                      <MoreHorizontal size={16} />
                    </button>

                    <button type="button" onClick={closePlayer} className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10" aria-label="إغلاق المشغل">
                      <X size={16} />
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-3 sm:p-4">
                <div className="flex items-center gap-3 sm:gap-4">
                  <AudioAvatar size="player" playing={isPlaying} />

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-black text-mushaf-gold">{player.reciterName}</p>
                    <p className="mt-1 truncate text-base font-black sm:text-lg">{player.title}</p>
                    <p className="mt-1 truncate text-[11px] text-white/50">{player.subtitle}</p>
                  </div>

                  <div className="hidden items-center gap-1 sm:flex">
                    <button type="button" onClick={() => void goQueue(-1)} disabled={!queue.length} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 disabled:opacity-30" title="السابق">
                      <SkipBack size={17} />
                    </button>

                    <button type="button" onClick={() => void togglePlayer()} className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-mushaf-teal shadow-lg" title={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}>
                      {isPlaying ? <Pause size={21} fill="currentColor" /> : <Play size={21} fill="currentColor" />}
                    </button>

                    <button type="button" onClick={() => void goQueue(1)} disabled={!queue.length} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 disabled:opacity-30" title="التالي">
                      <SkipForward size={17} />
                    </button>
                  </div>

                  <button type="button" onClick={() => void togglePlayer()} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-mushaf-teal shadow-lg sm:hidden" title={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}>
                    {isPlaying ? <Pause size={21} fill="currentColor" /> : <Play size={21} fill="currentColor" />}
                  </button>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <span className="w-12 text-center text-[10px] font-bold text-white/50">{formatDuration(progress)}</span>

                  <input
                    type="range"
                    min={0}
                    max={duration || 0}
                    step={0.1}
                    value={Math.min(progress, duration || 0)}
                    onChange={(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => seekTo(Number(event.target.value))}
                    disabled={!duration}
                    className="w-full accent-[var(--mushaf-gold,#D97706)]"
                    aria-label="تقدم الملف"
                  />

                  <span className="w-12 text-center text-[10px] font-bold text-white/50">{formatDuration(duration)}</span>
                </div>

                {showMorePlayer && (
                  <div className="mt-3 grid gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 sm:grid-cols-2 lg:grid-cols-5">
                    <div>
                      <p className="mb-2 text-[10px] font-bold text-white/45">سرعة التشغيل</p>
                      <select
                        value={playbackRate}
                        onChange={(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setPlaybackRate(Number(event.target.value))}
                        className="w-full rounded-xl border border-white/10 bg-transparent px-3 py-2 text-xs font-black text-white outline-none"
                      >
                        {[0.75, 1, 1.25, 1.5, 1.75, 2].map(rate => (
                          <option key={rate} value={rate} className="text-black">{rate}x</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <p className="mb-2 text-[10px] font-bold text-white/45">التكرار</p>
                      <button
                        type="button"
                        onClick={() => setRepeatMode(current => current === 'off' ? 'one' : current === 'one' ? 'all' : 'off')}
                        className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-black"
                      >
                        {repeatMode === 'off' ? 'بدون تكرار' : repeatMode === 'one' ? 'تكرار الملف' : 'تكرار القائمة'}
                      </button>
                    </div>

                    <div>
                      <p className="mb-2 text-[10px] font-bold text-white/45">الصوت</p>
                      <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-2">
                        <button type="button" onClick={() => setIsMuted(value => !value)} className="flex h-9 w-9 items-center justify-center" aria-label="كتم الصوت">
                          {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                        </button>

                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.01}
                          value={isMuted ? 0 : volume}
                          onChange={(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
                            setVolume(Number(event.target.value))
                            setIsMuted(false)
                          }}
                          className="w-full accent-[var(--mushaf-gold,#D97706)]"
                          aria-label="مستوى الصوت"
                        />
                      </div>
                    </div>

                    <div>
                      <p className="mb-2 text-[10px] font-bold text-white/45">دون إنترنت</p>
                      <button
                        type="button"
                        disabled={!!player.isStream || zipBusy || offlineBusyKey !== null}
                        onClick={() => currentOffline ? void removeOfflinePlayer(player) : void saveOfflinePlayer(player)}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-black disabled:opacity-35"
                      >
                        {offlineBusyKey === offlineKeyFor(player)
                          ? <Loader2 size={15} className="animate-spin" />
                          : currentOffline ? <Trash2 size={15} /> : <WifiOff size={15} />}
                        {currentOffline ? 'حذف النسخة' : 'حفظ دون نت'}
                      </button>
                    </div>

                    <div>
                      <p className="mb-2 text-[10px] font-bold text-white/45">تنزيل</p>
                      <button
                        type="button"
                        disabled={!!player.isStream}
                        onClick={() => void downloadDirect(player.audioUrl, `${player.title} - ${player.reciterName}`, !!player.isStream)}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-black disabled:opacity-35"
                      >
                        <ArrowDownToLine size={15} /> تنزيل الملف
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <section className="mt-6">
          <div className="grid gap-2 rounded-3xl border border-mushaf-border/35 bg-white p-2 shadow-sm sm:grid-cols-2 lg:grid-cols-7">
            {([
              ['quran', 'القرآن الكريم'],
              ['alafasy', 'روايات العفاسي'],
              ['ruqyah', 'الرُّقية الشرعية'],
              ['khutbah', 'الخطب والدروس'],
              ['sunnah', 'كتب السنة'],
              ['radios', 'الإذاعات'],
              ['playlists', 'قوائمي'],
            ] as Array<[TabKey, string]>).map(([tab, label]) => {
              const active = activeTab === tab

              return (
                <button
                  type="button"
                  key={tab}
                  onClick={() => {
                    libraryRequestRef.current += 1
                    setLibraryLoading(false)
                    if (tab === 'alafasy') appAudio.element()?.pause()
                    setActiveTab(tab)
                    setLibraryLimit(30)
                    setSearch('')
                    setShowRiwayat(false)
                    setShowReciters(false)
                    setShowSurahs(false)

                    if (tab === 'ruqyah' || tab === 'khutbah' || tab === 'sunnah') {
                      setKhutbahScholarId('')
                      setKhutbahHasMore(false)
                      setSelectedSunnahBookId(null)
                      setLibraryItems([])
                      void loadLibraryContent(tab)
                    }
                  }}
                  className={`flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-black transition ${
                    active ? 'bg-mushaf-teal text-white shadow-md' : 'text-mushaf-dark hover:bg-mushaf-paper'
                  }`}
                >
                  <SectionIcon type={tab} />{label}
                </button>
              )
            })}
          </div>
        </section>

        {error && (
          <div className="mt-5 rounded-2xl border border-red-100 bg-red-50 p-4 text-center text-sm font-bold text-red-700">
            {error}
            <button type="button" onClick={() => void loadBaseLibrary()} className="mr-3 underline">إعادة تحميل القوائم</button>
          </div>
        )}

        {activeTab === 'quran' ? (
          <>
            <section className="mt-7 rounded-3xl border border-mushaf-border/35 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h2 className="text-lg font-black text-mushaf-dark">القرآن الكريم</h2>
                  <p className="mt-1 text-xs text-gray-500">اختر الرواية ← القارئ ← السورة، ثم اختر التشغيل أو التنزيل أو الحفظ دون إنترنت.</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <ActionButton
                    icon={zipBusy ? <Loader2 className="animate-spin" size={16} /> : <FileArchive size={16} />}
                    label={batchKind === 'zip' ? `جاري تجهيز ZIP ${arabicDigits(quranZipProgress)}%` : 'تحميل المصحف ZIP'}
                    onClick={downloadQuranZip}
                    disabled={zipBusy || !selectedReciter || !selectedMoshaf || !availableSurahs.length}
                  />

                  <ActionButton
                    icon={batchKind === 'offline' ? <Loader2 className="animate-spin" size={16} /> : <WifiOff size={16} />}
                    label={batchKind === 'offline' ? `حفظ التلاوات ${arabicDigits(quranZipProgress)}%` : 'حفظ المصحف دون نت'}
                    onClick={saveWholeQuranOffline}
                    disabled={zipBusy || !selectedReciter || !selectedMoshaf || !availableSurahs.length}
                  />

                  {zipBusy && (
                    <button type="button" onClick={stopQuranBatch} className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                      إيقاف التنزيل
                    </button>
                  )}
                </div>
              </div>

              {zipBusy && (
                <div className="mt-4">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-bold text-gray-500">
                    <span>{batchStatus || 'تجهيز ملفات الصوت'}</span>
                    <span>{arabicDigits(quranZipProgress)}%</span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-mushaf-paper">
                    <div className="h-full rounded-full bg-mushaf-gold transition-all" style={{ width: `${quranZipProgress}%` }} />
                  </div>
                </div>
              )}
            </section>

            <section className="mt-6">
              <div className="mb-3 flex items-end justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-mushaf-teal font-black text-white">١</div>
                  <div>
                    <h2 className="font-black text-mushaf-dark">اختر الرواية</h2>
                    <p className="mt-1 text-xs text-gray-500">الروايات المتاحة في المصدر الصوتي</p>
                  </div>
                </div>

                {selectedRiwaya && (
                  <span className="rounded-xl bg-mushaf-teal/10 px-3 py-2 text-xs font-black text-mushaf-teal">{selectedRiwaya.name}</span>
                )}
              </div>

              <button
                type="button"
                onClick={() => { setShowRiwayat(value => !value); setShowReciters(false); setShowSurahs(false) }}
                className={`flex w-full items-center justify-between gap-3 rounded-2xl border bg-white p-4 text-right shadow-sm transition ${
                  showRiwayat ? 'border-mushaf-teal ring-2 ring-mushaf-teal/10' : 'border-mushaf-border/40 hover:border-mushaf-teal'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-mushaf-gold/20 bg-mushaf-paper text-mushaf-gold"><BookOpen size={23} /></div>
                  <div className="min-w-0">
                    <p className="mb-1 text-xs font-bold text-gray-400">الرواية</p>
                    <p className="truncate font-black text-mushaf-dark">{selectedRiwaya?.name || 'اختر الرواية'}</p>
                  </div>
                </div>
                <ChevronDown size={21} className={`text-mushaf-teal transition ${showRiwayat ? 'rotate-180' : ''}`} />
              </button>

              {showRiwayat && (
                <div className="mt-3 rounded-3xl border border-mushaf-border/40 bg-white p-3 shadow-lg">
                  <div className="relative mb-3">
                    <Search size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      value={riwayaSearch}
                      onChange={(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setRiwayaSearch(event.target.value)}
                      placeholder="ابحث عن رواية..."
                      className="w-full rounded-2xl bg-mushaf-paper py-3 pl-4 pr-11 text-sm font-bold outline-none"
                    />
                  </div>

                  <div className="grid max-h-80 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                    {filteredRiwayat.map(riwaya => {
                      const active = selectedRiwaya?.id === riwaya.id
                      return (
                        <button
                          type="button"
                          key={riwaya.id}
                          onClick={() => selectRiwaya(riwaya)}
                          className={`flex items-center justify-between gap-2 rounded-2xl border p-3 text-right transition ${
                            active
                              ? 'border-mushaf-teal bg-mushaf-teal text-white shadow-md'
                              : 'border-mushaf-border/30 bg-white text-mushaf-dark hover:border-mushaf-teal hover:bg-mushaf-teal/5'
                          }`}
                        >
                          <span className="text-sm font-bold leading-relaxed">{riwaya.name}</span>
                          {active && <Check size={18} />}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </section>

            <section className="mt-7">
              <div className="mb-3 flex items-end justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-2xl font-black ${selectedRiwaya ? 'bg-mushaf-gold text-white' : 'bg-gray-200 text-gray-400'}`}>٢</div>
                  <div>
                    <h2 className="font-black text-mushaf-dark">اختر القارئ</h2>
                    <p className="mt-1 text-xs text-gray-500">يتم عرض القراء الذين لديهم تسجيل فعلي لهذه الرواية</p>
                  </div>
                </div>

                {selectedReciter && (
                  <span className="rounded-xl bg-mushaf-teal/10 px-3 py-2 text-xs font-black text-mushaf-teal">{arabicDigits(reciters.length)} {countLabel(reciters.length, 'قارئ', 'قارئان', 'قراء', 'قارئًا')}</span>
                )}
              </div>

              <button
                type="button"
                disabled={!selectedRiwaya || recitersLoading}
                onClick={() => { setRecitersRequested(true); setShowReciters(value => !value); setShowRiwayat(false); setShowSurahs(false) }}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-mushaf-border/40 bg-white p-4 text-right shadow-sm transition hover:border-mushaf-teal disabled:cursor-not-allowed disabled:opacity-50"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="h-12 w-12 shrink-0"><AudioAvatar size="sm" playing={isPlaying} /></div>
                  <div className="min-w-0">
                    <p className="mb-1 text-xs font-bold text-gray-400">القارئ</p>
                    <p className="truncate font-black text-mushaf-dark">{recitersLoading ? 'جاري تحميل القراء...' : selectedReciter?.name || 'اختر القارئ'}</p>
                  </div>
                </div>

                {recitersLoading
                  ? <Loader2 className="animate-spin text-mushaf-teal" size={20} />
                  : <ChevronDown size={21} className={`text-mushaf-teal transition ${showReciters ? 'rotate-180' : ''}`} />}
              </button>

              {showReciters && selectedRiwaya && (
                <div className="mt-3 rounded-3xl border border-mushaf-border/40 bg-white p-3 shadow-lg">
                  <div className="relative mb-3">
                    <Search size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      value={search}
                      onChange={(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setSearch(event.target.value); setReciterLimit(24) }}
                      placeholder="ابحث باسم الشيخ..."
                      className="w-full rounded-2xl bg-mushaf-paper py-3 pl-4 pr-11 text-sm font-bold outline-none"
                    />
                  </div>

                  <div className="grid max-h-[560px] grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3 lg:grid-cols-5">
                    {visibleReciters.slice(0, reciterLimit).map(reciter => {
                      const active = selectedReciter?.id === reciter.id

                      return (
                        <div key={reciter.id} className={`rounded-3xl border bg-white p-3 transition-all ${active ? 'border-mushaf-gold shadow-lg ring-2 ring-mushaf-gold/10' : 'border-mushaf-border/30 hover:border-mushaf-teal hover:shadow-md'}`}>
                          <button type="button" onClick={() => selectReciter(reciter)} className="w-full text-right">
                            <div className="relative aspect-square overflow-hidden rounded-2xl bg-mushaf-paper">
                              <AudioAvatar playing={active && isPlaying} size="md" />
                              {active && (
                                <div className="absolute inset-0 flex items-end justify-start bg-mushaf-teal/15 p-2">
                                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-mushaf-teal text-white shadow-lg"><Check size={18} /></span>
                                </div>
                              )}
                            </div>
                            <p className="mt-3 line-clamp-2 font-black text-sm text-mushaf-dark">{reciter.name}</p>
                          </button>
                        </div>
                      )
                    })}
                  </div>

                  {visibleReciters.length === 0 && <div className="py-10 text-center font-bold text-gray-400">لا يوجد قارئ بهذا الاسم.</div>}
                  {visibleReciters.length > reciterLimit && (
                    <button type="button" onClick={() => setReciterLimit(value => value + 24)} className="mt-3 w-full rounded-2xl bg-mushaf-paper py-3 text-sm font-black text-mushaf-teal">
                      عرض المزيد من القراء ({arabicDigits(visibleReciters.length - reciterLimit)} متبقٍ)
                    </button>
                  )}
                </div>
              )}
            </section>

            <section className="mt-7">
              <div className="mb-3 flex items-end justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-2xl font-black ${selectedReciter ? 'bg-mushaf-teal text-white' : 'bg-gray-200 text-gray-400'}`}>٣</div>
                  <div>
                    <h2 className="font-black text-mushaf-dark">السور</h2>
                    <p className="mt-1 text-xs text-gray-500">تشغيل • تنزيل • حفظ دون إنترنت</p>
                  </div>
                </div>

                {selectedMoshaf && (
                  <span className="rounded-xl bg-mushaf-teal/10 px-3 py-2 text-xs font-black text-mushaf-teal">{arabicDigits(availableSurahs.length)} {countLabel(availableSurahs.length, 'سورة', 'سورتان', 'سور', 'سورة')}</span>
                )}
              </div>

              <button
                type="button"
                disabled={!selectedReciter || !selectedMoshaf}
                onClick={() => { setShowSurahs(value => !value); setShowReciters(false); setShowRiwayat(false) }}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-mushaf-border/40 bg-white p-4 text-right shadow-sm transition hover:border-mushaf-teal disabled:cursor-not-allowed disabled:opacity-50"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-mushaf-gold/20 bg-mushaf-paper text-mushaf-gold"><BookOpen size={23} /></div>
                  <div className="min-w-0">
                    <p className="mb-1 text-xs font-bold text-gray-400">السورة</p>
                    <p className="truncate font-black text-mushaf-dark">{selectedSurah?.name || 'اختر السورة'}</p>
                  </div>
                </div>
                <ChevronDown size={21} className={`text-mushaf-teal transition ${showSurahs ? 'rotate-180' : ''}`} />
              </button>

              {showSurahs && selectedReciter && selectedMoshaf && (
                <div className="mt-3 rounded-3xl border border-mushaf-border/40 bg-white p-3 shadow-lg">
                  <div className="relative mb-3">
                    <Search size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      value={surahSearch}
                      onChange={(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setSurahSearch(event.target.value); setSurahLimit(30) }}
                      placeholder="ابحث باسم السورة..."
                      className="w-full rounded-2xl bg-mushaf-paper py-3 pl-4 pr-11 text-sm font-bold outline-none"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {visibleSurahs.slice(0, surahLimit).map(surah => {
                      const active = selectedSurah?.id === surah.id
                      const playing = player?.kind === 'quran' &&
                        player.surahId === surah.id &&
                        player.reciterId === selectedReciter.id
                      const currentItem = quranQueue.find(entry => entry.surahId === surah.id)
                      const currentKey = currentItem ? offlineKeyFor(currentItem) : ''
                      const saved = !!currentKey && (
                        offlineKeys.has(currentKey) ||
                        sharedQuranUrls.has(currentItem?.audioUrl || '')
                      )
                      const busy = offlineBusyKey === currentKey

                      return (
                        <div key={surah.id} className={`rounded-2xl border p-3 transition ${active ? 'border-mushaf-gold bg-mushaf-gold/5 shadow-md' : 'border-mushaf-border/30 bg-white hover:border-mushaf-teal'}`}>
                          <div className="flex items-center gap-3">
                            <button type="button" onClick={() => void playSurah(surah)} className="flex min-w-0 flex-1 items-center gap-3 text-right">
                              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-black ${active ? 'bg-mushaf-gold text-white' : 'bg-mushaf-paper text-mushaf-teal'}`}>{arabicDigits(surah.id)}</div>
                              <div className="min-w-0">
                                <p className="truncate font-black text-mushaf-dark">{surah.name}</p>
                                <p className="mt-1 text-[11px] text-gray-400">{surah.makkia ? 'مكية' : 'مدنية'}</p>
                              </div>
                            </button>

                            <div className="flex items-center gap-1">
                              <button type="button" onClick={() => void playSurah(surah)} className={`flex h-10 w-10 items-center justify-center rounded-full ${playing && isPlaying ? 'bg-mushaf-teal text-white' : 'bg-mushaf-paper text-mushaf-teal'}`} title="تشغيل">
                                {playing && isPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  if (currentItem) void downloadDirect(currentItem.audioUrl, `${surah.name} - ${selectedReciter.name}`)
                                }}
                                className="flex h-10 w-10 items-center justify-center rounded-full bg-mushaf-paper text-mushaf-gold"
                                title="تنزيل على الجهاز"
                              >
                                <Download size={17} />
                              </button>

                              <button
                                type="button"
                                disabled={busy || zipBusy || offlineBusyKey !== null}
                                onClick={() => {
                                  if (!currentItem) return
                                  if (saved) void removeOfflinePlayer(currentItem)
                                  else void saveOfflinePlayer(currentItem)
                                }}
                                className={`flex h-10 w-10 items-center justify-center rounded-full ${saved ? 'bg-mushaf-gold text-white' : 'bg-mushaf-paper text-mushaf-teal'}`}
                                title={saved ? 'محفوظ دون إنترنت' : 'حفظ دون إنترنت'}
                              >
                                {busy ? <Loader2 size={16} className="animate-spin" /> : saved ? <Check size={16} /> : <WifiOff size={16} />}
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  if (!currentItem) return
                                  const result = addToPlaylist(currentItem)
                                  notify(result.added ? `اتضافت «${surah.name}» لقائمة «${result.name}»` : `«${surah.name}» موجودة بالفعل في «${result.name}»`)
                                }}
                                className="flex h-10 w-10 items-center justify-center rounded-full bg-mushaf-paper text-mushaf-teal"
                                title="إضافة لقائمة التشغيل"
                              >
                                <ListPlus size={16} />
                              </button>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  {visibleSurahs.length > surahLimit && (
                    <button type="button" onClick={() => setSurahLimit(value => value + 30)} className="mt-3 w-full rounded-2xl bg-mushaf-paper py-3 text-sm font-black text-mushaf-teal">
                      عرض المزيد من السور ({arabicDigits(visibleSurahs.length - surahLimit)} متبقية)
                    </button>
                  )}
                </div>
              )}
            </section>
          </>
        ) : activeTab === 'alafasy' ? (
          <AlafasyRiwayatContent embedded />
        ) : (
          <>
            {activeTab === 'playlists' && (
              <section className="mt-7 space-y-5">
                <div className="rounded-[2rem] border border-mushaf-gold/20 bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-mushaf-paper text-mushaf-gold"><ListMusic size={24} /></div>
                    <div>
                      <h2 className="text-xl font-black text-mushaf-dark">الأكثر استماعًا</h2>
                      <p className="mt-1 text-xs text-gray-500">أكثر ما سمعته، محفوظ على جهازك فقط.</p>
                    </div>
                  </div>
                  {topPlays.length === 0 ? (
                    <p className="mt-4 rounded-2xl bg-mushaf-paper p-4 text-center text-sm font-bold text-gray-500">لسه مفيش استماع متسجّل. شغّل أي سورة أو مقطع وهيظهر هنا.</p>
                  ) : (
                    <div className="mt-4 grid gap-2">
                      {topPlays.map((entry, idx) => (
                        <div key={entry.item.audioUrl} className="flex items-center gap-3 rounded-2xl border border-mushaf-border/30 bg-white p-3">
                          <button type="button" onClick={() => void startPlayer(entry.item, topPlays.map(e => e.item), idx)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mushaf-paper text-mushaf-teal" title="تشغيل">
                            <Play size={17} fill="currentColor" />
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-black text-mushaf-dark">{entry.item.title}</p>
                            <p className="mt-0.5 truncate text-[11px] text-gray-400">{entry.item.reciterName}</p>
                          </div>
                          <span className="shrink-0 rounded-xl bg-mushaf-teal/10 px-3 py-1.5 text-xs font-black text-mushaf-teal">{arabicDigits(entry.count)} {countLabel(entry.count, 'مرة', 'مرتان', 'مرات', 'مرة')}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-[2rem] border border-mushaf-border/35 bg-white p-5 shadow-sm sm:p-6">
                  <h2 className="text-xl font-black text-mushaf-dark">قوائم التشغيل الخاصة بي</h2>
                  <p className="mt-1 text-xs leading-6 text-gray-500">اجمع سورك المفضلة في قوائم، على جهازك فقط. من تبويب القرآن اضغط زرار الإضافة جنب أي سورة، وتروح لآخر قائمة استخدمتها.</p>

                  <div className="mt-4 flex gap-2">
                    <input
                      value={newPlaylistName}
                      onChange={(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setNewPlaylistName(event.target.value)}
                      placeholder="اسم قائمة جديدة (مثال: ورد الفجر)"
                      className="min-w-0 flex-1 rounded-2xl bg-mushaf-paper px-4 py-3 text-sm font-bold outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const name = newPlaylistName.trim()
                        if (!name) { notify('اكتب اسم القائمة الأول'); return }
                        setPlaylists(createPlaylist(name))
                        setNewPlaylistName('')
                        notify(`اتعملت قائمة «${name}»`)
                      }}
                      className="shrink-0 rounded-2xl bg-mushaf-teal px-5 py-3 text-sm font-bold text-white"
                    >أنشئ</button>
                  </div>

                  {playlists.length === 0 ? (
                    <p className="mt-4 rounded-2xl bg-mushaf-paper p-4 text-center text-sm font-bold text-gray-500">مفيش قوائم لسه. أنشئ واحدة، أو ضيف أي سورة من تبويب القرآن وهتتعمل «قائمتي» لوحدها.</p>
                  ) : (
                    <div className="mt-4 grid gap-3">
                      {playlists.map(list => (
                        <div key={list.id} className="rounded-2xl border border-mushaf-border/30 bg-white p-4">
                          <div className="flex items-center gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-black text-mushaf-dark">{list.name}</p>
                              <p className="mt-0.5 text-[11px] text-gray-400">{arabicDigits(list.items.length)} {countLabel(list.items.length, 'مقطع', 'مقطعان', 'مقاطع', 'مقطعًا')}</p>
                            </div>
                            <button
                              type="button"
                              disabled={!list.items.length}
                              onClick={() => void startPlayer(list.items[0], list.items, 0)}
                              className="flex items-center gap-1.5 rounded-xl bg-mushaf-teal px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
                            ><Play size={14} fill="currentColor" />شغّل الكل</button>
                            <button
                              type="button"
                              onClick={() => { setPlaylists(deletePlaylist(list.id)); notify(`اتحذفت قائمة «${list.name}»`) }}
                              className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600"
                              title="حذف القائمة"
                            ><Trash2 size={15} /></button>
                          </div>
                          {list.items.length > 0 && (
                            <div className="mt-3 grid gap-1.5">
                              {list.items.map((item, idx) => (
                                <div key={`${item.audioUrl}-${idx}`} className="flex items-center gap-2 rounded-xl bg-mushaf-paper px-3 py-2">
                                  <button type="button" onClick={() => void startPlayer(item, list.items, idx)} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-mushaf-teal" title="تشغيل">
                                    <Play size={14} fill="currentColor" />
                                  </button>
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-bold text-mushaf-dark">{item.title}</p>
                                    <p className="truncate text-[10px] text-gray-400">{item.reciterName}</p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setPlaylists(removeFromPlaylist(list.id, idx))}
                                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-400 hover:text-red-500"
                                    title="إزالة من القائمة"
                                  ><X size={14} /></button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            {activeTab === 'radios' && (
              <section className="mt-7">
                <div className="rounded-[2rem] border border-mushaf-gold/20 bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-mushaf-paper text-mushaf-gold"><Radio size={24} /></div>
                    <div>
                      <h2 className="text-xl font-black text-mushaf-dark">الإذاعات القرآنية</h2>
                      <p className="mt-1 text-xs leading-6 text-gray-500">{radios.length ? `${arabicDigits(radios.length)} ${countLabel(radios.length, 'إذاعة', 'إذاعتان', 'إذاعات', 'إذاعة')} ببث مباشر — اضغط للاستماع.` : 'جارٍ تحميل الإذاعات أو تعذر الوصول إليها الآن.'}</p>
                    </div>
                  </div>
                  <div className="relative mt-4">
                    <Search size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input value={search} onChange={(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setSearch(event.target.value)} placeholder="ابحث عن إذاعة..." className="w-full rounded-2xl bg-mushaf-paper py-3 pl-4 pr-11 text-sm font-bold outline-none" aria-label="البحث في الإذاعات" />
                  </div>
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {radios.filter(radio => !search.trim() || normalizeArabic(radio.name).includes(normalizeArabic(search))).map(radio => {
                    const item: PlayerItem = { kind: 'library', title: radio.name, subtitle: 'إذاعة قرآنية — بث مباشر', audioUrl: radio.url, reciterName: radio.name, libraryId: `radio-${radio.id}`, sourceName: 'الإذاعات القرآنية', isStream: true }
                    const playing = player?.kind === 'library' && player.libraryId === item.libraryId
                    const queue = radios.map(entry => ({ kind: 'library' as const, title: entry.name, subtitle: 'إذاعة قرآنية — بث مباشر', audioUrl: entry.url, reciterName: entry.name, libraryId: `radio-${entry.id}`, sourceName: 'الإذاعات القرآنية', isStream: true }))
                    return (
                      <button key={radio.id} type="button" onClick={() => playing ? void togglePlayer() : void startPlayer(item, queue, radios.findIndex(entry => entry.id === radio.id))}
                        className={`flex items-center gap-3 rounded-2xl border p-3 text-right shadow-sm transition ${playing ? 'border-mushaf-gold bg-mushaf-paper ring-2 ring-mushaf-gold/10' : 'border-mushaf-border/30 bg-white hover:border-mushaf-teal'}`}>
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mushaf-teal text-white">{playing && isPlaying ? <Pause size={17} /> : <Play size={17} />}</span>
                        <span className="min-w-0 flex-1 truncate text-sm font-black text-mushaf-dark">{radio.name}</span>
                        <Radio size={16} className="shrink-0 text-mushaf-gold" />
                      </button>
                    )
                  })}
                </div>
              </section>
            )}

            {activeTab === 'ruqyah' && (
              <section className="mt-7">
                <div className="rounded-[2rem] border border-mushaf-gold/20 bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <p className="text-xs font-black text-mushaf-gold">مكتبة الرُّقية الشرعية</p>
                      <h2 className="mt-1 text-2xl font-black text-mushaf-dark">اختر قارئ الرقية</h2>
                      <p className="mt-2 text-sm leading-7 text-gray-500">تسجيلات بشرية منشورة مجانًا من مصدر Quran TV، مع اختيار قارئ مستقل وتشغيله مباشرة من مشغل سميع العلوي.</p>
                    </div>
                    <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-mushaf-paper text-mushaf-gold"><Sparkles size={30} /></div>
                  </div>
                </div>

                {libraryLoading ? (
                  <div className="flex flex-col items-center justify-center gap-3 py-16 text-mushaf-teal">
                    <Loader2 size={36} className="animate-spin" />
                    <p className="font-black">جاري تحميل القراء...</p>
                  </div>
                ) : libraryUnavailable ? (
                  <div className="mt-5 rounded-3xl border border-amber-200 bg-amber-50 p-7 text-center">
                    <p className="font-black text-amber-800">{libraryError || 'تعذر تحميل الرقية حاليًا.'}</p>
                  </div>
                ) : (
                  <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {libraryItems.filter(item => item.section === 'ruqyah').map(item => {
                      const active = selectedRuqyahId === item.id
                      const playing = player?.kind === 'library' && player.libraryId === item.id

                      const libraryPlayer: PlayerItem = {
                        kind: 'library',
                        title: item.title,
                        subtitle: item.subtitle,
                        audioUrl: item.audioUrl,
                        reciterName: item.authorName || item.subtitle,
                        libraryId: item.id,
                        sourceName: item.sourceName,
                      }

                      const saved = offlineKeys.has(offlineKeyFor(libraryPlayer))
                      const busy = offlineBusyKey === offlineKeyFor(libraryPlayer)

                      return (
                        <article key={item.id} className={`group overflow-hidden rounded-[1.8rem] border bg-white p-4 shadow-sm transition ${active ? 'border-mushaf-gold ring-2 ring-mushaf-gold/10' : 'border-mushaf-border/30 hover:border-mushaf-teal'}`}>
                          <button type="button" onClick={() => setSelectedRuqyahId(item.id)} className="w-full text-right">
                            <div className="flex items-center gap-3">
                              <div className="h-16 w-16 shrink-0"><AudioAvatar size="player" playing={playing && isPlaying} /></div>
                              <div className="min-w-0 flex-1">
                                <p className="text-[10px] font-black text-mushaf-gold">رقية شرعية</p>
                                <h3 className="mt-1 truncate text-base font-black text-mushaf-dark">{item.authorName || item.subtitle}</h3>
                                <p className="mt-1 text-[11px] text-gray-400">{item.sourceName}{saved ? ' · محفوظ دون نت' : ''}</p>
                              </div>
                            </div>
                          </button>

                          <div className="mt-4 flex items-center gap-2">
                            <button type="button" onClick={() => void playLibraryItem(item)} className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-mushaf-teal py-3 text-xs font-black text-white">
                              {playing && isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
                              {playing && isPlaying ? 'إيقاف' : 'تشغيل الرقية'}
                            </button>

                            <button type="button" onClick={() => void downloadDirect(item.audioUrl, `الرقية الشرعية - ${item.authorName || item.subtitle}`)} className="flex h-11 w-11 items-center justify-center rounded-2xl bg-mushaf-paper text-mushaf-gold" title="تنزيل">
                              <Download size={16} />
                            </button>

                            <button
                              type="button"
                              disabled={busy || zipBusy || offlineBusyKey !== null}
                              onClick={() => saved ? void removeOfflinePlayer(libraryPlayer) : void saveOfflinePlayer(libraryPlayer)}
                              className={`flex h-11 w-11 items-center justify-center rounded-2xl disabled:opacity-40 ${saved ? 'bg-mushaf-gold text-white' : 'bg-mushaf-paper text-mushaf-teal'}`}
                              aria-label={saved ? 'حذف النسخة المحفوظة من الرقية' : 'حفظ الرقية دون إنترنت'}
                            >
                              {busy ? <Loader2 size={16} className="animate-spin" /> : saved ? <Check size={16} /> : <WifiOff size={16} />}
                            </button>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                )}

                {!libraryLoading && !libraryUnavailable && selectedRuqyahId && (
                  <div className="mt-4 rounded-2xl border border-mushaf-teal/10 bg-mushaf-teal/5 px-4 py-3 text-xs font-bold text-mushaf-teal">
                    القارئ المحدد: {libraryItems.find(item => item.id === selectedRuqyahId)?.authorName || '—'} — اضغط تشغيل لبدء الرقية.
                  </div>
                )}
              </section>
            )}

            {activeTab === 'sunnah' && (
              <section className="mt-7">
                <div className="rounded-[2rem] border border-mushaf-gold/20 bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                      <p className="text-xs font-black text-mushaf-gold">موسوعة السنة الصوتية</p>
                      <h2 className="mt-1 text-2xl font-black text-mushaf-dark">كتب الحديث المتاحة صوتيًا</h2>
                      <p className="mt-2 text-sm leading-7 text-gray-500">تضم المكتبة مجموعات حديثية مجانية متاحة عبر Hadith.to، ومعها مواد صوتية إضافية من المصادر المفتوحة عندما تكون متوفرة.</p>
                    </div>

                    {selectedSunnahBookId && (
                      <button
                        type="button"
                        onClick={() => {
                          libraryRequestRef.current += 1
                          setLibraryLoading(false)
                          setSelectedSunnahBookId(null)
                          setLibraryItems([])
                          setSunnahHasMore(false)
                          setSunnahNextStart(1)
                        }}
                        className="inline-flex items-center gap-2 rounded-2xl bg-mushaf-paper px-4 py-3 text-xs font-black text-mushaf-teal"
                      >
                        <ArrowRight size={16} /> كل الكتب
                      </button>
                    )}
                  </div>
                </div>

                {libraryLoading ? (
                  <div className="flex flex-col items-center justify-center gap-3 py-16 text-mushaf-teal">
                    <Loader2 size={36} className="animate-spin" />
                    <p className="font-black">جاري تجهيز المكتبة الصوتية...</p>
                  </div>
                ) : libraryUnavailable ? (
                  <div className="mt-5 rounded-3xl border border-amber-200 bg-amber-50 p-7 text-center">
                    <p className="font-black text-amber-800">{libraryError || 'تعذر تحميل كتب السنة.'}</p>
                  </div>
                ) : !selectedSunnahBookId ? (
                  <>
                    <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {sunnahBooks.map(book => (
                        <button
                          key={book.id}
                          type="button"
                          onClick={() => {
                            setSelectedSunnahBookId(book.id)
                            setSearch('')
                            setSunnahNextStart(1)
                            setSunnahHasMore(false)
                            void loadLibraryContent('sunnah', book.id, 1, false)
                          }}
                          className="rounded-[1.8rem] border border-mushaf-border/30 bg-white p-5 text-right shadow-sm transition hover:-translate-y-0.5 hover:border-mushaf-teal hover:shadow-md"
                        >
                          <div className="flex items-center gap-3">
                            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-mushaf-paper text-mushaf-gold"><BookOpen size={25} /></div>
                            <div className="min-w-0 flex-1">
                              <h3 className="truncate text-base font-black text-mushaf-dark">{book.name}</h3>
                              <p className="mt-1 text-[11px] text-gray-400">{book.records ? `${arabicDigits(book.records)} ${countLabel(book.records, 'حديث', 'حديثان', 'أحاديث', 'حديثًا')}` : 'مجموعة حديثية'}</p>
                            </div>
                          </div>

                          <div className="mt-4 flex flex-wrap gap-2">
                            <span className="rounded-full bg-mushaf-teal/10 px-2.5 py-1 text-[10px] font-black text-mushaf-teal">مصدر مجاني</span>
                            {book.synthetic && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-black text-amber-700">صوت مُولَّد</span>}
                          </div>
                        </button>
                      ))}
                    </div>

                    {sunnahExtras.length > 0 && (
                      <div className="mt-7">
                        <div className="mb-3 flex items-center justify-between">
                          <div>
                            <p className="text-xs font-black text-mushaf-gold">مصادر إضافية</p>
                            <h3 className="mt-1 font-black text-mushaf-dark">سلاسل وقراءات حديثية مجانية</h3>
                          </div>
                          <span className="rounded-xl bg-mushaf-teal/10 px-3 py-2 text-xs font-black text-mushaf-teal">{arabicDigits(sunnahExtras.length)} {countLabel(sunnahExtras.length, 'مادة', 'مادتان', 'مواد', 'مادة')}</span>
                        </div>

                        <div className="grid gap-3 lg:grid-cols-2">
                          {sunnahExtras.slice(0, 30).map(item => (
                            <div key={item.id} className="rounded-3xl border border-mushaf-border/30 bg-white p-4 shadow-sm">
                              <div className="flex items-center gap-3">
                                <div className="h-14 w-14 shrink-0">
                                  <AudioAvatar size="player" playing={player?.kind === 'library' && player.libraryId === item.id && isPlaying} />
                                </div>

                                <div className="min-w-0 flex-1">
                                  <p className="line-clamp-2 font-black text-mushaf-dark">{item.title}</p>
                                  <p className="mt-1 truncate text-xs text-mushaf-teal">{item.authorName || item.subtitle}</p>
                                </div>

                                <button type="button" onClick={() => void playLibraryItem(item)} className="flex h-11 w-11 items-center justify-center rounded-full bg-mushaf-teal text-white">
                                  <Play size={17} fill="currentColor" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="mt-5">
                    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-xs font-bold text-gray-400">الكتاب المحدد</p>
                        <h3 className="mt-1 text-xl font-black text-mushaf-dark">{sunnahBooks.find(book => book.id === selectedSunnahBookId)?.name || selectedSunnahBookId}</h3>
                      </div>

                      <div className="relative w-full sm:max-w-sm">
                        <Search size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                          value={search}
                          onChange={(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setSearch(event.target.value)}
                          placeholder="ابحث في الأحاديث الصوتية..."
                          className="w-full rounded-2xl bg-white py-3 pl-4 pr-11 text-sm font-bold outline-none border border-mushaf-border/30"
                        />
                      </div>
                    </div>

                    {filteredLibraryItems.length === 0 ? (
                      <div className="rounded-3xl border border-dashed border-slate-300 bg-white py-14 text-center">
                        <Headphones size={30} className="mx-auto text-mushaf-teal" />
                        <p className="mt-3 font-black text-mushaf-dark">لا يوجد صوت مستقل متاح في هذه المجموعة حاليًا.</p>
                        <p className="mt-2 text-xs leading-6 text-gray-400">يمكنك فتح المجموعة الأخرى والعودة إلى قائمة الكتب.</p>
                      </div>
                    ) : (
                      <>
                        <div className="grid gap-3 lg:grid-cols-2">
                          {filteredLibraryItems.slice(0, libraryLimit).map(item => {
                            const playing = player?.kind === 'library' && player.libraryId === item.id

                            const libraryPlayer: PlayerItem = {
                              kind: 'library',
                              title: item.title,
                              subtitle: item.subtitle,
                              audioUrl: item.audioUrl,
                              reciterName: item.authorName || 'رواية صوتية',
                              libraryId: item.id,
                              sourceName: item.sourceName,
                              isStream: false,
                            }

                            const saved = offlineKeys.has(offlineKeyFor(libraryPlayer))
                            const busy = offlineBusyKey === offlineKeyFor(libraryPlayer)

                            return (
                              <article key={item.id} className={`rounded-3xl border bg-white p-4 shadow-sm transition ${playing ? 'border-mushaf-gold ring-2 ring-mushaf-gold/10' : 'border-mushaf-border/30'}`}>
                                <div className="flex items-center gap-3">
                                  <div className="h-14 w-14 shrink-0"><AudioAvatar size="player" playing={playing && isPlaying} /></div>
                                  <div className="min-w-0 flex-1">
                                    <h4 className="line-clamp-2 font-black text-mushaf-dark">{item.title}</h4>
                                    <p className="mt-1 text-xs font-bold text-mushaf-teal">حديث {arabicDigits(item.record || 0)}</p>
                                  </div>

                                  <button type="button" onClick={() => void playLibraryItem(item)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-mushaf-teal text-white">
                                    {playing && isPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
                                  </button>
                                </div>

                                <div className="mt-3 flex gap-2">
                                  <button type="button" onClick={() => void downloadDirect(item.audioUrl, item.title)} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-mushaf-paper py-2.5 text-xs font-black text-mushaf-gold">
                                    <Download size={15} /> تنزيل
                                  </button>

                                  <button
                                    type="button"
                                    disabled={busy || zipBusy || offlineBusyKey !== null}
                                    onClick={() => saved ? void removeOfflinePlayer(libraryPlayer) : void saveOfflinePlayer(libraryPlayer)}
                                    className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-black ${saved ? 'bg-mushaf-gold text-white' : 'bg-mushaf-paper text-mushaf-teal'}`}
                                  >
                                    <WifiOff size={15} /> {saved ? 'محفوظ دون نت' : 'حفظ دون نت'}
                                  </button>
                                </div>
                              </article>
                            )
                          })}
                        </div>

                        {filteredLibraryItems.length > libraryLimit && (
                          <button type="button" onClick={() => setLibraryLimit(value => value + 30)} className="mt-4 w-full rounded-2xl bg-mushaf-paper py-3 text-sm font-black text-mushaf-teal">
                            عرض المزيد ({arabicDigits(filteredLibraryItems.length - libraryLimit)} متبقٍ)
                          </button>
                        )}
                        {sunnahHasMore && (
                          <button
                            type="button"
                            onClick={() => { setLibraryLimit(value => value + 50); void loadLibraryContent('sunnah', selectedSunnahBookId || undefined, sunnahNextStart, true) }}
                            disabled={libraryLoading}
                            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-mushaf-border/30 bg-white py-3 text-sm font-black text-mushaf-teal disabled:opacity-50"
                          >
                            {libraryLoading ? <Loader2 size={17} className="animate-spin" /> : <ChevronDown size={17} />}
                            {libraryLoading ? 'جاري تحميل المزيد...' : 'تحميل ٥٠ حديثًا إضافيًا'}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'khutbah' && (
              <section className="mt-7">
                <div className="rounded-[2rem] border border-mushaf-gold/20 bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                      <p className="text-xs font-black text-mushaf-gold">أرشيف الخطب</p>
                      <h2 className="mt-1 text-2xl font-black text-mushaf-dark">مكتبة الخطب والدروس الصوتية</h2>
                      <p className="mt-2 text-sm leading-7 text-gray-500">اختر الشيخ لتصفح تسجيلاته المنشورة في إسلام ويب. يمكنك تنزيل الملف على الجهاز أو حفظه في التطبيق للاستماع دون إنترنت.</p>
                    </div>

                    <div className="relative w-full lg:max-w-sm">
                      <Search size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        value={search}
                        onChange={(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setSearch(event.target.value)}
                        placeholder="ابحث بعنوان الخطبة..."
                        className="w-full rounded-2xl bg-mushaf-paper py-3 pl-4 pr-11 text-sm font-bold outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="my-4 grid gap-3 sm:grid-cols-[1fr_auto]">
                  <label className="block text-sm font-bold text-mushaf-dark">
                    اختر الشيخ
                    <select
                      aria-label="اختر شيخ الخطب والدروس"
                      value={khutbahScholarId}
                      onChange={event => {
                        const id = event.target.value
                        setKhutbahScholarId(id)
                        setSearch('')
                        setLibraryItems([])
                        setKhutbahHasMore(false)
                        libraryRequestRef.current += 1
                        setLibraryLoading(false)
                        if (id) void loadLibraryContent('khutbah', id)
                      }}
                      className="mt-2 w-full rounded-2xl border border-mushaf-gold/25 bg-white p-3"
                    >
                      <option value="">اختر من {KHUTBAH_SCHOLARS.length} مشايخ</option>
                      {KHUTBAH_SCHOLARS.map(scholar => (
                        <option key={scholar.id} value={scholar.id}>{scholar.name}</option>
                      ))}
                    </select>
                  </label>

                  {khutbahScholarId && (
                    <a
                      href={KHUTBAH_SCHOLARS.find(scholar => scholar.id === khutbahScholarId)?.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="self-end rounded-xl border bg-white p-3 text-xs font-bold text-mushaf-teal"
                    >
                      صفحة الشيخ في المصدر
                    </a>
                  )}
                </div>

                {libraryLoading && !libraryItems.length ? (
                  <div className="flex flex-col items-center justify-center gap-3 py-16 text-mushaf-teal">
                    <Loader2 size={36} className="animate-spin" />
                    <p className="font-black">جاري تحميل أرشيف الخطب...</p>
                  </div>
                ) : libraryUnavailable ? (
                  <div className="mt-5 rounded-3xl border border-amber-200 bg-amber-50 p-7 text-center">
                    <p className="font-black text-amber-800">{libraryError || 'تعذر تحميل الخطب حاليًا.'}</p>
                    <button type="button" className="mt-3 underline" onClick={() => void loadLibraryContent('khutbah', khutbahScholarId)}>إعادة المحاولة</button>
                  </div>
                ) : filteredLibraryItems.length === 0 ? (
                  <div className="mt-5 rounded-3xl border border-dashed border-slate-300 bg-white py-14 text-center">
                    <Headphones size={30} className="mx-auto text-mushaf-teal" />
                    <p className="mt-3 font-black text-mushaf-dark">{khutbahScholarId ? 'لا توجد تسجيلات مطابقة في الصفحات المحملة. جرّب تحميل المزيد.' : 'اختر الشيخ لعرض الخطب والدروس.'}</p>
                  </div>
                ) : (
                  <div className="mt-5 grid gap-3 lg:grid-cols-2">
                    {filteredLibraryItems.slice(0, libraryLimit).map(item => {
                      const libraryPlayer: PlayerItem = {
                        kind: 'library',
                        title: item.title,
                        subtitle: item.subtitle,
                        audioUrl: item.audioUrl,
                        reciterName: item.authorName || 'تسجيل صوتي',
                        libraryId: item.id,
                        sourceName: item.sourceName,
                        isStream: false,
                      }

                      const playing = player?.kind === 'library' && player.libraryId === item.id
                      const saved = offlineKeys.has(offlineKeyFor(libraryPlayer))
                      const busy = offlineBusyKey === offlineKeyFor(libraryPlayer)

                      return (
                        <article key={item.id} className={`rounded-3xl border bg-white p-4 shadow-sm ${playing ? 'border-mushaf-gold ring-2 ring-mushaf-gold/10' : 'border-mushaf-border/30'}`}>
                          <div className="flex items-center gap-3">
                            <div className="h-14 w-14 shrink-0"><AudioAvatar size="player" playing={playing && isPlaying} /></div>

                            <div className="min-w-0 flex-1">
                              <h3 className="line-clamp-2 font-black text-mushaf-dark">{item.title}</h3>
                              <p className="mt-1 truncate text-xs font-bold text-mushaf-teal">{item.authorName || item.subtitle}</p>

                              <div className="mt-2 flex items-center gap-2 text-[10px] text-gray-400">
                                <Clock3 size={12} />{formatDuration(item.duration)}<span>•</span>
                                <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">{item.sourceName}</a>
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 grid grid-cols-4 gap-2">
                            <button type="button" onClick={() => void playLibraryItem(item)} className="flex items-center justify-center gap-1 rounded-xl bg-mushaf-teal py-2.5 text-white text-xs font-black col-span-2">
                              {playing && isPlaying ? <Pause size={15} /> : <Play size={15} />} تشغيل
                            </button>

                            <button type="button" onClick={() => void downloadDirect(item.audioUrl, item.title)} className="flex items-center justify-center rounded-xl bg-mushaf-paper text-mushaf-gold" title="تنزيل">
                              <Download size={15} />
                            </button>

                            <button
                              type="button"
                              disabled={busy || zipBusy || offlineBusyKey !== null}
                              onClick={() => saved ? void removeOfflinePlayer(libraryPlayer) : void saveOfflinePlayer(libraryPlayer)}
                              className={`flex items-center justify-center rounded-xl ${saved ? 'bg-mushaf-gold text-white' : 'bg-mushaf-paper text-mushaf-teal'}`}
                              title={saved ? 'حذف النسخة' : 'حفظ دون إنترنت'}
                            >
                              {saved ? <Check size={15} /> : <WifiOff size={15} />}
                            </button>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                )}

                {filteredLibraryItems.length > libraryLimit && (
                  <button type="button" onClick={() => setLibraryLimit(value => value + 30)} className="mx-auto mt-5 flex items-center gap-2 rounded-2xl bg-mushaf-paper px-6 py-3 text-sm font-black text-mushaf-teal">
                    عرض المزيد ({arabicDigits(filteredLibraryItems.length - libraryLimit)} متبقٍ)
                  </button>
                )}
                {khutbahScholarId && khutbahHasMore && (
                  <button
                    type="button"
                    disabled={libraryLoading}
                    onClick={() => { setLibraryLimit(value => value + 50); void loadLibraryContent('khutbah', khutbahScholarId, khutbahNextPage, true) }}
                    className="mx-auto mt-5 flex items-center gap-2 rounded-2xl bg-mushaf-teal px-6 py-3 text-sm font-bold text-white disabled:opacity-50"
                  >
                    {libraryLoading ? <Loader2 size={18} className="animate-spin" /> : <ChevronDown size={18} />}
                    تحميل المزيد من تسجيلات الشيخ
                  </button>
                )}
              </section>
            )}
          </>
        )}
      </main>

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-2xl border border-mushaf-gold/20 bg-[#0D383E] px-5 py-3 text-center text-sm font-black text-white shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  )
}