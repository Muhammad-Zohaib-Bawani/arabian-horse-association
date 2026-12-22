// Preview only: keeps the data that belongs to everyone (transfers, notifications, accounts, signature
// requests) the same in every browser, by mirroring these localStorage keys to the dev server's
// /api/shared store (see vite.config.ts). Without that server (a static build) each browser keeps its own.
const KEYS = ['aha-transfers', 'aha-notifications', 'aha-sign-requests', 'aha-preview-accounts', 'aha-preview-passwords', 'aha-preview-setup']
const API = '/api/shared', POLL_MS = 2000
const setLocal = Storage.prototype.setItem
let version = -1, pending = 0

/** Sends one key's new value to the server. */
async function push(key: string, value: string) {
  pending++
  try {
    // our version is now behind the server's, so the next poll brings in this write plus anything newer
    await fetch(API, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, value }) })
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
  try {
    const r = await fetch(`${API}?since=${version}`)
    if (r.status !== 200 || pending) return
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
  for (const key of KEYS) { const mine = localStorage.getItem(key); if (s.data[key] == null && mine != null) void push(key, mine) }
  apply(s.data)
  Storage.prototype.setItem = function (key: string, value: string) {
    setLocal.call(this, key, value)
    if (this === localStorage && KEYS.includes(key)) void push(key, value)
  }
  setInterval(poll, POLL_MS)
}
