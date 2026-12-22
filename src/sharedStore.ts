// Preview only: keeps the data that belongs to everyone (transfers, notifications, accounts, signature
// requests) the same in every browser, by mirroring these localStorage keys to the dev server's
// /api/shared store (see vite.config.ts). Without that server (a static build) each browser keeps its own.
const KEYS = ['aha-transfers', 'aha-notifications', 'aha-sign-requests', 'aha-preview-accounts', 'aha-preview-passwords', 'aha-preview-setup']
const API = '/api/shared', POLL_MS = 2000
const setLocal = Storage.prototype.setItem
let version = -1, pending = 0, writes = 0

type Entries = Record<string, unknown>
/** A key's value as entries by id: arrays of records by their id, objects by their keys. */
function entries(raw: string | null): { list: boolean; map: Entries; order: string[] } | null {
  try {
    const v = JSON.parse(raw ?? 'null')
    if (Array.isArray(v)) {
      if (!v.every((x) => x && typeof x === 'object' && typeof x.id === 'string')) return null
      return { list: true, map: Object.fromEntries(v.map((x) => [x.id, x])), order: v.map((x) => x.id) }
    }
    return v && typeof v === 'object' ? { list: false, map: v, order: Object.keys(v) } : null
  } catch { return null }
}

/**
 * Sends what changed in one key, entry by entry, so two browsers writing different entries never undo
 * each other (sending the whole value would let a browser with an older copy wipe the other's work).
 */
async function push(key: string, before: string | null, after: string) {
  const a = entries(before ?? (after.trim().startsWith('[') ? '[]' : '{}')), b = entries(after)
  let body: object
  if (a && b && a.list === b.list) {
    const set: Entries = {}
    for (const id of b.order) if (JSON.stringify(a.map[id]) !== JSON.stringify(b.map[id])) set[id] = b.map[id]
    const del = a.order.filter((id) => !(id in b.map))
    if (!Object.keys(set).length && !del.length) return
    body = { key, list: b.list, set, del, order: b.order }
  } else body = { key, value: after }
  pending++; writes++
  try {
    // our version is now behind the server's, so the next poll brings in this write plus anything newer
    await fetch(API, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  } catch { /* server gone: stays in this browser */ } finally { pending-- }
}

/** Writes what the server has into this browser and tells the open pages, as a change from another tab would. */
function apply(data: Record<string, string>) {
  for (const key of KEYS) {
    const value = data[key]
    if (value == null || localStorage.getItem(key) === value) continue
    setLocal.call(localStorage, key, value)
    window.dispatchEvent(new StorageEvent('storage', { key, newValue: value }))
  }
}

async function poll() {
  if (pending) return // a write of ours is on its way; don't overwrite it with older data
  const w = writes
  try {
    const r = await fetch(`${API}?since=${version}`)
    if (r.status !== 200 || pending || w !== writes) return // we wrote meanwhile: this answer may predate it
    const s = await r.json()
    version = s.version; apply(s.data)
  } catch { /* try again next time */ }
}

/** Loads the shared data before the app starts, then keeps it in step both ways. */
export async function startSharedStore() {
  let s: { version: number; data: Record<string, string> }
  try {
    const r = await fetch(API)
    if (!r.ok) return
    s = await r.json()
  } catch { return }
  version = s.version
  // what only this browser has so far goes to the server; what the server has wins
  for (const key of KEYS) { const mine = localStorage.getItem(key); if (s.data[key] == null && mine != null) void push(key, null, mine) }
  apply(s.data)
  Storage.prototype.setItem = function (key: string, value: string) {
    const shared = this === localStorage && KEYS.includes(key), before = shared ? localStorage.getItem(key) : null
    setLocal.call(this, key, value)
    if (shared) void push(key, before, value)
  }
  setInterval(poll, POLL_MS)
}
