// DataSource: choose a plan, pay, then search horses and open their record, pedigree and progeny.
// Preview only: sample registry, no payment taken. Prices are the ones on arabianhorses.org/datasource.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowLeft, ArrowRight, BadgeCheck, Check, Clock, CreditCard, Database, FileText, GitBranch, PartyPopper, Printer, Receipt, Search, Trophy, Users } from 'lucide-react'
import { useTitle } from '../lib'
import { Emblem } from '../components/Shell'
import { Letterhead, printDoc, PrintSheet, ReceiptDoc } from '../components/Print'
import { byName, pedigree, progeny, regSlug, type RegHorse } from '../data/registry'
import { Card, Choice, Handoff, PageHead, Pill, usd } from './Account'
import { sample, subActive, useMode, type Subscription } from './accountMode'
import { registry, useTransfers } from './transfers'

const PLANS = [
  { id: 'day', label: '1 Day', price: 10, member: 5, note: 'A quick lookup' },
  { id: 'month', label: '1 Month', price: 30, member: 20, note: 'For a buying or breeding season' },
  { id: 'year', label: '1 Year', price: 110, member: 85, note: 'Best value for breeders' },
] as const
const stamp = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
function until(from: Date, plan: string) {
  const d = new Date(from)
  if (plan === 'day') d.setDate(d.getDate() + 1); else if (plan === 'month') d.setMonth(d.getMonth() + 1); else d.setFullYear(d.getFullYear() + 1)
  return d.toISOString()
}

/* ---------- choose and pay ---------- */

export function DataSourcePage() {
  const { mode, sub, subscribe } = useMode(), member = mode === 'member', nav = useNavigate()
  const active = subActive(sub) ? sub : null
  const [pick, setPick] = useState('month'), plan = PLANS.find((p) => p.id === pick)!
  const price = member ? plan.member : plan.price
  const starts = active ? new Date(active.until) : new Date()
  const pay = () => {
    subscribe({
      order: `D-${Date.now().toString().slice(-7)}`, boughtAt: new Date().toISOString(), plan: plan.id, label: plan.label,
      until: until(starts, plan.id), member, lines: [[`DataSource Online, ${plan.label.toLowerCase()} (${member ? 'member' : 'non-member'} rate)`, price]], total: price,
    })
    nav('/account/datasource/success')
  }
  return (
    <>
      <PageHead title="DataSource subscription" intro="Search more than 691,000 US Purebred Arabians, 376,000 Half- and Anglo-Arabians and 550,000 owners and breeders: pedigrees, progeny and official AHA show results." />
      {active && (
        <div className="mb-6 flex flex-wrap items-center gap-4 rounded-2xl border border-[#1d6b3a]/30 bg-[#e6f4ec] p-5">
          <BadgeCheck size={26} className="text-[#1d6b3a]" aria-hidden />
          <div className="min-w-0 flex-1"><p className="font-semibold text-[#1d4d2f]">Your {active.label} subscription is active</p><p className="text-sm text-[#1d4d2f]">Access until {stamp(active.until)}. Buying another plan adds time from that date.</p></div>
          <Link to="/account/datasource/search" className="btn-solid"><Search size={17} aria-hidden />Open DataSource</Link>
        </div>
      )}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div>
          <div role="radiogroup" aria-label="Subscription length" className="grid gap-4 md:grid-cols-3">
            {PLANS.map((p) => (
              <Choice key={p.id} name="ds" value={p.id} checked={pick === p.id} onChange={setPick} className="flex-col !gap-1 p-6">
                {p.id === 'year' && <span className="mb-1 w-fit rounded-full bg-brand px-2.5 py-0.5 text-xs font-semibold text-white">Best value</span>}
                <span className="text-lg font-semibold">{p.label}</span>
                <span className="flex items-baseline gap-2">
                  <span className="font-display text-4xl text-brand-deep">{usd(member ? p.member : p.price)}</span>
                  {member && <s className="text-soft">{usd(p.price)}</s>}
                </span>
                <span className="text-sm text-soft">{member ? `Member rate, you save ${usd(p.price - p.member)}` : `Members pay ${usd(p.member)}`}</span>
                <span className="mt-1 text-sm">{p.note}</span>
              </Choice>
            ))}
          </div>
          {!member && <p className="mt-4 text-soft">AHA members pay less for every plan. <Link to="/account/membership" className="font-semibold text-brand underline">Get a membership</Link></p>}
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {([[GitBranch, 'View and print four-generation pedigrees'], [Users, 'Progeny listings for any sire or dam'], [Trophy, 'Official AHA show results and records'], [Search, 'Search by name, registration number or owner']] as const).map(([I, t]) => (
              <li key={t} className="flex items-center gap-3 rounded-xl bg-mist p-3"><I size={19} className="text-brand" aria-hidden />{t}</li>
            ))}
          </ul>
        </div>
        <aside className="xl:sticky xl:top-24 xl:self-start">
          <Card title="Order summary" icon={Receipt}>
            <div className="flex gap-3 text-[0.95rem]"><span className="min-w-0 flex-1">DataSource, {plan.label.toLowerCase()}{member ? ' (member rate)' : ''}</span><span className="font-semibold tabular-nums">{usd(price)}</span></div>
            <p className="mt-2 text-sm text-soft">Access {active ? 'continues' : 'starts now'} and runs until {stamp(until(starts, plan.id))}.</p>
            <div className="mt-4 flex items-baseline justify-between border-t border-rule pt-4"><span className="font-semibold">Total</span><span className="font-display text-3xl text-brand-deep tabular-nums">{usd(price)}</span></div>
            <button type="button" onClick={pay} className="btn-solid mt-4 w-full"><CreditCard size={18} aria-hidden />Pay {usd(price)}</button>
            <p className="mt-3 text-xs text-soft">Subscriptions are non-refundable and non-transferable.</p>
          </Card>
          <div className="mt-4"><Handoff>Preview: Pay takes no money. It shows what a subscriber sees, then opens the search on sample horses.</Handoff></div>
        </aside>
      </div>
    </>
  )
}

