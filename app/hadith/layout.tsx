import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'الأحاديث النبوية',
  description: 'اقرأ كتب الحديث الشريف: البخاري ومسلم والسنن وغيرها مع الشرح.',
  alternates: { canonical: '/hadith' },
  openGraph: { title: 'الأحاديث النبوية | مصحف سميع', description: 'اقرأ كتب الحديث الشريف: البخاري ومسلم والسنن وغيرها مع الشرح.', url: '/hadith' },
}

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
