// Sign in, create an account and password help.
// This front end has no connection to AHA's account system: nothing typed here is sent anywhere.
// Preview accounts made here live in this browser only (see accountMode.ts) and sign in with a fixed temporary password.
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowLeft, ArrowRight, BookOpen, Loader2, RotateCw, UserPlus, X, Building2, CalendarDays, Check, CheckCircle2, Copy, Mail, MailCheck, ShieldCheck, Eye, EyeOff, FileText, HandHeart, Info, KeyRound, MapPin, Pencil, User } from 'lucide-react'
import { OLD, useTitle } from '../lib'
import { Emblem } from '../components/Shell'
import lists from '../data/auth.json'
import { checkSetup, createAccount, findAccount, finishSetup, sendEmail, setPassword, setupLink, signIn, SETUP_LINK_HOURS, type Account } from './accountMode'

const AUTH = { signIn: `${OLD}/login`, create: `${OLD}/login/CreateAccount` }
const byName = (a: string[]) => [...a].sort((x, y) => x.localeCompare(y))
const COUNTRIES = [...lists.country.slice(0, 2), ...byName(lists.country.slice(2))], STATES = byName(lists.state), PROVINCES = byName(lists.province)

const quick: [typeof CalendarDays, string, string][] = [
  [CalendarDays, 'Calendar of events', '/calendar'], [HandHeart, 'Become a member', '/membership'], [MapPin, 'Get local', '/additional/involved/get-local'],
  [BookOpen, 'Handbook', '/membership/handbook'], [FileText, 'Forms', '/additional/forms'],
]

/** Two-panel frame shared by the three pages. */
function Frame({ title, intro, children }: { title: string; intro: React.ReactNode; children: React.ReactNode }) {
  useTitle(title)
  return (
    <div className="wrap grid gap-10 py-10 md:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16">
      <aside className="on-dark relative isolate flex flex-col overflow-hidden rounded-3xl bg-brand p-8 text-white md:p-10 max-lg:order-2">
        <img src="/img/membership.webp" alt="" className="absolute inset-0 -z-10 size-full object-cover opacity-45 mix-blend-luminosity" />
        <span className="absolute inset-0 -z-10 bg-gradient-to-t from-brand-deep via-brand-deep/80 to-brand-deep/30" />
        <Emblem className="size-14 text-white/90" />
        <p className="mt-auto pt-24 font-display text-[clamp(1.8rem,1.3rem+1.5vw,2.6rem)] leading-tight">Welcome to the Arabian Horse Association portal</p>
        <ul className="mt-7 grid gap-1 sm:grid-cols-2">
          {quick.map(([Icon, l, h]) => <li key={h}><Link to={h} className="group flex min-h-11 items-center gap-3 rounded-lg px-2 font-medium hover:bg-white/10"><Icon size={19} aria-hidden className="text-brand-pale" />{l}<ArrowRight size={16} className="ml-auto opacity-0 transition group-hover:opacity-100" aria-hidden /></Link></li>)}
        </ul>
      </aside>
      <section className="enter self-center">
        <h1 className="text-[clamp(2.2rem,1.6rem+2vw,3.2rem)] leading-tight text-brand-deep">{title}</h1>
        <div className="mt-3 max-w-[52ch] text-soft">{intro}</div>
        {children}
      </section>
    </div>
  )
}

/** Says plainly what the button does, since this site cannot sign anyone in itself. */
const Handoff = ({ children }: { children: React.ReactNode }) => (
  <p className="mt-5 flex gap-3 rounded-xl bg-brand-tint p-4 text-[0.95rem]"><Info size={20} className="mt-0.5 shrink-0 text-brand" aria-hidden /><span>{children}</span></p>
)

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block font-semibold">
      {label}
      {children}
      {error ? <span role="alert" className="mt-1 block text-sm font-normal text-[#b3142b]">{error}</span> : hint && <span className="mt-1 block text-sm font-normal text-soft">{hint}</span>}
    </label>
  )
}
const input = (bad?: string) => `field mt-1 font-normal transition-colors focus:border-brand ${bad ? '!border-[#b3142b]' : ''}`

