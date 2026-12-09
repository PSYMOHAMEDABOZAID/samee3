import fs from 'node:fs'
import { initializeApp, cert } from 'firebase-admin/app'
import { getFirestore, Timestamp, GeoPoint } from 'firebase-admin/firestore'

const [keyPath, inPath, mode] = process.argv.slice(2)
const dryRun = mode !== '--write'

function dec(value) {
  if (Array.isArray(value)) return value.map(dec)
  if (value && typeof value === 'object') {
    if (value.__type === 'timestamp') return new Timestamp(value.seconds, value.nanoseconds)
    if (value.__type === 'geopoint') return new GeoPoint(value.latitude, value.longitude)
    if (value.__type === 'bytes') return Buffer.from(value.base64, 'base64')
    if (value.__type === 'reference') return value.path
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, dec(v)]))
  }
  return value
}

const backup = JSON.parse(fs.readFileSync(inPath, 'utf8'))
let docs = 0
const counts = {}
for (const [name, list] of Object.entries(backup.collections)) { counts[name] = list.length; docs += list.length }
console.log('parsed backup from', backup.exportedAt, '->', docs, 'docs in', Object.keys(counts).length, 'collections')
console.log(JSON.stringify(counts))

if (dryRun) {
  let validated = 0
  const walk = (list, path) => {
    for (const d of list) {
      if (typeof d.id !== 'string' || !d.id) throw new Error('bad doc id in ' + path)
      dec(d.data)
      validated++
      for (const [sub, items] of Object.entries(d.subcollections || {})) walk(items, path + '/' + d.id + '/' + sub)
    }
  }
  for (const [name, list] of Object.entries(backup.collections)) walk(list, name)
  console.log('DRY RUN OK: every document parses and decodes;', validated, 'documents restorable')
  process.exit(0)
}

const app = initializeApp({ credential: cert(JSON.parse(fs.readFileSync(keyPath, 'utf8'))) })
const db = getFirestore(app)
const write = async (list, colPath) => {
  for (const d of list) {
    await db.collection(colPath).doc(d.id).set(dec(d.data))
    for (const [sub, items] of Object.entries(d.subcollections || {})) await write(items, colPath + '/' + d.id + '/' + sub)
  }
}
for (const [name, list] of Object.entries(backup.collections)) { await write(list, name); console.log('restored', name, list.length) }
console.log('RESTORE COMPLETE')
process.exit(0)
