// Sign in, create an account and password help.
// This front end has no connection to AHA's account system: nothing typed here is sent anywhere.
// Preview accounts made here live in this browser only (see accountMode.ts) and sign in with a fixed temporary password.
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowLeft, ArrowRight, BookOpen, Building2, CalendarDays, Check, CheckCircle2, Copy, LogIn, Mail, ShieldCheck, Eye, EyeOff, FileText, HandHeart, Info, KeyRound, MapPin, Pencil, User } from 'lucide-react'
import { OLD, useTitle } from '../lib'
import { Emblem } from '../components/Shell'
import lists from '../data/auth.json'
import { createAccount, signIn, PREVIEW_PASSWORD, type Account } from './accountMode'

const AUTH = { signIn: `${OLD}/login`, create: `${OLD}/login/CreateAccount`, help: `${OLD}/login/account/passwordHelp` }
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
const go = (url: string) => { window.location.assign(url) }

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
        {params.get('account') && !wrong && <p className="flex gap-3 rounded-xl bg-[#e8f5ec] p-4 text-[#1d5b33]"><CheckCircle2 size={20} className="mt-0.5 shrink-0" aria-hidden />Your account is ready. Sign in with the temporary password from your email.</p>}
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
        <Handoff>Design preview: accounts made on this site's "Create an account" page, and the sample account 1000001, sign in with the temporary password <b>{PREVIEW_PASSWORD}</b>. Nothing is sent anywhere. To use your real AHA account, <a href={AUTH.signIn} className="font-semibold text-brand underline underline-offset-4">sign in on arabianhorses.org</a>.</Handoff>
      </form>
      <div className="mt-8 max-w-md space-y-3 border-t border-rule pt-6">
        <p>Forgot your account number? Contact AHA at <a className="font-semibold text-brand underline underline-offset-4" href="mailto:info.registry@arabianhorses.org?subject=Password help">info.registry@arabianhorses.org</a> or <a className="font-semibold text-brand underline underline-offset-4" href="tel:+13036964500">303.696.4500</a>, option 2.</p>
        <p>New to AHA? <Link to="/login/create-account" className="font-semibold text-brand underline underline-offset-4">Create an account</Link> or <Link to="/membership/join" className="font-semibold text-brand underline underline-offset-4">see membership options</Link>.</p>
      </div>
    </Frame>
  )
}

export function PasswordHelpPage() {
  const [tried, setTried] = useState(false), [v, setV] = useState({ email: '', num: '' })
  const err = { email: tried && !/^\S+@\S+\.\S+$/.test(v.email) ? 'Enter the email address on your account.' : '', num: tried && !/^\d+$/.test(v.num.trim()) ? 'Enter your account number, digits only.' : '' }
  return (
    <Frame title="Password help" intro="Enter the email address and account number on your AHA account, and AHA will help you reset your password.">
      <form className="mt-8 max-w-md space-y-5" noValidate autoComplete="off" onSubmit={(e) => { e.preventDefault(); setTried(true); if (err.email || err.num || !v.email || !v.num) return; setV({ email: '', num: '' }); go(AUTH.help) }}>
        <Field label="Email address" error={err.email}><input type="email" autoComplete="off" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} aria-invalid={!!err.email} className={input(err.email)} /></Field>
        <Field label="Account number" error={err.num}><input inputMode="numeric" autoComplete="off" value={v.num} onChange={(e) => setV({ ...v, num: e.target.value })} aria-invalid={!!err.num} className={input(err.num)} /></Field>
        <button className="btn-solid w-full"><KeyRound size={18} />Continue to password help</button>
        <Handoff>This preview cannot reset passwords. The button opens password help on arabianhorses.org; nothing typed here is sent.</Handoff>
      </form>
      <p className="mt-8"><Link to="/login" className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand hover:underline"><ArrowLeft size={18} />Back to sign in</Link></p>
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
  const [step, setStep] = useState(0), [d, setD] = useState(blank), [tried, setTried] = useState(false), [made, setMade] = useState<Account | null>(null), still = useReducedMotion()
  const errs = check(d), err = (k: keyof Draft) => (tried ? errs[k] : undefined)
  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setD({ ...d, [k]: e.target.value, ...(k === 'country' ? { state: '' } : {}) })
  const next = () => {
    if (step === 1) { setTried(true); if (Object.keys(errs).length) { setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()); return } }
    setStep(step + 1); scrollTo({ top: 0 })
  }
  const region = d.country === 'United States' ? STATES : d.country === 'Canada' ? PROVINCES : null
  const create = () => {
    const acc = createAccount({
      name: d.type === 'Corporation' ? d.company.trim() : `${d.firstName.trim()} ${d.lastName.trim()}`, email: d.email.trim(),
      address: [[d.address1, d.address2].filter((x) => x.trim()).join(', '), d.city, d.state, d.postal, d.country],
      phones: [[d.phoneType, d.phone, true]], birth: '',
    })
    setD(blank); setMade(acc); scrollTo({ top: 0 })
  }
  if (made) return <Welcome acc={made} />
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
          <button className="btn-solid">{step < 2 ? <>Next<ArrowRight size={18} /></> : <>Create account<Check size={18} /></>}</button>
        </div>
      </form>
    </Frame>
  )
}

