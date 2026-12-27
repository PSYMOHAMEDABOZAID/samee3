const { test } = require('node:test')
const assert = require('node:assert/strict')
const load = require('./load-ts.cjs')
const {
  DEFAULT_MUSHAF_RIWAYA,
  SAMEE3_MUSHAF_RIWAYA_STORAGE_KEY,
  ensureSavedMushafRiwaya,
  readSavedMushafRiwaya,
  resolveMushafRiwaya,
  saveMushafRiwaya,
  planAutoHafsDownload,
} = load('lib/quran/mushaf-riwaya.ts')

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
  }
}

test('fresh open with no saved choice shows Hafs and saves it automatically', () => {
  const storage = fakeStorage()
  assert.equal(readSavedMushafRiwaya(storage), null)
  assert.equal(ensureSavedMushafRiwaya(storage), 'hafs')
  assert.equal(storage.map.get(SAMEE3_MUSHAF_RIWAYA_STORAGE_KEY), 'hafs')
  assert.equal(resolveMushafRiwaya(null, readSavedMushafRiwaya(storage)), 'hafs')
})

test('reopening keeps Hafs from the saved default', () => {
  const storage = fakeStorage()
  ensureSavedMushafRiwaya(storage)
  // فتح جديد: نفس التخزين، بلا باراميتر رواية في الرابط.
  assert.equal(ensureSavedMushafRiwaya(storage), 'hafs')
  assert.equal(resolveMushafRiwaya(null, readSavedMushafRiwaya(storage)), 'hafs')
  assert.equal(resolveMushafRiwaya('invalid', readSavedMushafRiwaya(storage)), 'hafs')
})

test('explicitly choosing another riwaya is saved and respected on reopen', () => {
  const storage = fakeStorage()
  ensureSavedMushafRiwaya(storage)
  saveMushafRiwaya(storage, 'warsh')
  assert.equal(ensureSavedMushafRiwaya(storage), 'warsh')
  assert.equal(resolveMushafRiwaya(null, readSavedMushafRiwaya(storage)), 'warsh')
  // رابط صريح يُعرض كما هو دون أن يمحو الاختيار المحفوظ.
  assert.equal(resolveMushafRiwaya('qalun', readSavedMushafRiwaya(storage)), 'qalun')
  assert.equal(readSavedMushafRiwaya(storage), 'warsh')
  // والرجوع لحفص صراحة يُحفظ كذلك.
  saveMushafRiwaya(storage, 'hafs')
  assert.equal(resolveMushafRiwaya(null, readSavedMushafRiwaya(storage)), 'hafs')
})

test('corrupt saved value falls back to Hafs and is repaired', () => {
  const storage = fakeStorage({ [SAMEE3_MUSHAF_RIWAYA_STORAGE_KEY]: 'bogus' })
  assert.equal(ensureSavedMushafRiwaya(storage), DEFAULT_MUSHAF_RIWAYA)
  assert.equal(storage.map.get(SAMEE3_MUSHAF_RIWAYA_STORAGE_KEY), 'hafs')
})

test('blocked storage never breaks opening the mushaf', () => {
  const storage = {
    getItem() { throw new Error('blocked') },
    setItem() { throw new Error('blocked') },
  }
  assert.equal(ensureSavedMushafRiwaya(storage), 'hafs')
  assert.equal(resolveMushafRiwaya(null, readSavedMushafRiwaya(storage)), 'hafs')
})


test('first connected open auto-downloads Hafs pages even if user downloaded nothing', () => {
  assert.deepEqual(planAutoHafsDownload({
    savedTargets: null, paused: false, storageSupported: true, hafsSavedPages: 0,
  }), ['hafs'])
  // ناقص جزئيًا: يستكمل الناقص فقط عبر مدير التحميل.
  assert.deepEqual(planAutoHafsDownload({
    savedTargets: null, paused: false, storageSupported: true, hafsSavedPages: 200,
  }), ['hafs'])
})

test('complete Hafs does not restart or show a download card on reopen', () => {
  assert.equal(planAutoHafsDownload({
    savedTargets: null, paused: false, storageSupported: true, hafsSavedPages: 604,
  }), null)
})

test('explicit pause is respected and unsupported storage never auto-starts', () => {
  assert.equal(planAutoHafsDownload({
    savedTargets: ['hafs'], paused: true, storageSupported: true, hafsSavedPages: 10,
  }), null)
  assert.equal(planAutoHafsDownload({
    savedTargets: null, paused: false, storageSupported: false, hafsSavedPages: 0,
  }), null)
})

test('saved job for another riwaya merges Hafs without dropping any riwaya', () => {
  assert.deepEqual(planAutoHafsDownload({
    savedTargets: ['warsh'], paused: false, storageSupported: true, hafsSavedPages: 604,
  }), ['warsh', 'hafs'])
  assert.deepEqual(planAutoHafsDownload({
    savedTargets: ['hafs', 'qalun', 'bogus'], paused: false, storageSupported: true, hafsSavedPages: 0,
  }), ['hafs', 'qalun'])
})
