/**
 * Firestore + FCM over plain HTTPS REST with a service-account JWT.
 *
 * firebase-admin's Firestore client speaks gRPC, which hangs on Cloudflare
 * Workers (the cron dispatch never returned). Everything the reminder
 * dispatch path needs — document get/set/update/delete, a single-field
 * query, and read-write transactions — is available through the Firestore
 * REST API, and FCM HTTP v1 accepts the same OAuth2 access token.
 * No secret values are logged anywhere in this module.
 */

type ServiceAccount = { projectId: string; clientEmail: string; privateKey: string }

function serviceAccount(): ServiceAccount {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
    return {
      projectId: parsed.project_id || process.env.FIREBASE_PROJECT_ID || 'samee3-fb475',
      clientEmail: parsed.client_email,
      privateKey: parsed.private_key,
    }
  }
  return {
    projectId: process.env.FIREBASE_PROJECT_ID || 'samee3-fb475',
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL || '',
    privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
  }
}

export function restConfigured() {
  const sa = serviceAccount()
  return Boolean(sa.clientEmail && sa.privateKey)
}

const b64url = (bytes: Uint8Array | string) => {
  const buf = typeof bytes === 'string' ? Buffer.from(bytes, 'utf8') : Buffer.from(bytes)
  return buf.toString('base64url')
}

const DEFAULT_SCOPE = 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging'
const cachedTokens = new Map<string, { value: string; expiresAt: number }>()

export async function googleAccessToken(scope: string = DEFAULT_SCOPE): Promise<string> {
  const cachedToken = cachedTokens.get(scope)
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60000) return cachedToken.value
  const sa = serviceAccount()
  if (!sa.clientEmail || !sa.privateKey) throw new Error('MISSING_SERVER_CREDENTIALS')
  const now = Math.floor(Date.now() / 1000)
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claims = b64url(JSON.stringify({
    iss: sa.clientEmail,
    sub: sa.clientEmail,
    aud: 'https://oauth2.googleapis.com/token',
    scope,
    iat: now,
    exp: now + 3600,
  }))
  const pem = sa.privateKey.replace(/-----BEGIN PRIVATE KEY-----/, '').replace(/-----END PRIVATE KEY-----/, '').replace(/\s+/g, '')
  const key = await crypto.subtle.importKey(
    'pkcs8',
    Buffer.from(pem, 'base64'),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, Buffer.from(`${header}.${claims}`, 'utf8'))
  const assertion = `${header}.${claims}.${b64url(new Uint8Array(signature))}`
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
    signal: AbortSignal.timeout(10000),
  })
  if (!response.ok) throw new Error(`GOOGLE_AUTH_FAILED_${response.status}`)
  const data = await response.json() as { access_token: string; expires_in: number }
  cachedTokens.set(scope, { value: data.access_token, expiresAt: Date.now() + (data.expires_in || 3600) * 1000 })
  return data.access_token
}

// ---- Firestore value codec -------------------------------------------------

type FsValue = Record<string, unknown>

function encodeValue(value: unknown): FsValue {
  if (value === null || value === undefined) return { nullValue: null }
  if (value instanceof Date) return { timestampValue: value.toISOString() }
  if (typeof value === 'boolean') return { booleanValue: value }
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value }
  }
  if (typeof value === 'string') return { stringValue: value }
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeValue) } }
  if (typeof value === 'object') return { mapValue: { fields: encodeFields(value as Record<string, unknown>) } }
  throw new Error('UNSUPPORTED_FIRESTORE_VALUE')
}

function encodeFields(data: Record<string, unknown>): Record<string, FsValue> {
  const fields: Record<string, FsValue> = {}
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) fields[key] = encodeValue(value)
  }
  return fields
}

function decodeValue(value: FsValue): unknown {
  if ('nullValue' in value) return null
  if ('booleanValue' in value) return value.booleanValue
  if ('integerValue' in value) return Number(value.integerValue)
  if ('doubleValue' in value) return Number(value.doubleValue)
  if ('stringValue' in value) return value.stringValue
  if ('timestampValue' in value) return new Date(value.timestampValue as string)
  if ('arrayValue' in value) {
    const values = (value.arrayValue as { values?: FsValue[] }).values || []
    return values.map(decodeValue)
  }
  if ('mapValue' in value) {
    return decodeFields((value.mapValue as { fields?: Record<string, FsValue> }).fields || {})
  }
  return null
}

