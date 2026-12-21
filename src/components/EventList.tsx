import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarPlus, MapPin, X } from 'lucide-react'
import { eventPlace, saveEvent } from '../ui'
import { MonthGrid } from './MonthGrid'
import { type EventItem, titleCase, todayIso, useJson, webUrl } from '../lib'

export function EventRow({ e }: { e: EventItem }) {
  const [, m, d] = e.start.split('-').map(Number)
  const loc = eventPlace(e), act = 'inline-flex min-h-8 items-center gap-1.5 font-semibold text-brand underline-offset-4 hover:underline'
  return (
    <li className="grid grid-cols-[3rem_1fr] gap-4 border-t sm:grid-cols-[4.25rem_1fr] sm:gap-5 border-rule py-5 transition-colors hover:border-brand">
      <div className="text-brand" aria-hidden="true">
        <span className="block font-display text-[2.1rem] leading-none">{d}</span>
        <span className="text-sm font-semibold">{new Date(2000, m - 1, 1).toLocaleDateString('en-US', { month: 'short' })}</span>
      </div>
      <div className="min-w-0">
        <h3 className="font-sans text-[1.08rem] font-bold leading-snug">{titleCase(e.title)}{e.cancelled && <span className="ml-2 text-[#b3142b]">Cancelled</span>}</h3>
        <p className="text-soft">{e.date}{loc && <>, {loc}</>}</p>
        {e.desc && <p className="mt-1 max-w-[65ch] whitespace-pre-line">{e.desc.replace(/<[^>]+>/g, ' ')}</p>}
        <p className="mt-1.5 flex flex-wrap items-center gap-x-4 text-[0.95rem]">
          {e.cat && <span className="text-soft">{e.cat}</span>}{e.region && <span className="text-soft">Region {e.region}</span>}
          {!e.cancelled && e.end >= todayIso() && <button type="button" className={act} onClick={() => saveEvent(e)}><CalendarPlus size={16} aria-hidden />Add to calendar</button>}
          {loc && <a className={act} href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(loc)}`} target="_blank" rel="noopener"><MapPin size={16} aria-hidden />Directions</a>}
          {e.web && <a className={act} href={webUrl(e.web)} target="_blank" rel="noopener">Website</a>}
          {e.fb && <a className={act} href={webUrl(e.fb)} target="_blank" rel="noopener">Facebook</a>}
        </p>
      </div>
    </li>
  )
}

export function EventList() {
  const { data, error } = useJson<EventItem[]>('_events')
  const [cat, setCat] = useState(''), [reg, setReg] = useState(''), [past, setPast] = useState(false), [sp] = useSearchParams(), [q, setQ] = useState(sp.get('q') ?? ''), [day, setDay] = useState('')
  const cats = useMemo(() => [...new Set(data?.map((e) => e.cat).filter(Boolean))].sort(), [data])
  const pool = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (data ?? []).filter((e) => (!cat || e.cat === cat) && (!reg || String(e.region) === reg) && (!s || `${e.title} ${e.loc} ${e.desc}`.toLowerCase().includes(s)))
  }, [data, cat, reg, q])
  const groups = useMemo(() => {
    const t = todayIso()
    const list = pool.filter((e) => (day ? e.start <= day && e.end >= day : past ? e.end < t : e.end >= t))
    if (past && !day) list.reverse()
    const g = new Map<string, EventItem[]>()
    for (const e of list) { const k = e.start.slice(0, 7); g.set(k, [...(g.get(k) ?? []), e]) }
    return [...g]
  }, [pool, past, day])
  if (error) return <p className="py-8">The events could not be loaded. Refresh the page to try again.</p>
  return (
    <section className="@container">
      <div className="grid gap-4 rounded-2xl bg-brand-tint p-5 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm font-semibold">Find an event<input className="field mt-1 font-normal" value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder="Name, venue or city" /></label>
        <label className="text-sm font-semibold">Category<select className="field mt-1 font-normal" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option>{cats.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="text-sm font-semibold">Region<select className="field mt-1 font-normal" value={reg} onChange={(e) => setReg(e.target.value)}><option value="">All regions</option>{Array.from({ length: 18 }, (_, i) => <option key={i} value={i + 1}>Region {i + 1}</option>)}</select></label>
        <label className="text-sm font-semibold">Dates<select className="field mt-1 font-normal" value={past ? 'p' : 'u'} onChange={(e) => { setPast(e.target.value === 'p'); setDay('') }}><option value="u">Upcoming</option><option value="p">Past</option></select></label>
      </div>
      <div className="mt-8 grid items-start gap-x-12 gap-y-8 @3xl:grid-cols-[330px_minmax(0,1fr)]">
      <div className="@3xl:sticky @3xl:top-28"><MonthGrid events={pool} day={day} onPick={setDay} /></div>
      <div className="min-w-0 [&>div:first-child]:mt-0">
      {day && <p role="status" className="mb-6"><button type="button" className="btn-line" onClick={() => setDay('')}>{new Date(`${day}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}<X size={18} aria-label="Clear this day" /></button></p>}
      {!data ? <p className="py-8 text-soft">Loading events…</p> : groups.length === 0 ? <p className="py-8">No events match these filters. Try another category or region.</p> : groups.map(([k, es]) => (
        <div key={k} className="enter mt-10">
          <h2 className="mb-3 text-2xl text-brand-deep">{new Date(`${k}-15`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2>
          <ul>{es.map((e, i) => <EventRow key={i} e={e} />)}</ul>
        </div>
      ))}
      </div>
      </div>
    </section>
  )
}
