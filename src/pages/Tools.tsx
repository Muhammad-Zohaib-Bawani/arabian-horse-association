// Pages built from data rather than from CMS content: calendar, contact, staff, clubs, documents, search.
import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { ExternalLink, FileSpreadsheet, FileText, Plus, Search } from 'lucide-react'
import { find, hit, type Indexed, previewPdf } from '../ui'
import { type Doc, subjects, titleOf, titles, titleCase, useJson, useTitle } from '../lib'
import { EventList } from '../components/EventList'
import { reveal } from '../components/Blocks'
import { PageHead } from './ContentPage'
import NotFound from './NotFound'

const Frame = ({ title, route, children }: { title: string; route: string; children: React.ReactNode }) => {
  useTitle(title)
  return <><PageHead title={title} route={route} /><div className="wrap pt-12">{children}</div></>
}

export const CalendarPage = () => <Frame title="Calendar of events" route="/calendar"><EventList /></Frame>

export function ContactPage() {
  const send = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    const body = `${f.message}\n\nName: ${f.name}\nEmail: ${f.email}${f.customer ? `\nCustomer number: ${f.customer}` : ''}${f.phone ? `\nPhone: ${f.phone}` : ''}`
    location.href = `mailto:info@arabianhorses.org?subject=${encodeURIComponent(f.subject)}&body=${encodeURIComponent(body)}`
  }
  const lab = 'block font-semibold'
  return (
    <Frame title="Contact us" route="/contact">
      <div className="grid gap-14 lg:grid-cols-[1fr_1.2fr]">
        <div>
          <address className="not-italic"><h2 className="text-2xl text-brand-deep">Arabian Horse Association</h2><p className="mt-3">6030 Greenwood Plaza Blvd<br />Suite 100<br />Greenwood Village, CO 80111</p><p className="mt-3">Phone: <a className="font-semibold text-brand underline underline-offset-4" href="tel:+13036964500">303.696.4500</a></p></address>
          <h2 className="mt-8 text-2xl text-brand-deep">Office hours</h2><p className="mt-2">Monday to Friday, 8:00 am to 5:00 pm MST</p>
          <p className="mt-6"><Link to="/staff" className="btn-line">Staff directory</Link></p>
          <iframe title="Map to the AHA office" loading="lazy" className="mt-8 h-80 w-full rounded-2xl border-0" src="https://maps.google.com/maps?q=6030%20Greenwood%20Plaza%20Blvd%2C%20Greenwood%20Village%2C%20CO%2080111&z=14&output=embed" />
        </div>
        <form onSubmit={send} className="space-y-5 rounded-2xl bg-brand-tint p-6 md:p-9">
          <p>We value your comments. Send us your recommendations, criticisms, creative ideas and most importantly, let us know how we can serve you better.</p>
          <label className={lab}>Name<input required name="name" autoComplete="name" className="field mt-1 font-normal" /></label>
          <label className={lab}>Email<input required name="email" type="email" autoComplete="email" className="field mt-1 font-normal" /></label>
          <div className="grid gap-5 sm:grid-cols-2"><label className={lab}>Customer number (optional)<input name="customer" className="field mt-1 font-normal" /></label><label className={lab}>Phone (optional)<input name="phone" type="tel" autoComplete="tel" className="field mt-1 font-normal" /></label></div>
          <label className={lab}>Subject<select required name="subject" defaultValue="" className="field mt-1 font-normal"><option value="" disabled>Select a subject</option>{subjects.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className={lab}>Message<textarea required name="message" rows={6} className="field mt-1 py-2.5 font-normal" /></label>
          <button className="btn-solid">Write email</button>
          <p className="text-sm text-soft">This opens your email app with the message filled in, addressed to info@arabianhorses.org.</p>
        </form>
      </div>
    </Frame>
  )
}