/* ---------- success ---------- */

export function DataSourceSuccessPage() {
  const { sub } = useMode()
  useTitle('DataSource subscription confirmed')
  if (!sub) return <Navigate replace to="/account/datasource" />
  return <SuccessView s={sub} />
}
function SuccessView({ s }: { s: Subscription }) {
  const paid = new Date(s.boughtAt)
  return (
    <>
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand to-brand-deep p-6 text-white md:p-8">
        <Emblem className="absolute -right-10 -top-10 size-56 text-white/[0.07]" />
        <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', bounce: 0.5, duration: 0.7 }} className="grid size-16 place-items-center rounded-full bg-white text-brand shadow-lg"><Check size={34} strokeWidth={3} aria-hidden /></motion.span>
        <p className="mt-5 inline-flex items-center gap-2 text-sm uppercase tracking-[0.14em] text-brand-pale"><PartyPopper size={16} aria-hidden />Payment successful</p>
        <h1 className="mt-1 text-[clamp(1.9rem,1.5rem+1.4vw,2.6rem)] leading-tight">DataSource is ready</h1>
        <p className="mt-2 max-w-[60ch] text-white/85">Your {s.label.toLowerCase()} subscription is active until {stamp(s.until)}. A receipt has been sent to {sample.email}.</p>
        <Link to="/account/datasource/search" className="btn-white mt-5"><Search size={18} aria-hidden />Start searching</Link>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card title="What you can do now" icon={Database}>
          <ol className="space-y-3">
            {[['Search', 'Find a horse by name, registration number or owner.'], ['Open the record', 'See breed, colour, breeder, recorded owners and markings.'], ['Read the pedigree', 'Four generations, sire above dam; click any ancestor to jump to it.'], ['Print', 'Print or save any pedigree as a PDF on AHA letterhead.']].map(([t, d], i) => (
              <li key={t} className="flex gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-sm font-semibold text-white">{i + 1}</span><div><p className="font-semibold">{t}</p><p className="text-soft">{d}</p></div></li>
            ))}
          </ol>
        </Card>
        <Card title="Receipt" icon={Receipt}>
          <dl className="grid grid-cols-2 gap-y-1 text-sm">
            <dt className="text-soft">Order</dt><dd className="text-right font-semibold tabular-nums">{s.order}</dd>
            <dt className="text-soft">Paid</dt><dd className="text-right">{paid.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</dd>
            <dt className="text-soft">Access until</dt><dd className="text-right">{new Date(s.until).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</dd>
          </dl>
          <ul className="mt-4 space-y-2 border-t border-rule pt-4">{s.lines.map(([l, n]) => <li key={l} className="flex gap-3 text-[0.95rem]"><span className="min-w-0 flex-1">{l}</span><span className="font-semibold tabular-nums">{usd(n)}</span></li>)}</ul>
          <div className="mt-4 flex items-baseline justify-between border-t border-rule pt-4"><span className="font-semibold">Total paid</span><span className="font-display text-3xl text-brand-deep tabular-nums">{usd(s.total)}</span></div>
          <button type="button" onClick={printDoc} className="btn-line mt-4 w-full"><Printer size={18} aria-hidden />Print or save as PDF</button>
        </Card>
      </div>
      <PrintSheet>
        <ReceiptDoc title={`DataSource Online, ${s.label.toLowerCase()}`} number={s.order} paid={paid}
          billTo={[sample.name, `Account ${sample.number}`, sample.address[0], `${sample.address[1]}, ${sample.address[2]} ${sample.address[3]}`, sample.email]}
          facts={[['Plan', s.label], ['Rate', s.member ? 'Member' : 'Non-member'], ['Access from', stamp(s.boughtAt)], ['Access until', stamp(s.until)]]}
          lines={s.lines} total={s.total} note="Sign in to arabianhorses.org with your customer account to use DataSource. Subscriptions are non-refundable and non-transferable." />
      </PrintSheet>
    </>
  )
}

/* ---------- search ---------- */

function Locked() {
  return (
    <Card title="DataSource needs a subscription" icon={Database} className="border-brand/30 bg-gradient-to-br from-white to-brand-tint">
      <p className="max-w-[60ch]">Choose a day, a month or a year to search pedigrees, progeny and show results. Members pay less.</p>
      <Link to="/account/datasource" className="btn-solid mt-4">See plans<ArrowRight size={17} aria-hidden /></Link>
    </Card>
  )
}

export function DataSourceSearchPage() {
  const { sub } = useMode(), list = useTransfers(), horses = useMemo(() => registry(list), [list])
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? '', breed = params.get('breed') ?? '', sex = params.get('sex') ?? ''
  const set = (k: string, v: string) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); setParams(n, { replace: true }) }
  const words = q.trim().toUpperCase().split(/\s+/).filter(Boolean)
  const found = horses.filter((h) => (!breed || h.breed === breed) && (!sex || h.sex === sex)
    && words.every((w) => h.name.includes(w) || regSlug(h.reg).includes(w.replace(/\W/g, '')) || h.owners.some((o) => o.toUpperCase().includes(w))))
  const asked = !!(q.trim() || breed || sex)
  if (!subActive(sub)) return <><PageHead title="DataSource search" /><Locked /></>
  return (
    <>
      <PageHead title="DataSource search" intro={<span className="inline-flex flex-wrap items-center gap-2"><Pill ok>{sub!.label} subscription</Pill> Access until {stamp(sub!.until)}.</span>} />
      <form role="search" onSubmit={(e) => e.preventDefault()} className="grid gap-3 rounded-2xl border border-rule bg-white p-4 md:grid-cols-[minmax(0,1fr)_12rem_10rem]">
        <label className="relative block"><span className="sr-only">Horse name, registration number or owner</span>
          <Search size={19} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-soft" aria-hidden />
          <input autoFocus value={q} onChange={(e) => set('q', e.target.value)} placeholder="Horse name, registration no. or owner" className="field !mt-0 pl-11" />
        </label>
        <select aria-label="Breed" value={breed} onChange={(e) => set('breed', e.target.value)} className="field !mt-0"><option value="">All breeds</option>{['Purebred Arabian', 'Half-Arabian', 'Quarter Horse'].map((b) => <option key={b}>{b}</option>)}</select>
        <select aria-label="Sex" value={sex} onChange={(e) => set('sex', e.target.value)} className="field !mt-0"><option value="">Any sex</option>{['Mare', 'Stallion', 'Gelding'].map((b) => <option key={b}>{b}</option>)}</select>
      </form>
      {!asked
        ? <div className="mt-6"><p className="text-soft">Try one of these:</p><div className="mt-2 flex flex-wrap gap-2">{['EMBER', 'AHR*590001', 'Silver Ridge', 'DESERT ROSE'].map((t) => <button key={t} type="button" onClick={() => set('q', t)} className="rounded-full border border-rule px-4 py-2 font-semibold text-brand hover:border-brand hover:bg-brand-tint">{t}</button>)}</div></div>
        : <section aria-live="polite" className="mt-6">
          <p className="font-semibold">{found.length ? `${found.length} horse${found.length > 1 ? 's' : ''} found` : 'No horses match'}</p>
          {found.length > 0 && <div className="mt-3 overflow-x-auto rounded-2xl border border-rule bg-white">
            <table className="w-full min-w-[40rem] text-left text-[0.95rem]">
              <thead className="bg-mist text-sm text-soft"><tr>{['Horse', 'Registration', 'Sex', 'Colour', 'Foaled', 'Recorded owner'].map((h) => <th key={h} className="px-4 py-2.5 font-semibold">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-rule">{found.map((h) => (
                <tr key={h.reg} className="hover:bg-brand-tint/60">
                  <td className="px-4 py-3"><Link to={`/account/datasource/horse/${regSlug(h.reg)}`} className="font-semibold text-brand underline-offset-4 hover:underline">{h.name}</Link></td>
                  <td className="px-4 py-3 tabular-nums">{h.reg}</td><td className="px-4 py-3">{h.sex}</td><td className="px-4 py-3">{h.color}</td><td className="px-4 py-3 tabular-nums">{h.foaled}</td><td className="px-4 py-3">{h.owners.join(' and ')}</td>
                </tr>))}</tbody>
            </table>
          </div>}
          {!found.length && <p className="mt-1 text-soft">Check the spelling, or search by part of the name or the registration number.</p>}
        </section>}
      <p className="mt-6 text-sm text-soft">Preview: searches a small sample registry of made-up horses.</p>
    </>
  )
}