export function SignInPage() {
  const [params] = useSearchParams()
  const [show, setShow] = useState(false), [caps, setCaps] = useState(false), [num, setNum] = useState(params.get('account') ?? ''), [pw, setPw] = useState(''), [tried, setTried] = useState(false), [wrong, setWrong] = useState(false)
  const bad = tried && !/^\d+$/.test(num.trim()) ? 'Enter your AHA account number, digits only.' : ''
  const pwBad = tried && !pw ? 'Enter your password.' : ''
  return (
    <Frame title="Sign in" intro="Please enter your AHA account (member) number and password.">
      <form
        className="mt-8 max-w-md space-y-5" noValidate autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault(); setTried(true); setWrong(false)
          if (!/^\d+$/.test(num.trim()) || !pw) return
          // a full page load, so every page picks up the account that just signed in
          if (signIn(num, pw)) window.location.assign('/account'); else { setWrong(true); setTried(false); setPw('') }
        }}
      >
        {wrong && <p role="alert" className="flex gap-3 rounded-xl border border-[#b3142b]/30 bg-[#fdecee] p-4 text-[#8a1020]"><Info size={20} className="mt-0.5 shrink-0" aria-hidden />That account number and password don't match. Check both and try again.</p>}
        {params.get('reset') && !wrong && <p role="status" className="flex gap-3 rounded-xl bg-[#e8f5ec] p-4 text-[#1d5b33]"><CheckCircle2 size={20} className="mt-0.5 shrink-0" aria-hidden />Your password was changed. Sign in with your new password.</p>}
        {params.get('set') && !wrong && <p role="status" className="flex gap-3 rounded-xl bg-[#e8f5ec] p-4 text-[#1d5b33]"><CheckCircle2 size={20} className="mt-0.5 shrink-0" aria-hidden />Your password is set. Sign in to reach your Account Homepage.</p>}
        <Field label="Account number" error={bad} hint="Printed on your membership card and statements.">
          <input name="account" inputMode="numeric" autoComplete="off" value={num} onChange={(e) => setNum(e.target.value)} aria-invalid={!!bad} className={input(bad)} />
        </Field>
        <Field label="Password" error={pwBad || (caps ? 'Caps Lock is on.' : undefined)}>
          <span className="relative mt-1 block">
            <input name="pw" type={show ? 'text' : 'password'} autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} aria-invalid={!!pwBad} className={`${input(pwBad)} !mt-0 pr-12`} onKeyUp={(e) => setCaps(e.getModifierState('CapsLock'))} />
            <button type="button" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} onClick={() => setShow(!show)} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-soft hover:text-brand">{show ? <EyeOff size={20} /> : <Eye size={20} />}</button>
          </span>
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/login/password-help" className="font-semibold text-brand underline-offset-4 hover:underline">Forgot your password?</Link>
        </div>
        <button className="btn-solid w-full">Sign in<ArrowRight size={18} /></button>
      </form>
      <div className="mt-8 grid max-w-md gap-3">
        <section className="flex flex-wrap items-center gap-4 rounded-2xl bg-gradient-to-br from-brand to-brand-deep p-5 text-white">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/15"><UserPlus size={21} aria-hidden /></span>
          <div className="min-w-0 flex-1"><h2 className="font-sans text-base font-semibold">New to AHA?</h2><p className="text-[0.95rem] text-white/80">An account is free. Join as a member any time.</p></div>
          <div className="flex w-full flex-wrap gap-2">
            <Link to="/login/create-account" className="btn-white !min-h-10 !px-4 text-sm">Create an account<ArrowRight size={16} aria-hidden /></Link>
            <Link to="/membership/join" className="inline-flex min-h-10 items-center rounded-full px-3 text-sm font-semibold text-white underline-offset-4 hover:underline">See membership options</Link>
          </div>
        </section>
      </div>
    </Frame>
  )
}

const RULES: [string, (p: string) => boolean][] = [
  ['At least 8 characters', (p) => p.length >= 8], ['An uppercase letter', (p) => /[A-Z]/.test(p)], ['A lowercase letter', (p) => /[a-z]/.test(p)],
  ['A number', (p) => /\d/.test(p)], ['A symbol, like # or !', (p) => /[^A-Za-z0-9]/.test(p)],
]
const mask = (e: string) => { const [u, d] = e.split('@'); return `${u.slice(0, 1)}${'•'.repeat(Math.min(4, Math.max(2, u.length - 1)))}@${d}` }
const newCode = () => String(Math.floor(100000 + Math.random() * 900000))
const RESET_STEPS = ['Find account', 'Verify email', 'New password']

