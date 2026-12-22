// The signed-in member area, redesigned.
// It runs on sample data only: this front end has no connection to AHA's account system.
// Each action ends by handing the member to the matching secure page on arabianhorses.org.
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRight, BadgeCheck, Ban, CalendarClock, Check, ChevronRight, CircleDollarSign, Database, ExternalLink, FileText, Gavel, Home, IdCard, Info, Lock,
  ArrowLeftRight, CreditCard, LogOut, Mail, MapPin, Medal, PartyPopper, PawPrint, Pencil, Phone, Printer, Receipt, Search, ShieldCheck, Sparkles, Trophy, UserRound, Users,
} from 'lucide-react'
import { OLD, useTitle } from '../lib'
import { Emblem } from '../components/Shell'
import { printDoc, PrintSheet, ReceiptDoc } from '../components/Print'
import lists from '../data/auth.json'
import data from '../data/member.json'
import { ModeCtx, sample, signOut, storedMode, storeMode, storedMembership, storeMembership, storedSub, storeSub, subActive, useMode, type Membership, type Mode, type Subscription } from './accountMode'

const SECURE = {
  home: `${OLD}/login/account/accountLanding`, signOut: `${OLD}/login/signOut`, update: `${OLD}/login/account/accountUpdate`, password: `${OLD}/login/account/passwordHelp`,
  statement: `${OLD}/login/statement/statement?bu=AHA`, membership: `${OLD}/login/NewMembership`, datasource: `${OLD}/login/DatasourceSubscription`,
  shows: `${OLD}/login/ShowManagement`, event: `${OLD}/login/EventMembership`, officials: `${OLD}/login/officials/officialsDirectory`,
  memberPrograms: `${OLD}/login/MemberEnrollmentProgram`, horsePrograms: `${OLD}/login/HorseEnrollmentProgram`,
}
const go = (url: string) => window.open(url, '_blank', 'noopener')
export const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: n % 1 ? 2 : 0 })
const today = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

/* ---------- sample account ---------- */



/* ---------- shared pieces ---------- */

export function Card({ title, icon: Icon, action, children, className = '' }: { title: string; icon?: typeof Home; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-rule bg-white p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04)] md:p-6 ${className}`}>
      <header className="mb-4 flex items-center gap-3">
        {Icon && <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-tint text-brand"><Icon size={20} aria-hidden /></span>}
        <h2 className="text-xl leading-tight text-brand-deep">{title}</h2>
        {action && <div className="ml-auto">{action}</div>}
      </header>
      {children}
    </section>
  )
}
export const Handoff = ({ children }: { children: React.ReactNode }) => (
  <p className="flex gap-3 rounded-xl bg-brand-tint p-4 text-[0.95rem]"><Info size={20} className="mt-0.5 shrink-0 text-brand" aria-hidden /><span>{children}</span></p>
)
const Secure = ({ href, children, solid = true }: { href: string; children: React.ReactNode; solid?: boolean }) => (
  <button type="button" onClick={() => go(href)} className={solid ? 'btn-solid' : 'btn-line'}>{children}<ExternalLink size={16} aria-hidden /></button>
)
export function PageHead({ title, intro }: { title: string; intro?: React.ReactNode }) {
  useTitle(title)
  return (
    <div className="mb-6">
      <h1 className="text-[clamp(1.9rem,1.5rem+1.4vw,2.6rem)] leading-tight text-brand-deep">{title}</h1>
      {intro && <div className="mt-2 max-w-[65ch] text-soft">{intro}</div>}
    </div>
  )
}
export const Pill = ({ ok, children }: { ok?: boolean; children: React.ReactNode }) => (
  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-sm font-semibold ${ok ? 'bg-[#e6f4ec] text-[#1d6b3a]' : 'bg-[#fdf1e3] text-[#8a4b08]'}`}>{ok ? <BadgeCheck size={15} aria-hidden /> : <Ban size={15} aria-hidden />}{children}</span>
)
export function Choice({ name, value, checked, onChange, children, className = '' }: { name: string; value: string; checked: boolean; onChange: (v: string) => void; children: React.ReactNode; className?: string }) {
  return (
    <label className={`relative flex cursor-pointer gap-3 rounded-2xl border-2 p-4 transition-colors ${checked ? 'border-brand bg-brand-tint' : 'border-rule hover:border-brand-pale'} ${className}`}>
      <input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)} className="sr-only" />
      {children}
      <span className={`absolute right-3 top-3 grid size-5 place-items-center rounded-full border-2 transition ${checked ? 'border-brand bg-brand text-white' : 'border-rule'}`}>{checked && <Check size={12} strokeWidth={3} aria-hidden />}</span>
    </label>
  )
}
function YesNo({ legend, value, onChange, name }: { legend: string; value: boolean | null; onChange: (v: boolean) => void; name: string }) {
  return (
    <fieldset>
      <legend className="font-semibold">{legend}</legend>
      <div className="mt-2 inline-flex rounded-full border border-rule p-1">
        {[true, false].map((v) => (
          <label key={String(v)} className={`relative cursor-pointer rounded-full px-5 py-2 font-semibold transition-colors ${value === v ? 'text-white' : 'text-soft hover:text-brand'}`}>
            <input type="radio" name={name} className="sr-only" checked={value === v} onChange={() => onChange(v)} />
            {value === v && <motion.span layoutId={`yn-${name}`} className="absolute inset-0 -z-0 rounded-full bg-brand" transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }} />}
            <span className="relative">{v ? 'Yes' : 'No'}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/* ---------- layout ---------- */

const MENU: [string, string, typeof Home][] = [
  ['/account', 'Overview', Home], ['/account/membership', 'Membership', IdCard], ['/account/statement', 'Statement', Receipt],
  ['/account/update', 'Account details', UserRound], ['/account/datasource', 'DataSource', Database], ['/account/transfers', 'Transfers', ArrowLeftRight], ['/account/shows', 'Shows & rides', Trophy],
  ['/account/event-membership', 'Single event', CalendarClock], ['/account/programs', 'Programs', Medal], ['/account/officials', 'Officials directory', Gavel],
]

export function AccountLayout() {
  const [membership, setMembership] = useState<Membership | null>(storedMembership)
  const [mode, setMode] = useState<Mode>(storedMode() ?? (membership ? 'member' : 'guest')), { pathname } = useLocation()
  const [sub, setSub] = useState<Subscription | null>(storedSub)
  // buying a membership makes the account a member: the switch above moves to "Current member"
  const ctx = useMemo(() => ({
    mode, membership: mode === 'member' ? membership : null,
    setMode: (m: Mode) => { if (m === 'guest') { storeMembership(null); setMembership(null) } storeMode(m); setMode(m) },
    buy: (m: Membership) => { storeMembership(m); setMembership(m); storeMode('member'); setMode('member') },
    sub, subscribe: (s: Subscription) => { storeSub(s); setSub(s) },
  }), [mode, membership, sub])
  return (
    <ModeCtx.Provider value={ctx}>
      <div className="on-dark relative isolate overflow-hidden bg-brand-deep text-white">
        <Emblem className="absolute -right-16 -top-24 -z-10 size-[26rem] text-white/[0.05]" />
        <div className="wrap flex flex-wrap items-center gap-x-6 gap-y-4 py-7">
          <span className="grid size-14 place-items-center rounded-2xl bg-white/10 font-display text-2xl" aria-hidden>{sample.name.split(' ').map((w) => w[0]).join('')}</span>
          <div>
            <p className="text-sm uppercase tracking-[0.14em] text-brand-pale">My account</p>
            <p className="font-display text-2xl">{sample.name}</p>
            <p className="text-white/75">Account number {sample.number}</p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-3">
            <div role="radiogroup" aria-label="Preview the account as" className="flex rounded-full bg-white/10 p-1 text-sm">
              {(['guest', 'member'] as const).map((m) => (
                <button key={m} role="radio" aria-checked={mode === m} onClick={() => ctx.setMode(m)} className={`relative rounded-full px-4 py-2 font-semibold ${mode === m ? 'text-brand-deep' : 'text-white/80 hover:text-white'}`}>
                  {mode === m && <motion.span layoutId="acct-mode" className="absolute inset-0 rounded-full bg-white" transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }} />}
                  <span className="relative">{m === 'guest' ? 'No membership' : 'Current member'}</span>
                </button>
              ))}
            </div>
            <button onClick={() => { signOut(); window.location.assign('/login') }} className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 font-semibold text-white/85 hover:bg-white/10 hover:text-white"><LogOut size={18} aria-hidden />Log out</button>
          </div>
        </div>
      </div>
      <p className="border-b border-rule bg-[#fff8ec] py-2.5 text-center text-sm text-[#6b4a12]"><Sparkles size={15} className="mr-1.5 inline align-[-2px]" aria-hidden />Design preview with sample data. Use the switch above to see the account with and without a membership.</p>
      <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-8 py-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:py-10">
        <nav aria-label="Account" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <ul className="-mx-1 flex gap-1 overflow-x-auto pb-2 lg:mx-0 lg:flex-col lg:overflow-visible lg:pb-0">
            {MENU.map(([to, label, Icon]) => (
              <li key={to} className="shrink-0">
                <NavLink end={to === '/account'} to={to} className={({ isActive }) => `relative flex min-h-11 items-center gap-3 whitespace-nowrap rounded-xl px-3 font-medium transition-colors ${isActive ? 'text-brand' : 'text-soft hover:bg-brand-tint hover:text-brand'}`}>
                  {({ isActive }) => <>
                    {isActive && <motion.span layoutId="acct-nav" className="absolute inset-0 -z-0 rounded-xl bg-brand-tint" transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }} />}
                    <Icon size={19} className="relative" aria-hidden /><span className="relative">{label}</span>
                  </>}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }} className="min-w-0">
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </div>
    </ModeCtx.Provider>
  )
}