function decodeFields(fields: Record<string, FsValue>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(fields)) out[key] = decodeValue(value)
  return out
}

// ---- REST client -----------------------------------------------------------

const FETCH_TIMEOUT = 10000

async function fsFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await googleAccessToken()
  // Parentheses in "(default)" must be percent-encoded in the URL.
  const urlPath = path.replace('/databases/(default)/', '/databases/%28default%29/')
  return fetch(`https://firestore.googleapis.com/v1/${urlPath}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
    signal: AbortSignal.timeout(FETCH_TIMEOUT),
  })
}

function docName(path: string) {
  return `projects/${serviceAccount().projectId}/databases/(default)/documents/${path}`
}

export class RestSnapshot {
  ref: RestDocRef
  private fields: Record<string, FsValue> | null
  constructor(ref: RestDocRef, fields: Record<string, FsValue> | null) {
    this.ref = ref
    this.fields = fields
  }
  get exists() { return this.fields !== null }
  data(): Record<string, any> | undefined {
    return this.fields === null ? undefined : decodeFields(this.fields)
  }
}

type Write = Record<string, unknown>

function updateWrite(path: string, data: Record<string, unknown>, merge: boolean): Write {
  const write: Write = { update: { name: docName(path), fields: encodeFields(data) } }
  if (merge) write.updateMask = { fieldPaths: Object.keys(data).filter(k => data[k] !== undefined) }
  return write
}

export class RestDocRef {
  path: string
  constructor(path: string) { this.path = path }
  get firestore() { return restDb() }

  async get(transaction?: string): Promise<RestSnapshot> {
    const query = transaction ? `?transaction=${encodeURIComponent(transaction)}` : ''
    const response = await fsFetch(`${docName(this.path)}${query}`)
    if (response.status === 404) return new RestSnapshot(this, null)
    if (!response.ok) throw new Error(`FIRESTORE_GET_FAILED_${response.status}`)
    const doc = await response.json() as { fields?: Record<string, FsValue> }
    return new RestSnapshot(this, doc.fields || {})
  }

  private async patch(data: Record<string, unknown>, merge: boolean) {
    const mask = merge
      ? '?' + Object.keys(data).filter(k => data[k] !== undefined)
          .map(k => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&')
      : ''
    const response = await fsFetch(`${docName(this.path)}${mask}`, {
      method: 'PATCH',
      body: JSON.stringify({ fields: encodeFields(data) }),
    })
    if (!response.ok) throw new Error(`FIRESTORE_WRITE_FAILED_${response.status}`)
  }

  set(data: Record<string, unknown>, options?: { merge?: boolean }) {
    return this.patch(data, Boolean(options?.merge))
  }
  update(data: Record<string, unknown>) {
    return this.patch(data, true)
  }
  async delete() {
    const response = await fsFetch(docName(this.path), { method: 'DELETE' })
    if (!response.ok && response.status !== 404) throw new Error(`FIRESTORE_DELETE_FAILED_${response.status}`)
  }
}

class RestTransaction {
  writes: Write[] = []
  private id: string
  constructor(id: string) { this.id = id }
  get(ref: RestDocRef) { return ref.get(this.id) }
  set(ref: RestDocRef, data: Record<string, unknown>, options?: { merge?: boolean }) {
    this.writes.push(updateWrite(ref.path, data, Boolean(options?.merge)))
  }
  update(ref: RestDocRef, data: Record<string, unknown>) {
    this.writes.push(updateWrite(ref.path, data, true))
  }
  delete(ref: RestDocRef) {
    this.writes.push({ delete: docName(ref.path) })
  }
}

export function restDb() {
  const dbPath = `projects/${serviceAccount().projectId}/databases/(default)`
  return {
    doc: (path: string) => new RestDocRef(path),
    collection: (collectionId: string) => ({
      where: (fieldPath: string, op: string, value: unknown) => ({
        limit: (limit: number) => ({
          async get() {
            const ops: Record<string, string> = {
              '<': 'LESS_THAN', '<=': 'LESS_THAN_OR_EQUAL',
              '>': 'GREATER_THAN', '>=': 'GREATER_THAN_OR_EQUAL', '==': 'EQUAL',
            }
            const response = await fsFetch(`${dbPath}/documents:runQuery`, {
              method: 'POST',
              body: JSON.stringify({
                structuredQuery: {
                  from: [{ collectionId }],
                  where: { fieldFilter: { field: { fieldPath }, op: ops[op] || 'EQUAL', value: encodeValue(value) } },
                  limit,
                },
              }),
            })
            if (!response.ok) throw new Error(`FIRESTORE_QUERY_FAILED_${response.status}`)
            const rows = await response.json() as Array<{ document?: { name: string; fields?: Record<string, FsValue> } }>
            const docs = rows.filter(r => r.document).map(r => {
              const path = r.document!.name.split('/documents/')[1]
              return new RestSnapshot(new RestDocRef(path), r.document!.fields || {})
            })
            return { docs, size: docs.length }
          },
        }),
      }),
    }),
    async runTransaction<T>(fn: (tx: RestTransaction) => Promise<T>): Promise<T> {
      // Retry once on contention (ABORTED) so a lease claim racing another
      // dispatch resolves instead of failing the whole run.
      for (let attempt = 0; attempt < 2; attempt++) {
        const begin = await fsFetch(`${dbPath}/documents:beginTransaction`, {
          method: 'POST',
          body: JSON.stringify({ options: { readWrite: {} } }),
        })
        if (!begin.ok) throw new Error(`FIRESTORE_TX_BEGIN_FAILED_${begin.status}`)
        const { transaction } = await begin.json() as { transaction: string }
        const tx = new RestTransaction(transaction)
        try {
          const result = await fn(tx)
          if (tx.writes.length) {
            const commit = await fsFetch(`${dbPath}/documents:commit`, {
              method: 'POST',
              body: JSON.stringify({ transaction, writes: tx.writes }),
            })
            if (!commit.ok) {
              if (commit.status === 409 && attempt === 0) continue
              throw new Error(`FIRESTORE_TX_COMMIT_FAILED_${commit.status}`)
            }
          } else {
            await fsFetch(`${dbPath}/documents:rollback`, {
              method: 'POST',
              body: JSON.stringify({ transaction }),
            }).catch(() => undefined)
          }
          return result
        } catch (error) {
          await fsFetch(`${dbPath}/documents:rollback`, {
            method: 'POST',
            body: JSON.stringify({ transaction }),
          }).catch(() => undefined)
          throw error
        }
      }
      throw new Error('FIRESTORE_TX_ABORTED')
    },
  }
}

// ---- FCM HTTP v1 -----------------------------------------------------------

/**
 * Send a web notification through FCM HTTP v1 for Chrome/FCM push endpoints.
 * The registration token is the last path segment of the push endpoint.
 * Throws an error carrying statusCode 410 when FCM reports the token as
 * unregistered, matching the web-push removal semantics in dispatch.
 */
export async function sendFcmWebNotification(
  endpoint: string,
  payload: { title: string; body: string; url: string; tag: string },
  origin: string,
) {
  const token = new URL(endpoint).pathname.split('/').filter(Boolean).pop()
  if (!token) throw new Error('FCM_TOKEN_MISSING')
  const accessToken = await googleAccessToken()
  const link = new URL(payload.url, origin).href
  const response = await fetch(
    `https://fcm.googleapis.com/v1/projects/${serviceAccount().projectId}/messages:send`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: {
          token,
          webpush: {
            headers: { TTL: '120', Urgency: 'high' },
            notification: {
              title: payload.title,
              body: payload.body,
              tag: payload.tag,
              dir: 'rtl',
              lang: 'ar',
              icon: new URL('/icon-192.png', origin).href,
              data: { url: payload.url },
            },
            fcm_options: { link },
          },
        },
      }),
      signal: AbortSignal.timeout(FETCH_TIMEOUT),
    },
  )
  if (response.ok) return { statusCode: 200, ...(await response.json().catch(() => ({}))) }
  const text = await response.text().catch(() => '')
  const error = new Error(`FCM_SEND_FAILED_${response.status}`) as Error & { statusCode?: number }
  if (response.status === 404 || /UNREGISTERED|registration-token-not-registered/i.test(text)) {
    error.statusCode = 410
  } else if (response.status === 400 && /INVALID_ARGUMENT/i.test(text)) {
    // Malformed token for FCM v1: let the caller fall back to the
    // standard web-push protocol instead of dropping the subscription.
    error.statusCode = 400
  }
  throw error
}

