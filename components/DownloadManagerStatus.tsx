'use client'

import { useEffect } from 'react'
import { initDownloadManager } from '@/lib/download-manager'

/**
 * Boots the background download manager (auto Hafs download + resume).
 * Deliberately renders nothing: Mohamed ordered the automatic download
 * to stay invisible — no card, bar, or progress message anywhere.
 * Manual download management lives in the mushaf download dialog.
 */
export default function DownloadManagerStatus() {
  useEffect(() => { initDownloadManager() }, [])
  return null
}
