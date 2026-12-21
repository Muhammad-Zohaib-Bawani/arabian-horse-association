import { lazy, memo, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { authRoute, type Block, type Slide } from '../lib'
import { openView, previewPdf } from '../ui'
import { emblem } from '../data/logo'
import textImages from '../data/textButtons.json'
import { SmartLink } from './Shell'
import { Regions } from './Regions'
import { EventList } from './EventList'

const PlaceMap = lazy(() => import('./PlaceMap'))

/** Brings an anchor into view, opening any accordion that hides it. */
export function reveal(id: string) {
  const el = document.getElementById(id) ?? document.getElementById(decodeURIComponent(id))
  if (!el) return false
  for (let p = el.parentElement; p; p = p.parentElement) if (p instanceof HTMLDetailsElement) p.open = true
  if (el instanceof HTMLDetailsElement) el.open = true
  el.scrollIntoView()
  return true
}

const horse = `<svg viewBox="${emblem.vb}" width="26" height="26" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="${emblem.d}"/></svg>`
const svg = (d: string) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`
const ICON = {
  down: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  chart: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  play: '<circle cx="12" cy="12" r="10"/><path d="m10 8 6 4-6 4Z"/>',
  pen: '<path d="M12 20h9"/><path d="M16.4 3.6a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z"/>',
  heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/>',
  user: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  link: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  dna: '<path d="M2 15c6.667-6 13.333 0 20-6"/><path d="M9 22c1.798-1.998 2.518-3.995 2.807-5.993"/><path d="M15 2c-1.798 1.998-2.518 3.995-2.807 5.993"/><path d="m17 6-2.5-2.5"/><path d="m14 8-1-1"/><path d="m7 18 2.5 2.5"/><path d="m3.5 14.5.5.5"/><path d="m20 9 .5.5"/><path d="m6.5 12.5 1 1"/><path d="m16.5 10.5 1 1"/><path d="m10 16 1.5 1.5"/>',
}
/** Buttons that the old site drew as pictures of text: [label, note, icon]. Rebuilt as real, themed buttons. */
const TEXT_BUTTONS: Record<string, [string, string, keyof typeof ICON | 'horse']> = {
  AHA_Top_Reg_Purebred: ['Purebred Arabian', 'How to register', 'horse'],
  AHA_Top_Reg_Half: ['Half-Arabian / Anglo-Arabian', 'How to register', 'horse'],
  AHA_Top_Reg_Transported: ['Transported Semen / ET', 'Breeding requirements', 'dna'],
  AHA_Top_Reg_Name: ['Name Search', 'Check a name is free', 'search'],
  AHA_Reg_Purebred_App: ['Registration Application', 'Purebred Arabian', 'file'],
  AHA_Reg_Half_Anglo_App: ['Registration Application', 'Half-Arabian / Anglo-Arabian', 'file'],
}
/** Every other picture-of-text button on the site, by file name: "Label" or "Label|note". The icon follows from the words. */
const ICON_FOR: [RegExp, keyof typeof ICON][] = [
  [/Live Feed|YouTube|Video|Podcast|Playlist/i, 'play'], [/Results|Stat|Milestones/i, 'chart'], [/Schedule|Times|Sign-Up|Add An Event|Host an Event/i, 'calendar'],
  [/Enroll|Entry|Enter|Apply|Join|Nomination|Create Account|Declare|Log|Point Designation/i, 'pen'], [/Donate|Grant|Auction|Patron|Sponsor/i, 'heart'],
  [/Info|Learn More|Overview/i, 'info'], [/Logo/i, 'down'], [/Search|Find/i, 'search'], [/Contacts/i, 'user'],
  [/Form|Application|Packet|Template|Checklist|Flyer|Sheet|Release|Guide|Rules|Language|Letter|Rulebook|Test|Chapters|Policy|List|Chart|Omnibus|Resolution|Ads/i, 'file'],
]
const iconFor = (label: string) => ICON_FOR.find(([re]) => re.test(label))?.[1] ?? 'link'
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** Swaps those pictures for markup; the link and its attributes stay as they were. */
function textButtons(html: string) {
  if (!html.includes('data-img')) return html
  return html.replace(/<a ([^>]*)data-img=""><img src="[^"]*\/([^"/]+)"[^>]*><\/a>/g, (all, attrs: string, file: string) => {
    const doc = /class="doc"/.test(attrs), jump = /href="#/.test(attrs), stem = file.replace(/\.png$/, '')
    const known = TEXT_BUTTONS[stem], text = (textImages as Record<string, string>)[file]
    if (!known && !text) return all
    // the link may already carry a class (e.g. "ext"): keep it and add ours to the same attribute
    const had = / ?class="([^"]*)"/.exec(attrs.replace(/class="doc" ?/, ''))?.[1] ?? ''
    const clean = attrs.replace(/class="doc" ?/, '').replace(/ ?class="[^"]*"/, '').trim() + ' '
    const cls = (c: string) => `class="${had ? `${had} ` : ''}${c}"`
    if (!known && /^\d{4}$/.test(text)) return `<a ${clean}${doc ? `aria-label="${text} (PDF)" ` : ''}${cls('text-btn-year')}>${text}${doc ? '<span class="tb-tag">PDF</span>' : ''}</a>`
    const [lab, nt] = text?.split('|') ?? []
    const [label, note, icon]: [string, string | undefined, keyof typeof ICON | 'horse'] = known ?? [lab, nt, iconFor(lab)]
    const end = doc ? `<span class="tb-tag">PDF</span>` : svg(jump ? ICON.down : '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>')
    return `<a ${clean}${doc ? `aria-label="${esc(label)}${note ? `, ${esc(note)}` : ''} (PDF)" ` : ''}${cls(`text-btn${doc && known ? ' text-btn-doc' : ''}`)}><span class="tb-icon">${icon === 'horse' ? horse : svg(ICON[icon])}</span><span class="tb-text"><b>${esc(label)}</b>${note ? `<small>${esc(note)}</small>` : ''}</span><span class="tb-end">${end}</span></a>`
  })
}

/** Adds behaviour to CMS markup: whole-card links, zoomable images and a filter on long tables. */
function enhance(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('.cell:has(.icon)').forEach((c) => { if (new Set([...c.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'))).size === 1) c.classList.add('linked') })
  root.querySelectorAll<HTMLImageElement>('img:not(.icon):not(a img)').forEach((img) => {
    const mark = () => {
      if (img.naturalWidth < 300 || img.naturalWidth < img.clientWidth * 1.15) return
      img.classList.add('zoom'); img.tabIndex = 0; img.role = 'button'; img.setAttribute('aria-label', `Enlarge image: ${img.alt || 'photo'}`)
    }
    if (img.complete) mark(); else img.addEventListener('load', mark, { once: true })
  })
  root.querySelectorAll<HTMLElement>('#horseSearchForm:empty, #horseSearchForm:has(> .tableSeparate)').forEach(nameSearch)
  root.querySelectorAll<HTMLElement>('.table-wrap').forEach((w) => {
    const rows = [...w.querySelectorAll('tr')]
    if (rows.length < 25 || w.previousElementSibling?.classList.contains('table-find')) return
    const box = document.createElement('label'), input = document.createElement('input'), note = document.createElement('span')
    box.className = 'table-find'; input.className = 'field'; input.type = 'search'; input.placeholder = 'Name, class or amount'; note.setAttribute('role', 'status')
    box.append('Filter this table', input, note)
    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase()
      let n = 0
      for (const r of rows) { const on = !q || r.matches('.head') || r.textContent!.toLowerCase().includes(q); r.hidden = !on; if (on && !r.matches('.head, .sub')) n++ }
      note.textContent = q ? `${n} ${n === 1 ? 'row' : 'rows'}` : ''
    })
    w.before(box)
  })
}
/** The horse-name check from the old registration page: same rules, and the search itself still runs on arabianhorses.org. */
function nameSearch(slot: HTMLElement) {
  slot.innerHTML = `<form class="name-check" action="https://www.arabianhorses.org/registration/registrations/#SearchHorse" method="post" target="_blank" novalidate>
    <label for="nc-name">Name choice</label>
    <div class="nc-row"><input id="nc-name" class="field" name="name" maxlength="21" autocomplete="off" spellcheck="false" aria-describedby="nc-meter nc-msg">
    <button class="btn-solid" name="searchHorse" value="Search" disabled>Search on arabianhorses.org</button></div>
    <p id="nc-meter" class="nc-meter"><span data-k="len">0 / 21 characters</span><span data-k="parts">0 / 4 parts</span></p>
    <p id="nc-msg" class="nc-msg" role="status"></p></form>`
  const f = slot.querySelector('form')!, input = f.querySelector('input')!, go = f.querySelector('button')!, msg = f.querySelector('.nc-msg')!
  const chip = (k: string) => f.querySelector<HTMLElement>(`[data-k="${k}"]`)!
  const check = () => {
    const v = input.value, parts = v.trim() ? v.trim().split(/[ -]+/).length : 0
    const err = !v.trim() ? '' : /[^a-zA-Z -]/.test(v) ? 'Use letters, spaces and dashes only: no numbers or special characters.' : parts > 4 ? 'Too many parts: remove a space or dash.' : ''
    chip('len').textContent = `${v.length} / 21 characters`; chip('len').dataset.state = v.length >= 21 ? 'full' : ''
    chip('parts').textContent = `${parts} / 4 parts`; chip('parts').dataset.state = parts > 4 ? 'bad' : ''
    msg.textContent = err || (v.trim() ? 'Looks valid. Search to see whether it is available.' : '')
    msg.className = `nc-msg${err ? ' bad' : v.trim() ? ' ok' : ''}`
    input.setAttribute('aria-invalid', String(!!err)); go.disabled = !v.trim() || !!err
  }
  input.addEventListener('input', check)
  f.addEventListener('submit', (e) => { if (go.disabled) e.preventDefault() })
}
const zoom = (img: HTMLImageElement) => {
  const all = [...document.querySelectorAll<HTMLImageElement>('#main img.zoom')].filter((i) => i.offsetParent)
  openView({ kind: 'img', items: all.map((i) => ({ src: i.src, alt: i.alt })), at: Math.max(0, all.indexOf(img)) })
}

export const Html = memo(function Html({ html, className = '' }: { html: string; className?: string }) {
  const go = useNavigate(), ref = useRef<HTMLDivElement>(null)
  useEffect(() => enhance(ref.current!), [html])
  const inner = useMemo(() => ({ __html: textButtons(html) }), [html])
  return (
    <div
      ref={ref}
      className={`prose-aha ${className}`}
      onPointerMove={(e) => {
        const c = (e.target as HTMLElement).closest<HTMLElement>('.cell:has(.icon)')
        if (c) { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`) }
      }}
      onKeyDown={(e) => { const t = e.target as HTMLElement; if (t.matches('img.zoom') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); zoom(t as HTMLImageElement) } }}
      onClick={(e) => {
        const t = e.target as HTMLElement, a = t.closest('a'), h = a?.getAttribute('href')
        if (e.metaKey || e.ctrlKey || e.shiftKey) return
        if (!h) {
          if (t.matches('img.zoom')) zoom(t as HTMLImageElement)
          else if (!getSelection()?.toString()) t.closest('.cell.linked')?.querySelector<HTMLElement>('a[href]')?.click()
          return
        }
        if (authRoute(h)) { e.preventDefault(); go(authRoute(h)!) }
        else if (h.startsWith('#')) { e.preventDefault(); if (h.length > 1) { history.replaceState(history.state, '', h); reveal(h.slice(1)) } }
        else if (previewPdf(h, a!.getAttribute('aria-label') || a!.textContent?.trim() || a!.querySelector('img')?.alt || 'Document')) e.preventDefault()
        else if (/^\/(?!files\/)/.test(h)) { e.preventDefault(); go(h) }
      }}
      dangerouslySetInnerHTML={inner}
    />
  )
})

