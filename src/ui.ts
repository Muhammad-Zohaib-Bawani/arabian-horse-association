import { type Doc, type EventItem, titleCase } from './lib'

/* ---------- site-wide overlays, opened from anywhere ---------- */
export type View = { kind: 'pdf'; href: string; label: string } | { kind: 'img'; items: { src: string; alt: string }[]; at: number }
export const openPalette = () => dispatchEvent(new Event('aha:palette'))
export const openView = (v: View) => dispatchEvent(new CustomEvent<View>('aha:view', { detail: v }))
/** Previews a PDF in place. Returns false where the browser cannot (phones), so the link opens normally. */
export function previewPdf(href: string, label: string) {
  if (!/\.pdf$/i.test(href) || !href.startsWith('/files/') || !navigator.pdfViewerEnabled || innerWidth < 768) return false
  openView({ kind: 'pdf', href, label })
  return true
}

/* ---------- search ---------- */
export type Indexed = { r: string; t: string; x: string }
export const hit = (hay: string, q: string) => { const h = hay.toLowerCase(); return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => h.includes(w)) }
export function find(q: string, idx: Indexed[] = [], docs: Doc[] = []) {
  const w = q.toLowerCase().trim().split(/\s+/)
  const pages = idx.filter((p) => hit(`${p.t} ${p.x}`, q)).map((p) => ({ ...p, s: w.filter((x) => p.t.toLowerCase().includes(x)).length * 10 - p.r.split('/').length })).sort((a, b) => b.s - a.s)
  return { pages, docs: docs.filter((d) => hit(`${d.label} ${d.href.split('/').pop()}`, q)), w }
}

/* ---------- events ---------- */
const nextDay = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10) }
export const eventPlace = (e: EventItem) => titleCase(e.loc.split('|').map((s) => s.trim()).filter(Boolean).join(', '))
export function saveEvent(e: EventItem) {
  const esc = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/([\\,;])/g, '\\$1').replace(/\r?\n/g, '\\n')
  const day = (s: string) => s.replaceAll('-', '')
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Arabian Horse Association//Calendar//EN', 'BEGIN:VEVENT', `UID:${day(e.start)}-${e.title.replace(/\W+/g, '')}@arabianhorses.org`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;VALUE=DATE:${day(e.start)}`, `DTEND;VALUE=DATE:${day(nextDay(e.end))}`,
    `SUMMARY:${esc(titleCase(e.title))}`, `LOCATION:${esc(eventPlace(e))}`, `DESCRIPTION:${esc(e.desc)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  Object.assign(document.createElement('a'), { href: url, download: `${e.title.replace(/\W+/g, '-').toLowerCase()}.ics` }).click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/* ---------- one photo per section ---------- */
export const sectionImg = (route: string) => {
  if (route.startsWith('/competition/national-events')) return '/img/nationals.webp'
  const n = { membership: 'membership', discover: 'discover', competition: 'competition', youth: 'youth', 'judges-stewards': 'judging', registration: 'registration', datasource: 'datasource', clubs: 'membership', calendar: 'nationals' }[route.split('/')[1]]
  return n && `/img/${n}.webp`
}