/** Shown once the account is open: the new account number, and where the temporary password went. */
function Welcome({ acc }: { acc: Account }) {
  const [copied, setCopied] = useState(false), still = useReducedMotion()
  const copy = () => { navigator.clipboard?.writeText(acc.number).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) }) }
  return (
    <Frame title="Welcome to AHA" intro={<>Your account is open, {acc.name.split(' ')[0]}. Keep your account number: you sign in with it.</>}>
      <motion.div initial={still ? false : { opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }} className="mt-8 max-w-md overflow-hidden rounded-3xl border border-rule">
        <div className="on-dark relative bg-brand px-6 py-7 text-white">
          <motion.span initial={still ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2, type: 'spring', bounce: 0.5 }} className="grid size-12 place-items-center rounded-full bg-white/15"><Check size={26} aria-hidden /></motion.span>
          <p className="mt-4 text-sm uppercase tracking-[0.14em] text-white/75">Your account number</p>
          <div className="mt-1 flex items-center gap-3">
            <p className="font-display text-[2.6rem] leading-none tabular-nums tracking-wide">{acc.number}</p>
            <button type="button" onClick={copy} aria-label="Copy account number" className="grid size-11 place-items-center rounded-full text-white/85 hover:bg-white/10 hover:text-white">{copied ? <Check size={19} /> : <Copy size={19} />}</button>
            <span role="status" className="sr-only">{copied ? 'Copied' : ''}</span>
          </div>
          <p className="mt-1 text-white/80">{acc.name}</p>
        </div>
        <ol className="divide-y divide-rule">
          <li className="flex gap-4 p-5"><Mail size={22} className="mt-0.5 shrink-0 text-brand" aria-hidden /><span><b className="block">Check your email</b>We sent a temporary password to <b className="[overflow-wrap:anywhere]">{acc.email}</b>.</span></li>
          <li className="flex gap-4 p-5"><LogIn size={22} className="mt-0.5 shrink-0 text-brand" aria-hidden /><span><b className="block">Sign in</b>Use your account number and the temporary password.</span></li>
          <li className="flex gap-4 p-5"><ShieldCheck size={22} className="mt-0.5 shrink-0 text-brand" aria-hidden /><span><b className="block">Update your password</b>Choose a new password of your own once you're signed in.</span></li>
        </ol>
      </motion.div>
      <div className="mt-6 max-w-md"><Link to={`/login?account=${acc.number}`} className="btn-solid w-full">Sign in now<ArrowRight size={18} /></Link></div>
      <div className="max-w-md"><Handoff>Design preview: no email is sent. The temporary password is <b>{PREVIEW_PASSWORD}</b>.</Handoff></div>
    </Frame>
  )
}