export function Slider({ items }: { items: Slide[] }) {
  const ref = useRef<HTMLUListElement>(null), drag = useRef({ x: 0, left: 0, on: false, moved: false })
  const [at, setAt] = useState(0), [end, setEnd] = useState(false)
  // partner logos are easier to scan all at once than in a rotating strip
  if (items.every((i) => i.w <= 320)) return <LogoWall items={items} />
  const kids = () => [...(ref.current?.children ?? [])] as HTMLElement[]
  const goTo = (n: number) => { const k = kids(), t = k[Math.max(0, Math.min(n, k.length - 1))]; if (t) ref.current!.scrollTo({ left: t.offsetLeft - k[0].offsetLeft, behavior: 'smooth' }) }
  const read = () => {
    const u = ref.current!, k = kids(), last = u.scrollLeft + u.clientWidth >= u.scrollWidth - 4
    setEnd(last)
    setAt(k.reduce((b, c, i) => (Math.abs(c.offsetLeft - k[0].offsetLeft - u.scrollLeft) < Math.abs(k[b].offsetLeft - k[0].offsetLeft - u.scrollLeft) ? i : b), 0))
  }
  const drop = () => {
    const d = drag.current, u = ref.current!
    if (!d.on) return
    d.on = false
    if (d.moved) { const w = kids()[0].offsetWidth, by = u.scrollLeft - d.left; goTo(Math.round(d.left / w) + (Math.abs(by) > 50 ? Math.sign(by) * Math.max(1, Math.round(Math.abs(by) / w)) : 0)) }
    setTimeout(() => u.classList.remove('dragging'), 350)
  }
  const btn = 'grid size-11 place-items-center rounded-full border border-brand/40 text-brand transition-colors hover:bg-brand hover:text-white disabled:pointer-events-none disabled:opacity-35'
  return (
    <section aria-label="Announcements" aria-roledescription="carousel" className="my-8">
      <ul ref={ref} tabIndex={0} onScroll={read} className="slides flex snap-x snap-mandatory gap-5 overflow-x-auto pb-1"
        onPointerDown={(e) => { if (e.pointerType === 'mouse' && e.button === 0) drag.current = { x: e.clientX, left: ref.current!.scrollLeft, on: true, moved: false } }}
        onPointerMove={(e) => { const d = drag.current; if (!d.on) return; if (Math.abs(e.clientX - d.x) > 6 && !d.moved) { d.moved = true; ref.current!.classList.add('dragging') } if (d.moved) ref.current!.scrollLeft = d.left - (e.clientX - d.x) }}
        onPointerUp={drop} onPointerLeave={drop} onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => { if (drag.current.moved) { e.preventDefault(); e.stopPropagation(); drag.current.moved = false } }}>
        {items.map((s, i) => {
          const img = <img src={s.img} alt={s.alt} width={s.w} height={s.h} loading={i > 1 ? 'lazy' : 'eager'} draggable={false} className="h-auto w-full transition-transform duration-500 group-hover:scale-[1.025]" />
          const c = 'group block overflow-hidden rounded-xl'
          return <li key={s.img + i} className="w-[88%] max-w-[640px] shrink-0 snap-start">{s.href ? <SmartLink href={s.href} className={c}>{img}</SmartLink> : <span className={c}>{img}</span>}{s.text && <Html html={s.text} className="mt-3" />}</li>
        })}
      </ul>
      {items.length > 1 && (
        <div className="mt-4 flex items-center gap-2">
          <button type="button" aria-label="Previous" disabled={at === 0} className={btn} onClick={() => goTo(at - 1)}><ChevronLeft /></button>
          <button type="button" aria-label="Next" disabled={end} className={btn} onClick={() => goTo(at + 1)}><ChevronRight /></button>
          <div className="ml-3 flex min-w-0 flex-1 max-w-md">
            {items.map((s, i) => <button key={s.img + i} type="button" aria-label={`Go to item ${i + 1} of ${items.length}`} aria-current={i === at || undefined} onClick={() => goTo(i)} className="group flex h-11 flex-1 items-center px-0.5"><span className={`h-1 w-full rounded-full transition-colors ${i === at ? 'bg-brand' : 'bg-rule group-hover:bg-brand-pale'}`} /></button>)}
          </div>
        </div>
      )}
    </section>
  )
}