/* ---------- overview ---------- */

const WANT: [string, typeof Home, 'member' | 'adult' | null, string][] = [
  ['Enter AHA National Shows online', Trophy, 'member', SECURE.home], ['Sign up for a committee', Users, 'adult', SECURE.home],
  ['View sweepstakes', Sparkles, 'member', SECURE.home], ['Advertise', FileText, 'member', SECURE.home],
  ['Judges and stewards directory', Gavel, null, '/account/officials'], ['Manage my prize money programs', CircleDollarSign, 'member', SECURE.home],
  ['Enroll an unborn foal', PawPrint, null, '/account/foal-registration'], ['Transfer ownership of a horse', ArrowLeftRight, null, '/account/transfer'], ['View member benefits', BadgeCheck, 'member', '/membership/member-benefits'],
  ['Enroll in AHA member programs', Medal, null, '/account/programs'], ['Enroll or renew AHA horse programs', PawPrint, null, '/account/programs#horse'],
  ['Horse and rider points and competition records', Trophy, 'member', SECURE.home], ['Sweepstakes nominated progeny performance reports', FileText, 'member', SECURE.home],
  ['Nominated sire breeding reports', FileText, 'member', SECURE.home], ['AHA recognized competition results', Medal, 'member', SECURE.home],
]

export function AccountOverview() {
  const { mode, setMode, membership, sub } = useMode(), member = mode === 'member', ds = subActive(sub) ? sub : null
  const [why, setWhy] = useState<string | null>(null)
  const kind = membership ? membership.label : 'Adult'
  const tiles: [string, string, typeof Home, boolean | null][] = [
    ['Balance', '$0.00', Receipt, null], ['Membership', member ? `${kind}, active` : 'None', IdCard, member],
    ['DataSource', ds ? `${ds.label}, active` : 'No subscription', Database, ds ? true : null], ['Shows & rides', 'None linked', Trophy, null],
  ]
  return (
    <>
      <PageHead title={`Welcome, ${sample.name.split(' ')[0]}`} intro="Everything about your AHA account in one place." />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {tiles.map(([k, v, Icon, ok], i) => (
          <motion.div key={k} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="rounded-2xl border border-rule bg-white p-4">
            <Icon size={20} className="text-brand" aria-hidden />
            <p className="mt-3 text-sm text-soft">{k}</p>
            <p className={`text-lg font-semibold ${ok === false ? 'text-[#8a4b08]' : ok ? 'text-[#1d6b3a]' : 'text-brand-deep'}`}>{v}</p>
          </motion.div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card title="Membership status" icon={IdCard} action={member ? <Pill ok>Active</Pill> : <Pill>No membership</Pill>} className={member ? '' : 'xl:col-span-2 border-brand/30 bg-gradient-to-br from-white to-brand-tint'}>
          {member
            ? membership
              ? <p>{membership.label} membership, {membership.term.toLowerCase()}. {membership.expires ? `Valid through ${longDate(membership.expires)}.` : 'Never expires.'} {membership.club ? `Club: ${membership.club}.` : 'No club affiliation.'}</p>
              : <p>Adult membership, 1 year. Renews on {new Date(Date.now() + 2.4e10).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}. Club: Colorado AHC.</p>
            : <p className="max-w-[60ch]">You have no memberships. Most account tools need a current membership: add or renew yours to unlock them.</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            <Link to="/account/membership" className="btn-solid">{member ? 'Renew or add a membership' : 'Get a membership'}<ArrowRight size={17} aria-hidden /></Link>
            <Link to="/membership/member-benefits" className="btn-line">See member benefits</Link>
          </div>
        </Card>
        <Card title="Account details" icon={UserRound} action={<Link to="/account/update" className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 font-semibold text-brand hover:bg-brand-tint"><Pencil size={16} aria-hidden />Edit</Link>}>
          <dl className="grid gap-3 text-[0.97rem]">
            <div className="flex gap-3"><UserRound size={18} className="mt-0.5 shrink-0 text-soft" aria-hidden /><dd>{sample.name}</dd></div>
            <div className="flex gap-3"><MapPin size={18} className="mt-0.5 shrink-0 text-soft" aria-hidden /><dd>{sample.address[0]}, {sample.address[1]}, {sample.address[2]} {sample.address[3]}</dd></div>
            <div className="flex gap-3"><Mail size={18} className="mt-0.5 shrink-0 text-soft" aria-hidden /><dd className="[overflow-wrap:anywhere]">{sample.email}</dd></div>
            <div className="flex gap-3"><Phone size={18} className="mt-0.5 shrink-0 text-soft" aria-hidden /><dd>{sample.phones[0][1]} (mobile)</dd></div>
          </dl>
          <button onClick={() => go(SECURE.password)} className="mt-4 inline-flex min-h-11 items-center gap-2 font-semibold text-brand hover:underline"><ShieldCheck size={18} aria-hidden />Change password</button>
        </Card>
        <Card title="My statement" icon={Receipt}>
          <p className="text-soft">Your account balance is</p>
          <p className="font-display text-4xl text-brand-deep">$0.00</p>
          <Link to="/account/statement" className="btn-line mt-4">View statement</Link>
        </Card>
        <Card title="DataSource" icon={Database}>
          {ds
            ? <><p><Pill ok>Active</Pill> <span className="ml-1">{ds.label} subscription, access until {new Date(ds.until).toLocaleString('en-US', { month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}.</span></p>
              <Link to="/account/datasource/search" className="btn-solid mt-4"><Search size={17} aria-hidden />Open DataSource</Link></>
            : <><p>Search and view pedigrees, progeny and show results of US Purebred and Half-Arabian horses. Subscriptions run for a day, a month or a year{member ? ', and your membership gives you a discount' : ''}.</p>
              <Link to="/account/datasource" className="btn-solid mt-4">Choose a subscription<ArrowRight size={17} aria-hidden /></Link></>}
        </Card>
        <Card title="Horse transfers" icon={ArrowLeftRight}>
          <p>Sold or bought a horse? Transfer the ownership online: pick the horse, add the other party, sign and pay. Other owners sign from an email link.</p>
          <div className="mt-4 flex flex-wrap gap-3"><Link to="/account/transfer" className="btn-solid">Transfer a horse<ArrowRight size={17} aria-hidden /></Link><Link to="/account/transfers" className="btn-line">My transfers</Link></div>
        </Card>
        <Card title="Shows, rides and events" icon={Trophy}>
          <ul className="divide-y divide-rule">
            <li className="flex flex-wrap items-center gap-3 py-3 first:pt-0"><span className="min-w-0 flex-1">You are not linked to any shows or rides.</span><Link to="/account/shows" className="font-semibold text-brand hover:underline">Apply for recognition</Link></li>
            <li className="flex flex-wrap items-center gap-3 py-3"><span className="min-w-0 flex-1">You have no active single event memberships.</span><Link to="/account/event-membership" className="font-semibold text-brand hover:underline">Buy one</Link></li>
            <li className="flex flex-wrap items-center gap-3 py-3 last:pb-0"><span className="min-w-0 flex-1">Arabian Recreational Riding Program</span>{member ? <Link to="/additional/involved/activities" className="font-semibold text-brand hover:underline">Enroll</Link> : <span className="inline-flex items-center gap-1.5 text-sm text-soft"><Lock size={14} aria-hidden />Members only</span>}</li>
          </ul>
        </Card>
      </div>

      <section className="mt-10" aria-labelledby="want">
        <h2 id="want" className="text-2xl text-brand-deep">I want to…</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {WANT.map(([label, Icon, need, href]) => {
            const locked = !member && need !== null, internal = href.startsWith('/')
            const inner = <>
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl transition-colors ${locked ? 'bg-rule/50 text-soft' : 'bg-brand text-white group-hover:bg-brand-deep'}`}>{locked ? <Lock size={18} aria-hidden /> : <Icon size={19} aria-hidden />}</span>
              <span className={`min-w-0 flex-1 font-medium ${locked ? 'text-soft' : ''}`}>{label}</span>
              {locked ? <span className="text-xs font-semibold uppercase tracking-wide text-soft">Members</span> : internal ? <ChevronRight size={18} className="text-brand transition-transform group-hover:translate-x-0.5" aria-hidden /> : <ExternalLink size={16} className="text-brand" aria-hidden />}
            </>
            const cls = `group flex min-h-16 w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${locked ? 'border-dashed border-rule' : 'border-rule bg-white hover:-translate-y-0.5 hover:border-brand hover:shadow-[0_10px_24px_-14px_var(--brand)]'}`
            return (
              <li key={label}>
                {locked
                  ? <button className={cls} aria-describedby={why === label ? 'why' : undefined} onClick={() => setWhy(label)}>{inner}</button>
                  : internal ? <Link to={href} className={cls}>{inner}</Link> : <button className={cls} onClick={() => go(href)}>{inner}</button>}
              </li>
            )
          })}
        </ul>
        <AnimatePresence>
          {why && (
            <motion.div id="why" role="status" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-brand/30 bg-brand-tint p-4">
              <Lock size={20} className="text-brand" aria-hidden />
              <p className="min-w-0 flex-1"><b>{why}</b> needs a current {WANT.find((w) => w[0] === why)?.[2] === 'adult' ? 'adult membership on an individual account' : 'membership'}.</p>
              <Link to="/account/membership" className="btn-solid">Get a membership</Link>
              <button className="btn-line" onClick={() => { setMode('member'); setWhy(null) }}>Preview as a member</button>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      <Card title="Recent transactions" icon={FileText} className="mt-10">
        <div className="-mx-5 overflow-x-auto md:-mx-6">
          <table className="w-full min-w-[34rem] text-left text-[0.95rem]">
            <thead className="text-sm text-soft"><tr>{['Type', 'Date', 'Customer', 'Status'].map((h) => <th key={h} className="px-5 pb-2 font-semibold md:px-6">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-rule">
              {[['New customer password', '12-17-2026 13:17', 'Password changed'], ['New customer password', '12-17-2026 13:15', 'Password requested']].map(([t, d, s]) => (
                <tr key={d} className="hover:bg-brand-tint/60"><td className="px-5 py-3 md:px-6">{t}</td><td className="px-5 py-3 md:px-6 tabular-nums">{d}</td><td className="px-5 py-3 md:px-6">{sample.name}</td><td className="px-5 py-3 md:px-6"><span className="inline-flex items-center gap-1.5 text-[#1d6b3a]"><Check size={15} aria-hidden />{s}</span></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}

/* ---------- membership ---------- */

type Product = (typeof data.memberships)[number]['id']
type Club = (typeof data.clubs)[number]

export function MembershipPage() {
  const [type, setType] = useState<Product>('adult1'), [card, setCard] = useState(false), [inClub, setInClub] = useState<boolean | null>(null)
  const [club, setClub] = useState<Club | null>(null), [region, setRegion] = useState(0), [q, setQ] = useState(''), [comp, setComp] = useState<boolean | null>(null)
  const [give, setGive] = useState(''), [birth, setBirth] = useState(''), [tried, setTried] = useState(false)
  const { buy } = useMode(), nav = useNavigate()
  const product = data.memberships.find((m) => m.id === type)!
  const dues = club ? club.dues[type as keyof Club['dues']] : null
  const compPrice = comp ? data.compCard[type as keyof typeof data.compCard][inClub && club ? 0 : 1] : 0
  const donation = Math.max(0, Number(give) || 0)
  const lines: [string, number][] = [[`${product.label} membership, ${product.term.toLowerCase()}`, product.price]]
  if (card) lines.push(['Printed membership card', 0])
  if (inClub && club) lines.push([`${titleClub(club.name)} dues`, dues ?? 0])
  if (comp) lines.push([`Competition/insurance card${inClub && club ? ' (club price)' : ''}`, compPrice])
  if (donation) lines.push(['Arabian Horse Foundation gift', donation])
  const total = lines.reduce((s, [, n]) => s + n, 0)
  const clubs = data.clubs.filter((c) => (!region || c.region === region) && (!q || `${c.num} ${c.name}`.toLowerCase().includes(q.toLowerCase())))
  const todayIso = new Date().toLocaleDateString('en-CA'), age = birth ? ageOn(birth) : 0
  const errs = { birth: !birth ? 'Choose your birth date.' : birth > todayIso ? 'Your birth date cannot be in the future.' : type === 'youth' && age >= 19 ? `Youth membership is for members under 19. You are ${age}: choose an adult membership.` : '', club: inClub === null ? 'Choose yes or no.' : inClub && !club ? 'Pick a club, or choose No.' : '', comp: comp === null ? 'Choose yes or no.' : '' }
  const bad = Object.values(errs).some(Boolean)
  const saving = comp && inClub && club ? data.compCard[type as keyof typeof data.compCard][1] - compPrice : 0
  const pay = () => {
    setTried(true)
    if (bad) { requestAnimationFrame(() => document.querySelector<HTMLElement>('[role=alert]')?.scrollIntoView({ block: 'center', behavior: 'smooth' })); return }
    buy({
      order: `M-${Date.now().toString().slice(-7)}`, boughtAt: new Date().toISOString(), label: product.label, term: product.term,
      expires: expiryFor(product.term), club: inClub && club ? titleClub(club.name) : null, lines, total,
    })
    nav('/account/membership/success')
  }
  return (
    <>
      <PageHead title="New membership" intro={<>Your membership starts on {today}. An annual membership runs for 12 months from the month you buy it.</>} />
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <form className="space-y-8" noValidate onSubmit={(e) => { e.preventDefault(); pay() }}>
          <fieldset>
            <legend className="text-xl text-brand-deep">1. Type of membership</legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {data.memberships.map((m) => (
                <Choice key={m.id} name="type" value={m.id} checked={type === m.id} onChange={(v) => setType(v as Product)} className="flex-col !gap-1 pr-10">
                  <span className="font-semibold">{m.label}</span><span className="text-sm text-soft">{m.term}</span>
                  <span className="mt-2 font-display text-3xl text-brand-deep">{usd(m.price)}</span>
                </Choice>
              ))}
            </div>
            <label className="mt-4 block max-w-xs font-semibold">Birth date
              <input type="date" min="1900-01-01" max={todayIso} value={birth} onChange={(e) => setBirth(e.target.value)}
                onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* older browsers open it from the icon */ } }}
                aria-invalid={tried && !!errs.birth} className={`field mt-1 cursor-pointer font-normal ${tried && errs.birth ? '!border-[#b3142b]' : ''}`} />
              {tried && errs.birth && <span role="alert" className="mt-1 block text-sm font-normal text-[#b3142b]">{errs.birth}</span>}
            </label>
          </fieldset>

          <fieldset>
            <legend className="text-xl text-brand-deep">2. Membership card</legend>
            <p className="mt-1 text-soft">We've gone digital. We can print a card on request at no charge.</p>
            <label className="mt-3 flex cursor-pointer items-center gap-3 font-medium"><input type="checkbox" checked={card} onChange={(e) => setCard(e.target.checked)} className="size-5 accent-[var(--brand)]" />Send me a printed membership card ($0.00)</label>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-xl text-brand-deep">3. Join a club</legend>
            <p className="-mt-2 text-soft">Be part of local benefits and fun, and get a discount on a competition card.</p>
            <YesNo name="club" legend="Do you want to be affiliated with a club?" value={inClub} onChange={(v) => { setInClub(v); if (!v) setClub(null) }} />
            {tried && errs.club && <p role="alert" className="text-sm text-[#b3142b]">{errs.club}</p>}
            <AnimatePresence initial={false}>
              {inClub && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="rounded-2xl border border-rule p-4">
                    <div className="flex flex-wrap gap-3">
                      <label className="relative min-w-[12rem] flex-1"><span className="sr-only">Search clubs</span><Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-soft" aria-hidden /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Club name or number" className="field !mt-0 pl-10" /></label>
                      <label><span className="sr-only">Region</span><select value={region} onChange={(e) => setRegion(Number(e.target.value))} className="field !mt-0"><option value={0}>All regions</option>{Array.from({ length: 18 }, (_, i) => <option key={i} value={i + 1}>Region {i + 1}</option>)}</select></label>
                    </div>
                    <p className="mt-2 text-sm text-soft">{clubs.length} clubs · dues shown for a {product.label.toLowerCase()} {product.term.toLowerCase()} membership. <Link to="/additional/involved/clubs" className="text-brand underline">Find clubs near you</Link></p>
                    <ul role="radiogroup" aria-label="Clubs" className="mt-3 max-h-80 divide-y divide-rule overflow-y-auto rounded-xl border border-rule">
                      {clubs.map((c) => {
                        const d = c.dues[type as keyof Club['dues']], on = club?.num === c.num
                        return (
                          <li key={c.num}>
                            <label className={`flex cursor-pointer items-center gap-3 px-3 py-2.5 transition-colors ${on ? 'bg-brand-tint' : 'hover:bg-brand-tint/60'} ${d === null ? 'opacity-50' : ''}`}>
                              <input type="radio" name="clubPick" disabled={d === null} checked={on} onChange={() => setClub(c)} className="size-4 accent-[var(--brand)]" />
                              <span className="w-8 shrink-0 text-center text-xs font-semibold text-soft">R{c.region}</span>
                              <span className="min-w-0 flex-1">{titleClub(c.name)} <span className="text-sm text-soft">#{c.num}</span></span>
                              <span className="font-semibold tabular-nums">{d === null ? 'n/a' : d ? usd(d) : 'Free'}</span>
                            </label>
                          </li>
                        )
                      })}
                      {!clubs.length && <li className="p-4 text-soft">No club matches. Try another name or region.</li>}
                    </ul>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-xl text-brand-deep">4. Competition / insurance card</legend>
            <p className="-mt-1 text-soft">Required to take part in any AHA sanctioned event, and carries $1,000,000 personal excess liability insurance.</p>
            <YesNo name="comp" legend="Do you want a competition/insurance card?" value={comp} onChange={setComp} />
            {tried && errs.comp && <p role="alert" className="text-sm text-[#b3142b]">{errs.comp}</p>}
            <p className="text-sm text-soft">Price for this membership: {usd(data.compCard[type as keyof typeof data.compCard][0])} with a club, {usd(data.compCard[type as keyof typeof data.compCard][1])} without.</p>
          </fieldset>

          <fieldset>
            <legend className="text-xl text-brand-deep">5. Donate (optional)</legend>
            <p className="mt-1 text-soft">Give to the Arabian Horse Foundation (tax deductible).</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[10, 25, 50, 100].map((n) => <button type="button" key={n} aria-pressed={donation === n} onClick={() => setGive(donation === n ? '' : String(n))} className={`min-h-11 rounded-full border px-4 font-semibold transition-colors ${donation === n ? 'border-brand bg-brand text-white' : 'border-rule hover:border-brand'}`}>{usd(n)}</button>)}
              <label className="relative w-32"><span className="sr-only">Other amount</span><span className="absolute left-3 top-1/2 -translate-y-1/2 text-soft">$</span><input inputMode="decimal" value={give} onChange={(e) => setGive(e.target.value.replace(/[^\d.]/g, ''))} placeholder="Other" className="field !mt-0 pl-7" /></label>
            </div>
          </fieldset>

          <p className="text-sm text-soft">Memberships are non-refundable and non-transferable. Dues to AHA are not tax deductible as charitable contributions, though they may be deductible as business expenses if your tax adviser says so.</p>
          <button className="btn-solid xl:hidden"><CreditCard size={18} aria-hidden />Pay {usd(total)}</button>
        </form>

        <aside className="xl:sticky xl:top-24 xl:self-start">
          <div className="rounded-2xl border border-rule bg-white p-5 shadow-[0_18px_40px_-28px_var(--brand)]">
            <h2 className="text-xl text-brand-deep">Order summary</h2>
            <ul className="mt-4 space-y-2.5">
              <AnimatePresence initial={false}>
                {lines.map(([l, n]) => (
                  <motion.li key={l} layout initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} className="flex gap-3 text-[0.95rem]"><span className="min-w-0 flex-1">{l}</span><span className="tabular-nums font-semibold">{usd(n)}</span></motion.li>
                ))}
              </AnimatePresence>
            </ul>
            {saving > 0 && <p className="mt-3 rounded-lg bg-[#e6f4ec] px-3 py-2 text-sm text-[#1d6b3a]">Your club saves you {usd(saving)} on the competition card.</p>}
            <div className="mt-4 flex items-baseline justify-between border-t border-rule pt-4"><span className="font-semibold">Total</span><motion.span key={total} initial={{ scale: 1.15 }} animate={{ scale: 1 }} className="font-display text-3xl text-brand-deep tabular-nums">{usd(total)}</motion.span></div>
            <button type="button" onClick={pay} className="btn-solid mt-4 hidden w-full xl:inline-flex"><CreditCard size={18} aria-hidden />Pay {usd(total)}</button>
            {tried && bad && <p role="alert" className="mt-3 text-sm text-[#b3142b]">Some answers are missing. Check the highlighted steps.</p>}
          </div>
          <div className="mt-4"><Handoff>This preview takes no payment: Pay shows the confirmation a member would see. In the live system, payment is taken on AHA's secure checkout.</Handoff></div>
        </aside>
      </div>
    </>
  )
}
/** Whole years from a YYYY-MM-DD birth date to today. */
function ageOn(iso: string) {
  const b = new Date(`${iso}T12:00`), t = new Date()
  return t.getFullYear() - b.getFullYear() - (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate()) ? 1 : 0)
}
export const longDate = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
/** Annual memberships run 12 months from the month bought, so they end on the last day of that month a term later. */
function expiryFor(term: string) {
  const years = term === 'Lifetime' ? 0 : parseInt(term) || 1
  if (!years) return null
  const d = new Date(), end = new Date(d.getFullYear() + years, d.getMonth() + 1, 0)
  return end.toLocaleDateString('en-CA')
}

/* ---------- membership success ---------- */

const UNLOCKED: [string, typeof Home, string][] = [
  ['Enter AHA National Shows online', Trophy, '/account/shows'], ['View member benefits', BadgeCheck, '/membership/member-benefits'],
  ['Enroll in AHA member programs', Medal, '/account/programs'], ['DataSource member discount', Database, '/account/datasource'],
]

export function MembershipSuccessPage() {
  const { membership } = useMode()
  useTitle('Membership confirmed')
  const head = useRef<HTMLHeadingElement>(null)
  useEffect(() => { head.current?.focus({ preventScroll: true }) }, [])
  if (!membership) return <Navigate replace to="/account/membership" />
  const m = membership, paid = new Date(m.boughtAt)
  return (
    <>
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand to-brand-deep p-6 text-white md:p-8">
        <Emblem className="absolute -right-10 -top-10 size-56 text-white/[0.07]" />
        <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', bounce: 0.5, duration: 0.7 }} className="grid size-16 place-items-center rounded-full bg-white text-brand shadow-lg">
          <Check size={34} strokeWidth={3} aria-hidden />
        </motion.span>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
          <p className="mt-5 inline-flex items-center gap-2 text-sm uppercase tracking-[0.14em] text-brand-pale"><PartyPopper size={16} aria-hidden />Payment successful</p>
          <h1 ref={head} tabIndex={-1} className="mt-1 text-[clamp(1.9rem,1.5rem+1.4vw,2.6rem)] leading-tight outline-none">Welcome to AHA, {sample.name.split(' ')[0]}</h1>
          <p className="mt-2 max-w-[60ch] text-white/85">Your {m.label.toLowerCase()} membership is active now. Member tools in your account are unlocked, and a receipt has been sent to {sample.email}.</p>
        </motion.div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <motion.div initial={{ opacity: 0, rotateX: 20, y: 16 }} animate={{ opacity: 1, rotateX: 0, y: 0 }} transition={{ delay: 0.25, duration: 0.5 }} style={{ perspective: 800 }}
            className="relative aspect-[1.586] w-full max-w-md overflow-hidden rounded-2xl bg-brand-deep p-5 text-white shadow-[0_24px_50px_-24px_var(--brand)]">
            <Emblem className="absolute -bottom-12 -right-10 size-56 text-white/[0.08]" />
            <div className="flex items-center gap-2"><Emblem className="size-8" /><span className="font-display leading-tight">Arabian Horse<br />Association</span></div>
            <p className="mt-5 text-xs uppercase tracking-[0.14em] text-brand-pale">{m.label} member</p>
            <p className="font-display text-2xl">{sample.name}</p>
            <div className="absolute inset-x-5 bottom-4 flex items-end justify-between gap-3 text-sm">
              <div><p className="text-xs text-white/60">Member number</p><p className="font-semibold tabular-nums">{sample.number}</p></div>
              <div className="text-right"><p className="text-xs text-white/60">Valid through</p><p className="font-semibold">{m.expires ? longDate(m.expires) : 'Lifetime'}</p></div>
            </div>
          </motion.div>
          <p className="-mt-3 text-sm text-soft">Your digital membership card. It also appears in your account.</p>

          <Card title="Now unlocked" icon={Sparkles}>
            <ul className="grid gap-3 sm:grid-cols-2">
              {UNLOCKED.map(([label, Icon, to], i) => (
                <motion.li key={label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 + i * 0.06 }}>
                  <Link to={to} className="group flex min-h-14 items-center gap-3 rounded-2xl border border-rule bg-white p-3 transition hover:border-brand hover:bg-brand-tint">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-white"><Icon size={19} aria-hidden /></span>
                    <span className="min-w-0 flex-1 font-medium">{label}</span><ChevronRight size={18} className="text-brand transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                </motion.li>
              ))}
            </ul>
          </Card>
        </div>

        <aside>
          <Card title="Receipt" icon={Receipt}>
            <dl className="grid grid-cols-2 gap-y-1 text-sm">
              <dt className="text-soft">Order</dt><dd className="text-right font-semibold tabular-nums">{m.order}</dd>
              <dt className="text-soft">Paid</dt><dd className="text-right">{paid.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</dd>
              <dt className="text-soft">Starts</dt><dd className="text-right">{paid.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</dd>
              <dt className="text-soft">Club</dt><dd className="text-right">{m.club ?? 'None'}</dd>
            </dl>
            <ul className="mt-4 space-y-2 border-t border-rule pt-4">
              {m.lines.map(([l, n]) => <li key={l} className="flex gap-3 text-[0.95rem]"><span className="min-w-0 flex-1">{l}</span><span className="font-semibold tabular-nums">{usd(n)}</span></li>)}
            </ul>
            <div className="mt-4 flex items-baseline justify-between border-t border-rule pt-4"><span className="font-semibold">Total paid</span><span className="font-display text-3xl tabular-nums text-brand-deep">{usd(m.total)}</span></div>
            <button type="button" onClick={printDoc} className="btn-line mt-4 w-full"><Printer size={18} aria-hidden />Print or save as PDF</button>
          </Card>
          <div className="mt-4 flex flex-col gap-3">
            <Link to="/account" className="btn-solid">Go to my account<ArrowRight size={17} aria-hidden /></Link>
            <Link to="/account/foal-registration" className="btn-line">Register a foal</Link>
          </div>
          <p className="mt-4 text-sm text-soft">Preview: no payment was taken. Reloading keeps you a member until you log out or switch to “No membership”.</p>
        </aside>
      </div>
      <PrintSheet>
        <ReceiptDoc title={`${m.label} membership, ${m.term.toLowerCase()}`} number={m.order} paid={paid}
          billTo={[sample.name, `Account ${sample.number}`, sample.address[0], `${sample.address[1]}, ${sample.address[2]} ${sample.address[3]}`, sample.email]}
          facts={[['Member', sample.name], ['Member number', sample.number], ['Starts', paid.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })], ['Valid through', m.expires ? longDate(m.expires) : 'Lifetime'], ['Club', m.club ?? 'None'], ['Membership card', 'Digital']]}
          lines={m.lines} total={m.total} note="Your membership is active now. Your digital membership card is in your account at arabianhorses.org." />
      </PrintSheet>
    </>
  )
}

const titleClub = (s: string) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\b(Aha|Ahc|Aaha|Ahya|Usef|Nw|Ne|Sd|Nj|Ar|So|Ca|Inc)\b/g, (w) => (w === 'Inc' ? 'Inc' : w.toUpperCase()))

/* ---------- statement ---------- */

export function StatementPage() {
  return (
    <>
      <PageHead title="Statement" intro="Invoices and payments on your AHA account." />
      <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="on-dark rounded-2xl bg-brand p-6 text-white">
          <p className="text-white/75">Balance due</p>
          <p className="mt-1 font-display text-5xl">$0.00</p>
          <button disabled className="mt-6 inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center rounded-full bg-white/15 font-semibold text-white/60">Pay now</button>
          <p className="mt-2 text-center text-sm text-white/70">Nothing to pay</p>
        </div>
        <Card title="Open invoices" icon={Receipt}>
          <div className="grid place-items-center py-8 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-[#e6f4ec] text-[#1d6b3a]"><Check size={30} aria-hidden /></span>
            <p className="mt-4 text-lg font-semibold">You're all paid up</p>
            <p className="text-soft">There are no outstanding invoices on this account.</p>
          </div>
        </Card>
      </div>
      <div className="mt-6"><Secure href={SECURE.statement} solid={false}>Open the full statement</Secure></div>
    </>
  )
}

/* ---------- account details ---------- */

export function UpdateAccountPage() {
  const [v, setV] = useState({ address1: sample.address[0], address2: '', city: sample.address[1], state: sample.address[2], postal: sample.address[3], country: sample.address[4], email: sample.email, birth: sample.birth })
  const [phones, setPhones] = useState([['Mobile', sample.phones[0][1]], ['Home', ''], ['Foreign mobile', ''], ['Foreign home', '']]), [primary, setPrimary] = useState(0)
  const [tried, setTried] = useState(false)
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value, ...(k === 'country' ? { state: '' } : {}) })
  const region = v.country === 'United States' ? lists.state : v.country === 'Canada' ? lists.province : null
  const errs: Partial<Record<keyof typeof v | 'phone', string>> = {}
  if (!v.address1.trim()) errs.address1 = 'Enter your street address.'
  if (!v.city.trim()) errs.city = 'Enter your city.'
  if (region && !v.state) errs.state = 'Choose one.'
  if (!/^\S+@\S+\.\S+$/.test(v.email)) errs.email = 'Enter an email address, like name@example.com.'
  if (v.birth && !/^\d{2}\/\d{2}\/\d{4}$/.test(v.birth)) errs.birth = 'Use MM/DD/YYYY.'
  if (!phones[primary][1].trim()) errs.phone = 'Your primary phone needs a number.'
  const err = (k: keyof typeof errs) => (tried ? errs[k] : undefined)
  const F = ({ k, label, wide, ...rest }: { k: keyof typeof v; label: string; wide?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className={`block font-semibold ${wide ? 'sm:col-span-2' : ''}`}>{label}
      <input value={v[k]} onChange={set(k)} aria-invalid={!!err(k)} className={`field mt-1 font-normal ${err(k) ? '!border-[#b3142b]' : ''}`} {...rest} />
      {err(k) && <span role="alert" className="mt-1 block text-sm font-normal text-[#b3142b]">{err(k)}</span>}
    </label>
  )
  return (
    <>
      <PageHead title="Account details" intro={`Update the address, phone and email on the account for ${sample.name}.`} />
      <form className="space-y-6" noValidate onSubmit={(e) => { e.preventDefault(); setTried(true); if (!Object.keys(errs).length) go(SECURE.update) }}>
        <Card title="Mailing address" icon={MapPin}>
          <div className="grid gap-5 sm:grid-cols-2">
            {F({ k: 'address1', label: 'Address', wide: true })}
            {F({ k: 'address2', label: 'Address line 2 (optional)', wide: true })}
            {F({ k: 'city', label: 'City' })}
            {region
              ? <label className="block font-semibold">{v.country === 'Canada' ? 'Province' : 'State'}<select value={v.state} onChange={set('state')} aria-invalid={!!err('state')} className={`field mt-1 font-normal ${err('state') ? '!border-[#b3142b]' : ''}`}><option value="">Select</option>{[...region].sort().map((s) => <option key={s}>{s}</option>)}</select>{err('state') && <span role="alert" className="mt-1 block text-sm font-normal text-[#b3142b]">{err('state')}</span>}</label>
              : F({ k: 'state', label: 'State or region (optional)' })}
            {F({ k: 'postal', label: 'Postal code' })}
            <label className="block font-semibold">Country<select value={v.country} onChange={set('country')} className="field mt-1 font-normal">{lists.country.map((c) => <option key={c}>{c}</option>)}</select></label>
          </div>
        </Card>
        <Card title="Phone numbers" icon={Phone}>
          <p className="-mt-2 mb-3 text-soft">Choose which number is your primary contact.</p>
          <ul className="space-y-3">
            {phones.map(([t, n], i) => (
              <li key={t} className="grid items-center gap-3 sm:grid-cols-[9rem_minmax(0,1fr)_auto]">
                <span className="font-semibold">{t}</span>
                <input type="tel" aria-label={`${t} phone`} value={n} onChange={(e) => setPhones(phones.map((p, j) => (j === i ? [p[0], e.target.value] : p)))} className="field !mt-0" />
                <label className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-3 text-sm font-semibold ${primary === i ? 'bg-brand-tint text-brand' : 'text-soft'}`}><input type="radio" name="primary" checked={primary === i} onChange={() => setPrimary(i)} className="accent-[var(--brand)]" />Primary</label>
              </li>
            ))}
          </ul>
          {err('phone') && <p role="alert" className="mt-2 text-sm text-[#b3142b]">{err('phone')}</p>}
        </Card>
        <Card title="Email and birth date" icon={Mail}>
          <div className="grid gap-5 sm:grid-cols-2">{F({ k: 'email', label: 'Email address', type: 'email' })}{F({ k: 'birth', label: 'Birth date', placeholder: 'MM/DD/YYYY', inputMode: 'numeric' })}</div>
        </Card>
        <Handoff>Changes are saved on arabianhorses.org: the button opens your secure account page there. Nothing typed here is sent.</Handoff>
        <div className="flex flex-wrap gap-3"><button className="btn-solid">Save on arabianhorses.org<ExternalLink size={16} aria-hidden /></button><Link to="/account" className="btn-line">Cancel</Link></div>
      </form>
    </>
  )
}

/* ---------- DataSource ---------- */

/* ---------- shows ---------- */

export function ShowsPage() {
  const [type, setType] = useState('')
  return (
    <>
      <PageHead title="Apply for show or ride recognition" intro="Ask AHA to recognize a show or ride. No paper application is needed when you apply online." />
      <fieldset>
        <legend className="text-xl text-brand-deep">What kind of event is it?</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.showTypes.map((t) => <Choice key={t} name="showType" value={t} checked={type === t} onChange={setType}><Trophy size={20} className="mt-0.5 shrink-0 text-brand" aria-hidden /><span className="pr-6 font-semibold">{t}</span></Choice>)}
        </div>
      </fieldset>
      <div className="mt-6 space-y-4">
        <Handoff>The sub-type and the rest of the application come next on arabianhorses.org, where AHA keeps the current list for each event type.</Handoff>
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={!type} onClick={() => go(SECURE.shows)} className="btn-solid disabled:cursor-not-allowed disabled:opacity-50">Next{type ? `: ${type}` : ''}<ExternalLink size={16} aria-hidden /></button>
          <Link to="/competition/aha-recognized" className="btn-line">About recognized events</Link>
        </div>
      </div>
    </>
  )
}

/* ---------- single event membership ---------- */

const EVENTS = [
  ['231016032', 'AHA Open Huntersville Hundred 50 Mile END Ride', 'Menahga, MN', '09/29/2023', 3, 'AHA'],
  ['231016033', 'AHA Open Huntersville Hundred 30 Mile LD Ride', 'Menahga, MN', '09/29/2023', 3, 'AHA'],
  ['231016037', 'AHA Open Huntersville Hundred 40 Mile CTR Ride', 'Menahga, MN', '09/30/2023', 3, 'AHA'],
  ['240316135', 'AHANC Annual Arab and HA A Concurrent', 'Rancho Murieta, CA', '04/17/2024 – 04/18/2024', 4, 'AHA of Northern California'],
  ['241215988', 'Annual Magnolia Spring Classic A Concurrent', 'Perry, GA', '04/19/2024 – 04/21/2024', 4, 'Magnolia AHA Inc'],
  ['241116168', 'Springfield AVS', 'Springfield, IL', '04/20/2024 – 04/21/2024', 4, 'Arab Inc'],
  ['240716078', 'ASHO4U', 'Scottsdale, AZ', '04/29/2024 – 05/01/2024', 5, 'Region 7'],
  ['241316219', 'Michigan All Arabian Lite A Concurrent', 'East Lansing, MI', '05/02/2024 – 05/05/2024', 4, 'AHA of Michigan'],
  ['241716203', 'AAHABC Classic A Concurrent', 'Langley, BC', '05/02/2024 – 05/05/2024', 4, 'AAHA of British Columbia'],
  ['241616163', 'Empire State Arabian Spring Show', 'Syracuse, NY', '05/03/2024 – 05/05/2024', 4, 'Empire State AHA Inc'],
  ['240816216', 'Zia Classic AVS A Concurrent', 'Albuquerque, NM', '05/07/2024 – 05/09/2024', 4, 'AHA of New Mexico'],
  ['241416021', 'SAHIBA Arabian Spring Show', 'Frankfort, KY', '05/10/2024 – 05/12/2024', 4, 'Society for AH in the Bluegrass Area'],
] as const

export function EventMembershipPage() {
  const [q, setQ] = useState(''), [pick, setPick] = useState('')
  const list = EVENTS.filter((e) => !q || e.join(' ').toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <PageHead title="Single event membership" intro={`Buy a membership for one event, for ${sample.name}.`} />
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {['Fully approved show or ride', 'Starts within the next 7 days', 'Not a regional or national show', 'Not cancelled, results not yet processed'].map((r) => <li key={r} className="flex gap-2 rounded-xl bg-brand-tint p-3 text-[0.95rem]"><Check size={18} className="mt-0.5 shrink-0 text-brand" aria-hidden />{r}</li>)}
      </ul>
      <label className="relative mt-6 block max-w-lg"><span className="sr-only">Search shows and rides</span><Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-soft" aria-hidden /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Show name, number, city or club" className="field !mt-0 pl-10" /></label>
      <p className="mt-2 text-sm text-soft">Sample listing. The live list of eligible events is on arabianhorses.org.</p>
      <ul role="radiogroup" aria-label="Shows and rides" className="mt-4 space-y-2">
        {list.map(([num, name, place, dates, reg, club]) => (
          <li key={num}>
            <label className={`grid cursor-pointer gap-x-4 gap-y-1 rounded-2xl border-2 p-4 transition-colors sm:grid-cols-[auto_minmax(0,1fr)_auto] ${pick === num ? 'border-brand bg-brand-tint' : 'border-rule hover:border-brand-pale'}`}>
              <input type="radio" name="event" checked={pick === num} onChange={() => setPick(num)} className="mt-1 size-4 accent-[var(--brand)] max-sm:hidden" />
              <span className="min-w-0"><span className="block font-semibold">{name}</span><span className="text-sm text-soft">#{num} · {club} · Region {reg}</span></span>
              <span className="text-sm sm:text-right"><span className="block">{dates}</span><span className="text-soft">{place}</span></span>
            </label>
          </li>
        ))}
        {!list.length && <li className="rounded-2xl border border-dashed border-rule p-6 text-center text-soft">No event matches “{q}”.</li>}
      </ul>
      <div className="mt-6"><button disabled={!pick} onClick={() => go(SECURE.event)} className="btn-solid disabled:cursor-not-allowed disabled:opacity-50">Next<ExternalLink size={16} aria-hidden /></button></div>
    </>
  )
}

/* ---------- programs ---------- */

export function ProgramsPage() {
  const [num, setNum] = useState(sample.number), [reg, setReg] = useState(''), [rn, setRn] = useState(''), [fut, setFut] = useState(''), [tried, setTried] = useState(false)
  const futBad = fut && !/^\d{5,6}$/.test(fut) ? 'A futurity ID has 5 or 6 digits.' : ''
  const horseBad = !fut && (!reg || !rn.trim()) ? 'Choose the registry and enter the registration number, or enter a futurity ID.' : ''
  return (
    <>
      <PageHead title="Programs" intro="Enroll members and horses in AHA award and incentive programs." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Member programs" icon={Medal}>
          <p className="text-soft">All participants need a current membership to receive awards. You can add more enrollments after the first one.</p>
          <label className="mt-4 block max-w-xs font-semibold">Member number<input inputMode="numeric" value={num} onChange={(e) => setNum(e.target.value.replace(/\D/g, ''))} className="field mt-1 font-normal" /></label>
          <div className="mt-5 space-y-4">
            {data.memberPrograms.map((g) => (
              <div key={g.group}>
                <p className="text-sm font-semibold uppercase tracking-wide text-soft">{g.group}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {g.items.map((it) => <button key={it} type="button" disabled={!num} onClick={() => go(SECURE.memberPrograms)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-rule px-4 font-medium transition hover:border-brand hover:bg-brand-tint disabled:opacity-50">{it}<ChevronRight size={16} className="text-brand" aria-hidden /></button>)}
                </div>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Horse programs" icon={PawPrint} className="scroll-mt-28" >
          <form id="horse" noValidate onSubmit={(e) => { e.preventDefault(); setTried(true); if (!futBad && !horseBad) go(SECURE.horsePrograms) }} className="space-y-4">
            <p className="text-soft">Enter the horse exactly as it appears on the registration papers.</p>
            <label className="block font-semibold">Registry<select value={reg} onChange={(e) => setReg(e.target.value)} className="field mt-1 font-normal"><option value="">Select</option>{data.registries.map((r) => <option key={r}>{r}</option>)}</select></label>
            <label className="block font-semibold">Registration number<input value={rn} onChange={(e) => setRn(e.target.value)} className="field mt-1 font-normal" /></label>
            <div className="flex items-center gap-3 text-sm text-soft"><span className="h-px flex-1 bg-rule" />or, to renominate an unregistered halter futurity horse<span className="h-px flex-1 bg-rule" /></div>
            <label className="block font-semibold">Futurity ID<input inputMode="numeric" value={fut} onChange={(e) => setFut(e.target.value.replace(/\D/g, '').slice(0, 6))} aria-invalid={!!futBad} className={`field mt-1 font-normal ${futBad ? '!border-[#b3142b]' : ''}`} /><span className={`mt-1 block text-sm font-normal ${futBad ? 'text-[#b3142b]' : 'text-soft'}`}>{futBad || 'As shown on the horse program renewal: 5 or 6 digits.'}</span></label>
            {tried && horseBad && <p role="alert" className="text-sm text-[#b3142b]">{horseBad}</p>}
            <div className="flex flex-wrap gap-3"><button className="btn-solid">Next<ExternalLink size={16} aria-hidden /></button><Link to="/account/foal-registration" className="btn-line">Enroll an unborn foal</Link></div>
          </form>
        </Card>
      </div>
    </>
  )
}

/* ---------- officials directory ---------- */

const LEGEND: [string, string][] = [['r', 'Recorded judge or steward'], ['R', 'Registered judge or steward'], ['N/R', 'National/Regional judge'], ['C1', 'Category 1'], ['C2', 'Category 2'], ['CTR', 'Competitive trail'], ['END', 'Endurance']]

export function OfficialsPage() {
  const [view, setView] = useState(data.officialViews[0]), [name, setName] = useState('')
  const byName = view.includes('by Name')
  return (
    <>
      <PageHead title={`${new Date().getFullYear()} Officials directory`} intro="AHA recognized Arabian officials: judges and stewards, with their contact details, status, background and experience." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Card title="Search listings" icon={Search}>
          <div role="radiogroup" aria-label="Listing" className="flex flex-wrap gap-2">
            {data.officialViews.map((v) => <button key={v} role="radio" aria-checked={view === v} onClick={() => setView(v)} className={`min-h-11 rounded-full border px-4 text-[0.95rem] font-medium transition-colors ${view === v ? 'border-brand bg-brand text-white' : 'border-rule hover:border-brand'}`}>{v.replace(/^View |^Search /, '')}</button>)}
          </div>
          <AnimatePresence initial={false}>
            {byName && <motion.label initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="block overflow-hidden pt-4 font-semibold">Last name<input value={name} onChange={(e) => setName(e.target.value)} className="field mt-1 font-normal" /></motion.label>}
          </AnimatePresence>
          <div className="mt-5"><button disabled={byName && !name.trim()} onClick={() => go(SECURE.officials)} className="btn-solid disabled:opacity-50">{view}<ExternalLink size={16} aria-hidden /></button></div>
          <p className="mt-4 text-sm text-soft">The directory is AHA's copyrighted property and opens only on arabianhorses.org. It is for official AHA use and for judging or stewarding assignments at AHA recognized events; any other use, including copying or mailings, is prohibited.</p>
        </Card>
        <Card title="Guide to listings" icon={Info}>
          <dl className="grid grid-cols-[3.5rem_1fr] gap-x-3 gap-y-2 text-[0.95rem]">
            {LEGEND.map(([k, d]) => <Fragment key={k}><dt className="w-fit rounded-md bg-brand-tint px-2 font-semibold text-brand">{k}</dt><dd>{d}</dd></Fragment>)}
          </dl>
          <p className="mt-4 text-sm text-soft">Shows hiring an official can confirm their status with the Judges & Stewards Commissioner's office.</p>
        </Card>
      </div>
    </>
  )
}
