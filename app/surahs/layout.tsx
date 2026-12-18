import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'سور القرآن الكريم',
  description: 'تصفح سور القرآن الكريم الـ114 واقرأها بالروايات السبع مع التلاوات الصوتية.',
  alternates: { canonical: '/surahs' },
  openGraph: { title: 'سور القرآن الكريم | مصحف سميع', description: 'تصفح سور القرآن الكريم الـ114 واقرأها بالروايات السبع مع التلاوات الصوتية.', url: '/surahs' },
}

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
