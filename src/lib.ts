import { useEffect, useState } from 'react'
import site from './data/site.json'

export type Kind = 'int' | 'ext' | 'doc' | 'member' | 'mail' | 'hash' | 'img' | 'dead'
export type Block =
  | { t: 'html'; html: string }
  | { t: 'slider'; items: Slide[] }
  | { t: 'acc'; items: { title: string; blocks: Block[] }[] }
  | { t: 'media'; img: string | null; alt: string; title: string; html: string }
  | { t: 'map'; set: 'all' | 'farms' }
  | { t: 'events' }
  | { t: 'regionmap'; img: string; w: number; h: number; areas: { title: string; href: string; points: string }[] }
export type Slide = { img: string; w: number; h: number; alt: string; href: string | null; text: string }
export type Page = { title: string; toc: { id: string; label: string; l: number }[]; aside: { href: string; label: string; kind: Kind }[]; blocks: Block[] }
export type NavItem = { label: string; href: string; children: { label: string; href: string; kind: Kind }[] }
export type EventItem = { title: string; start: string; end: string; date: string; cat: string; desc: string; loc: string; web: string; fb: string; cancelled: boolean; region: number | null }
export type Doc = { href: string; label: string; ext: string; page: string; orphan?: boolean }

export const OLD = 'https://www.arabianhorses.org'
export const LOGIN = `${OLD}/login`
/** Old account links that now have a page here. */
const AUTH_PAGES: Record<string, string> = { '': '/login', '/signin': '/login', '/createaccount': '/login/create-account', '/account/passwordhelp': '/login/password-help' }
export function authRoute(href: string) {
  const m = /^https?:\/\/www\.arabianhorses\.org\/login(\/[^?#]*)?\/?$/i.exec(href)
  return m ? AUTH_PAGES[(m[1] ?? '').replace(/\/$/, '').toLowerCase()] : undefined
}
export const nav = site.nav as NavItem[]
export const titles = site.titles as Record<string, string>
export const alias = site.alias as Record<string, string>
export const subjects = site.subjects as string[]

export const resources: { label: string; href: string }[] = [
  { label: 'Calendar of events', href: '/calendar' },
  { label: 'Get involved', href: '/discover/programs' },
  { label: 'News & media', href: '/additional/media' },
  { label: 'Forms', href: '/additional/forms' },
  { label: 'Document library', href: '/documents' },
  { label: 'Staff directory', href: '/staff' },
  { label: 'Sponsors', href: '/additional/sponsors' },
  { label: 'Careers', href: '/additional/careers' },
  { label: 'Contact us', href: '/contact' },
]

const extra: Record<string, string> = {
  '/calendar': 'Calendar of events', '/contact': 'Contact us', '/staff': 'Staff directory', '/documents': 'Document library', '/search': 'Search',
  '/additional': 'Resources', '/clubs': 'Clubs', '/additional/events': 'Events',
}
export const titleOf = (r: string) => nav.find((n) => n.href === r)?.label ?? nav.flatMap((n) => n.children).find((c) => c.href === r)?.label ?? titles[r] ?? extra[r]

/** Old-site URLs (trailing slashes, .html, /index.html, renamed pages) all resolve to one route. */
export function canonical(path: string) {
  let p = decodeURIComponent(path).replace(/\/index(\.html)?$/, '/').replace(/\.html$/, '').replace(/\/+$/, '') || '/'
  if (alias[p]) p = alias[p]
  else if (!titles[p]) {
    const k = p.toLowerCase()
    p = Object.keys(titles).find((t) => t.toLowerCase() === k) ?? p
  }
  return p
}

/** Count of content requests in flight; the page loader shows while it is above zero. */
let pending = 0
const listeners = new Set<() => void>()
const setPending = (d: number) => { pending += d; listeners.forEach((f) => f()) }
export const loading = {
  subscribe: (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } },
  get: () => pending,
}

const cache = new Map<string, Promise<unknown>>()
export function getJson<T>(name: string): Promise<T> {
  if (!cache.has(name)) {
    setPending(1)
    const p = fetch(`/content/${name}.json`).then((r) => {
      if (!r.ok || !r.headers.get('content-type')?.includes('json')) throw new Error(`Could not load ${name}`)
      return r.json()
    })
    p.catch(() => cache.delete(name)).finally(() => setPending(-1))
    cache.set(name, p)
  }
  return cache.get(name) as Promise<T>
}
export const pageKey = (r: string) => (r === '/' ? 'home' : r.slice(1).replaceAll('/', '__'))

export function useJson<T>(name: string | null) {
  const [s, set] = useState<{ name: string | null; data?: T; error?: boolean }>({ name: null })
  useEffect(() => {
    if (!name) return
    let live = true
    getJson<T>(name).then((data) => live && set({ name, data }), () => live && set({ name, error: true }))
    return () => { live = false }
  }, [name])
  return s.name === name ? s : { name, data: undefined, error: false }
}

export function useTitle(t?: string) {
  useEffect(() => { if (t) document.title = `${t} | Arabian Horse Association` }, [t])
}

export const todayIso = () => new Date().toLocaleDateString('en-CA')
export const webUrl = (s: string) => (/^https?:/i.test(s) ? s : `http://${s}`)
/** Calendar titles arrive in capitals. */
export const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s\-/(&|.'"])([a-z])/g, (m, a: string, b: string, i: number) => (a === "'" && i > 0 ? m : a + b.toUpperCase()))
  .replace(/\b(Aha|Ahc|Ahya|Usef|Arrp|Aerc|Natrc|Ii|Iii|Iv|Vi|Usa|Ca|Tx|Ny|Az|Co|Fl|Or|Wa|Mn|Wi|Mi|Oh|Pa|Nc|Sc|Va|Ky|Tn|Ok|Nm|Ut|Nv|Id|Mt|Wy|Nd|Sd|Ne|Ks|Mo|Ia|Il|Ga|Al|Ms|La|Ar|Md|De|Nj|Ct|Ri|Ma|Nh|Vt|Me|Wv|Bc|Ab|Sk|Mb|Qc)\b(?=$|[\s|,)])/g, (m) => (['Co', 'La', 'De', 'Me', 'Or', 'Al', 'Ma'].includes(m) ? m : m.toUpperCase()))
