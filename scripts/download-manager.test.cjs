const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')

const manager = fs.readFileSync('lib/download-manager.ts', 'utf8')
const mushaf = fs.readFileSync('app/mushaf/page.tsx', 'utf8')
const surahs = fs.readFileSync('app/surahs/page.tsx', 'utf8')
const layout = fs.readFileSync('app/layout.tsx', 'utf8')

test('download job lives in module state, not a page component', () => {
  assert.match(manager, /let running = false/)
  assert.match(manager, /export function startMushafDownload/)
  assert.match(layout, /DownloadManagerStatus/)
})

test('job descriptor persists and auto-resumes on load, online, pageshow, visibility', () => {
  assert.match(manager, /samee3_download_job_v1/)
  assert.match(manager, /localStorage\.setItem\(STORAGE_KEY/)
  assert.match(manager, /addEventListener\('online'/)
  assert.match(manager, /addEventListener\('pageshow'/)
  assert.match(manager, /visibilitychange/)
  assert.match(manager, /if \(!saved\.paused\) void runJob\(saved\.targets\)/)
})

test('failures retry with backoff instead of ending the job; only explicit pause stops', () => {
  assert.match(manager, /Math\.min\(30000, 1000 \* 2 \*\*/)
  assert.match(manager, /export function pauseDownload/)
  assert.doesNotMatch(manager, /consecutiveFailures|stoppedForFailures/)
})

test('leaving the mushaf no longer aborts the download', () => {
  assert.doesNotMatch(mushaf, /downloadControllerRef\.current\?\.abort\(\)/)
  assert.match(mushaf, /startMushafDownload\(targets/)
})

test('surah offline save is not aborted on unmount and retries a failed surah', () => {
  assert.doesNotMatch(surahs, /offlineAbortRef\.current\?\.abort\(\)\n    deviceAbortRef/)
  assert.match(surahs, /retrySurahDownload|attempt < 30/)
})