/* ---------- horse record ---------- */

function Pedigree({ h, link = true }: { h: RegHorse; link?: boolean }) {
  const levels = pedigree(h)
  return (
    <div className="grid grid-cols-4 grid-rows-8 gap-1.5 text-sm" style={{ gridTemplateRows: 'repeat(8, minmax(2.6rem, auto))' }}>
      {levels.map((names, g) => names.map((n, i) => {
        const x = byName(n), span = 8 / names.length, sire = i % 2 === 0
        const box = `flex flex-col justify-center rounded-lg border px-2.5 py-1.5 ${g === 0 ? 'border-brand bg-brand text-white' : sire ? 'border-brand/25 bg-brand-tint' : 'border-rule bg-white'}`
        return (
          <div key={`${g}-${i}`} className={box} style={{ gridColumn: g + 1, gridRow: `${i * span + 1} / span ${span}` }}>
            {g > 0 && <span className={`text-[0.7rem] uppercase tracking-wide ${g === 0 ? '' : 'text-soft'}`}>{sire ? 'Sire' : 'Dam'}</span>}
            {n ? (x && link && g > 0 ? <Link to={`/account/datasource/horse/${regSlug(x.reg)}`} className="font-semibold leading-tight text-brand-deep hover:underline">{n}</Link> : <span className="font-semibold leading-tight">{n}</span>) : <span className="text-soft">Unknown</span>}
            {x && <span className={`text-xs ${g === 0 ? 'text-white/80' : 'text-soft'}`}>{x.reg} · {x.color} · {x.foaled}</span>}
          </div>
        )
      }))}
    </div>
  )
}

