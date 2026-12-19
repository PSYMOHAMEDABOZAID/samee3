'use client'
import Link from 'next/link'
import { Tv } from 'lucide-react'
export default function TelevisionDownloads() {
  return <section id="televisions" className="mb-6 rounded-3xl border border-[#d9c39d] bg-white p-5">
    <h2 className="flex items-center gap-2 font-bold text-[#194f43]"><Tv size={23} />سميع على الشاشات</h2>
    <p className="mt-2 text-xs leading-7 text-slate-600">نفس نسخة سميع الأصلية بكل أقسامها تعمل على الشاشة، مع تحكم كامل بريموت الأسهم ووضع خفيف تلقائي للأجهزة القديمة. لا توجد نسخة شاشات منفصلة بعد الآن.</p>
    <div className="mt-4 flex flex-wrap gap-2">
      <Link href="/?tv=1" className="flex min-h-11 items-center rounded-xl bg-[#194f43] px-4 text-xs font-bold text-white">فتح سميع بوضع الشاشة</Link>
    </div>
  </section>
}