/** New password and confirmation, with a live checklist of the rules. */
function NewPassword({ label, onSave }: { label: string; onSave: (pw: string) => void }) {
  const [pw, setPw] = useState({ a: '', b: '' }), [show, setShow] = useState(false), [tried, setTried] = useState(false)
  const okRules = RULES.every(([, f]) => f(pw.a)), pwErr = tried && !okRules ? 'Your password needs everything on the list below.' : '', matchErr = tried && okRules && pw.a !== pw.b ? "The two passwords don't match." : ''
  return (
    <form className="mt-8 max-w-md space-y-5" noValidate autoComplete="off" onSubmit={(e) => { e.preventDefault(); setTried(true); if (okRules && pw.a === pw.b) onSave(pw.a) }}>
      <Field label="New password" error={pwErr}>
        <span className="relative mt-1 block">
          <input name="new-password" type={show ? 'text' : 'password'} autoComplete="new-password" value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} aria-invalid={!!pwErr} aria-describedby="pw-rules" className={`${input(pwErr)} !mt-0 pr-12`} />
          <button type="button" aria-label={show ? 'Hide passwords' : 'Show passwords'} aria-pressed={show} onClick={() => setShow(!show)} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-soft hover:text-brand">{show ? <EyeOff size={20} /> : <Eye size={20} />}</button>
        </span>
      </Field>
      <ul id="pw-rules" className="grid gap-1.5 rounded-2xl bg-mist p-4 text-[0.95rem] sm:grid-cols-2">
        {RULES.map(([l, f]) => { const ok = f(pw.a); return (
          <li key={l} className={`flex items-center gap-2 ${ok ? 'text-[#1d5b33]' : 'text-soft'}`}>
            <span className={`grid size-5 shrink-0 place-items-center rounded-full ${ok ? 'bg-[#1d5b33] text-white' : 'border border-rule bg-white'}`}>{ok && <Check size={13} aria-hidden />}</span>{l}<span className="sr-only">{ok ? ', done' : ', not yet'}</span>
          </li>) })}
      </ul>
      <Field label="Type it again" error={matchErr}>
        <input name="confirm-password" type={show ? 'text' : 'password'} autoComplete="new-password" value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} aria-invalid={!!matchErr} className={input(matchErr)} />
      </Field>
      <button className="btn-solid w-full"><KeyRound size={18} />{label}</button>
    </form>
  )
}

