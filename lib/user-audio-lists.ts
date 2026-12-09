import type { LibraryPlayerItem } from './persistent-player'

// Local-only listening stats and custom playlists. Nothing leaves the device.
const STATS_KEY = 'samee3_listen_stats_v1'
const PLAYLISTS_KEY = 'samee3_playlists_v1'
const ACTIVE_PLAYLIST_KEY = 'samee3_active_playlist_v1'

export type ListenEntry = { count: number; lastAt: number; item: LibraryPlayerItem }
export type Playlist = { id: string; name: string; items: LibraryPlayerItem[] }

function read<T>(key: string, fallback: T): T {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null')
    return (value ?? fallback) as T
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* ignore */ }
}

export function recordPlay(item: LibraryPlayerItem) {
  if (typeof window === 'undefined' || !item?.audioUrl) return
  const stats = read<Record<string, ListenEntry>>(STATS_KEY, {})
  const prev = stats[item.audioUrl]
  stats[item.audioUrl] = { count: (prev?.count || 0) + 1, lastAt: Date.now(), item }
  const trimmed = Object.entries(stats)
    .sort((a, b) => b[1].count - a[1].count || b[1].lastAt - a[1].lastAt)
    .slice(0, 60)
  write(STATS_KEY, Object.fromEntries(trimmed))
}

export function topListened(limit = 8): ListenEntry[] {
  if (typeof window === 'undefined') return []
  return Object.values(read<Record<string, ListenEntry>>(STATS_KEY, {}))
    .filter(entry => entry?.item?.audioUrl)
    .sort((a, b) => b.count - a.count || b.lastAt - a.lastAt)
    .slice(0, limit)
}

export function readPlaylists(): Playlist[] {
  if (typeof window === 'undefined') return []
  const list = read<Playlist[]>(PLAYLISTS_KEY, [])
  return Array.isArray(list) ? list.filter(p => p && typeof p.name === 'string' && Array.isArray(p.items)) : []
}

export function savePlaylists(list: Playlist[]) {
  write(PLAYLISTS_KEY, list)
}

export function createPlaylist(name: string): Playlist[] {
  const list = readPlaylists()
  list.push({ id: `pl-${Date.now()}`, name, items: [] })
  savePlaylists(list)
  try { localStorage.setItem(ACTIVE_PLAYLIST_KEY, list[list.length - 1].id) } catch { /* ignore */ }
  return list
}

export function deletePlaylist(id: string): Playlist[] {
  const list = readPlaylists().filter(p => p.id !== id)
  savePlaylists(list)
  return list
}

export function removeFromPlaylist(id: string, index: number): Playlist[] {
  const list = readPlaylists()
  const target = list.find(p => p.id === id)
  if (target && index >= 0 && index < target.items.length) target.items.splice(index, 1)
  savePlaylists(list)
  return list
}

// Adds to the last used playlist, creating "قائمتي" when none exists.
export function addToPlaylist(item: LibraryPlayerItem): { name: string; added: boolean } {
  const list = readPlaylists()
  let activeId = ''
  try { activeId = localStorage.getItem(ACTIVE_PLAYLIST_KEY) || '' } catch { /* ignore */ }
  let target = list.find(p => p.id === activeId) || list[0]
  if (!target) {
    target = { id: `pl-${Date.now()}`, name: 'قائمتي', items: [] }
    list.push(target)
  }
  const exists = target.items.some(entry => entry.audioUrl === item.audioUrl)
  if (!exists) target.items.push(item)
  savePlaylists(list)
  try { localStorage.setItem(ACTIVE_PLAYLIST_KEY, target.id) } catch { /* ignore */ }
  return { name: target.name, added: !exists }
}