export function StaffPage() {
  const { data } = useJson<{ dept: string; people: { role: string; name: string; phone: string; mail: string }[] }[]>('_staff')
  const [q, setQ] = useState(''), [dept, setDept] = useState('')
  const list = (data ?? []).filter((d) => !dept || d.dept === dept).map((d) => ({ ...d, people: d.people.filter((p) => hit(`${p.name} ${p.role} ${d.dept}`, q)) })).filter((d) => d.people.length)
  return (
    <Frame title="Staff directory" route="/staff">
      <label className="block max-w-xl font-semibold">Find a person or a job<input type="search" className="field mt-1 font-normal" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Registration, youth, Katie" /></label>
      <div role="group" aria-label="Department" className="mb-12 mt-4 flex flex-wrap gap-2"><Chip on={!dept} onClick={() => setDept('')}>Everyone</Chip>{data?.map((d) => <Chip key={d.dept} on={dept === d.dept} onClick={() => setDept(dept === d.dept ? '' : d.dept)}>{d.dept}</Chip>)}</div>
      {data && !list.length && <p>No one matches that search. <button type="button" className="font-semibold text-brand underline underline-offset-4" onClick={() => { setQ(''); setDept('') }}>Show everyone</button></p>}
      {list.map((d) => (
        <section key={d.dept} className="enter mb-12"><h2 className="mb-3 text-3xl text-brand-deep">{d.dept}</h2>
          <ul>{d.people.map((p) => <li key={p.name + p.role} className="grid gap-x-6 border-t border-rule py-4 transition-colors hover:border-brand md:grid-cols-[1.2fr_1.6fr_auto_auto]"><strong>{p.name}</strong><span className="text-soft">{p.role}</span><a className="hover:underline" href={`tel:${p.phone}`}>{p.phone}</a>{p.mail && <a className="font-semibold text-brand underline underline-offset-4" href={`mailto:${p.mail}`}>Email {p.name.split(' ')[0]}</a>}</li>)}</ul>
        </section>
      ))}
    </Frame>
  )
}

type Person = { role: string; lines: string[]; mail: string | null }
type Region = { area: string; site: string | null; directors: Person[]; clubs: { num: string; name: string; web: string | null; fb: string | null; people: Person[]; dues: string[]; activities: string[]; notes: string[] }[] }
const Who = ({ p }: { p: Person }) => <div><h3 className="text-lg text-brand">{p.role}</h3>{p.lines.map((l, i) => <div key={i}>{/[A-Z]{3}/.test(l) ? titleCase(l) : l}</div>)}{p.mail && <a className="break-all text-brand underline underline-offset-4" href={`mailto:${p.mail}`}>{p.mail}</a>}</div>
export function ClubsPage() {
  const { region = '' } = useParams(), { hash } = useLocation(), n = region.replace('region-', '')
  const { data } = useJson<Record<string, Region>>('_clubs')
  useEffect(() => { if (data && hash) setTimeout(() => reveal(hash.slice(1)), 60) }, [data, hash])
  const r = data?.[n]
  if (data && !r) return <NotFound />
  return (
    <Frame title={`Clubs in Region ${n}`} route="/membership/clubs">
      <nav aria-label="Regions" className="mb-10 flex flex-wrap gap-2">{Array.from({ length: 18 }, (_, i) => String(i + 1)).map((i) => <Link key={i} to={`/clubs/region-${i}`} aria-label={`Region ${i}`} aria-current={i === n ? 'page' : undefined} className="grid size-11 place-items-center rounded-full border border-rule font-semibold text-brand hover:border-brand aria-[current]:bg-brand aria-[current]:text-white">{i}</Link>)}</nav>
      {r && <>
        {r.area && <p className="font-display text-3xl text-brand-deep">{r.area}</p>}
        {r.site && <p className="mt-2"><a className="font-semibold text-brand underline underline-offset-4" href={r.site} target="_blank" rel="noopener">Region {n} website</a></p>}
        {r.directors.length > 0 && <div className="mt-6 grid gap-6 sm:grid-cols-2">{r.directors.map((p) => <Who key={p.role} p={p} />)}</div>}
        {r.clubs.length === 0 && <p className="mt-6">No clubs are listed for this region. <Link className="text-brand underline" to="/contact">Contact AHA</Link> for help finding one.</p>}
        <div className="mt-10 border-t border-rule">
          {r.clubs.map((c) => (
            <details key={c.num} id={`club-${c.num}`} className="group border-b border-rule">
              <summary className="flex min-h-16 list-none items-center justify-between gap-4 py-3 font-display text-[1.3rem] text-brand-deep hover:text-brand"><span>{titleCase(c.name)} <span className="font-sans text-base text-soft">{c.num}</span></span><Plus aria-hidden className="shrink-0 text-brand transition-transform group-open:rotate-45" /></summary>
              <div className="pb-8">
                <div className="flex flex-wrap gap-3 empty:hidden">{c.web && <a className="btn-line" href={c.web} target="_blank" rel="noopener">Club website</a>}{c.fb && <a className="btn-line" href={c.fb} target="_blank" rel="noopener">Facebook</a>}</div>
                <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{c.people.map((p, i) => <Who key={i} p={p} />)}{c.dues.length > 0 && <div><h3 className="text-lg text-brand">Club dues</h3>{c.dues.map((d) => <div key={d}>{d}</div>)}</div>}</div>
                {c.notes.map((t, i) => <p key={i} className="mt-4 max-w-[75ch]">{t}</p>)}
                {c.activities.length > 0 && <><h3 className="mt-5 text-lg text-brand">Sponsored activities</h3><p>{c.activities.join(', ')}</p></>}
              </div>
            </details>
          ))}
        </div>
      </>}
    </Frame>
  )
}