// ---- Auth (ID-token verification + account admin) over REST/WebCrypto -----
//
// Replaces firebase-admin/auth, whose module load crashes on Workers.
// ID tokens are verified locally against Google's securetoken JWKs
// (RS256 signature + iss/aud/exp/iat/auth_time/sub, per Firebase's
// third-party verification rules); revocation/disabled state and account
// deletion go through the Identity Toolkit admin REST API with a
// service-account OAuth token (identitytoolkit scope). The service
// account therefore needs firebaseauth.users.get/delete on the project
// (the usual firebase-adminsdk account has them).

const IDENTITY_SCOPE = 'https://www.googleapis.com/auth/identitytoolkit'

async function identityFetch(action: string, body: Record<string, unknown>): Promise<any> {
  const token = await googleAccessToken(IDENTITY_SCOPE)
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(serviceAccount().projectId)}/accounts:${action}`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(FETCH_TIMEOUT),
    },
  )
  if (!response.ok) throw new Error(`IDENTITY_${action.toUpperCase()}_FAILED_${response.status}`)
  return response.json().catch(() => ({}))
}

type Jwk = { kid?: string; kty?: string; n?: string; e?: string }
let jwkCache: { keys: Jwk[]; until: number } | null = null

async function secureTokenKeys(forceRefresh = false): Promise<Jwk[]> {
  if (!forceRefresh && jwkCache && jwkCache.until > Date.now()) return jwkCache.keys
  const response = await fetch(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
    { cache: 'no-store', signal: AbortSignal.timeout(FETCH_TIMEOUT) },
  )
  if (!response.ok) throw new Error(`SECURETOKEN_KEYS_FAILED_${response.status}`)
  const data = await response.json() as { keys?: Jwk[] }
  const maxAge = Number(/max-age=(\d+)/.exec(response.headers.get('cache-control') || '')?.[1] || 3600)
  jwkCache = { keys: data.keys || [], until: Date.now() + Math.max(60, maxAge) * 1000 }
  return jwkCache.keys
}

function decodeJwtPart(part: string): Record<string, any> {
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'))
}

export type RestIdToken = { uid: string; auth_time: number; iat: number; exp: number; [claim: string]: unknown }

export async function verifyRestIdToken(idToken: string, checkRevoked = false): Promise<RestIdToken> {
  const parts = idToken.split('.')
  if (parts.length !== 3) throw new Error('UNAUTHORIZED')
  const header = decodeJwtPart(parts[0]), payload = decodeJwtPart(parts[1])
  const projectId = serviceAccount().projectId
  const now = Math.floor(Date.now() / 1000)
  if (header.alg !== 'RS256' || typeof header.kid !== 'string'
    || payload.iss !== `https://securetoken.google.com/${projectId}`
    || payload.aud !== projectId
    || typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128
    || payload.sub.includes('/') || payload.sub === '.' || payload.sub === '..'
    || !(Number(payload.exp) > now)
    || !(Number(payload.iat) <= now)
    || !(Number(payload.auth_time) <= now)) {
    throw new Error('UNAUTHORIZED')
  }
  let jwk = (await secureTokenKeys()).find(key => key.kid === header.kid)
  if (!jwk) jwk = (await secureTokenKeys(true)).find(key => key.kid === header.kid)
  if (!jwk || jwk.kty !== 'RSA' || !jwk.n || !jwk.e) throw new Error('UNAUTHORIZED')
  const key = await crypto.subtle.importKey(
    'jwk', jwk as JsonWebKey, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'],
  )
  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5', key,
    Buffer.from(parts[2], 'base64url'),
    Buffer.from(`${parts[0]}.${parts[1]}`, 'utf8'),
  )
  if (!valid) throw new Error('UNAUTHORIZED')
  const token = { ...payload, uid: payload.sub as string } as RestIdToken
  if (checkRevoked) {
    const data = await identityFetch('lookup', { localId: [token.uid] })
    const user = Array.isArray(data?.users) ? data.users[0] : undefined
    if (!user || user.disabled) throw new Error('UNAUTHORIZED')
    // validSince = tokensValidAfterTime (seconds); tokens issued before it
    // were revoked, matching firebase-admin verifyIdToken(token, true).
    if (Number(user.validSince || 0) > Number(payload.iat)) throw new Error('UNAUTHORIZED')
  }
  return token
}

