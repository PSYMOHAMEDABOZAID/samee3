'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, CheckCircle2, Copy, Share2 } from 'lucide-react'

type Task = { n: string; a: number; b: number; d: string; m: string }

const ar = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])
const clampPage = (v: number) => Math.min(604, Math.max(1, Math.round(v) || 1))

function encode(task: Task): string {
  const bytes = new TextEncoder().encode(JSON.stringify(task))
  let bin = ''
  bytes.forEach((b) => (bin += String.fromCharCode(b)))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function decode(code: string): Task | null {
  try {
    const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'))
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
    const t = JSON.parse(new TextDecoder().decode(bytes))
    if (typeof t?.a !== 'number' || typeof t?.b !== 'number') return null
    return {
      n: String(t.n || '').slice(0, 60),
      a: clampPage(t.a),
      b: clampPage(t.b),
      d: String(t.d || '').slice(0, 12),
      m: String(t.m || '').slice(0, 200),
    }
  } catch {
    return null
  }
}

export default function TeacherPage() {
  const [code, setCode] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  const [name, setName] = useState('')
  const [from, setFrom] = useState(1)
  const [to, setTo] = useState(5)
  const [due, setDue] = useState('')
  const [note, setNote] = useState('')
  const [copied, setCopied] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    setCode(new URLSearchParams(window.location.search).get('t'))
    setReady(true)
  }, [])

  const task = useMemo(() => (code ? decode(code) : null), [code])

  useEffect(() => {
    if (!code) return
    try { setDone(localStorage.getItem('samee3_teacher_done_' + code) === '1') } catch {}
  }, [code])

  const draft: Task = { n: name.trim(), a: clampPage(from), b: Math.max(clampPage(from), clampPage(to)), d: due, m: note.trim() }
  const link = typeof window === 'undefined' ? '' : `${window.location.origin}/teacher?t=${encode(draft)}`

  async function copyLink() {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch {}
  }
  async function shareLink() {
    const text = `مهمة حفظ/مراجعة من صفحة ${ar(draft.a)} إلى ${ar(draft.b)}${draft.d ? ' قبل ' + draft.d : ''}`
    try {
      if (navigator.share) await navigator.share({ title: 'مهمة من المعلّم', text, url: link })
      else await copyLink()
    } catch {}
  }
  function markDone() {
    if (!code) return
    try { localStorage.setItem('samee3_teacher_done_' + code, '1') } catch {}
    setDone(true)
  }

  const box = 'rounded-2xl border border-[#d9e4e8] bg-white p-4'
  const input = 'mt-1 w-full rounded-xl border border-[#d9e4e8] px-3 py-2 text-base'

  return (
    <main dir="rtl" className="mx-auto max-w-md px-4 pb-24 pt-6">
      <Link href="/" className="mb-4 inline-flex items-center gap-1 text-sm text-[#234956]"><ArrowRight size={16} /> الرئيسية</Link>
      <h1 className="text-2xl font-bold text-[#234956]">وضع المعلّم</h1>

      {!ready ? null : code && !task ? (
        <p className={box + ' mt-4 text-sm text-[#a33]'}>رابط المهمة غير صالح. اطلب من المعلّم رابطًا جديدًا.</p>
      ) : task ? (
        <section className={box + ' mt-4 text-center'}>
          <p className="mb-2 text-xs leading-6 text-[#7a878b]">دي مهمة حفظ أو مراجعة بعتها لك معلّمك. افتح المصحف عند أول صفحة، وبعد ما تخلص اضغط «خلصت المهمة».</p>
          <div className="text-sm text-[#5b6b70]">مهمتك من المعلّم{task.n ? ` (${task.n})` : ''}</div>
          <div className="mt-2 text-3xl font-bold text-[#234956]">من صفحة {ar(task.a)} إلى {ar(task.b)}</div>
          <div className="mt-1 text-sm text-[#5b6b70]">{ar(task.b - task.a + 1)} صفحات{task.d ? ` · الموعد: ${task.d}` : ''}</div>
          {task.m && <p className="mt-3 rounded-xl bg-[#f6f1e6] p-3 text-sm">{task.m}</p>}
          <Link href={`/mushaf?riwaya=hafs&page=${task.a}`} className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-[#234956] px-5 py-3 font-bold text-white">افتح المصحف عند أول صفحة</Link>
          {done ? (
            <p className="mt-3 flex items-center justify-center gap-2 font-bold text-green-700"><CheckCircle2 size={18} /> تمّت المهمة، بارك الله فيك</p>
          ) : (
            <button type="button" onClick={markDone} className="mt-3 w-full rounded-xl border border-[#234956] px-5 py-3 font-bold text-[#234956]">خلصت المهمة</button>
          )}
          <p className="mt-3 text-xs text-[#7a878b]">المهمة محفوظة على جهازك فقط، ولا يُرسل شيء للمعلّم تلقائيًا.</p>
        </section>
      ) : (
        <>
          <div className="mt-2 rounded-2xl bg-[#f6f1e6] p-3 text-sm leading-7 text-[#234956]">
            <b>إيه ده؟</b> لو بتحفّظ حد أو بتتابع طالب: حدّد المطلوب منه (من صفحة لصفحة، وموعد وملاحظة لو حبيت) واحصل على رابط ابعته له. الطالب يفتح الرابط من غير أي حساب، يشوف المطلوب، ويضغط «خلصت المهمة» لما يخلص.
          </div>
          <section className={box + ' mt-4 space-y-3'}>
            <label className="block text-sm font-bold text-[#234956]">اسم الطالب (اختياري)
              <input className={input} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
            </label>
            <div className="flex gap-3">
              <label className="block flex-1 text-sm font-bold text-[#234956]">من صفحة
                <input className={input} type="number" min={1} max={604} value={from} onChange={(e) => setFrom(Number(e.target.value))} />
              </label>
              <label className="block flex-1 text-sm font-bold text-[#234956]">إلى صفحة
                <input className={input} type="number" min={1} max={604} value={to} onChange={(e) => setTo(Number(e.target.value))} />
              </label>
            </div>
            <label className="block text-sm font-bold text-[#234956]">الموعد (اختياري)
              <input className={input} value={due} onChange={(e) => setDue(e.target.value)} maxLength={12} placeholder="مثال: الخميس" />
            </label>
            <label className="block text-sm font-bold text-[#234956]">ملاحظة (اختياري)
              <textarea className={input} rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
            </label>
          </section>
          <section className={box + ' mt-3'}>
            <div className="text-sm font-bold text-[#234956]">المهمة: {ar(draft.a)} إلى {ar(draft.b)} ({ar(draft.b - draft.a + 1)} صفحات)</div>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={shareLink} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#234956] px-4 py-3 font-bold text-white"><Share2 size={17} /> مشاركة الرابط</button>
              <button type="button" onClick={copyLink} className="flex items-center justify-center gap-2 rounded-xl border border-[#234956] px-4 py-3 font-bold text-[#234956]"><Copy size={17} /> {copied ? 'تم النسخ' : 'نسخ'}</button>
            </div>
          </section>
        </>
      )}
    </main>
  )
}
