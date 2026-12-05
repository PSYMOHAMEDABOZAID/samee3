'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { EmailAuthProvider, reauthenticateWithCredential, signOut } from 'firebase/auth'
import { Loader2, Trash2 } from 'lucide-react'
import { auth } from '@/lib/firebase'

// SAMEE3 — Delete my account (required by Google Play). Re-checks the password, then deletes on the server.
export default function DeleteAccountSection() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const remove = async () => {
    const user = auth.currentUser
    if (busy || !user || !user.email) return
    if (!password) { setError('اكتب كلمة المرور لتأكيد الحذف.'); return }
    setBusy(true); setError('')
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password))
    } catch {
      setError('كلمة المرور غير صحيحة.'); setBusy(false); return
    }
    try {
      const idToken = await user.getIdToken(true)
      const response = await fetch('/api/account/delete', { method: 'POST', headers: { Authorization: `Bearer ${idToken}` } })
      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        setError(body?.error === 'ADMIN_ACCOUNT' ? 'لا يمكن حذف حساب الإدارة من هنا.' : 'تعذر حذف الحساب الآن. حاول مرة أخرى بعد قليل.')
        setBusy(false); return
      }
      await signOut(auth).catch(() => {})
      router.replace('/auth')
    } catch {
      setError('تعذر حذف الحساب الآن. تحقق من الاتصال وحاول مرة أخرى.'); setBusy(false)
    }
  }

  return (
    <div className="mb-6 rounded-3xl border border-slate-100 bg-white p-5">
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-extrabold text-slate-600">
          <Trash2 size={18} /> حذف حسابي
        </button>
      ) : (
        <div>
          <p className="mb-3 text-sm leading-7 text-slate-700">سيُحذف حسابك وبياناته نهائيًا (الاسم والبريد وتقدّم المكتبة والشهادات والرسائل). لا يمكن التراجع. اكتب كلمة المرور للتأكيد.</p>
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" placeholder="كلمة المرور" className="mb-3 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm" />
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => void remove()} className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-rose-700 px-4 py-3 text-sm font-extrabold text-white disabled:opacity-60">
              {busy ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />} حذف نهائي
            </button>
            <button type="button" disabled={busy} onClick={() => { setOpen(false); setPassword(''); setError('') }} className="flex-1 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-extrabold text-slate-600">إلغاء</button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
    </div>
  )
}