/** REST equivalent of the old firebase-admin requireServerAdmin. */
export async function requireRestAdmin(request: Request): Promise<string> {
  const authorization = request.headers.get('authorization') || ''
  if (!authorization.startsWith('Bearer ')) throw new Error('UNAUTHORIZED')
  const token = await verifyRestIdToken(authorization.slice(7), true)
  const profile = await restDb().doc(`users/${token.uid}`).get()
  if (profile.data()?.role !== 'admin' || profile.data()?.status === 'disabled') throw new Error('UNAUTHORIZED')
  return token.uid
}

/** REST equivalent of firebase-admin deleteUser(uid). */
export async function deleteRestAuthUser(uid: string): Promise<void> {
  const data = await identityFetch('batchDelete', { localIds: [uid], force: true })
  if (Array.isArray(data?.errors) && data.errors.length) throw new Error('IDENTITY_DELETE_FAILED')
}

// ---- Count aggregation + recursive delete over REST ------------------------

/** REST equivalent of collection(name).count().get().data().count. */
export async function countRestCollection(collectionId: string): Promise<number> {
  const dbPath = `projects/${serviceAccount().projectId}/databases/(default)`
  const response = await fsFetch(`${dbPath}/documents:runAggregationQuery`, {
    method: 'POST',
    body: JSON.stringify({
      structuredAggregationQuery: {
        structuredQuery: { from: [{ collectionId }] },
        aggregations: [{ alias: 'count', count: {} }],
      },
    }),
  })
  if (!response.ok) throw new Error(`FIRESTORE_COUNT_FAILED_${response.status}`)
  const rows = await response.json() as Array<{ result?: { aggregateFields?: { count?: { integerValue?: string } } } }>
  return Number(rows?.[0]?.result?.aggregateFields?.count?.integerValue || 0)
}

