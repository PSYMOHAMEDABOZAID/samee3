import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'الأوسمة والإنجازات',
  description: 'أوسمة إنجازك في القراءة والحفظ والأذكار داخل مصحف سميع.',
  alternates: { canonical: '/badges' },
  openGraph: { title: 'الأوسمة والإنجازات | مصحف سميع', description: 'أوسمة إنجازك في القراءة والحفظ والأذكار داخل مصحف سميع.', url: '/badges' },
}

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