export function LogoWall({ items }: { items: Slide[] }) {
  return (
    <ul className="my-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-rule bg-rule sm:grid-cols-3 lg:grid-cols-4">
      {items.map((s, i) => {
        const img = <img src={s.img} alt={s.alt.replace(/^(CPartner|CSponsor|Sponsor|Partner|Youth Sponsors) /, '').replace(/ Logo$/, '')} loading="lazy" className="max-h-18 w-auto max-w-full object-contain" />
        const c = 'grid h-28 w-full place-items-center bg-white p-5 transition-colors hover:bg-brand-tint [&_img]:transition-transform [&_img]:duration-300 hover:[&_img]:scale-108'
        return <li key={s.img + i} className="flex bg-white">{s.href ? <SmartLink href={s.href} className={c}>{img}</SmartLink> : <span className={c}>{img}</span>}</li>
      })}
    </ul>
  )
}

function Accordion({ items }: { items: { title: string; blocks: Block[] }[] }) {
  const ref = useRef<HTMLDivElement>(null), [all, setAll] = useState(false)
  const sync = () => setAll([...ref.current!.querySelectorAll(':scope > details')].every((d) => (d as HTMLDetailsElement).open))
  return (
    <div className="my-6">
      {items.length > 3 && <div className="mb-2 text-right"><button type="button" className="min-h-11 font-semibold text-brand underline-offset-4 hover:underline" onClick={() => ref.current!.querySelectorAll<HTMLDetailsElement>(':scope > details').forEach((d) => { d.open = !all })}>{all ? 'Close all' : 'Open all'}</button></div>}
      <div ref={ref} className="border-t border-rule">
        {items.map((i, n) => (
          <details key={n} onToggle={sync} className="group border-b border-rule">
            <summary className="flex min-h-16 list-none items-center justify-between gap-4 py-3 font-display text-[1.3rem] leading-snug text-brand-deep transition-colors hover:text-brand">
              {i.title}<span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-tint text-brand transition-colors group-open:bg-brand group-open:text-white"><Plus aria-hidden size={20} className="transition-transform duration-300 group-open:rotate-45" /></span>
            </summary>
            <div className="pb-8 pt-1"><Blocks blocks={i.blocks} /></div>
          </details>
        ))}
      </div>
    </div>
  )
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return blocks.map((b, i) => {
    switch (b.t) {
      case 'html': return <Html key={i} html={b.html} className="[&:not(:first-child)]:mt-6" />
      case 'slider': return <Slider key={i} items={b.items} />
      case 'acc': return <Accordion key={i} items={b.items} />
      case 'regionmap': return <div key={i} className="my-8"><Regions /></div>
      case 'events': return <EventList key={i} />
      case 'map': return <Suspense key={i} fallback={<p className="py-10 text-soft">Loading map…</p>}><PlaceMap set={b.set} /></Suspense>
      case 'media': return (
        <article key={i} className="grid gap-x-8 gap-y-4 border-t border-rule py-8 sm:grid-cols-[185px_1fr]">
          <div>{b.img && <img src={b.img} alt={b.alt} loading="lazy" className="w-[185px] max-w-full" />}</div>
          <div><h3 className="mb-2 text-2xl text-brand-deep">{b.title}</h3><Html html={b.html} /></div>
        </article>
      )
    }
  })
}
