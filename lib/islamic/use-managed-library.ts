'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { collection, doc, onSnapshot } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import {
  mergeLibraryBook,
  mergeLibraryCatalog,
  mergeLessons,
  type ManagedBook,
  type StoredRecord,
} from './managed-library'

/*
 * الأداء: الكتالوج المدمج في التطبيق (و/أو نسخة localStorage) يُعرض فورًا،
 * ومزامنة Firestore تتم في الخلفية (stale-while-revalidate) بدل حجب الصفحة
 * خلف مؤشر تحميل حتى يرد مستمعا الكتاب والدروس. القياس على الإنتاج أظهر أن
 * مجموعة islamicLibraryBooks فارغة أصلًا، فكانت الصفحة تنتظر رحلتين إلى
 * Firestore لتكتشف أنه لا جديد فوق الكتالوج المدمج.
 * كذلك يُشارك مستمع واحد للكتالوج بين كل صفحات المكتبة بدل فتح مستمع جديد
 * على المجموعة كاملة عند كل انتقال (الرئيسية ← المستوى ← المجال ← الكتاب).
 */

type CatalogState = { books: ManagedBook[]; ready: boolean; error: string }
type BookState = {
  id: string | null
  book: ManagedBook | null
  ready: boolean
  lessonsReady: boolean
  error: string
}

const CATALOG_KEY = 'samee3_library_catalog_v1'
const bookKey = (id: string) => `samee3_library_book_v1:${id}`
const SYNC_TIMEOUT_MS = 8000

function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null')
  } catch {
    return null
  }
}
function writeJsonIfChanged(key: string, value: unknown) {
  try {
    const text = JSON.stringify(value)
    if (localStorage.getItem(key) !== text) localStorage.setItem(key, text)
  } catch {}
}

/* ---------------- الكتالوج: مستمع واحد مشترك لكل الجلسة ---------------- */

const catalogServerState: CatalogState = { books: mergeLibraryCatalog([]), ready: true, error: '' }
let catalogState: CatalogState | null = null
let catalogStarted = false
const catalogListeners = new Set<() => void>()

function initialCatalogState(): CatalogState {
  const saved = typeof window === 'undefined' ? null : readJson(CATALOG_KEY)
  return {
    books: mergeLibraryCatalog(Array.isArray(saved) ? (saved as StoredRecord[]) : []),
    ready: true,
    error: '',
  }
}
function setCatalogState(next: CatalogState) {
  catalogState = next
  catalogListeners.forEach((listener) => listener())
}
function ensureCatalog() {
  if (catalogStarted || typeof window === 'undefined') return
  catalogStarted = true
  if (!catalogState) catalogState = initialCatalogState()
  let received = false
  const timer = setTimeout(() => {
    if (!received && catalogState && !catalogState.error)
      setCatalogState({
        ...catalogState,
        error: 'تُعرض المكتبة المحفوظة. تعذرت مزامنة التغييرات؛ أعد المحاولة عند عودة الاتصال.',
      })
  }, SYNC_TIMEOUT_MS)
  // مستمع واحد يبقى طوال الجلسة: التنقل بين صفحات المكتبة لا يعيد الاشتراك
  // في المجموعة كاملة ولا يعيد دمجها وكتابتها في localStorage كل مرة.
  onSnapshot(
    collection(db, 'islamicLibraryBooks'),
    (snapshot) => {
      received = true
      clearTimeout(timer)
      const records = snapshot.docs.map((item) => ({ id: item.id, data: item.data() }))
      writeJsonIfChanged(CATALOG_KEY, records)
      setCatalogState({ books: mergeLibraryCatalog(records), ready: true, error: '' })
    },
    () => {
      clearTimeout(timer)
      if (catalogState)
        setCatalogState({
          ...catalogState,
          ready: true,
          error: 'تعذّر تحديث المكتبة. تحقق من الاتصال ثم أعد تحميل الصفحة.',
        })
    },
  )
}

export function useManagedCatalog(): CatalogState {
  // دوال ثابتة حتى لا يعيد React الاشتراك (وفتح مستمع Firestore) كل رسم.
  const subscribe = useCallback((listener: () => void) => {
    catalogListeners.add(listener)
    ensureCatalog()
    return () => {
      catalogListeners.delete(listener)
    }
  }, [])
  const getSnapshot = useCallback(() => {
    if (!catalogState) catalogState = initialCatalogState()
    return catalogState
  }, [])
  return useSyncExternalStore(subscribe, getSnapshot, () => catalogServerState)
}

/* ------------- الكتاب والدروس: عرض فوري + مزامنة في الخلفية ------------- */

type BookEntry = {
  state: BookState
  raw: Record<string, unknown>
  lessons: StoredRecord[]
  hasLocal: boolean
  receivedBook: boolean
  receivedLessons: boolean
  started: boolean
  stop: Array<() => void>
  timer?: ReturnType<typeof setTimeout>
  listeners: Set<() => void>
}
const bookEntries = new Map<string, BookEntry>()
const bookServerStates = new Map<string, BookState>()
const emptyBookState: BookState = { id: null, book: null, ready: false, lessonsReady: false, error: '' }

