import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'رمضان',
  description: 'أدوات رمضان: مواقيت الإمساك والإفطار وأذكار وأدعية الشهر الكريم.',
  alternates: { canonical: '/ramadan' },
  openGraph: { title: 'رمضان | مصحف سميع', description: 'أدوات رمضان: مواقيت الإمساك والإفطار وأذكار وأدعية الشهر الكريم.', url: '/ramadan' },
}

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
