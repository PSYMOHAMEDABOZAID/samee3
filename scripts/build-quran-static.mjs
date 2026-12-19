#!/usr/bin/env node
/*
 * يبني حمولة كل صفحة مصحف مرة واحدة كملفات JSON ثابتة في public/quran-data،
 * فتقرأها الصفحة كأصل ثابت من الحافة بلا تشغيل الـWorker وبلا قراءة المصحف
 * كله في كل طلب (وهو سبب أخطاء تجاوز وقت المعالج على الخطة المجانية).
 *
 * التشغيل:
 *   node scripts/build-quran-static.mjs            # يضيف الناقص فقط
 *   node scripts/build-quran-static.mjs --force    # يعيد بناء كل الملفات
 *
 * المصدر هو نفس مسار الإنتاج /api/quran، فالمحتوى الناتج مطابق لما كان
 * يقدّمه الـAPI حرفيًا. الملفات الناتجة تُرفع مع المستودع ولا تُبنى في CI،
 * حتى لا يعتمد النشر على شبكة خارجية.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const BASE = (process.env.SAMEE3_SOURCE_BASE || 'https://samee3.pmz-app.workers.dev').replace(/\/+$/, '')
const OUT = path.join(process.cwd(), 'public', 'quran-data')
const RIWAYAT = ['hafs', 'warsh', 'qalun', 'douri', 'shubah', 'sousi', 'bazzi']
const PAGES = 604
const FORCE = process.argv.includes('--force')

function validPage(payload, riwaya, page) {
  return Boolean(payload) && payload.success === true && payload.riwaya === riwaya &&
    payload.page === page && Array.isArray(payload.ayahs) && payload.ayahs.length > 0
}

function validIndex(payload, riwaya) {
  return Boolean(payload) && payload.success === true && payload.riwaya === riwaya &&
    Array.isArray(payload.locations) && payload.locations.length > 0
}

async function readExisting(file, check) {
  if (FORCE) return null
  try { return check(JSON.parse(await readFile(file, 'utf8'))) ? JSON.parse(await readFile(file, 'utf8')) : null }
  catch { return null }
}

async function download(url, file, check) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url, { headers: { Accept: 'application/json' } })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const text = await response.text()
      const payload = JSON.parse(text)
      if (!check(payload)) throw new Error('unexpected payload')
      await writeFile(file, text)
      return true
    } catch (error) {
      if (attempt === 3) { console.error(`FAILED ${url}: ${error.message}`); return false }
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt))
    }
  }
  return false
}

async function main() {
  let written = 0
  let failed = 0
  for (const riwaya of RIWAYAT) {
    const dir = path.join(OUT, riwaya)
    await mkdir(dir, { recursive: true })

    const indexFile = path.join(dir, 'index.json')
    if (!(await readExisting(indexFile, (payload) => validIndex(payload, riwaya)))) {
      const ok = await download(`${BASE}/api/quran?riwaya=${riwaya}&mode=index&v=1`, indexFile, (payload) => validIndex(payload, riwaya))
      ok ? (written += 1) : (failed += 1)
    }

    for (let page = 1; page <= PAGES; page += 1) {
      const file = path.join(dir, `${page}.json`)
      if (await readExisting(file, (payload) => validPage(payload, riwaya, page))) continue
      const ok = await download(`${BASE}/api/quran?riwaya=${riwaya}&page=${page}&v=6`, file, (payload) => validPage(payload, riwaya, page))
      ok ? (written += 1) : (failed += 1)
      if ((written + failed) % 200 === 0) console.log(`… ${written} written, ${failed} failed`)
    }
    console.log(`${riwaya}: done`)
  }
  console.log(`static mushaf payloads: ${written} written, ${failed} failed`)
  if (failed) process.exitCode = 1
}

main().catch((error) => { console.error(error); process.exit(1) })