function buildBook(id: string, raw: Record<string, unknown>, lessons: StoredRecord[]) {
  const book = mergeLibraryBook(id, raw)
  if (book) book.videos = mergeLessons(book.videos, lessons)
  return book
}

function createBookEntry(id: string): BookEntry {
  let raw: Record<string, unknown> = {}
  let lessons: StoredRecord[] = []
  let cached = false
  if (typeof window !== 'undefined') {
    const saved = readJson(bookKey(id)) as { raw?: unknown; lessons?: unknown } | null
    if (saved && typeof saved.raw === 'object' && saved.raw !== null && Array.isArray(saved.lessons)) {
      raw = saved.raw as Record<string, unknown>
      lessons = saved.lessons as StoredRecord[]
      cached = true
    }
  }
  const book = buildBook(id, raw, lessons)
  // كتاب مدمج في الكتالوج أو نسخة محفوظة = عرض فوري دون انتظار Firestore.
  // الحجب يبقى فقط لكتاب مخصص غير معروف محليًا.
  const hasLocal = !!book || cached
  return {
    state: { id, book, ready: hasLocal, lessonsReady: hasLocal, error: '' },
    raw,
    lessons,
    hasLocal,
    receivedBook: false,
    receivedLessons: false,
    started: false,
    stop: [],
    listeners: new Set(),
  }
}

function publishBook(id: string, entry: BookEntry, patch: Partial<BookState> = {}) {
  entry.state = {
    ...entry.state,
    ...patch,
    id,
    book: buildBook(id, entry.raw, entry.lessons),
  }
  entry.listeners.forEach((listener) => listener())
}

function ensureBook(id: string, entry: BookEntry) {
  if (entry.started || typeof window === 'undefined') return
  entry.started = true
  entry.receivedBook = false
  entry.receivedLessons = false
  const persist = () => writeJsonIfChanged(bookKey(id), { raw: entry.raw, lessons: entry.lessons })
  entry.timer = setTimeout(() => {
    if (!entry.receivedBook || !entry.receivedLessons)
      publishBook(id, entry, {
        ready: true,
        error: 'تُعرض النسخة المحفوظة من الكتاب والشرح. لم تكتمل المزامنة؛ تحقق من الاتصال قبل التعديل.',
      })
  }, SYNC_TIMEOUT_MS)
  entry.stop = [
    onSnapshot(
      doc(db, 'islamicLibraryBooks', id),
      (snapshot) => {
        entry.raw = snapshot.data() || {}
        entry.receivedBook = true
        persist()
        publishBook(id, entry, {
          ready: true,
          ...(entry.receivedLessons ? { error: '' } : {}),
        })
      },
      () =>
        publishBook(id, entry, {
          ready: true,
          error: 'تعذّر تحديث بيانات الكتاب. تحقق من الاتصال وأعد المحاولة.',
        }),
    ),
    onSnapshot(
      collection(db, 'islamicLibraryBooks', id, 'videos'),
      (snapshot) => {
        entry.lessons = snapshot.docs.map((item) => ({ id: item.id, data: item.data() }))
        entry.receivedLessons = true
        persist()
        publishBook(id, entry, {
          lessonsReady: true,
          ...(entry.receivedBook ? { error: '' } : {}),
        })
      },
      () =>
        publishBook(id, entry, {
          lessonsReady: false,
          error: 'تعذّر تحميل الدروس الحالية. أعد المحاولة قبل تعديلها.',
        }),
    ),
  ]
}

function stopBook(entry: BookEntry) {
  entry.stop.forEach((off) => off())
  entry.stop = []
  clearTimeout(entry.timer)
  entry.started = false
  // تبقى الحالة في الذاكرة: العودة للكتاب نفسه تعرضه فورًا ثم تُزامن خلفيًا.
}

export function useManagedBook(id: string | null): BookState {
  const subscribe = useCallback(
    (listener: () => void) => {
      if (!id) return () => {}
      let entry = bookEntries.get(id)
      if (!entry) {
        entry = createBookEntry(id)
        bookEntries.set(id, entry)
      }
      entry.listeners.add(listener)
      ensureBook(id, entry)
      return () => {
        entry.listeners.delete(listener)
        if (!entry.listeners.size) stopBook(entry)
      }
    },
    [id],
  )
  const getSnapshot = useCallback(() => {
    if (!id) return emptyBookState
    let entry = bookEntries.get(id)
    if (!entry) {
      entry = createBookEntry(id)
      bookEntries.set(id, entry)
    }
    return entry.state
  }, [id])
  return useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => {
      // على الخادم: الكتاب المدمج في الكتالوج يُرسم في HTML مباشرة،
      // فلا يرى المستخدم مؤشر تحميل أصلًا للكتب المعروفة.
      if (!id) return emptyBookState
      let state = bookServerStates.get(id)
      if (!state) {
        const book = buildBook(id, {}, [])
        state = { id, book, ready: !!book, lessonsReady: !!book, error: '' }
        bookServerStates.set(id, state)
      }
      return state
    },
  )
}
