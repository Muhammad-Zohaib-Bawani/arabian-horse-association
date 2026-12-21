import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowRight, ArrowUp, Bell, ChevronDown, ExternalLink, Menu, Search, X } from 'lucide-react'
import { emblem, wordmark } from '../data/logo'
import { authRoute, nav, resources } from '../lib'
import { openPalette, sectionImg } from '../ui'
import { signedIn, storedMembership, storedMode } from '../pages/accountMode'
import { markAllRead, markRead, useNotices } from '../pages/notifications'

export const Emblem = ({ className = '' }: { className?: string }) => (
  <svg viewBox={emblem.vb} className={className} aria-hidden="true"><path fill="currentColor" fillRule="evenodd" d={emblem.d} /></svg>
)
export const Logo = ({ className = '' }: { className?: string }) => (
  <span className={`flex items-center gap-3 ${className}`}>
    <Emblem className="h-full w-auto" />
    <svg viewBox={wordmark.vb} className="h-[62%] w-auto" aria-hidden="true"><path fill="currentColor" fillRule="evenodd" d={wordmark.d} /></svg>
  </span>
)

export function SmartLink({ href, children, className, onClick }: { href: string; children: React.ReactNode; className?: string; onClick?: () => void }) {
  href = authRoute(href) ?? href
  return /^\/(?!files\/)/.test(href)
    ? <Link to={href} className={className} onClick={onClick}>{children}</Link>
    : <a href={href} className={className} onClick={onClick} target={/^(mailto|tel|#)/.test(href) ? undefined : '_blank'} rel="noopener">{children}</a>
}

export function Header() {
  const [open, setOpen] = useState(false)
  const [menu, setMenu] = useState<string | null>(null)
  const { pathname } = useLocation()
  // read on every route change, so the header follows sign-in and a membership bought in this preview
  const [, bump] = useState(0)
  useEffect(() => { const f = () => bump((n) => n + 1); addEventListener('aha-mode-changed', f); return () => removeEventListener('aha-mode-changed', f) }, [])
  const mode = storedMode(), me = signedIn(), member = mode ? mode === 'member' : !!storedMembership(), initials = me ? me.name.split(' ').map((w) => w[0]).slice(0, 2).join('') : ''
  const ref = useRef<HTMLElement>(null), timer = useRef(0)
  const still = useReducedMotion()
  const later = (v: string | null, ms: number) => { clearTimeout(timer.current); timer.current = window.setTimeout(() => setMenu(v), ms) }
  const close = () => { clearTimeout(timer.current); setMenu(null) }
  useEffect(() => { setOpen(false); clearTimeout(timer.current); setMenu(null) }, [pathname])
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      ref.current?.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus()
      setOpen(false); setMenu(null)
    }
    const out = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setMenu(null) }
    addEventListener('keydown', key); addEventListener('pointerdown', out)
    return () => { removeEventListener('keydown', key); removeEventListener('pointerdown', out) }
  }, [])
  const cur = nav.find((n) => n.href === menu), pic = cur && sectionImg(cur.href)
  const mouse = (f: () => void) => (e: React.PointerEvent) => { if (e.pointerType === 'mouse') f() }

  return (
    <header ref={ref} className="on-dark sticky top-0 z-50 bg-brand-deep text-white" onPointerLeave={mouse(() => later(null, 180))} onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setMenu(null) }}>
      <div className="wrap flex h-[4.75rem] max-w-[1400px] items-center gap-3">
        <Link to="/" aria-label="Arabian Horse Association home" className="mr-auto shrink-0"><Logo className="h-12" /></Link>
        <nav aria-label="Main" className="hidden min-[1300px]:block">
          <ul className="flex">
            {nav.map((n) => {
              const on = pathname === n.href || pathname.startsWith(n.href + '/')
              return (
                <li key={n.href} className="relative">
                  <button type="button" aria-expanded={menu === n.href} aria-controls="mega" onPointerEnter={(e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) later(n.href, menu ? 70 : 110) }} onClick={() => { clearTimeout(timer.current); setMenu(n.href) }}
                    className="flex h-[4.75rem] items-center whitespace-nowrap px-2.5 text-[0.97rem] font-medium transition-colors hover:text-brand-pale aria-expanded:text-brand-pale">{n.label}</button>
                  {(menu ? menu === n.href : on) && <motion.span layoutId="nav-line" transition={{ type: 'spring', stiffness: 480, damping: 40 }} className="absolute inset-x-2.5 bottom-0 h-[3px] bg-brand-pale" />}
                </li>
              )
            })}
          </ul>
        </nav>
        <button type="button" aria-label="Search the site" title="Search (Ctrl K)" onClick={openPalette} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10"><Search size={20} /></button>
        {me && <Notices me={me} />}
        {me
          ? <Link to="/account" title="My account" className="hidden items-center gap-2.5 whitespace-nowrap rounded-full py-1 pl-1 pr-3 font-medium hover:bg-white/10 md:flex">
              <span className="grid size-9 place-items-center rounded-full bg-white/15 font-display text-sm" aria-hidden>{initials}</span>
              <span className="leading-tight"><span className="block text-[0.95rem]">{me.name.split(' ')[0]}</span><span className="block text-xs text-white/70">My account</span></span>
            </Link>
          : <Link to="/login" className="hidden whitespace-nowrap font-medium hover:text-brand-pale md:block">Log in</Link>}
        {!member && <Link to="/membership/join" className="btn-white !hidden whitespace-nowrap !px-5 sm:!inline-flex">Join AHA</Link>}
        <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10 min-[1300px]:hidden" aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
      </div>
      <div className="read-bar" aria-hidden="true" />

      <AnimatePresence>
        {cur && (
          <motion.div id="mega" initial={still ? false : { opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }} transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onPointerEnter={mouse(() => clearTimeout(timer.current))} className="off-dark absolute inset-x-0 top-full -z-10 hidden bg-white text-ink shadow-2xl shadow-brand-deep/25 min-[1300px]:block" data-theme={cur.href === '/youth' ? 'youth' : undefined}>
            <div key={cur.href} className="wrap enter grid max-w-[1400px] grid-cols-[360px_1fr] gap-12 py-8">
              <Link to={cur.href} onClick={close} className="group relative isolate flex min-h-60 flex-col justify-end overflow-hidden rounded-2xl bg-brand p-6 text-white">
                {pic && <img src={pic} alt="" className="absolute inset-0 -z-10 size-full object-cover opacity-60 mix-blend-luminosity transition-transform duration-700 group-hover:scale-105" />}
                <span className="absolute inset-0 -z-10 bg-gradient-to-t from-brand-deep to-transparent" />
                <span className="font-display text-3xl">{cur.label}</span>
                <span className="mt-1 flex items-center gap-2 font-semibold">Section overview<ArrowRight size={18} className="transition-transform group-hover:translate-x-1" /></span>
              </Link>
              <ul className="grid auto-rows-min grid-cols-2 content-center gap-x-10 xl:grid-cols-3">
                {cur.children.map((c) => (
                  <li key={c.href + c.label} className="border-b border-rule">
                    <SmartLink href={c.href} onClick={close} className="group flex min-h-16 items-center justify-between gap-3 font-display text-[1.3rem] text-brand-deep hover:text-brand">
                      <span className="transition-transform duration-200 group-hover:translate-x-1.5">{c.label}</span>
                      {c.kind === 'int' ? <ArrowRight size={18} className="-translate-x-2 opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" /> : <ExternalLink size={16} className="text-soft" aria-label="Opens arabianhorses.org" />}
                    </SmartLink>
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.div initial={still ? false : { opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40, transition: { duration: 0.15 } }} transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="off-dark fixed inset-x-0 bottom-0 top-[4.75rem] overflow-y-auto overscroll-contain bg-white text-ink min-[1300px]:hidden">
            <nav aria-label="Mobile" className="wrap py-5">
              <button type="button" className="field mb-3 flex items-center gap-3 text-left text-soft" onClick={() => { setOpen(false); openPalette() }}><Search size={18} />Search pages and documents</button>
              {nav.map((n) => (
                <details key={n.href} name="m-nav" className="group border-b border-rule" open={pathname.startsWith(n.href)}>
                  <summary className="flex min-h-14 list-none items-center justify-between font-display text-xl text-brand-deep">{n.label}<ChevronDown className="transition-transform group-open:rotate-180" size={20} /></summary>
                  <ul className="pb-4">
                    {[{ label: 'Overview', href: n.href }, ...n.children].map((c) => <li key={c.href + c.label}><SmartLink href={c.href} className="block rounded-lg py-2.5 pl-3 active:bg-brand-tint" onClick={() => setOpen(false)}>{c.label}</SmartLink></li>)}
                  </ul>
                </details>
              ))}
              <ul className="grid grid-cols-2 gap-x-4 py-5">{resources.map((r) => <li key={r.href}><Link to={r.href} onClick={() => setOpen(false)} className="block py-2.5">{r.label}</Link></li>)}</ul>
              <div className="flex gap-3 pb-10">{!member && <Link to="/membership/join" onClick={() => setOpen(false)} className="btn-solid flex-1">Join AHA</Link>}<Link to={me ? '/account' : '/login'} onClick={() => setOpen(false)} className="btn-line flex-1">{me ? 'My account' : 'Log in'}</Link></div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}

/** Appears after the first screen and shows the way back up. */
export function BackToTop() {
  return <button type="button" onClick={() => scrollTo({ top: 0 })} aria-label="Back to top" className="to-top btn-solid fixed bottom-5 right-5 z-40 !size-12 !p-0 shadow-lg shadow-brand-deep/30"><ArrowUp size={20} /></button>
}

const social = [
  ['Facebook', 'https://www.facebook.com/arabianhorseassociation'], ['Instagram', 'https://instagram.com/arabianhorseassoc/'],
  ['YouTube', 'https://www.youtube.com/user/aha10805'], ['TikTok', 'https://www.tiktok.com/@arabianhorseassoc'], ['LinkedIn', 'https://www.linkedin.com/company/arabian-horse-association'],
]
const legal = [
  ['Privacy policy', '/additional/contact-us/privacy-policy'], ['Terms of use', '/additional/contact-us/terms-of-use'], ['Copyright', '/additional/contact-us/copyright'],
  ['Security statement', '/additional/contact-us/security-statement'], ['Link agreement', '/additional/contact-us/link-agreement'], ['Service marks', '/files/additional/service-marks.pdf'],
]
export function Footer() {
  const col = 'space-y-2.5 [&_a:hover]:underline [&_a]:underline-offset-4'
  return (
    <footer className="on-dark mt-24 bg-brand-deep text-white">
      <div className="wrap grid gap-12 py-16 md:grid-cols-[1.3fr_1fr_1fr_1fr]">
        <div>
          <Logo className="h-16" />
          <address className="mt-6 not-italic leading-relaxed text-white/85">
            6030 Greenwood Plaza Blvd, Suite 100<br />Greenwood Village, CO 80111<br />
            <a className="hover:underline" href="tel:+13036964500">303.696.4500</a><br />
            <a className="hover:underline" href="mailto:info@arabianhorses.org">info@arabianhorses.org</a><br />Monday to Friday, 8 am to 5 pm MST
          </address>
        </div>
        <nav aria-label="Sections"><h2 className="mb-4 text-xl text-brand-pale">Explore</h2><ul className={col}>{nav.map((n) => <li key={n.href}><Link to={n.href}>{n.label}</Link></li>)}</ul></nav>
        <nav aria-label="Resources"><h2 className="mb-4 text-xl text-brand-pale">Resources</h2><ul className={col}>{resources.map((r) => <li key={r.href}><Link to={r.href}>{r.label}</Link></li>)}</ul></nav>
        <nav aria-label="Social media"><h2 className="mb-4 text-xl text-brand-pale">Follow</h2><ul className={col}>{social.map(([l, h]) => <li key={h}><a href={h} target="_blank" rel="noopener">{l}</a></li>)}</ul></nav>
      </div>
      <div className="border-t border-white/15">
        <div className="wrap flex flex-wrap gap-x-6 gap-y-2 py-6 text-sm text-white/80">
          <span className="mr-auto">© {new Date().getFullYear()} Arabian Horse Association™. All rights reserved.</span>
          {legal.map(([l, h]) => <SmartLink key={h} href={h} className="hover:underline">{l}</SmartLink>)}
        </div>
      </div>
    </footer>
  )
}

/** The bell: notifications for the signed-in account, such as a sale waiting for your documents. */
function Notices({ me }: { me: { number: string; email: string } }) {
  const list = useNotices(me), unread = list.filter((n) => !n.read).length, nav = useNavigate()
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), { pathname } = useLocation()
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const off = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', off); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', off); document.removeEventListener('keydown', esc) }
  }, [open])
  const ago = (iso: string) => { const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000); return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }
  return (
    <div ref={box} className="relative">
      <button type="button" aria-label={`Notifications${unread ? `, ${unread} new` : ''}`} aria-expanded={open} onClick={() => setOpen(!open)} className="relative grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10">
        <Bell size={20} />
        {unread > 0 && <span className="absolute right-1.5 top-1.5 grid min-w-5 place-items-center rounded-full bg-[#e0475f] px-1 text-[0.7rem] font-bold leading-5 text-white" aria-hidden>{unread}</span>}
      </button>
      {open && (
        <div className="off-dark absolute right-0 top-full z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-2xl bg-white text-ink shadow-2xl shadow-brand-deep/25">
          <div className="flex items-center justify-between border-b border-rule px-4 py-3">
            <p className="font-semibold">Notifications</p>
            {unread > 0 && <button type="button" onClick={() => markAllRead([me.number, me.email.toLowerCase()])} className="text-sm font-semibold text-brand hover:underline">Mark all as read</button>}
          </div>
          {list.length
            ? <ul className="max-h-[60vh] divide-y divide-rule overflow-auto">{list.map((n) => (
              <li key={n.id}><button type="button" onClick={() => { markRead(n.id); setOpen(false); nav(n.link) }} className={`flex w-full gap-3 px-4 py-3 text-left hover:bg-mist ${n.read ? '' : 'bg-brand-tint/60'}`}>
                <span className={`mt-2 size-2 shrink-0 rounded-full ${n.read ? 'bg-transparent' : 'bg-brand'}`} aria-hidden />
                <span className="min-w-0"><b className="block text-[0.95rem] leading-snug">{n.title}</b><span className="block text-sm text-soft">{n.body}</span><span className="mt-0.5 block text-xs text-soft">{ago(n.at)}</span></span>
              </button></li>))}</ul>
            : <p className="px-4 py-6 text-center text-soft">Nothing new. We let you know here when a sale or a signature needs you.</p>}
        </div>
      )}
    </div>
  )
}
