import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, CalendarDays, CornerDownLeft, FileText, Search, X } from 'lucide-react'
import { type Doc, type EventItem, nav, resources, titleCase, titleOf, todayIso, useJson } from '../lib'
import { find, hit, type Indexed, previewPdf } from '../ui'

type Row = { id: string; group: string; label: string; note: string; Icon: typeof Search; run: () => void }

export default function Palette() {
  const ref = useRef<HTMLDialogElement>(null), go = useNavigate()
  const [on, setOn] = useState(false), [q, setQ] = useState(''), [at, setAt] = useState(0), dq = useDeferredValue(q)
  const { data: idx } = useJson<Indexed[]>(on ? '_search' : null), { data: docs } = useJson<Doc[]>(on ? '_docs' : null), { data: events } = useJson<EventItem[]>(on ? '_events' : null)

  useEffect(() => {
    const open = () => { setOn(true); if (!ref.current?.open) ref.current?.showModal() }
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).matches?.('input, textarea, select')
      if ((e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) { e.preventDefault(); open() }
    }
    addEventListener('aha:palette', open); addEventListener('keydown', key)
    return () => { removeEventListener('aha:palette', open); removeEventListener('keydown', key) }
  }, [])

  const rows = useMemo<Row[]>(() => {
    const to = (h: string) => () => go(h)
    if (dq.trim().length < 2) return [...nav.map((n) => ({ group: 'Sections', label: n.label, href: n.href })), ...resources.map((r) => ({ group: 'Quick links', ...r }))]
      .map((r) => ({ id: r.group + r.href, group: r.group, label: r.label, note: '', Icon: ArrowRight, run: to(r.href) }))
    const f = find(dq, idx, docs), t = todayIso()
    return [
      ...f.pages.slice(0, 6).map((p) => ({ id: p.r, group: 'Pages', label: p.r === '/' ? 'Home' : p.t, note: titleOf('/' + p.r.split('/')[1]) ?? '', Icon: ArrowRight, run: to(p.r) })),
      ...f.docs.slice(0, 5).map((d) => ({ id: d.href, group: 'Documents', label: d.label, note: d.ext.toUpperCase(), Icon: FileText, run: () => { if (!previewPdf(d.href, d.label)) open(d.href, '_blank', 'noopener') } })),
      ...(events ?? []).filter((e) => e.end >= t && hit(`${e.title} ${e.loc}`, dq)).slice(0, 4).map((e, i) => ({ id: 'e' + i, group: 'Events', label: titleCase(e.title), note: e.date, Icon: CalendarDays, run: to(`/calendar?q=${encodeURIComponent(e.title)}`) })),
      { id: 'all', group: 'More', label: `See all results for “${dq.trim()}”`, note: '', Icon: Search, run: to(`/search?q=${encodeURIComponent(dq.trim())}`) },
    ]
  }, [dq, idx, docs, events, go])
  const cur = Math.min(at, rows.length - 1)
  const pick = (r: Row) => { ref.current?.close(); r.run() }
  const move = (d: number) => { const n = (cur + d + rows.length) % rows.length; setAt(n); document.getElementById(`cmd-${n}`)?.scrollIntoView({ block: 'nearest' }) }

  return (
    <dialog ref={ref} aria-label="Search" onClose={() => { setQ(''); setAt(0) }} onClick={(e) => { if (e.target === e.currentTarget) ref.current?.close() }}
      className="pop mx-auto mt-[10vh] w-[min(680px,calc(100vw-2rem))] max-w-none overflow-hidden rounded-2xl bg-white p-0 text-ink shadow-2xl">
      <div className="flex items-center gap-3 border-b border-rule pl-5 pr-2">
        <Search size={20} className="shrink-0 text-brand" aria-hidden />
        <input autoFocus role="combobox" aria-expanded="true" aria-controls="cmd-list" aria-activedescendant={`cmd-${cur}`} aria-label="Search pages, documents and events" placeholder="Search pages, documents and events"
          className="min-h-15 min-w-0 flex-1 bg-transparent text-lg outline-none" value={q} onChange={(e) => { setQ(e.target.value); setAt(0) }}
          onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); move(1) } else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1) } else if (e.key === 'Enter' && rows[cur]) { e.preventDefault(); pick(rows[cur]) } }} />
        <button type="button" aria-label="Close search" className="grid size-11 place-items-center rounded-full hover:bg-brand-tint" onClick={() => ref.current?.close()}><X size={20} /></button>
      </div>
      <ul id="cmd-list" role="listbox" aria-label="Results" className="max-h-[min(60vh,520px)] overflow-y-auto p-2">
        {rows.map((r, i) => (
          <li key={r.id} role="presentation">
            {r.group !== rows[i - 1]?.group && r.group !== 'More' && <div className="px-3 pb-1 pt-3 text-sm font-semibold text-soft" aria-hidden="true">{r.group}</div>}
            <div id={`cmd-${i}`} role="option" aria-selected={i === cur} onPointerMove={() => i !== cur && setAt(i)} onClick={() => pick(r)} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 aria-selected:bg-brand aria-selected:text-white">
              <r.Icon size={18} className="shrink-0 opacity-70" aria-hidden /><span className="min-w-0 flex-1 truncate font-medium">{r.label}</span><span className="max-w-[45%] truncate text-sm opacity-75">{r.note}</span>{i === cur && <CornerDownLeft size={16} className="max-sm:hidden" aria-hidden />}
            </div>
          </li>
        ))}
      </ul>
    </dialog>
  )
}