/**
 * REST equivalent of Firestore recursiveDelete(doc(path)): deletes every
 * subcollection document (including missing parents that only hold
 * subcollections), then the document itself.
 */
export async function recursiveDeleteRest(path: string, depth = 0): Promise<void> {
  if (depth > 32) throw new Error('FIRESTORE_DELETE_TOO_DEEP')
  let pageToken: string | undefined
  do {
    const response = await fsFetch(`${docName(path)}:listCollectionIds`, {
      method: 'POST',
      body: JSON.stringify({ pageSize: 100, ...(pageToken ? { pageToken } : {}) }),
    })
    if (!response.ok) throw new Error(`FIRESTORE_LIST_COLLECTIONS_FAILED_${response.status}`)
    const data = await response.json() as { collectionIds?: string[]; nextPageToken?: string }
    for (const collectionId of data.collectionIds || []) {
      let childToken: string | undefined
      do {
        const query = new URLSearchParams({ pageSize: '300', showMissing: 'true' })
        if (childToken) query.set('pageToken', childToken)
        const list = await fsFetch(`${docName(path)}/${encodeURIComponent(collectionId)}?${query}`)
        if (!list.ok) throw new Error(`FIRESTORE_LIST_DOCS_FAILED_${list.status}`)
        const page = await list.json() as { documents?: Array<{ name: string }>; nextPageToken?: string }
        const childPaths = (page.documents || []).map(doc => doc.name.split('/documents/')[1]).filter(Boolean)
        for (let i = 0; i < childPaths.length; i += 20) {
          await Promise.all(childPaths.slice(i, i + 20).map(child => recursiveDeleteRest(child, depth + 1)))
        }
        childToken = page.nextPageToken
      } while (childToken)
    }
    pageToken = data.nextPageToken
  } while (pageToken)
  await new RestDocRef(path).delete()
}
