import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'المسبحة الإلكترونية',
  description: 'سبّح واذكر الله بالمسبحة الإلكترونية مع عدّاد للأذكار.',
  alternates: { canonical: '/tasbih' },
  openGraph: { title: 'المسبحة الإلكترونية | مصحف سميع', description: 'سبّح واذكر الله بالمسبحة الإلكترونية مع عدّاد للأذكار.', url: '/tasbih' },
}

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
