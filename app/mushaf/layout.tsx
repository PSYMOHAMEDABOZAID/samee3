import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'المصحف الشريف بالروايات السبع',
  description: 'اقرأ المصحف كاملًا بالروايات السبع: حفص وورش وقالون والدوري وشعبة والسوسي والبزي، مع التلاوة والتفسير.',
  alternates: { canonical: '/mushaf' },
  openGraph: { title: 'المصحف الشريف بالروايات السبع | مصحف سميع', description: 'اقرأ المصحف كاملًا بالروايات السبع: حفص وورش وقالون والدوري وشعبة والسوسي والبزي، مع التلاوة والتفسير.', url: '/mushaf' },
}

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
