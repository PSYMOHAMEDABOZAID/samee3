const assert = require('node:assert/strict')
const test = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
let ts
try { ts = require('typescript') } catch { ts = require('/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript') }
const root = path.resolve(__dirname, '..')

// تحميل وحدات المكتبة الحقيقية مع بدائل خفيفة لـ React وFirestore فقط.
function loadLibrary() {
  const cache = new Map()
  const listeners = { catalog: 0, book: 0, lessons: 0 }
  const callbacks = {}
  const storage = new Map()
  const localStorage = {
    getItem: (key) => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, value) => storage.set(key, String(value)),
  }
  function load(relative) {
    const filename = path.resolve(root, relative)
    if (cache.has(filename)) return cache.get(filename)
    const source = fs.readFileSync(filename, 'utf8')
    const output = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
    }).outputText
    const exports = {}
    cache.set(filename, exports)
    vm.runInNewContext(output, {
      exports,
      URL,
      console,
      setTimeout,
      clearTimeout,
      window: {},
      localStorage,
      require: (name) => {
        if (name === 'react')
          return {
            useCallback: (fn) => fn,
            // يحاكي React: يعرض لقطة العميل فورًا ويحتفظ بالاشتراك للفحص.
            useSyncExternalStore: (subscribe, getSnapshot, getServerSnapshot) => {
              const state = getSnapshot()
              state.__subscribe = subscribe
              state.__server = getServerSnapshot
              return state
            },
          }
        if (name === 'firebase/firestore')
          return {
            collection: (_db, ...parts) => ({ parts }),
            doc: (_db, ...parts) => ({ parts }),
            onSnapshot: (ref, onNext, onError) => {
              const kind = ref.parts.length === 1 ? 'catalog' : ref.parts.length === 2 ? 'book' : 'lessons'
              listeners[kind] += 1
              callbacks[kind] = { onNext, onError }
              return () => {}
            },
          }
        if (name === '@/lib/firebase') return { db: {} }
        return load(path.relative(root, path.resolve(path.dirname(filename), `${name}.ts`)))
      },
    }, { filename })
    return exports
  }
  return { hooks: load('lib/islamic/use-managed-library.ts'), listeners, callbacks }
}

test('bundled book is ready instantly, before any Firestore response', () => {
  const { hooks, listeners } = loadLibrary()
  const state = hooks.useManagedBook('aq-lumat')
  assert.equal(state.ready, true)
  assert.equal(state.lessonsReady, true)
  assert.ok(state.book?.title)
  assert.equal(listeners.book, 0, 'no listener until subscribed, and rendering never waits for it')
  // لقطة الخادم أيضًا تحمل الكتاب المدمج فيُرسم في HTML مباشرة.
  assert.equal(state.__server().ready, true)
  assert.ok(state.__server().book?.title)
})

test('unknown custom book still waits, then resolves from Firestore', () => {
  const { hooks, callbacks } = loadLibrary()
  const state = hooks.useManagedBook('custom-book-1')
  assert.equal(state.ready, false)
  assert.equal(state.book, null)
  const unsubscribe = state.__subscribe(() => {})
  callbacks.book.onNext({ data: () => ({ title: 'كتاب مخصص', author: 'مؤلف' }) })
  callbacks.lessons.onNext({ docs: [] })
  const after = hooks.useManagedBook('custom-book-1')
  assert.equal(after.ready, true)
  assert.equal(after.book.title, 'كتاب مخصص')
  unsubscribe()
})

test('catalog shares one Firestore listener across mounts', () => {
  const { hooks, listeners, callbacks } = loadLibrary()
  const first = hooks.useManagedCatalog()
  assert.equal(first.ready, true)
  assert.ok(first.books.length >= 24)
  first.__subscribe(() => {})()
  hooks.useManagedCatalog().__subscribe(() => {})()
  hooks.useManagedCatalog().__subscribe(() => {})()
  assert.equal(listeners.catalog, 1)
  callbacks.catalog.onNext({ docs: [] })
  assert.equal(hooks.useManagedCatalog().error, '')
})
