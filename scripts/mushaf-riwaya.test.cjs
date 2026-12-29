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
