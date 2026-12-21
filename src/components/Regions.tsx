import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { titleCase, useJson } from '../lib'
import regionMap from '../data/regionmap.json'

type Person = { role: string; lines: string[]; mail: string | null }
type Region = { area: string; site: string | null; directors: Person[]; clubs: { num: string; name: string }[] }
const MAP = '/files/export/content.export/images/AHA_Region_Map.png_659205606.png'

/** Map of the 18 regions. Hovering previews a region; a click or tap keeps it. */
export function Regions() {
  const { data } = useJson<Record<string, Region>>('_clubs')
  const [pin, setPin] = useState('9'), [over, setOver] = useState('')
  const n = over || pin, r = data?.[n]
  return (
    <div className="grid items-start gap-x-12 gap-y-8 lg:grid-cols-[1.15fr_1fr]">
      <div>
        <svg viewBox="0 0 575 516" role="img" aria-label="Map of the 18 AHA regions in the United States and Canada" className="w-full" onPointerLeave={() => setOver('')}>
          <image href={MAP} width="575" height="516" className="opacity-60 grayscale" />
          {regionMap.map((a) => (
            <polygon key={a.points} points={a.points} onClick={() => { setPin(a.n); setOver('') }} onPointerEnter={(e) => e.pointerType === 'mouse' && setOver(a.n)}
              className={`cursor-pointer fill-brand-deep stroke-white transition-opacity duration-200 [stroke-width:2] ${a.n === n ? 'opacity-85' : 'opacity-0'}`} />
          ))}
        </svg>
        <div role="group" aria-label="Choose a region" className="mt-5 flex flex-wrap gap-1.5" onPointerLeave={() => setOver('')}>
          {Array.from({ length: 18 }, (_, i) => String(i + 1)).map((i) => (
            <button key={i} type="button" aria-label={`Region ${i}`} aria-pressed={i === pin} onClick={() => { setPin(i); setOver('') }} onPointerEnter={(e) => e.pointerType === 'mouse' && setOver(i)}
              className={`grid size-11 place-items-center rounded-full border font-semibold transition-colors ${i === n ? 'border-brand bg-brand text-white' : 'border-rule bg-white text-brand'}`}>{i}</button>
          ))}
        </div>
      </div>
      <div aria-live="polite" className="rounded-2xl bg-brand-deep p-7 text-white md:p-9 lg:min-h-[32rem]">
        {r && (
          <div key={n} className="on-dark enter">
            <h3 className="text-4xl">Region {n}</h3>
            {r.area && <p className="mt-1 text-lg text-brand-pale">{r.area}</p>}
            {r.directors[0] && <p className="mt-5">{r.directors.map((d) => <span key={d.role} className="block"><span className="text-white/75">{d.role}:</span> {titleCase(d.lines[0])}</span>)}</p>}
            {r.clubs.length ? <>
              <p className="mt-6 font-semibold">{r.clubs.length} {r.clubs.length === 1 ? 'club' : 'clubs'}</p>
              <ul className="mt-1">{r.clubs.slice(0, 5).map((c) => <li key={c.num} className="border-t border-white/20"><Link to={`/clubs/region-${n}#club-${c.num}`} className="group flex min-h-11 items-center justify-between gap-3 hover:text-brand-pale">{titleCase(c.name)}<ArrowRight size={18} className="shrink-0 -translate-x-2 opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" /></Link></li>)}</ul>
            </> : <p className="mt-6">No clubs are listed for this region right now.</p>}
            <Link to={`/clubs/region-${n}`} className="btn-white mt-7">Open Region {n}</Link>
          </div>
        )}
      </div>
    </div>
  )
}
