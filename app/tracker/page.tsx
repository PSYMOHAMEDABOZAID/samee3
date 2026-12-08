'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Check, Flame, MapPin, Sun, Moon, BedDouble, Trash2 } from 'lucide-react'

const STORE = 'samee3_tracker_v1'
const PRAYERS = [['fajr', 'الفجر'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']] as const
const ADHKAR = [['morning', 'أذكار الصباح', Sun], ['evening', 'أذكار المساء', Moon], ['sleep', 'أذكار النوم', BedDouble]] as const
const RADIUS_M = 150

type Mosque = { lat: number; lon: number; name: string }
type Day = Record<string, { at: number; proof?: 'location' }>
type Data = { days: Record<string, Day>; mosque: Mosque | null }

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const shift = (date: string, n: number) => { const [y, m, d] = date.split('-').map(Number); const x = new Date(y, m - 1, d + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
const digits = (n: number) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[Number(d)])

function load(): Data {
  try { const v = JSON.parse(localStorage.getItem(STORE) || '{}'); return { days: v.days && typeof v.days === 'object' ? v.days : {}, mosque: v.mosque || null } } catch { return { days: {}, mosque: null } }
}
function distance(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371000, rad = (x: number) => x * Math.PI / 180
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}
function position(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('المتصفح لا يدعم تحديد الموقع.'))
    navigator.geolocation.getCurrentPosition(resolve, () => reject(new Error('اسمح بالوصول للموقع ثم حاول مرة أخرى.')), { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 })
  })
}

