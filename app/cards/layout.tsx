import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'بطاقات الحفظ والملخصات',
  description: 'احفظ المتون والأحاديث بطاقة بطاقة، وراجع ملخصات كتب المكتبة، وتقدّمك محفوظ على جهازك.',
  alternates: { canonical: '/cards' },
  openGraph: { title: 'بطاقات الحفظ والملخصات | مصحف سميع', description: 'احفظ المتون والأحاديث بطاقة بطاقة، وراجع ملخصات كتب المكتبة، وتقدّمك محفوظ على جهازك.', url: '/cards' },
}

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
