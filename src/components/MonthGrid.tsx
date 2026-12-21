import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { type EventItem, todayIso } from '../lib'

const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`

/** Month view: darker days hold more events, and picking a day filters the list beside it. */
export function MonthGrid({ events, day, onPick }: { events: EventItem[]; day: string; onPick: (d: string) => void }) {
  const today = todayIso()
  const [ym, setYm] = useState(() => today.slice(0, 7))
  const [y, m] = [Number(ym.slice(0, 4)), Number(ym.slice(5)) - 1]
  const n = new Date(y, m + 1, 0).getDate(), lead = new Date(y, m, 1).getDay()
  const count = useMemo(() => Array.from({ length: n }, (_, i) => { const d = iso(y, m, i + 1); return events.filter((e) => e.start <= d && e.end >= d).length }), [events, y, m, n])
  const turn = (d: number) => setYm(iso(new Date(y, m + d, 1).getFullYear(), new Date(y, m + d, 1).getMonth(), 1).slice(0, 7))
  const btn = 'grid size-11 place-items-center rounded-full text-brand hover:bg-brand-tint'
  const tone = (c: number) => (c === 0 ? 'text-soft' : c < 3 ? 'bg-brand-tint font-semibold text-brand hover:bg-brand-pale' : c < 6 ? 'bg-brand-pale font-semibold text-brand-deep hover:bg-brand hover:text-white' : 'bg-brand font-semibold text-white hover:bg-brand-deep')
  return (
    <div className="rounded-2xl border border-rule p-4">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Previous month" className={btn} onClick={() => turn(-1)}><ChevronLeft /></button>
        <h3 aria-live="polite" className="text-xl text-brand-deep">{new Date(y, m, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h3>
        <button type="button" aria-label="Next month" className={btn} onClick={() => turn(1)}><ChevronRight /></button>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1 text-center" key={ym}>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i} aria-hidden className="py-1 text-sm text-soft">{d}</span>)}
        {count.map((c, i) => {
          const d = iso(y, m, i + 1)
          return (
            <button key={d} type="button" disabled={!c} aria-pressed={day === d} style={i ? undefined : { gridColumnStart: lead + 1 }}
              aria-label={`${new Date(y, m, i + 1).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}, ${c} ${c === 1 ? 'event' : 'events'}`}
              onClick={() => onPick(day === d ? '' : d)}
              className={`enter grid aspect-square min-h-9 place-items-center rounded-full tabular-nums transition-colors disabled:cursor-default aria-pressed:!bg-brand-deep aria-pressed:!text-white ${tone(c)} ${d === today ? 'ring-2 ring-brand ring-offset-2' : ''}`}>{i + 1}</button>
          )
        })}
      </div>
      <p className="mt-3 text-sm text-soft">Darker days have more events. Pick a day to see them.</p>
    </div>
  )
}