const sectionOf = (r: string) => '/' + (r.split('/')[1] ?? '')
const SECTIONS: Record<string, string> = { '/membership': 'Membership', '/discover': 'Discover', '/outreach': 'Promote', '/competition': 'Competition', '/youth': 'Youth', '/judges-stewards': 'Judges & Stewards', '/registration': 'Registration', '/datasource': 'DataSource', '/additional': 'Resources', '/': 'General' }
const DocRow = ({ d }: { d: Doc }) => {
  const Icon = /xls|csv/.test(d.ext) ? FileSpreadsheet : FileText
  return <li className="grid grid-cols-[auto_1fr_auto] gap-x-4 border-t border-rule py-3.5 transition-colors hover:border-brand"><Icon className="mt-0.5 text-brand" size={22} strokeWidth={1.6} aria-hidden /><div className="min-w-0"><a href={d.href} target="_blank" rel="noopener" onClick={(e) => { if (!e.ctrlKey && !e.metaKey && !e.shiftKey && previewPdf(d.href, d.label)) e.preventDefault() }} className="font-semibold text-brand [overflow-wrap:anywhere] hover:underline">{d.label}</a> <span className="text-sm uppercase text-soft">{d.ext}</span>{titles[d.page] && <div className="text-[0.95rem] text-soft">From <Link to={d.page} className="underline underline-offset-4">{titles[d.page]}</Link></div>}</div><a href={d.href} target="_blank" rel="noopener" aria-label={`Open ${d.label} in a new tab`} className="grid size-11 place-items-center rounded-full text-soft transition-colors hover:bg-brand-tint hover:text-brand"><ExternalLink size={18} /></a></li>
}
const KINDS = { pdf: 'PDF', sheet: 'Spreadsheet', other: 'Word and other' } as const
type DocKind = keyof typeof KINDS
const kindOf = (e: string): DocKind => (e === 'pdf' ? 'pdf' : /xls|csv/.test(e) ? 'sheet' : 'other')
const Chip = ({ on, n, children, ...p }: { on: boolean; n?: number } & React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type="button" aria-pressed={on} {...p} className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border border-rule bg-white px-4 font-semibold text-brand transition-colors hover:border-brand aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-white">{children}{n !== undefined && <span className="text-sm font-normal tabular-nums opacity-80">{n.toLocaleString()}</span>}</button>
)