/** Opened from the welcome email: a new account sets its first password. */
export function SetPasswordPage() {
  const [params] = useSearchParams(), num = params.get('account') ?? '', [done, setDone] = useState(false)
  const [{ state, acc }] = useState(() => checkSetup(num, params.get('key') ?? ''))
  if (done && acc) return (
    <Frame title="Your password is set" intro={<>All set, {acc.name.split(' ')[0]}. Sign in to reach your Account Homepage.</>}>
      <div className="mt-8 flex max-w-md gap-3 rounded-2xl bg-[#e8f5ec] p-5 text-[#1d5b33]"><ShieldCheck size={22} className="mt-0.5 shrink-0" aria-hidden /><span>Account <b>{acc.number}</b> is ready. From your Account Homepage you can buy a Membership, a DataSource subscription or a Single Event Membership.</span></div>
      <div className="mt-6 max-w-md"><Link to={`/login?account=${acc.number}&set=1`} className="btn-solid w-full">Sign in<ArrowRight size={18} /></Link></div>
    </Frame>
  )
  if (state !== 'ok' || !acc) {
    const why = { used: 'This link was already used to set a password.', expired: `This link has expired. Links work for ${SETUP_LINK_HOURS} hours.`, invalid: "This link isn't valid. Check that you opened the whole link from the email." }[state as 'used' | 'expired' | 'invalid']
    return (
      <Frame title="Set your password" intro={why}>
        <div className="mt-8 grid max-w-md gap-3">
          {state === 'used'
            ? <Link to={`/login?account=${num}`} className="btn-solid w-full">Sign in<ArrowRight size={18} /></Link>
            : <Link to="/login/password-help" className="btn-solid w-full"><Mail size={18} />Email me a new link</Link>}
          <Link to="/login" className="btn-line w-full"><ArrowLeft size={18} />Back to sign in</Link>
        </div>
      </Frame>
    )
  }
  return (
    <Frame title="Set your password" intro={<>Choose a password for account <b className="text-ink">{acc.number}</b>, {acc.name}. You'll use it with your account number to sign in.</>}>
      <NewPassword label="Set password" onSave={(p) => { finishSetup(acc.number, p); setDone(true); scrollTo({ top: 0 }) }} />
    </Frame>
  )
}

/** Password reset: find the account, confirm a code sent to its email, choose a new password. */
export function PasswordHelpPage() {
  const still = useReducedMotion()
  const [step, setStep] = useState(0), [tried, setTried] = useState(false)
  const [v, setV] = useState({ email: '', num: '' }), [notFound, setNotFound] = useState(false), [acc, setAcc] = useState<Account | null>(null)
  const [code, setCode] = useState(''), [typed, setTyped] = useState(''), [codeErr, setCodeErr] = useState(''), [sentAt, setSentAt] = useState(0), [now, setNow] = useState(0), [mailOpen, setMailOpen] = useState(true)
  const wait = Math.max(0, 30 - Math.floor((now - sentAt) / 1000))
  useEffect(() => { if (step !== 1) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [step])
  const top = () => scrollTo({ top: 0 })
  const [mailErr, setMailErr] = useState<string | null>(null), [sending, setSending] = useState(false)
  const send = async (a = acc) => {
    if (!a) return
    const c = newCode(); setCode(c); setTyped(''); setCodeErr(''); const t = Date.now(); setSentAt(t); setNow(t)
    setSending(true); const e = await sendEmail(a, { kind: 'reset-code', code: c }); setSending(false)
    setMailErr(e); setMailOpen(!!e)
  }

  const err = { email: tried && !/^\S+@\S+\.\S+$/.test(v.email) ? 'Enter the email address on your account.' : '', num: tried && !/^\d+$/.test(v.num.trim()) ? 'Enter your account number, digits only.' : '' }
  const find = (e: React.FormEvent) => {
    e.preventDefault(); setTried(true); setNotFound(false)
    if (!/^\S+@\S+\.\S+$/.test(v.email) || !/^\d+$/.test(v.num.trim())) return
    const a = findAccount(v.num, v.email)
    if (!a) { setNotFound(true); return }
    setAcc(a); send(a); setStep(1); top()
  }
  const verify = (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^\d{6}$/.test(typed)) { setCodeErr('Enter the 6-digit code from the email.'); return }
    if (typed !== code) { setCodeErr("That code doesn't match. Check the email, or send a new code."); return }
    setCodeErr(''); setTried(false); setStep(2); top()
  }

  if (step === 3 && acc) return (
    <Frame title="Password changed" intro={<>All set, {acc.name.split(' ')[0]}. Use your new password the next time you sign in.</>}>
      <motion.div initial={still ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mt-8 max-w-md overflow-hidden rounded-3xl border border-rule">
        <div className="on-dark flex items-center gap-4 bg-brand px-6 py-6 text-white">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white/15"><ShieldCheck size={26} aria-hidden /></span>
          <div><p className="text-sm uppercase tracking-[0.14em] text-white/75">Account {acc.number}</p><p className="font-display text-2xl">Your password is updated</p></div>
        </div>
        <ul className="divide-y divide-rule">
          <li className="flex gap-4 p-5"><Mail size={22} className="mt-0.5 shrink-0 text-brand" aria-hidden /><span>We sent a confirmation to <b className="[overflow-wrap:anywhere]">{mask(acc.email)}</b>.</span></li>
          <li className="flex gap-4 p-5"><Info size={22} className="mt-0.5 shrink-0 text-brand" aria-hidden /><span>Didn't change it? Call AHA at <a href="tel:+13036964500" className="font-semibold text-brand underline underline-offset-4">303.696.4500</a>, option 2.</span></li>
        </ul>
      </motion.div>
      <div className="mt-6 max-w-md"><Link to={`/login?account=${acc.number}&reset=1`} className="btn-solid w-full">Sign in<ArrowRight size={18} /></Link></div>
    </Frame>
  )

  return (
    <Frame title="Reset your password" intro="Three short steps: we find your account, check it's you with a code sent to your email, and you choose a new password.">
      <ol className="mt-8 flex max-w-md gap-2" aria-label="Steps">
        {RESET_STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? 'step' : undefined} className="flex-1">
            <span className={`block h-1.5 rounded-full transition-colors duration-500 ${i <= step ? 'bg-brand' : 'bg-rule'}`} />
            <span className={`mt-2 flex items-center gap-1.5 text-sm font-semibold ${i === step ? 'text-brand' : 'text-soft'}`}>{i < step ? <Check size={15} aria-hidden /> : <span aria-hidden>{i + 1}.</span>}{s}</span>
          </li>
        ))}
      </ol>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step} initial={still ? false : { opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24, transition: { duration: 0.12 } }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}>
          {step === 0 && (
            <form className="mt-8 max-w-md space-y-5" noValidate autoComplete="off" onSubmit={find}>
              {notFound && <p role="alert" className="flex gap-3 rounded-xl border border-[#b3142b]/30 bg-[#fdecee] p-4 text-[#8a1020]"><Info size={20} className="mt-0.5 shrink-0" aria-hidden />We couldn't find an account with that number and email address. Check both, or contact Registry Services.</p>}
              <Field label="Account number" error={err.num} hint="Printed on your membership card and statements."><input name="account" inputMode="numeric" autoComplete="off" value={v.num} onChange={(e) => setV({ ...v, num: e.target.value })} aria-invalid={!!err.num} className={input(err.num)} /></Field>
              <Field label="Email address" error={err.email} hint="The email address on your AHA account."><input name="email" type="email" autoComplete="off" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} aria-invalid={!!err.email} className={input(err.email)} /></Field>
              <button className="btn-solid w-full"><Mail size={18} />Email me a code</button>
            </form>
          )}
          {step === 1 && acc && (
            <form className="mt-8 max-w-md space-y-5" noValidate autoComplete="off" onSubmit={verify}>
              {sending
                ? <p role="status" className="flex gap-3 rounded-xl bg-brand-tint p-4"><Loader2 size={20} className="mt-0.5 shrink-0 animate-spin text-brand" aria-hidden />Sending a code to <b>{mask(acc.email)}</b>…</p>
                : mailErr
                  ? <p role="alert" className="flex gap-3 rounded-xl border border-[#b3142b]/30 bg-[#fdecee] p-4 text-[#8a1020]"><Info size={20} className="mt-0.5 shrink-0" aria-hidden /><span>We couldn't send the email: {mailErr} For this preview, the code is shown below.</span></p>
                  : <p role="status" className="flex gap-3 rounded-xl bg-[#e8f5ec] p-4 text-[#1d5b33]"><MailCheck size={20} className="mt-0.5 shrink-0" aria-hidden /><span>We emailed a 6-digit code to <b>{mask(acc.email)}</b>. It works for 10 minutes.</span></p>}
              {mailOpen && (
                <div className="relative overflow-hidden rounded-2xl border border-rule shadow-sm">
                  <div className="flex items-center gap-2 border-b border-rule bg-mist px-4 py-2 text-xs text-soft"><Mail size={14} aria-hidden /><span className="flex-1">Preview of the email, nothing is really sent</span>
                    <button type="button" onClick={() => setMailOpen(false)} aria-label="Close email preview" className="grid size-7 place-items-center rounded-full hover:bg-white"><X size={14} /></button></div>
                  <div className="p-4 text-[0.95rem]">
                    <p className="text-soft">From: AHA Registry Services · To: {acc.email}</p>
                    <p className="mt-1 font-semibold">Your AHA password reset code</p>
                    <p className="mt-3">Hi {acc.name.split(' ')[0]}, use this code to reset the password for account {acc.number}:</p>
                    <p className="mt-3 font-display text-3xl tracking-[0.3em] text-brand-deep tabular-nums">{code}</p>
                    <p className="mt-3 text-sm text-soft">If you didn't ask for this, ignore this email. Your password stays the same.</p>
                  </div>
                </div>
              )}
              <Field label="Verification code" error={codeErr}>
                <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={typed} onChange={(e) => { setTyped(e.target.value.replace(/\D/g, '').slice(0, 6)); setCodeErr('') }} aria-invalid={!!codeErr} placeholder="••••••" className={`${input(codeErr)} text-center font-display text-2xl tracking-[0.5em] tabular-nums`} />
              </Field>
              <button className="btn-solid w-full">Verify code<ArrowRight size={18} /></button>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[0.95rem]">
                <button type="button" onClick={() => { setStep(0); setCodeErr('') }} className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand hover:underline"><ArrowLeft size={17} />Use different details</button>
                <button type="button" disabled={wait > 0} onClick={() => send()} className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand hover:underline disabled:cursor-not-allowed disabled:text-soft disabled:no-underline"><RotateCw size={16} aria-hidden />{wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}</button>
              </div>
            </form>
          )}
          {step === 2 && <NewPassword label="Save new password" onSave={(p) => { if (!acc) return; setPassword(acc.number, p); setStep(3); top() }} />}
        </motion.div>
      </AnimatePresence>
      <div className="mt-8 max-w-md border-t border-rule pt-5 text-[0.95rem] text-soft">
        <p>Need a hand? Registry Services: <a href="mailto:info.registry@arabianhorses.org?subject=Password help" className="font-semibold text-brand underline underline-offset-4">email</a> or <a href="tel:+13036964500" className="font-semibold text-brand underline underline-offset-4">303.696.4500</a>, option 2.</p>
        <p className="mt-3"><Link to="/login" className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand hover:underline"><ArrowLeft size={18} />Back to sign in</Link></p>
      </div>
    </Frame>
  )
}

