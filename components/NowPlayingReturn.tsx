'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'

/**
 * Returning to Samee3 from iOS Now Playing must land on the exact item
 * that is playing (ayah / dhikr / recording), not the home page. iOS
 * gives no tap event, so on foreground we compare the persisted
 * now-playing target with the current route and navigate if needed.
 * SPA navigation keeps the global audio element playing.
 */
export default function NowPlayingReturn() {
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    const check = () => {
      if (document.hidden) return
      try {
        const saved = JSON.parse(localStorage.getItem('samee3_now_playing_v1') || 'null') as {
          target?: string; at?: number
        } | null
        if (!saved?.target || !saved.at || Date.now() - saved.at > 12 * 60 * 60 * 1000) return
        const targetPath = saved.target.split('?')[0]
        if (pathname === targetPath) return
        // Only hijack the return when audio session metadata is live.
        if (!('mediaSession' in navigator) || !navigator.mediaSession.metadata) return
        router.push(saved.target)
      } catch { /* never block the app */ }
    }
    document.addEventListener('visibilitychange', check)
    window.addEventListener('pageshow', check)
    return () => {
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('pageshow', check)
    }
  }, [pathname, router])

  return null
}
