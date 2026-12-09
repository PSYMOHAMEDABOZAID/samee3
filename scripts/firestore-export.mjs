import fs from 'node:fs'
import { initializeApp, cert } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'

const [keyPath, outPath] = process.argv.slice(2)
const app = initializeApp({ credential: cert(JSON.parse(fs.readFileSync(keyPath, 'utf8'))) })
const db = getFirestore(app)

function enc(value) {
  if (value === null || value === undefined) return value
  if (typeof value?.toDate === 'function' && typeof value?.seconds === 'number') return { __type: 'timestamp', seconds: value.seconds, nanoseconds: value.nanoseconds }
  if (typeof value?.latitude === 'number' && typeof value?.longitude === 'number') return { __type: 'geopoint', latitude: value.latitude, longitude: value.longitude }
  if (value?.path && typeof value.path === 'string' && value.firestore) return { __type: 'reference', path: value.path }
  if (Buffer.isBuffer(value)) return { __type: 'bytes', base64: value.toString('base64') }
  if (Array.isArray(value)) return value.map(enc)
  if (typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, enc(v)]))
  return value
}

async function dump(colRef, depth = 0) {
  const snap = await colRef.get()
  const docs = []
  for (const doc of snap.docs) {
    const subs = depth < 2 ? await doc.ref.listCollections() : []
    const sub = {}
    for (const s of subs) sub[s.id] = await dump(s, depth + 1)
    docs.push({ id: doc.id, data: enc(doc.data()), subcollections: sub })
  }
  return docs
}

const out = { project: 'samee3-fb475', exportedAt: new Date().toISOString(), collections: {} }
for (const c of await db.listCollections()) {
  out.collections[c.id] = await dump(c)
  console.log('collection', c.id, '->', out.collections[c.id].length, 'docs')
}
fs.writeFileSync(outPath, JSON.stringify(out, null, 1))
console.log('written', outPath, fs.statSync(outPath).size, 'bytes')
process.exit(0)