export function DocumentsPage() {
  const { data } = useJson<Doc[]>('_docs')
  const [q, setQ] = useState(''), [sec, setSec] = useState(''), [kind, setKind] = useState<DocKind | ''>(''), [n, setN] = useState(60), dq = useDeferredValue(q)
  const found = useMemo(() => (data ?? []).filter((d) => !dq || hit(`${d.label} ${d.href.split('/').pop()} ${titles[d.page] ?? ''}`, dq)), [data, dq])
  const bySec = found.filter((d) => !sec || sectionOf(d.page) === sec), byKind = found.filter((d) => !kind || kindOf(d.ext) === kind)
  const list = bySec.filter((d) => !kind || kindOf(d.ext) === kind)
  return (
    <Frame title="Document library" route="/documents">
      <p className="max-w-[65ch]">Every public form, rule book, result sheet, resolution and press release in one place.</p>
      <div className="sticky top-[4.75rem] z-10 -mx-5 mt-6 bg-white px-5 py-3 md:static md:mx-0 md:p-0">
        <label className="relative block font-semibold">Find a document<Search size={20} aria-hidden className="pointer-events-none absolute bottom-4 left-4 text-brand" /><input type="search" className="field mt-1 min-h-13 pl-12 text-lg font-normal" value={q} onChange={(e) => { setQ(e.target.value); setN(60) }} placeholder="Handbook, transfer form, 2025 omnibus" /></label>
      </div>
      <div role="group" aria-label="Section" className="mt-4 flex flex-wrap gap-2">
        <Chip on={!sec} n={byKind.length} onClick={() => { setSec(''); setN(60) }}>All sections</Chip>
        {Object.entries(SECTIONS).filter(([k]) => data?.some((d) => sectionOf(d.page) === k)).map(([k, v]) => <Chip key={k} on={sec === k} n={byKind.filter((d) => sectionOf(d.page) === k).length} onClick={() => { setSec(sec === k ? '' : k); setN(60) }}>{v}</Chip>)}
      </div>
      <div role="group" aria-label="File type" className="mt-2 flex flex-wrap gap-2">{(Object.keys(KINDS) as DocKind[]).map((k) => <Chip key={k} on={kind === k} n={bySec.filter((d) => kindOf(d.ext) === k).length} onClick={() => { setKind(kind === k ? '' : k); setN(60) }}>{KINDS[k]}</Chip>)}</div>
      <p role="status" className="mb-3 mt-6 text-soft">{data ? `${list.length.toLocaleString()} ${list.length === 1 ? 'document' : 'documents'}${list.length ? '' : '. Try fewer words or another section.'}` : 'Loading documents…'}</p>
      <ul>{list.slice(0, n).map((d) => <DocRow key={d.href} d={d} />)}</ul>
      {list.length > n && <button type="button" className="btn-line mt-6" onClick={() => setN(n + 100)}>Show more documents</button>}
    </Frame>
  )
}

export function SearchPage() {
  const [sp, set] = useSearchParams(), q = sp.get('q') ?? '', dq = useDeferredValue(q)
  const { data: idx } = useJson<Indexed[]>('_search'), { data: docs } = useJson<Doc[]>('_docs')
  const res = useMemo(() => {
    if (dq.trim().length < 2) return null
    return find(dq, idx, docs)
  }, [dq, idx, docs])
  const snip = (x: string, w: string) => { const i = Math.max(0, x.toLowerCase().indexOf(w) - 60); return (i ? '…' : '') + x.slice(i, i + 190) + '…' }
  return (
    <Frame title="Search" route="/search">
      <label className="block max-w-2xl font-semibold">Search pages and documents<input autoFocus type="search" className="field mt-1 min-h-13 text-lg font-normal" value={q} onChange={(e) => set(e.target.value ? { q: e.target.value } : {}, { replace: true })} /></label>
      {!res && <p className="mt-6 text-soft">Type at least two letters.</p>}
      {res && <div className="mt-10 grid gap-14 lg:grid-cols-[1.4fr_1fr]">
        <section><h2 className="mb-3 text-2xl text-brand-deep">{res.pages.length} {res.pages.length === 1 ? 'page' : 'pages'}</h2><ul>{res.pages.slice(0, 40).map((p) => <li key={p.r} className="border-t border-rule py-4"><Link to={p.r} className="text-lg font-bold text-brand hover:underline">{p.r === '/' ? 'Home' : p.t}</Link><span className="ml-2 text-sm text-soft">{titleOf('/' + p.r.split('/')[1])}</span><p className="text-soft">{snip(p.x, res.w[0])}</p></li>)}</ul></section>
        <section><h2 className="mb-3 text-2xl text-brand-deep">{res.docs.length} {res.docs.length === 1 ? 'document' : 'documents'}</h2><ul>{res.docs.slice(0, 40).map((d) => <DocRow key={d.href} d={d} />)}</ul>{res.docs.length > 40 && <p className="mt-4"><Link className="btn-line" to="/documents">Open the document library</Link></p>}</section>
      </div>}
    </Frame>
  )
}