type Draft = Record<'type' | 'country' | 'firstName' | 'lastName' | 'company' | 'address1' | 'address2' | 'city' | 'state' | 'postal' | 'email' | 'phoneType' | 'phone', string>
const blank: Draft = { type: 'Individual', country: 'United States', firstName: '', lastName: '', company: '', address1: '', address2: '', city: '', state: '', postal: '', email: '', phoneType: '', phone: '' }
const STEPS = ['Account type', 'Your details', 'Review']

function check(d: Draft) {
  const e: Partial<Record<keyof Draft, string>> = {}, need = (k: keyof Draft, m: string) => { if (!d[k].trim()) e[k] = m }
  if (d.type === 'Corporation') need('company', 'Enter the company name.')
  else { need('firstName', 'Enter your first name.'); need('lastName', 'Enter your last name.') }
  need('address1', 'Enter your street address.'); need('city', 'Enter your city.'); need('postal', 'Enter your postal code.')
  if (d.country === 'United States' || d.country === 'Canada') need('state', d.country === 'Canada' ? 'Choose your province.' : 'Choose your state.')
  if (d.country === 'United States' && d.postal && !/^\d{5}(-\d{4})?$/.test(d.postal.trim())) e.postal = 'Use a 5-digit ZIP code, like 80111.'
  if (!/^\S+@\S+\.\S+$/.test(d.email)) e.email = 'Enter an email address, like name@example.com.'
  need('phoneType', 'Choose a phone type.')
  if (d.phone.replace(/\D/g, '').length < 7) e.phone = 'Enter a phone number we can reach you on.'
  return e
}

