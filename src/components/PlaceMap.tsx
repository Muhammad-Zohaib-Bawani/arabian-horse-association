import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { LocateFixed } from 'lucide-react'
import { useJson } from '../lib'
import { SmartLink } from './Shell'

type Place = { type: 'club' | 'farm'; name: string; lat: number; lng: number; lines: string[]; mail: string | null; web: string | null; more: string | null }
const COLOR = { farm: '#642f6c', club: '#002b5c' }
const miles = (a: [number, number], p: Place) => {
  const r = Math.PI / 180, x = Math.sin(((p.lat - a[0]) * r) / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(p.lat * r) * Math.sin(((p.lng - a[1]) * r) / 2) ** 2
  return 3959 * 2 * Math.asin(Math.sqrt(x))
}
const name = (p: Place) => p.name.replace(/^\d+ - /, '').replace(/\bAha\b/g, 'AHA')

export default function PlaceMap({ set }: { set: 'all' | 'farms' }) {
  const { data, error } = useJson<Place[]>('_places')
  const box = useRef<HTMLDivElement>(null), map = useRef<L.Map>(null), layer = useRef<L.LayerGroup>(null), marks = useRef(new Map<Place, L.CircleMarker>())
  const [q, setQ] = useState(''), [show, setShow] = useState({ farm: true, club: true }), [me, setMe] = useState<[number, number] | null>(null), [msg, setMsg] = useState('')

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    const l = (data ?? []).filter((p) => (set === 'all' ? show[p.type] : p.type === 'farm') && (!s || `${p.name} ${p.lines.join(' ')}`.toLowerCase().includes(s)))
    return me ? l.sort((a, b) => miles(me, a) - miles(me, b)) : l.sort((a, b) => name(a).localeCompare(name(b)))
  }, [data, q, show, set, me])

  useEffect(() => {
    const m = L.map(box.current!, { scrollWheelZoom: false }).setView([42, -98], 4)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(m)
    map.current = m; layer.current = L.layerGroup().addTo(m)
    return () => { m.remove() }
  }, [])
  useEffect(() => {
    layer.current?.clearLayers(); marks.current.clear()
    for (const p of list) {
      const el = document.createElement('div'), b = document.createElement('strong')
      b.textContent = name(p); el.append(b)
      for (const l of p.lines) el.append(document.createElement('br'), l)
      marks.current.set(p, L.circleMarker([p.lat, p.lng], { radius: 8, color: '#fff', weight: 2, fillColor: COLOR[p.type], fillOpacity: 1 }).bindPopup(el).addTo(layer.current!))
    }
    if (q.trim() && list.length) map.current?.fitBounds(L.latLngBounds(list.map((p) => [p.lat, p.lng])), { maxZoom: 9, padding: [40, 40] })
  }, [list, q])

  const locate = () => navigator.geolocation?.getCurrentPosition(
    (g) => { const at: [number, number] = [g.coords.latitude, g.coords.longitude]; setMe(at); setMsg('Sorted by distance from you.'); map.current?.setView(at, 7) },
    () => setMsg('Your location is not available. Search by city, state or zip code instead.'),
  )
  if (error) return <p className="py-8">The map could not be loaded. Refresh the page to try again.</p>
  return (
    <section className="my-8">
      <div className="flex flex-wrap items-end gap-4">
        <label className="min-w-60 flex-1 text-sm font-semibold">Search by name, city, state or zip code<input type="search" className="field mt-1 font-normal" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <button type="button" className="btn-line" onClick={locate}><LocateFixed size={18} />Locate me</button>
      </div>
      {set === 'all' && (
        <div className="mt-4 flex flex-wrap gap-6">
          {(['farm', 'club'] as const).map((k) => <label key={k} className="flex min-h-11 items-center gap-2.5 font-semibold"><input type="checkbox" className="size-5 accent-plum" checked={show[k]} onChange={(e) => setShow({ ...show, [k]: e.target.checked })} /><span className="size-3.5 rounded-full" style={{ background: COLOR[k] }} />{k === 'farm' ? 'Discovery Farms' : 'Clubs'}</label>)}
        </div>
      )}
      <p role="status" className="mt-3 text-soft">{data ? `${list.length} places. ${msg}` : 'Loading places…'}</p>
      <div className="mt-3 grid overflow-hidden rounded-2xl border border-rule lg:grid-cols-[1.6fr_1fr]">
        <div ref={box} className="isolate h-[420px] lg:h-[600px]" />
        <ul className="max-h-[420px] overflow-y-auto lg:max-h-[600px]">
          {list.map((p, i) => (
            <li key={i} className="border-b border-rule p-4">
              <button type="button" className="text-left text-[1.05rem] font-bold text-brand hover:underline" onClick={() => { map.current?.setView([p.lat, p.lng], 10); marks.current.get(p)?.openPopup() }}>{name(p)}</button>
              <p className="text-[0.95rem] leading-snug text-soft">{p.lines.join(', ')}{me && ` (${Math.round(miles(me, p))} miles)`}</p>
              <p className="mt-1 flex flex-wrap gap-x-4 text-[0.95rem] [&_a]:break-all [&_a]:text-brand [&_a]:underline [&_a]:underline-offset-4">
                {p.mail && <a href={`mailto:${p.mail}`}>Email</a>}{p.web && <a href={p.web} target="_blank" rel="noopener">Website</a>}{p.more && <SmartLink href={p.more}>Club details</SmartLink>}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
