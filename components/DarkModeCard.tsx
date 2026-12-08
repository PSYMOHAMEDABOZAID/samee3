'use client'

import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'

const KEY = 'samee3_dark_v1'

export default function DarkModeCard() {
  const [on, setOn] = useState(false)
  useEffect(() => { setOn(document.documentElement.classList.contains('samee3-dark')) }, [])

  function toggle() {
    const next = !on
    setOn(next)
    document.documentElement.classList.toggle('samee3-dark', next)
    try { localStorage.setItem(KEY, next ? '1' : '0') } catch { /* ignore */ }
  }

  const Icon = on ? Sun : Moon
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      className="group relative overflow-hidden rounded-[22px] border border-[var(--border-light)] bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md active:scale-[0.98]"
    >
      <div className="flex flex-col items-center text-center">
        <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[rgba(2,132,199,0.08)]">
          <Icon size={24} strokeWidth={2} className="text-[var(--royal-blue)]" />
        </span>
        <span className="text-sm font-extrabold text-[var(--text-main)]">{on ? 'الوضع العادي' : 'الوضع الليلي'}</span>
        <span className="mt-1 text-[10px] font-medium text-slate-400">{on ? 'اضغط للرجوع للألوان العادية' : 'اضغط لتشغيله، وتقفله وقت ما تحب'}</span>
      </div>
    </button>
  )
}
