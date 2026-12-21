import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { ArrowRight, BookOpen, CalendarDays, Clapperboard, ExternalLink, FileText, GraduationCap, Handshake, House, MapPinned, Megaphone, Mic, Search, ShieldCheck, Wrench, X, type LucideIcon } from 'lucide-react'
import { emblem } from '../data/logo'
import { type EventItem, nav, type Page, todayIso, useJson, useTitle } from '../lib'
import { openPalette, sectionImg } from '../ui'
import { LogoWall, Slider } from '../components/Blocks'
import { EventRow } from '../components/EventList'
import { MonthGrid } from '../components/MonthGrid'
import { Regions } from '../components/Regions'
import { SmartLink } from '../components/Shell'
import SpotlightCard from '../components/reactbits/SpotlightCard'

const paths = [
  ['New to the breed', 'Meet the breed and find your place in it', '/discover'],
  ['A member', 'Benefits, awards, convention and your account', '/membership'],
  ['A competitor', 'National events, prize money and awards', '/competition'],
  ['An owner or breeder', 'Register, transfer and test your horse', '/registration'],
  ['A young rider', 'Join, lead, ride and compete with AHYA', '/youth'],
  ['A show official', 'Judge and steward education, patterns and schools', '/judges-stewards'],
] as const
const topics: [LucideIcon, string, string][] = [
  [GraduationCap, 'Academy', '/outreach/academy'], [ShieldCheck, 'Member benefits', '/membership/member-benefits'], [Mic, "President's corner", '/additional/media/bod-updates#president'],
  [CalendarDays, 'Find an event', '/calendar'], [FileText, 'Forms', '/additional/forms'], [MapPinned, 'Find a club', '/additional/involved/clubs'],
  [House, 'Find a Discovery Farm', '/additional/involved/get-local'], [Megaphone, 'News & media', '/additional/media'], [BookOpen, 'Handbook', '/membership/handbook'],
  [Clapperboard, 'Video library', '/discover/video'], [Wrench, 'Marketing toolkit', '/outreach/toolkit'], [Handshake, 'Sponsors', '/additional/sponsors'],
]
const h2 = 'text-[clamp(2rem,1.5rem+1.6vw,2.9rem)] leading-tight text-plum-deep'

function Hero() {
  const ref = useRef<HTMLElement>(null), still = useReducedMotion()
  const px = useMotionValue(0), py = useMotionValue(0), soft = { stiffness: 60, damping: 18 }
  const x = useSpring(px, soft), sy = useSpring(py, soft)
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const y = useTransform([sy, p], ([a, b]: number[]) => a + b * 160), scale = useTransform(p, [0, 1], [1, 1.12])
  return (
    <section ref={ref} className="on-dark relative overflow-hidden bg-plum text-white"
      onPointerMove={(e) => { if (still || e.pointerType !== 'mouse') return; px.set((e.clientX / innerWidth - 0.5) * -46); py.set((e.clientY / innerHeight - 0.5) * -34) }}>
      <div aria-hidden="true" className="absolute -right-[18%] top-1/2 w-[86%] max-w-[860px] -translate-y-1/2 text-plum-deep md:-right-[4%] md:w-[60%]">
        <motion.svg viewBox={emblem.vb} className="w-full" style={still ? undefined : { x, y, scale }}><path fill="currentColor" fillRule="evenodd" d={emblem.d} /></motion.svg>
      </div>
      <div className="wrap relative flex min-h-[min(80vh,720px)] flex-col justify-center py-20">
        <h1 className="enter max-w-[13ch] text-[clamp(2.7rem,1.5rem+5vw,5.5rem)] leading-[1.04]">Get started with an Arabian horse</h1>
        <p className="enter d1 mt-6 max-w-[50ch] text-lg text-white/90">As a full-service breed association, AHA seeks to meet the breeding, competitive and recreational interests of all Arabian horse owners.</p>
        <div className="enter d2 mt-9 flex flex-wrap gap-3"><Link to="/membership/join" className="btn-white">Join AHA</Link><Link to="/discover" className="btn-ghost">Discover the breed</Link></div>
        <button type="button" onClick={openPalette} className="enter d3 group mt-12 flex min-h-14 w-full max-w-lg items-center gap-3 rounded-full bg-white py-1.5 pl-5 pr-1.5 text-left text-soft">
          <span className="min-w-0 flex-1 truncate">Search pages, documents and events</span><kbd className="rounded-md border border-rule px-2 py-0.5 font-sans text-sm max-sm:hidden">Ctrl K</kbd>
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-plum text-white transition-colors group-hover:bg-plum-deep"><Search size={20} /></span>
        </button>
      </div>
    </section>
  )
}