export function HorseRecordPage() {
  const { reg = '' } = useParams(), { sub } = useMode(), list = useTransfers()
  const h = useMemo(() => registry(list).find((x) => regSlug(x.reg) === reg), [list, reg])
  useTitle(h ? `${h.name} · DataSource` : 'Horse not found')
  const head = useRef<HTMLHeadingElement>(null)
  useEffect(() => { head.current?.focus({ preventScroll: true }) }, [reg])
  if (!subActive(sub)) return <><PageHead title="DataSource" /><Locked /></>
  if (!h) return <><PageHead title="Horse not found" /><Link to="/account/datasource/search" className="btn-line"><ArrowLeft size={17} aria-hidden />Back to search</Link></>
  const kids = progeny(h)
  const facts: [string, string][] = [['Registration', h.reg], ['Breed', h.breed], ['Sex', h.sex], ['Colour', h.color], ['Foaled', String(h.foaled)], ['Breeder', h.breeder], ['Recorded owner', h.owners.join(' and ')], ['Markings', h.markings ?? 'Not recorded']]
  return (
    <>
      <Link to="/account/datasource/search" className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand hover:underline"><ArrowLeft size={17} aria-hidden />Back to search</Link>
      <div className="mt-2 flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm uppercase tracking-[0.14em] text-brand">{h.breed}</p>
          <h1 ref={head} tabIndex={-1} className="text-[clamp(1.9rem,1.5rem+1.4vw,2.6rem)] leading-tight text-brand-deep outline-none">{h.name}</h1>
          <p className="text-soft">{h.reg} · {h.color} {h.sex.toLowerCase()} · foaled {h.foaled}</p>
        </div>
        <button type="button" onClick={printDoc} className="btn-line"><Printer size={18} aria-hidden />Print pedigree</button>
      </div>

      <div className="mt-6 grid gap-6 2xl:grid-cols-[18rem_minmax(0,1fr)]">
        <Card title="Record" icon={FileText}>
          <dl className="grid gap-2 text-[0.95rem]">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-rule pb-2 last:border-0"><dt className="text-soft">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}</dl>
        </Card>
        <Card title="Pedigree, four generations" icon={GitBranch}>
          <div className="-mx-2 overflow-x-auto px-2"><div className="min-w-[44rem]"><Pedigree h={h} /></div></div>
          <p className="mt-3 text-sm text-soft">Sire is always listed above dam. Click an ancestor to open its record.</p>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card title={`Progeny (${kids.length})`} icon={Users}>
          {kids.length ? <ul className="divide-y divide-rule">{kids.map((k) => (
            <li key={k.reg} className="flex flex-wrap items-center gap-3 py-2.5"><Link to={`/account/datasource/horse/${regSlug(k.reg)}`} className="min-w-0 flex-1 font-semibold text-brand hover:underline">{k.name}</Link><span className="text-sm text-soft">{k.sex}, {k.foaled} · {k.sire === h.name ? `out of ${k.dam}` : `by ${k.sire}`}</span></li>
          ))}</ul> : <p className="text-soft">No registered progeny.</p>}
        </Card>
        <Card title="Show record" icon={Trophy}>
          {h.record?.length ? <ul className="divide-y divide-rule">{h.record.map(([y, show, r]) => (
            <li key={y + show} className="flex gap-3 py-2.5"><span className="w-12 shrink-0 font-semibold tabular-nums">{y}</span><span className="min-w-0"><b className="font-semibold">{r}</b><br /><span className="text-sm text-soft">{show}</span></span></li>
          ))}</ul> : <p className="text-soft">No AHA show results on record.</p>}
        </Card>
      </div>
      <p className="mt-6 inline-flex items-center gap-2 text-sm text-soft"><Clock size={15} aria-hidden />Data as of today. New horses and owners are added every day.</p>

      <PrintSheet>
        <div className="mx-auto max-w-[10in] text-[10pt] text-ink">
          <Letterhead title="Pedigree" sub={`Printed ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`} />
          <h1 className="mt-5 font-display text-[18pt] text-plum-deep">{h.name}</h1>
          <p className="text-soft">{h.reg} · {h.breed} · {h.color} {h.sex.toLowerCase()} · foaled {h.foaled} · bred by {h.breeder}</p>
          <div className="mt-4"><Pedigree h={h} link={false} /></div>
          <p className="mt-4 text-[8.5pt] text-soft">Printed from DataSource Online for {sample.name}. This pedigree is for reference and is not a Certificate of Registration.</p>
        </div>
      </PrintSheet>
    </>
  )
}