export default function TrackerPage() {
  const [data, setData] = useState<Data>({ days: {}, mosque: null })
  const [ready, setReady] = useState(false)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const date = today()

  useEffect(() => { setData(load()); setReady(true) }, [])
  const save = useCallback((next: Data) => { setData(next); try { localStorage.setItem(STORE, JSON.stringify(next)) } catch { /* ignore */ } }, [])

  const day = data.days[date] || {}
  const toggle = (key: string, proof?: 'location') => {
    const nextDay: Day = { ...day }
    if (nextDay[key] && !proof) delete nextDay[key]; else nextDay[key] = proof ? { at: Date.now(), proof } : { at: Date.now() }
    save({ ...data, days: { ...data.days, [date]: nextDay } })
  }

  async function saveMosque() {
    setBusy(true); setNotice('')
    try {
      const p = await position()
      save({ ...data, mosque: { lat: p.coords.latitude, lon: p.coords.longitude, name: 'مسجدي' } })
      setNotice('تم حفظ موقع المسجد. ستحتاج أن تكون على بعد ١٥٠ مترًا منه لتأكيد الصلاة بالموقع.')
    } catch (e) { setNotice(e instanceof Error ? e.message : 'تعذر تحديد الموقع.') }
    setBusy(false)
  }
  async function confirmAtMosque(key: string) {
    if (!data.mosque) { setNotice('احفظ موقع المسجد أولًا من الزر بالأسفل وأنت فيه.'); return }
    setBusy(true); setNotice('')
    try {
      const p = await position()
      const meters = distance({ lat: p.coords.latitude, lon: p.coords.longitude }, data.mosque)
      if (meters <= RADIUS_M + Math.min(p.coords.accuracy || 0, 50)) { toggle(key, 'location'); setNotice('تم التأكيد بالموقع. تقبل الله طاعتك.') }
      else setNotice(`أنت على بعد حوالي ${digits(Math.round(meters))} مترًا من المسجد. اقترب لتأكيد الصلاة بالموقع.`)
    } catch (e) { setNotice(e instanceof Error ? e.message : 'تعذر تحديد الموقع.') }
    setBusy(false)
  }

  const streak = useMemo(() => {
    let count = 0, cursor = date
    const complete = (d: string) => PRAYERS.every(([k]) => data.days[d]?.[k])
    if (!complete(cursor)) cursor = shift(cursor, -1)
    while (complete(cursor)) { count++; cursor = shift(cursor, -1) }
    return count
  }, [data, date])
  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => { const d = shift(date, i - 6); return { d, n: PRAYERS.filter(([k]) => data.days[d]?.[k]).length } }), [data, date])
  const donePrayers = PRAYERS.filter(([k]) => day[k]).length
  const doneAdhkar = ADHKAR.filter(([k]) => day[k]).length

  return (
    <main dir="rtl" className="min-h-screen bg-mushaf-paper px-4 pb-32 pt-6">
      <div className="mx-auto max-w-2xl">
        <Link href="/prayer" className="inline-flex items-center gap-2 text-sm font-bold text-mushaf-teal"><ArrowRight size={18} aria-hidden="true" />مواقيت الصلاة</Link>
        <h1 className="mt-5 text-2xl font-black text-mushaf-dark">متتبع الصلاة والأذكار</h1>
        <p className="mt-1 text-sm text-gray-500">أكّد ما أتممته اليوم. بياناتك محفوظة على جهازك فقط.</p>

        <div className="mt-4 grid grid-cols-3 gap-3 text-center text-xs font-black">
          <div className="rounded-2xl bg-white p-3 shadow-sm"><div className="text-lg text-mushaf-teal">{digits(donePrayers)}/٥</div>صلوات اليوم</div>
          <div className="rounded-2xl bg-white p-3 shadow-sm"><div className="text-lg text-mushaf-teal">{digits(doneAdhkar)}/٣</div>أذكار اليوم</div>
          <div className="rounded-2xl bg-white p-3 shadow-sm"><div className="flex items-center justify-center gap-1 text-lg text-mushaf-gold"><Flame size={18} aria-hidden="true" />{digits(streak)}</div>أيام متتالية</div>
        </div>

        {ready && (
          <>
            <section className="mt-5 rounded-3xl bg-white p-4 shadow-sm">
              <h2 className="font-black text-mushaf-dark">الصلوات</h2>
              <div className="mt-3 grid gap-2">
                {PRAYERS.map(([key, name]) => {
                  const entry = day[key]
                  return (
                    <div key={key} className={`flex items-center justify-between gap-2 rounded-2xl border px-4 py-3 ${entry ? 'border-emerald-400 bg-emerald-50' : 'border-mushaf-border/50 bg-mushaf-paper'}`}>
                      <button type="button" onClick={() => toggle(key)} className="flex flex-1 items-center gap-3 text-right font-black text-mushaf-dark" aria-pressed={Boolean(entry)}>
                        <span className={`flex h-7 w-7 items-center justify-center rounded-full border ${entry ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-mushaf-border'}`}>{entry && <Check size={16} aria-hidden="true" />}</span>
                        {name}
                        {entry?.proof === 'location' && <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-emerald-700">مؤكدة بالموقع</span>}
                      </button>
                      {!entry && <button type="button" disabled={busy} onClick={() => void confirmAtMosque(key)} className="inline-flex items-center gap-1 rounded-xl border border-mushaf-teal/30 px-3 py-1.5 text-xs font-bold text-mushaf-teal disabled:opacity-50"><MapPin size={14} aria-hidden="true" />أنا في المسجد</button>}
                    </div>
                  )
                })}
              </div>
              <div className="mt-4 rounded-2xl bg-mushaf-paper p-3 text-xs leading-6 text-gray-600">
                {data.mosque ? 'موقع المسجد محفوظ. زر «أنا في المسجد» يتحقق أنك على بعد ١٥٠ مترًا منه.' : 'لتأكيد الصلاة بالموقع: احفظ موقع مسجدك وأنت فيه مرة واحدة.'}
                <div className="mt-2 flex gap-2">
                  <button type="button" disabled={busy} onClick={() => void saveMosque()} className="rounded-xl bg-mushaf-teal px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{data.mosque ? 'تحديث موقع المسجد' : 'حفظ موقع المسجد هنا'}</button>
                  {data.mosque && <button type="button" onClick={() => save({ ...data, mosque: null })} className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-2 text-xs font-bold text-rose-600"><Trash2 size={14} aria-hidden="true" />حذف</button>}
                </div>
              </div>
              {notice && <p role="status" className="mt-3 rounded-2xl bg-amber-50 p-3 text-xs font-bold text-amber-800">{notice}</p>}
            </section>

            <section className="mt-5 rounded-3xl bg-white p-4 shadow-sm">
              <h2 className="font-black text-mushaf-dark">الأذكار</h2>
              <div className="mt-3 grid gap-2">
                {ADHKAR.map(([key, name, Icon]) => {
                  const entry = day[key]
                  return (
                    <div key={key} className={`flex items-center justify-between gap-2 rounded-2xl border px-4 py-3 ${entry ? 'border-emerald-400 bg-emerald-50' : 'border-mushaf-border/50 bg-mushaf-paper'}`}>
                      <button type="button" onClick={() => toggle(key)} className="flex flex-1 items-center gap-3 text-right font-black text-mushaf-dark" aria-pressed={Boolean(entry)}>
                        <span className={`flex h-7 w-7 items-center justify-center rounded-full border ${entry ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-mushaf-border'}`}>{entry ? <Check size={16} aria-hidden="true" /> : <Icon size={14} aria-hidden="true" />}</span>
                        {name}
                      </button>
                      {!entry && <Link href={`/adhkar/read?type=${key}`} className="rounded-xl border border-mushaf-teal/30 px-3 py-1.5 text-xs font-bold text-mushaf-teal">افتح الأذكار</Link>}
                    </div>
                  )
                })}
              </div>
            </section>

            <section className="mt-5 rounded-3xl bg-white p-4 shadow-sm">
              <h2 className="font-black text-mushaf-dark">آخر ٧ أيام</h2>
              <div className="mt-3 flex items-end justify-between gap-2">
                {week.map(({ d, n }) => (
                  <div key={d} className="flex flex-1 flex-col items-center gap-1 text-[10px] font-bold text-gray-500">
                    <div className="flex h-20 w-full items-end rounded-xl bg-mushaf-paper"><div className="w-full rounded-xl bg-mushaf-teal" style={{ height: `${n * 20}%` }} /></div>
                    {digits(n)}/٥
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  )
}