function Paths() {
  const [at, setAt] = useState(0), [name, text, href] = paths[at], sec = nav.find((n) => n.href === href)!
  const tabs = useRef<HTMLDivElement>(null)
  const move = (e: React.KeyboardEvent) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!d) return
    e.preventDefault()
    const n = (at + d + paths.length) % paths.length
    setAt(n); (tabs.current!.children[n] as HTMLElement).focus()
  }
  return (
    <section className="wrap pt-20" data-theme={href === '/youth' ? 'youth' : undefined}>
      <h2 className={h2}>I am…</h2>
      <div ref={tabs} role="tablist" aria-label="Who you are" onKeyDown={move} className="-mx-5 mt-5 flex gap-1 overflow-x-auto px-5 py-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
        {paths.map(([t], i) => (
          <button key={t} type="button" role="tab" id={`who-${i}`} aria-selected={i === at} aria-controls="who-panel" tabIndex={i === at ? 0 : -1}
            onClick={(e) => { setAt(i); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center' }) }}
            className={`relative isolate min-h-12 whitespace-nowrap rounded-full px-5 text-lg font-medium transition-colors ${i === at ? 'text-white' : 'text-ink hover:text-brand'}`}>
            {i === at && <motion.span layoutId="who" transition={{ type: 'spring', stiffness: 420, damping: 36 }} className="absolute inset-0 -z-10 rounded-full bg-brand transition-colors" />}{t}
          </button>
        ))}
      </div>
      <div id="who-panel" role="tabpanel" aria-labelledby={`who-${at}`} className="on-dark mt-5 grid overflow-hidden rounded-3xl bg-brand-deep text-white transition-colors duration-500 lg:min-h-[27rem] lg:grid-cols-[1.15fr_1fr]">
        <div key={href} className="relative isolate flex min-h-72 flex-col justify-end overflow-hidden bg-brand p-7 md:p-10">
          <motion.img src={sectionImg(href)} alt="" initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 0.85, scale: 1 }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }} className="absolute inset-0 -z-10 size-full object-cover mix-blend-luminosity" />
          <span className="absolute inset-0 -z-10 bg-gradient-to-t from-brand-deep via-brand-deep/45 to-transparent" />
          <p className="enter max-w-[18ch] font-display text-[clamp(1.8rem,1.3rem+1.6vw,2.7rem)] leading-tight">{text}</p>
          <p className="enter d1 mt-5"><Link to={href} className="btn-white">Open {sec.label}<ArrowRight size={18} /></Link></p>
        </div>
        <ul key={name} className="flex flex-col justify-center p-7 md:p-10">
          {sec.children.map((c, i) => (
            <li key={c.href + c.label} className="enter border-b border-white/20 last:border-0" style={{ animationDelay: `${i * 35}ms` }}>
              <SmartLink href={c.href} className="group flex min-h-13 items-center justify-between gap-3 text-lg font-medium hover:text-brand-pale">
                <span className="transition-transform duration-200 group-hover:translate-x-1.5">{c.label}</span>{c.kind === 'int' ? <ArrowRight size={19} className="transition-transform group-hover:translate-x-1" /> : <ExternalLink size={17} aria-label="Opens arabianhorses.org" />}
              </SmartLink>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function Upcoming() {
  const { data } = useJson<EventItem[]>('_events'), [day, setDay] = useState('')
  const all = data?.filter((e) => (day ? e.start <= day && e.end >= day : e.end >= todayIso())) ?? []
  const list = day ? all : all.slice(0, 4)
  return (
    <section className="rise pt-24">
      <div className="flex flex-wrap items-end justify-between gap-4"><h2 className={h2}>Upcoming events</h2><Link to="/calendar" className="btn-line">See the full calendar</Link></div>
      <div className="mt-7 grid items-start gap-x-14 gap-y-8 lg:grid-cols-[370px_1fr]">
        <MonthGrid events={data ?? []} day={day} onPick={setDay} />
        <div aria-live="polite">
          {day && <button type="button" className="btn-line mb-5" onClick={() => setDay('')}>{new Date(`${day}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}<X size={18} aria-label="Clear this day" /></button>}
          <ul key={day} className="enter">{list.map((e, i) => <EventRow key={i} e={e} />)}</ul>
        </div>
      </div>
    </section>
  )
}

/** Holds a heavy section back until the reader is close to it. */
function Near({ h, children }: { h: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), [on, set] = useState(false)
  useEffect(() => {
    const o = new IntersectionObserver((e) => { if (e[0].isIntersecting) { set(true); o.disconnect() } }, { rootMargin: '600px' })
    o.observe(ref.current!)
    return () => o.disconnect()
  }, [])
  return <div ref={ref} style={on ? undefined : { minHeight: h }}>{on && children}</div>
}

export default function Home() {
  useTitle('Home')
  const { data: page } = useJson<Page>('home')
  const sliders = page?.blocks.filter((b) => b.t === 'slider') ?? []
  return (
    <>
      <Hero />
      <Paths />
      <div className="wrap">
        <section className="rise pt-24">
          <h2 className={h2}>What’s happening now</h2>
          {sliders[0] && <Slider items={sliders[0].items} />}
        </section>
        <Upcoming />
        <section className="pt-24">
          <h2 className={`${h2} mb-7`}>Hot topics</h2>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {topics.map(([Icon, l, h]) => (
              <li key={h} className="rise">
                <SpotlightCard theme="light" spotlightColor="#642f6c" intensity={0.75} borderGlow={1} proximity={120} className="group h-full !rounded-2xl !p-0 ![box-shadow:none]">
                  <Link to={h} className="flex h-full min-h-32 flex-col justify-between gap-5 rounded-2xl p-5 font-semibold text-plum-deep">
                    <Icon className="text-plum transition-transform duration-300 group-hover:-translate-y-1" size={30} strokeWidth={1.5} aria-hidden />
                    <span className="flex items-center justify-between gap-2">{l}<ArrowRight size={18} className="shrink-0 -translate-x-2 opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" aria-hidden /></span>
                  </Link>
                </SpotlightCard>
              </li>
            ))}
          </ul>
        </section>
        <section className="pt-24">
          <h2 className={h2}>Find your region</h2>
          <p className="mb-7 mt-2 max-w-[60ch] text-soft">Point at the map, or choose a number, to see who runs a region and which clubs are in it.</p>
          <Near h="560px"><Regions /></Near>
        </section>
        <section className="rise pt-24">
          <h2 className={h2}>Sponsors and partners</h2>
          {sliders[1] && <LogoWall items={sliders[1].items} />}
        </section>
      </div>
    </>
  )
}
