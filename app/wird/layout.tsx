import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'ورد الحفظ والمراجعة',
  description: 'تابع وردك اليومي في حفظ القرآن الكريم ومراجعته.',
  alternates: { canonical: '/wird' },
  openGraph: { title: 'ورد الحفظ والمراجعة | مصحف سميع', description: 'تابع وردك اليومي في حفظ القرآن الكريم ومراجعته.', url: '/wird' },
}

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