export function CreateAccountPage() {
  const [step, setStep] = useState(0), [d, setD] = useState(blank), [tried, setTried] = useState(false), [made, setMade] = useState<{ acc: Account; error: string | null } | null>(null), [busy, setBusy] = useState(false), still = useReducedMotion()
  const errs = check(d), err = (k: keyof Draft) => (tried ? errs[k] : undefined)
  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setD({ ...d, [k]: e.target.value, ...(k === 'country' ? { state: '' } : {}) })
  const next = () => {
    if (step === 1) { setTried(true); if (Object.keys(errs).length) { setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()); return } }
    setStep(step + 1); scrollTo({ top: 0 })
  }
  const region = d.country === 'United States' ? STATES : d.country === 'Canada' ? PROVINCES : null
  const create = async () => {
    if (busy) return
    const acc = createAccount({
      name: d.type === 'Corporation' ? d.company.trim() : `${d.firstName.trim()} ${d.lastName.trim()}`, email: d.email.trim(),
      address: [[d.address1, d.address2].filter((x) => x.trim()).join(', '), d.city, d.state, d.postal, d.country],
      phones: [[d.phoneType, d.phone, true]], birth: '',
    })
    setBusy(true); const error = await sendEmail(acc, { kind: 'welcome', link: setupLink(acc.number) }); setBusy(false)
    setD(blank); setMade({ acc, error }); scrollTo({ top: 0 })
  }
  if (made) return <Welcome acc={made.acc} error={made.error} />
  const t = (k: keyof Draft, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => (
    <Field label={label} error={err(k)} hint={hint}><input value={d[k]} onChange={set(k)} aria-invalid={!!err(k)} autoComplete="off" className={input(err(k))} {...extra} /></Field>
  )
  return (
    <Frame title="Create an account" intro={<>An AHA account lets you join, renew and do business with AHA online. Already have one? <Link to="/login" className="font-semibold text-brand underline underline-offset-4">Sign in</Link>.</>}>
      <ol className="mt-8 flex gap-2" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? 'step' : undefined} className="flex-1">
            <span className={`block h-1.5 rounded-full transition-colors duration-500 ${i <= step ? 'bg-brand' : 'bg-rule'}`} />
            <span className={`mt-2 flex items-center gap-1.5 text-sm font-semibold ${i === step ? 'text-brand' : 'text-soft'}`}>{i < step ? <Check size={15} aria-hidden /> : <span aria-hidden>{i + 1}.</span>}{s}</span>
          </li>
        ))}
      </ol>
      <form className="mt-8" noValidate autoComplete="off" onSubmit={(e) => { e.preventDefault(); if (step < 2) next(); else create() }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={step} initial={still ? false : { opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24, transition: { duration: 0.12 } }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }} className="space-y-5">
            {step === 0 && <>
              <fieldset>
                <legend className="font-semibold">Who is the account for?</legend>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  {([['Individual', User, 'A person: owner, rider, breeder or fan'], ['Corporation', Building2, 'A farm, business or organization']] as const).map(([v, Icon, note]) => (
                    <label key={v} className="flex cursor-pointer gap-3 rounded-2xl border-2 border-rule p-4 transition-colors hover:border-brand-pale has-checked:border-brand has-checked:bg-brand-tint">
                      <input type="radio" name="type" value={v} checked={d.type === v} onChange={set('type')} className="sr-only" />
                      <Icon className="mt-0.5 shrink-0 text-brand" aria-hidden /><span><span className="block font-semibold">{v}</span><span className="text-[0.95rem] text-soft">{note}</span></span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <Field label="Country of your mailing address"><select value={d.country} onChange={set('country')} className={input()}>{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            </>}
            {step === 1 && <>
              {d.type === 'Corporation'
                ? t('company', 'Company name')
                : <div className="grid gap-5 sm:grid-cols-2">{t('firstName', 'First name')}{t('lastName', 'Last name')}</div>}
              {t('address1', 'Address')}
              {t('address2', 'Address line 2 (optional)')}
              <div className="grid gap-5 sm:grid-cols-2">
                {t('city', 'City')}
                {region
                  ? <Field label={d.country === 'Canada' ? 'Province' : 'State'} error={err('state')}><select value={d.state} onChange={set('state')} aria-invalid={!!err('state')} className={input(err('state'))}><option value="">Select</option>{region.map((s) => <option key={s}>{s}</option>)}</select></Field>
                  : t('state', 'State or region (optional)')}
              </div>
              <div className="grid gap-5 sm:grid-cols-2">{t('postal', d.country === 'United States' ? 'ZIP code' : 'Postal code', { inputMode: d.country === 'United States' ? 'numeric' : 'text' })}{t('email', 'Email address', { type: 'email' })}</div>
              <div className="grid gap-5 sm:grid-cols-[1fr_1.4fr]">
                <Field label="Phone type" error={err('phoneType')}><select value={d.phoneType} onChange={set('phoneType')} aria-invalid={!!err('phoneType')} className={input(err('phoneType'))}><option value="">Select</option>{lists.phoneTypeId.map((p) => <option key={p}>{p}</option>)}</select></Field>
                {t('phone', 'Primary phone', { type: 'tel', inputMode: 'tel' })}
              </div>
            </>}
            {step === 2 && <>
              <dl className="divide-y divide-rule rounded-2xl border border-rule">
                {([
                  ['Account type', `${d.type}, ${d.country}`, 0],
                  [d.type === 'Corporation' ? 'Company' : 'Name', d.type === 'Corporation' ? d.company : `${d.firstName} ${d.lastName}`, 1],
                  ['Address', [d.address1, d.address2, d.city, d.state, d.postal].filter(Boolean).join(', '), 1],
                  ['Email', d.email, 1], ['Phone', `${d.phone} (${d.phoneType})`, 1],
                ] as const).map(([k, val, s]) => (
                  <div key={k} className="grid grid-cols-[7rem_1fr_auto] items-center gap-3 px-4 py-3 sm:grid-cols-[9rem_1fr_auto]">
                    <dt className="text-soft">{k}</dt><dd className="min-w-0 font-semibold [overflow-wrap:anywhere]">{val}</dd>
                    <button type="button" onClick={() => setStep(s)} aria-label={`Change ${k.toLowerCase()}`} className="grid size-11 place-items-center rounded-full text-brand hover:bg-brand-tint"><Pencil size={17} /></button>
                  </div>
                ))}
              </dl>
              <Handoff>Design preview: the account is saved in this browser only and nothing is sent to AHA. To open a real account, use <a href={AUTH.create} className="font-semibold text-brand underline underline-offset-4">the form on arabianhorses.org</a>.</Handoff>
            </>}
          </motion.div>
        </AnimatePresence>
        <div className="mt-8 flex flex-wrap gap-3">
          {step > 0 && <button type="button" className="btn-line" onClick={() => setStep(step - 1)}><ArrowLeft size={18} />Back</button>}
          <button className="btn-solid" disabled={busy}>{step < 2 ? <>Next<ArrowRight size={18} /></> : busy ? <>Creating account…<Loader2 size={18} className="animate-spin" /></> : <>Create account<Check size={18} /></>}</button>
        </div>
      </form>
    </Frame>
  )
}

/** Whether an account email went out, with a way to send it again. */
function MailStatus({ to, error, busy, onResend }: { to: string; error: string | null; busy: boolean; onResend: () => void }) {
  return (
    <div role="status" className={`mb-3 flex gap-3 rounded-xl p-4 text-[0.95rem] ${error ? 'border border-[#b3142b]/30 bg-[#fdecee] text-[#8a1020]' : 'bg-[#e8f5ec] text-[#1d5b33]'}`}>
      {error ? <Info size={20} className="mt-0.5 shrink-0" aria-hidden /> : <MailCheck size={20} className="mt-0.5 shrink-0" aria-hidden />}
      <span className="min-w-0 flex-1">
        {error ? <>We couldn't send the email: {error} For this preview, open the email below instead.</> : <>Email sent to <b className="[overflow-wrap:anywhere]">{to}</b>. Check your spam folder if it isn't there in a minute.</>}
        <button type="button" onClick={onResend} disabled={busy} className="mt-1 flex min-h-11 items-center gap-2 font-semibold underline-offset-4 hover:underline">{busy ? <Loader2 size={16} className="animate-spin" /> : <RotateCw size={16} />}{busy ? 'Sending…' : 'Resend email'}</button>
      </span>
    </div>
  )
}

/** Shown once the account is open: the new account number, and the emailed link to set a password. */
function Welcome({ acc, error }: { acc: Account; error: string | null }) {
  const [copied, setCopied] = useState(false), [mail, setMail] = useState(false), [mailErr, setMailErr] = useState(error), [busy, setBusy] = useState(false), still = useReducedMotion(), link = setupLink(acc.number)
  const copy = () => { navigator.clipboard?.writeText(acc.number).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) }) }
  return (
    <Frame title="Welcome to the Arabian Horse Association" intro={<>Your account is open, {acc.name.split(' ')[0]}.</>}>
      <motion.div initial={still ? false : { opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }} className="mt-8 max-w-md overflow-hidden rounded-3xl border border-rule">
        <div className="on-dark relative bg-brand px-6 py-7 text-white">
          <motion.span initial={still ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2, type: 'spring', bounce: 0.5 }} className="grid size-12 place-items-center rounded-full bg-white/15"><Check size={26} aria-hidden /></motion.span>
          <p className="mt-4 text-sm uppercase tracking-[0.14em] text-white/75">Your account number is</p>
          <div className="mt-1 flex items-center gap-3">
            <p className="font-display text-[2.6rem] leading-none tabular-nums tracking-wide">{acc.number}</p>
            <button type="button" onClick={copy} aria-label="Copy account number" className="grid size-11 place-items-center rounded-full text-white/85 hover:bg-white/10 hover:text-white">{copied ? <Check size={19} /> : <Copy size={19} />}</button>
            <span role="status" className="sr-only">{copied ? 'Copied' : ''}</span>
          </div>
          <p className="mt-2 text-white/85">Note this number: it is your website login, and you need it for all correspondence with AHA.</p>
        </div>
        <ol className="divide-y divide-rule">
          <li className="flex gap-4 p-5"><Mail size={22} className="mt-0.5 shrink-0 text-brand" aria-hidden /><span><b className="block">Check your email</b>We sent a link to set your password to <b className="[overflow-wrap:anywhere]">{acc.email}</b>. The link works for {SETUP_LINK_HOURS} hours.</span></li>
          <li className="flex gap-4 p-5"><KeyRound size={22} className="mt-0.5 shrink-0 text-brand" aria-hidden /><span><b className="block">Set your password</b>Then sign in to your Account Homepage.</span></li>
          <li className="flex gap-4 p-5"><ShieldCheck size={22} className="mt-0.5 shrink-0 text-brand" aria-hidden /><span><b className="block">Buy what you need</b>A Membership, a DataSource subscription or a Single Event Membership, from your Account Homepage.</span></li>
        </ol>
      </motion.div>
      <div className="mt-6 max-w-md">
        <MailStatus to={acc.email} error={mailErr} busy={busy} onResend={async () => { setBusy(true); setMailErr(await sendEmail(acc, { kind: 'welcome', link })); setBusy(false) }} />
        {mailErr && <button type="button" onClick={() => setMail(!mail)} aria-expanded={mail} className="btn-line w-full"><Mail size={18} />{mail ? 'Hide the email' : 'Open the email (preview)'}</button>}
        {mail && (
          <div className="mt-4 overflow-hidden rounded-2xl border border-rule shadow-sm">
            <div className="flex items-center gap-2 border-b border-rule bg-mist px-4 py-2 text-xs text-soft"><Mail size={14} aria-hidden />Preview of the email, nothing is really sent</div>
            <div className="p-5 text-[0.95rem]">
              <p className="text-soft">From: AHA Registry Services · To: {acc.email}</p>
              <p className="mt-1 font-semibold">Welcome to AHA: set your password</p>
              <p className="mt-3">Hi {acc.name.split(' ')[0]}, your AHA account number is <b>{acc.number}</b>. Use the button below to set your password. The link works for {SETUP_LINK_HOURS} hours.</p>
              <Link to={link} className="btn-solid mt-4"><KeyRound size={18} />Set your password</Link>
              <p className="mt-4 text-sm text-soft">Didn't create this account? Call Registry Services at 303.696.4500, option 2.</p>
            </div>
          </div>
        )}
        <Link to="/" className="btn-solid mt-3 w-full">Done</Link>
      </div>
    </Frame>
  )
}
