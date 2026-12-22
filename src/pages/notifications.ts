// In-portal notifications (the bell in the header). Kept in this browser; in the real portal they come with the emails.
import { useEffect, useState } from 'react'

export type Notice = { id: string; to: string[]; title: string; body: string; link: string; at: string; read: boolean }

const KEY = 'aha-notifications', CHANGED = 'aha-notifications-changed'
const all = (): Notice[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') } catch { return [] } }
const save = (v: Notice[]) => { localStorage.setItem(KEY, JSON.stringify(v.slice(0, 50))); window.dispatchEvent(new Event(CHANGED)) }

/** Sends a notification to an account, by its number and/or email address. */
export function notify(to: (string | undefined)[], n: Pick<Notice, 'title' | 'body' | 'link'>) {
  const keys = to.filter((x): x is string => !!x?.trim()).map((x) => x.trim().toLowerCase())
  if (keys.length) save([{ ...n, to: keys, id: crypto.randomUUID().slice(0, 8), at: new Date().toISOString(), read: false }, ...all()])
}
export const markRead = (id: string) => save(all().map((n) => (n.id === id ? { ...n, read: true } : n)))
export const markAllRead = (keys: string[]) => save(all().map((n) => (n.to.some((k) => keys.includes(k)) ? { ...n, read: true } : n)))

/** The notifications for this account, newest first; updates live. */
export function useNotices(acc: { number: string; email: string } | null) {
  const pick = () => { if (!acc) return []; const k = [acc.number, acc.email.toLowerCase()]; return all().filter((n) => n.to.some((x) => k.includes(x))) }
  const [list, setList] = useState(pick)
  useEffect(() => {
    const sync = () => setList(pick())
    sync(); window.addEventListener(CHANGED, sync); window.addEventListener('storage', sync)
    return () => { window.removeEventListener(CHANGED, sync); window.removeEventListener('storage', sync) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acc?.number, acc?.email])
  return list
}
