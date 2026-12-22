// Transfer of ownership, from arabianhorses.org/registration/transfers and the AHA review pack (4.5):
// the seller or the buyer starts it, every other recorded owner signs from an email link, the fee is paid online,
// the original certificate is mailed (or a duplicate requested), then the Registry records the new owner.
// Preview only: sample horses, nothing sent or charged.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeft, ArrowLeftRight, ArrowRight, BadgeCheck, Check, CircleDot, CreditCard, FileText, FileUp, Mail, MailCheck, PartyPopper, Plus, Printer, Receipt, Search, ShieldCheck, Signature as SignIcon, Tag, Trash2, UserRound,
} from 'lucide-react'
import { useTitle } from '../lib'
import { Emblem } from '../components/Shell'
import { printDoc, PrintSheet, ReceiptDoc } from '../components/Print'
import { ME, regSlug, type RegHorse } from '../data/registry'
import { Card, Choice, Handoff, PageHead, Pill, usd } from './Account'
import { allAccounts, sample, useMode } from './accountMode'
import { Err, fmt, newSig, Note, Signature, SignatureRequests, sigProblem, todayISO, type Errors, type Sig } from './FoalRegistration'
import { createRequests, emailFor, useRequests } from './signRequests'
import { addTransfer, FEE, getTransfer, ORDER, pendingFor, registry, updateTransfer, useTransfers, type Doc, type Transfer } from './transfers'
import { notify } from './notifications'
import { BuyerEmail, DocList, FileField, LostCertNote, lostCertNeeds, SellerDocsPanel, type Need } from './TransferHandoff'

const AHA_ADDRESS = ['Arabian Horse Association, Registry Services', '6030 Greenwood Plaza Blvd, Suite 100', 'Greenwood Village, CO 80111']
const STEPS = [['role', 'Your part'], ['horse', 'Horse'], ['sale', 'Sale details'], ['sign', 'Sign and pay']] as const
type StepId = (typeof STEPS)[number][0]
const AHA_REGISTERED = (h: RegHorse) => h.breed !== 'Quarter Horse'
const names = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0] ?? '')

function HorseLine({ h }: { h: RegHorse }) {
  return <>
    <span className="block font-semibold">{h.name}</span>
    <span className="block text-sm text-soft">{h.reg} · {h.color} {h.sex.toLowerCase()} · foaled {h.foaled}</span>
    <span className="block text-sm text-soft">Recorded owner{h.owners.length > 1 ? 's' : ''}: {names(h.owners)}</span>
  </>
}

/* ---------- the interview ---------- */

export function TransferPage() {
  const { mode } = useMode(), member = mode === 'member', nav = useNavigate(), list = useTransfers()
  const [params] = useSearchParams()
  const horses = useMemo(() => registry(list), [list])
  const [step, setStep] = useState(0), [errs, setErrs] = useState<Errors>({})
  const [role, setRole] = useState<'' | 'seller' | 'buyer'>((params.get('role') as 'seller' | 'buyer') ?? '')
  const [reg, setReg] = useState(params.get('horse') ?? ''), [q, setQ] = useState(''), [isIt, setIsIt] = useState(false)
  const [saleDate, setSaleDate] = useState(''), [buyer, setBuyer] = useState({ name: '', email: '', number: '' })
  const [cert, setCert] = useState(''), [rush, setRush] = useState(false)
  const [agree, setAgree] = useState(false), [sig, setSig] = useState<Sig>(newSig)
  // buyer side: did they buy from the recorded owner, or from someone who never put the horse in their name?
  const [direct, setDirect] = useState<'' | 'yes' | 'no'>(''), [chain, setChain] = useState([{ name: '', date: '' }])
  const [docs, setDocs] = useState<Record<string, Doc | undefined>>({}), [notarized, setNotarized] = useState(false)
  const head = useRef<HTMLHeadingElement>(null), first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } head.current?.focus({ preventScroll: true }); head.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }, [step])

  // the other accounts in this preview, so the seller can pick the buyer and that account gets the notification
  const accounts = useMemo(() => allAccounts().filter((a) => a.number !== sample.number), [])
  const h = horses.find((x) => regSlug(x.reg) === regSlug(reg))
  const mine = horses.filter((x) => x.owners.includes(ME))
  const others = h ? h.owners.filter((o) => o !== ME) : []
  const sellers = role === 'seller' ? (h?.owners ?? []) : (h?.owners ?? [])
  const buyerName = role === 'seller' ? buyer.name.trim() : sample.name
  const signers = role === 'seller' ? others : (h?.owners ?? [])
  const rate = member ? 0 : 1, rateLabel = member ? 'member' : 'non-member'
  // AHA: every sale since the recorded owner is its own transfer, with its own fee, and each sale that is not
  // on the back of the certificate needs a Bill of Sale. The recorded owner's sale is on the certificate.
  const links = role === 'buyer' && direct === 'no' ? chain.map((c) => ({ name: c.name.trim(), date: c.date })) : []
  const hops = h ? [names(h.owners), ...links.map((c) => c.name || 'next owner'), buyerName] : []
  const billNeeds: Need[] = links.map((c, i) => ({ kind: `bill-${i}`, label: `Bill of Sale: ${c.name || `owner ${i + 1}`} to ${links[i + 1]?.name || (i + 1 < links.length ? `owner ${i + 2}` : buyerName)}`, hint: `Signed by ${c.name || 'that owner'}, with the date of sale and the horse’s name or registration number.`, required: true }))
  const docNeeds = role === 'buyer' ? [...billNeeds, ...(cert === 'lost' ? lostCertNeeds(notarized) : [])] : []
  const draft = h ? ({ horse: h.name, reg: h.reg, sellers: h.owners, buyer: { name: buyerName, email: '', number: '' }, saleDate } as Transfer) : null
  const lines: [string, number][] = h ? [
    ...(hops.length > 2
      ? hops.slice(0, -1).map((from, i): [string, number] => [`Transfer ${i + 1} of ${hops.length - 1}: ${from} to ${hops[i + 1]} (${rateLabel} rate)`, FEE.transfer[rate]])
      : [[`Transfer of ownership, ${h.name} (${rateLabel} rate)`, FEE.transfer[rate]] as [string, number]]),
    ...(cert === 'lost' ? [['Duplicate Certificate of Registration', FEE.duplicate[rate]] as [string, number]] : []),
    ...(rush ? [['Rush service, move to front of line', FEE.rush[rate]] as [string, number]] : []),
  ] : []
  const total = lines.reduce((a, [, n]) => a + n, 0)
  const id: StepId = STEPS[step][0]

  function check(s: StepId): Errors {
    const e: Errors = {}
    if (s === 'role' && !role) e.role = 'Choose whether you sold or bought the horse.'
    if (s === 'horse') {
      if (!h) e.horse = role === 'seller' ? 'Choose the horse you sold.' : 'Find and choose the horse you bought.'
      else if (pendingFor(h, list)) e.horse = 'This horse already has a transfer in progress.'
      else if (role === 'buyer' && h.owners.includes(ME)) e.horse = 'You are already a recorded owner of this horse.'
      else if (role === 'buyer' && !isIt) e.isIt = 'Confirm this is the horse you bought.'
    }
    if (s === 'sale') {
      if (!saleDate) e.saleDate = 'Enter the date of sale.'
      else if (saleDate > todayISO()) e.saleDate = 'The date of sale cannot be in the future.'
      else if (h && Number(saleDate.slice(0, 4)) < h.foaled) e.saleDate = `${h.name} was foaled in ${h.foaled}; the sale must be after that.`
      if (role === 'seller') {
        if (buyer.name.trim().split(/\s+/).length < 2) e.buyerName = "Enter the buyer's full name, or the farm or company name."
        else if (h?.owners.some((o) => o.toLowerCase() === buyer.name.trim().toLowerCase())) e.buyerName = 'The buyer is already a recorded owner. Enter the new owner.'
        if (!/^\S+@\S+\.\S+$/.test(buyer.email.trim())) e.buyerEmail = "Enter the buyer's email, so AHA can send them the new certificate details."
        if (buyer.number && !/^\d{6,8}$/.test(buyer.number.trim())) e.buyerNumber = 'An AHA Owner Number has 6 to 8 digits. Leave it blank if the buyer is new to AHA.'
      }
      if (role === 'buyer') {
        if (!direct) e.direct = 'Tell us who sold you the horse.'
        if (direct === 'no') links.forEach((c, i) => {
          const prev = i ? links[i - 1].date : `${h?.foaled ?? 1900}-01-01`
          if (c.name.split(/\s+/).length < 2) e[`chain${i}`] = 'Enter their full name, or the farm or company name.'
          else if (h?.owners.some((o) => o.toLowerCase() === c.name.toLowerCase()) || c.name.toLowerCase() === buyerName.toLowerCase()) e[`chain${i}`] = 'List only the owners in between, not the recorded owner or you.'
          else if (!c.date) e[`chain${i}`] = `Enter the date ${c.name} bought the horse.`
          else if (c.date < prev) e[`chain${i}`] = i ? `${c.name} cannot have bought it before ${links[i - 1].name} did.` : `${h?.name} was foaled in ${h?.foaled}; the sale must be after that.`
          else if (saleDate && c.date > saleDate) e[`chain${i}`] = `${c.name} must have bought it before you did, on ${fmt(saleDate)}.`
        })
      }
      if (!cert) e.cert = 'Tell us where the original certificate is.'
      docNeeds.forEach((n) => { if (n.required && !docs[n.kind]) e[n.kind] = `Upload the ${n.label}.` })
    }
    if (s === 'sign') {
      if (!agree) e.attest = 'Tick the box to certify the statement.'
      const p = sigProblem(sig); if (p) e.sig = p
    }
    return e
  }
  const next = () => {
    const e = check(id); setErrs(e)
    if (Object.keys(e).length) { requestAnimationFrame(() => document.querySelector<HTMLElement>('[role=alert]')?.scrollIntoView({ block: 'center', behavior: 'smooth' })); return }
    if (id !== 'sign') { setStep(step + 1); return }
    pay()
  }
  function pay() {
    if (!h) return
    const ids = createRequests(signers.map((name, i) => ({
      foal: h.name, breed: h.breed, foaling: '', dam: h.dam ?? '', sire: h.sire ?? '', method: '', dates: [],
      applicant: sample.name, applicantNumber: sample.number, applicantEmail: sample.email,
      signer: name, email: emailFor(name), role: role === 'buyer' && i === 0 ? 'seller' as const : 'coowner' as const,
      transfer: { number: '', reg: h.reg, buyer: links[0]?.name || buyerName, sellers: h.owners, saleDate: links[0]?.date || saleDate, sex: h.sex, color: h.color, foaled: h.foaled },
    })))
    const t = addTransfer({
      role: role as 'seller' | 'buyer', reg: h.reg, horse: h.name, sellers: h.owners,
      buyer: role === 'seller' ? { name: buyer.name.trim(), email: buyer.email.trim(), number: buyer.number.trim() } : { name: sample.name, email: sample.email, number: sample.number },
      saleDate, cert: cert as 'original' | 'lost', rush, member, lines, total, requestIds: ids,
      ...(links.length ? { chain: links } : {}),
      ...(role === 'buyer' && docNeeds.length ? { buyerDocs: docNeeds.map((n) => docs[n.kind]).filter((d): d is Doc => !!d), buyerAt: new Date().toISOString() } : {}),
      // the seller names the buyer: the buyer goes first (checks and signs), then the seller (certificate or affidavit)
      ...(role === 'seller'
        ? { stage: 'buyer' as const, seller: { number: sample.number, email: sample.email, name: sample.name } }
        : { stage: ids.length ? 'signatures' as const : cert === 'lost' ? 'review' as const : 'certificate' as const }),
    })
    if (role === 'seller') notify([t.buyer.email, t.buyer.number], { title: `${sample.name} sold you ${h.name}`, body: 'Check the sale and sign to put the horse in your name.', link: `/transfer-offer/${t.id}` })
    // the requests learn their transfer number once it exists
    const raw = JSON.parse(localStorage.getItem('aha-sign-requests') ?? '{}')
    ids.forEach((rid) => { if (raw[rid]?.transfer) raw[rid].transfer.number = t.number })
    localStorage.setItem('aha-sign-requests', JSON.stringify(raw))
    nav(`/account/transfers/${t.id}?new=1`)
  }

  const statementText = h ? (role === 'seller'
    ? `I certify that I am ${others.length ? 'a recorded owner' : 'the recorded owner'} of ${h.name} (${h.reg}), that I sold this horse to ${buyerName || 'the buyer'} on ${fmt(saleDate) || 'the date given'}, and that I transfer all my ownership in the horse and its registration to the buyer.`
    : links.length
      ? `I certify that ${h.name} (${h.reg}) was sold by ${names(h.owners)} to ${hops.slice(1, -1).join(', then to ')}, who sold it to me on ${fmt(saleDate) || 'the date given'}; that the ${links.length > 1 ? 'Bills of Sale I uploaded are' : 'Bill of Sale I uploaded is'} true; and that I accept ownership of this horse as recorded by AHA.`
      : `I certify that I bought ${h.name} (${h.reg}) from ${names(h.owners)} on ${fmt(saleDate) || 'the date given'}, and that the details I have given are true. I accept ownership of this horse as recorded by AHA.`) : ''

  return (
    <>
      <PageHead title="Transfer ownership of a horse" intro="Keep ownership up to date after a sale, so breeding, showing and program awards are credited to the right owner. Either the seller or the buyer can start the transfer." />
      <ol className="mb-6 grid grid-cols-4 gap-2" aria-label="Steps">
        {STEPS.map(([s, label], i) => (
          <li key={s} aria-current={i === step ? 'step' : undefined}>
            <button type="button" disabled={i > step} onClick={() => { setErrs({}); setStep(i) }} className="w-full text-left disabled:cursor-default">
              <span className={`block h-1.5 rounded-full transition-colors ${i <= step ? 'bg-brand' : 'bg-rule'}`} />
              <span className={`mt-2 flex items-center gap-1.5 text-sm font-semibold ${i === step ? 'text-brand' : i < step ? 'text-ink' : 'text-soft'}`}>{i < step ? <Check size={15} aria-hidden /> : <span className="tabular-nums">{i + 1}.</span>}<span className="truncate">{label}</span></span>
            </button>
          </li>
        ))}
      </ol>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.section key={id} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }} className="space-y-5">
              <h2 ref={head} tabIndex={-1} className="text-2xl text-brand-deep outline-none">{id === 'role' ? 'Did you sell or buy the horse?' : id === 'horse' ? (role === 'seller' ? 'Which horse did you sell?' : 'Which horse did you buy?') : id === 'sale' ? 'About the sale' : 'Check, sign and pay'}</h2>

              {id === 'role' && <>
                <div role="radiogroup" aria-label="Your part in the sale" className="grid gap-4 md:grid-cols-2">
                  <Choice name="role" value="seller" checked={role === 'seller'} onChange={(v) => { setRole(v as 'seller'); setReg(''); setErrs({}) }} className="flex-col !gap-1 p-5">
                    <Tag size={24} className="text-brand" aria-hidden /><span className="mt-2 text-lg font-semibold">I sold a horse</span>
                    <span className="text-soft">Choose one of your horses and tell us who bought it. The buyer is notified to check the sale and sign, then you upload the certificate.</span>
                  </Choice>
                  <Choice name="role" value="buyer" checked={role === 'buyer'} onChange={(v) => { setRole(v as 'buyer'); setReg(''); setErrs({}) }} className="flex-col !gap-1 p-5">
                    <ShieldCheck size={24} className="text-brand" aria-hidden /><span className="mt-2 text-lg font-semibold">I bought a horse</span>
                    <span className="text-soft">Find the horse by name or registration number. We email the recorded owner to sign.</span>
                  </Choice>
                </div>
                <Err msg={errs.role} />
                <Note>You will need the <b>original Certificate of Registration</b>. If it is lost, you can ask for a duplicate in this form.</Note>
              </>}

              {id === 'horse' && role === 'seller' && <>
                <div role="radiogroup" aria-label="Your horses" className="grid gap-3 md:grid-cols-2">
                  {mine.map((x) => {
                    const pending = pendingFor(x, list), ok = AHA_REGISTERED(x) && !pending
                    return ok
                      ? <Choice key={x.reg} name="horse" value={x.reg} checked={reg === x.reg} onChange={(v) => { setReg(v); setErrs({}) }}><span className="min-w-0 pr-6"><HorseLine h={x} /></span></Choice>
                      : <div key={x.reg} className="rounded-2xl border-2 border-dashed border-rule p-4 opacity-70"><HorseLine h={x} /><span className="mt-1 block text-sm font-semibold text-[#8a4b08]">{pending ? `Transfer ${pending.number} in progress` : 'Not registered with AHA: transfer it with its own breed registry'}</span></div>
                  })}
                </div>
                {!mine.length && <Note tone="warn">You have no horses on record. If you bought one, go back and choose “I bought a horse”.</Note>}
                <Err msg={errs.horse} />
                {h && others.length > 0 && <Note>{h.name} is co-owned with <b>{names(others)}</b>. AHA requires every recorded owner to sign, so we will email {others.length > 1 ? 'them' : others[0]} a signing link after you pay.</Note>}
              </>}

              {id === 'horse' && role === 'buyer' && <>
                <label className="relative block"><span className="font-semibold">Registration number or horse name</span>
                  <Search size={19} className="absolute bottom-3.5 left-3.5 text-soft" aria-hidden />
                  <input value={q} onChange={(e) => { setQ(e.target.value); setErrs({}) }} placeholder="For example AHR*648803 or ROYAL ZAFIR" className="field mt-1 pl-11 font-normal" />
                </label>
                {q.trim().length >= 3 && (() => {
                  const w = q.trim().toUpperCase().replace(/\W/g, '')
                  const hits = horses.filter((x) => !x.owners.includes(ME) && AHA_REGISTERED(x) && (x.name.replace(/\W/g, '').includes(w) || regSlug(x.reg).includes(w))).slice(0, 6)
                  return hits.length
                    ? <div role="radiogroup" aria-label="Matching horses" className="grid gap-3 md:grid-cols-2">{hits.map((x) => <Choice key={x.reg} name="horse" value={x.reg} checked={reg === x.reg} onChange={(v) => { setReg(v); setIsIt(false); setErrs({}) }}><span className="min-w-0 pr-6"><HorseLine h={x} /></span></Choice>)}</div>
                    : <Note tone="warn">No registered horse matches “{q.trim()}”. Check the number on the certificate. If the horse has no papers in your name and the seller can't be reached, see <Link to="/registration/broken-chain" className="font-semibold underline">Broken Chain of Ownership</Link>.</Note>
                })()}
                {q.trim().length < 3 && <p className="text-sm text-soft">Type at least 3 letters or digits. Try “ZAFIR” or “AHR*670311”.</p>}
                {h && <label className="flex cursor-pointer items-start gap-3 font-medium"><input type="checkbox" checked={isIt} onChange={(e) => { setIsIt(e.target.checked); setErrs({}) }} className="mt-1 size-5 shrink-0 accent-[var(--brand)]" />Yes, {h.name} is the horse I bought.</label>}
                <Err msg={errs.horse || errs.isIt} />
              </>}

              {id === 'sale' && h && <>
                <label className="block max-w-xs font-semibold">Date of sale
                  <input type="date" max={todayISO()} min={`${h.foaled}-01-01`} value={saleDate} onChange={(e) => { setSaleDate(e.target.value); setErrs({}) }} onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* icon still opens it */ } }} aria-invalid={!!errs.saleDate} className={`field mt-1 cursor-pointer font-normal ${errs.saleDate ? '!border-[#b3142b]' : ''}`} />
                </label>
                <Err msg={errs.saleDate} />
                {role === 'seller'
                  ? <fieldset className="space-y-4 rounded-2xl border border-rule p-5">
                    <legend className="px-1 text-lg font-semibold">Buyer</legend>
                    {accounts.length > 0 && <div>
                      <p className="font-semibold">Buyer has an AHA account?</p>
                      <p className="text-sm text-soft">Choose it, and the sale shows up in their notifications when they log in.</p>
                      <div role="radiogroup" aria-label="AHA accounts" className="mt-2 grid gap-2 md:grid-cols-2">
                        {accounts.map((a) => (
                          <Choice key={a.number} name="buyer-account" value={a.number} checked={buyer.number === a.number && buyer.email === a.email} onChange={() => { setBuyer({ name: a.name, email: a.email, number: a.number }); setErrs({}) }}>
                            <span className="min-w-0 pr-6"><b className="block">{a.name}</b><span className="block truncate text-sm text-soft">Account {a.number} · {a.email}</span></span>
                          </Choice>
                        ))}
                      </div>
                      <p className="mt-3 text-sm text-soft">Not on the list? Type the buyer’s details below. They see the sale once they log in or create an account with that email.</p>
                    </div>}
                    <div className="grid gap-4 md:grid-cols-2">
                      <label className="block font-semibold">Full name, farm or company<input value={buyer.name} onChange={(e) => { setBuyer({ ...buyer, name: e.target.value }); setErrs({}) }} aria-invalid={!!errs.buyerName} className={`field mt-1 font-normal ${errs.buyerName ? '!border-[#b3142b]' : ''}`} /><Err msg={errs.buyerName} /></label>
                      <label className="block font-semibold">Email<input type="email" value={buyer.email} onChange={(e) => { setBuyer({ ...buyer, email: e.target.value }); setErrs({}) }} aria-invalid={!!errs.buyerEmail} className={`field mt-1 font-normal ${errs.buyerEmail ? '!border-[#b3142b]' : ''}`} /><Err msg={errs.buyerEmail} /></label>
                    </div>
                    <label className="block max-w-sm font-semibold">AHA Owner Number <span className="font-normal text-soft">(optional)</span><input inputMode="numeric" value={buyer.number} onChange={(e) => { setBuyer({ ...buyer, number: e.target.value.replace(/\D/g, '') }); setErrs({}) }} className="field mt-1 font-normal" /><span className="mt-1 block text-sm font-normal text-soft">New to AHA? Leave it blank and AHA creates one for the buyer.</span><Err msg={errs.buyerNumber} /></label>
                  </fieldset>
                  : <>
                    <fieldset>
                      <legend className="font-semibold">Who sold you the horse?</legend>
                      <div role="radiogroup" className="mt-2 grid gap-3 md:grid-cols-2">
                        <Choice name="direct" value="yes" checked={direct === 'yes'} onChange={() => { setDirect('yes'); setErrs({}) }}><span className="pr-6"><b className="block">The recorded owner{h.owners.length > 1 ? 's' : ''}</b><span className="text-sm text-soft">{names(h.owners)}. They get an email to sign.</span></span></Choice>
                        <Choice name="direct" value="no" checked={direct === 'no'} onChange={() => { setDirect('no'); setErrs({}) }}><span className="pr-6"><b className="block">Someone else</b><span className="text-sm text-soft">Someone who bought it from {names(h.owners)} but never put it in their name.</span></span></Choice>
                      </div>
                      <Err msg={errs.direct} />
                    </fieldset>
                    {direct === 'no' && <fieldset className="space-y-4 rounded-2xl border border-rule p-5">
                      <legend className="px-1 text-lg font-semibold">Owners in between</legend>
                      <p className="text-sm text-soft">List everyone who owned {h.name} after {names(h.owners)}, oldest first. AHA records each sale as its own transfer, with its own fee, and each sale that is not on the certificate needs a Bill of Sale. {names(h.owners)} still signs for the first sale.</p>
                      {chain.map((c, i) => (
                        <div key={i} className="space-y-1">
                          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_12rem_auto] md:items-end">
                            <label className="block font-semibold">{i + 1}. Bought it from {i ? (chain[i - 1].name.trim() || `owner ${i}`) : names(h.owners)}<input value={c.name} placeholder="Full name, farm or company" onChange={(e) => { setChain(chain.map((x, j) => (j === i ? { ...x, name: e.target.value } : x))); setErrs({}) }} aria-invalid={!!errs[`chain${i}`]} className={`field mt-1 font-normal ${errs[`chain${i}`] ? '!border-[#b3142b]' : ''}`} /></label>
                            <label className="block font-semibold">Date they bought it<input type="date" max={todayISO()} min={`${h.foaled}-01-01`} value={c.date} onChange={(e) => { setChain(chain.map((x, j) => (j === i ? { ...x, date: e.target.value } : x))); setErrs({}) }} className="field mt-1 font-normal" /></label>
                            {chain.length > 1 && <button type="button" onClick={() => { setChain(chain.filter((_, j) => j !== i)); setDocs({}); setErrs({}) }} aria-label={`Remove owner ${i + 1}`} className="btn-line !min-h-12 !px-4"><Trash2 size={17} aria-hidden /></button>}
                          </div>
                          <Err msg={errs[`chain${i}`]} />
                        </div>
                      ))}
                      {chain.length < 4 && <button type="button" onClick={() => setChain([...chain, { name: '', date: '' }])} className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"><Plus size={17} aria-hidden />Add another owner</button>}
                      <p className="text-sm text-soft">You bought it from <b className="text-ink">{links[links.length - 1]?.name || 'the last owner listed'}</b> on the date of sale above. That is {links.length + 1} transfers, {usd(FEE.transfer[rate])} each.</p>
                    </fieldset>}
                    <div className="rounded-2xl border border-rule p-4"><p className="text-sm text-soft">Buyer (you)</p><p className="font-semibold">{sample.name}</p><p className="mt-1 text-sm text-soft">Owner Number {sample.number}</p></div>
                  </>}
                <fieldset>
                  <legend className="font-semibold">Where is the original Certificate of Registration?</legend>
                  <div role="radiogroup" className="mt-2 grid gap-3 md:grid-cols-2">
                    <Choice name="cert" value="original" checked={cert === 'original'} onChange={(v) => { setCert(v); setErrs({}) }}><span className="pr-6"><b className="block">I have it{role === 'buyer' ? ' (the seller gave it to me)' : ''}</b><span className="text-sm text-soft">Mail it to AHA after paying. We show the address.</span></span></Choice>
                    <Choice name="cert" value="lost" checked={cert === 'lost'} onChange={(v) => { setCert(v); setErrs({}) }}><span className="pr-6"><b className="block">It is lost</b><span className="text-sm text-soft">Add a duplicate certificate, {usd(FEE.duplicate[rate])}. The recorded owner signs AHA’s Duplicate Certificate Request and Affidavit, notarized or with a copy of their driver’s license.</span></span></Choice>
                  </div>
                  <Err msg={errs.cert} />
                </fieldset>
                {cert === 'lost' && role === 'seller' && <Note>After the buyer’s turn, you upload the signed affidavit{others.length ? ', signed by every recorded owner,' : ''} and, unless it is notarized, a photo of your driver’s license.</Note>}
                {draft && docNeeds.length > 0 && <fieldset className="space-y-5 rounded-2xl border border-rule p-5">
                  <legend className="px-1 text-lg font-semibold">Documents</legend>
                  {cert === 'lost' && <LostCertNote notarized={notarized} onNotarized={(v) => { setNotarized(v); setErrs({}) }} />}
                  {docNeeds.map((n) => <FileField key={n.kind} need={n} t={draft} doc={docs[n.kind]} error={errs[n.kind]} onDoc={(d) => { setDocs({ ...docs, [n.kind]: d }); setErrs({}) }} />)}
                </fieldset>}
                <label className="flex cursor-pointer items-start gap-3"><input type="checkbox" checked={rush} onChange={(e) => setRush(e.target.checked)} className="mt-1 size-5 shrink-0 accent-[var(--brand)]" /><span><b>Rush service, {usd(FEE.rush[rate])}</b><br /><span className="text-sm text-soft">Move this transfer to the front of the line once AHA has everything.</span></span></label>
              </>}

              {id === 'sign' && h && <>
                <dl className="grid gap-x-6 gap-y-3 rounded-2xl border border-rule bg-white p-5 sm:grid-cols-2">
                  {[['Horse', `${h.name}, ${h.reg}`], ['Described as', `${h.color} ${h.sex.toLowerCase()}, foaled ${h.foaled}`], ['Seller', links.length ? `${links[links.length - 1].name} (recorded owner: ${names(sellers)})` : names(sellers)], ['Buyer', buyerName], ['Date of sale', fmt(saleDate)], ['Certificate', cert === 'lost' ? 'Lost: duplicate requested' : 'Original, to be mailed to AHA'], ...(links.length ? [['Owners in between', links.map((c) => `${c.name}, bought ${fmt(c.date)}`).join('; ')], ['Documents', `${Object.values(docs).filter(Boolean).length} uploaded`]] : [])].map(([k, v]) => (
                    <div key={k}><dt className="text-sm text-soft">{k}</dt><dd className="font-semibold">{v}</dd></div>
                  ))}
                </dl>
                {role === 'seller' && <Note>After you pay, we notify <b>{buyerName}</b> by email and in their AHA account. They check the sale and sign; a Bill of Sale is optional, because your signed {cert === 'lost' ? 'affidavit' : 'certificate'} records the sale. Then it is your turn: you upload {cert === 'lost' ? <>the <b>Duplicate Certificate Request and Affidavit</b></> : <>the <b>Certificate of Registration</b>, front and back</>}.</Note>}
                {signers.length > 0 && <Note>After you pay, we email {signers.length > 1 ? <>each owner a link to sign: <b>{names(signers)}</b></> : <><b>{signers[0]}</b> a link to sign</>}. The transfer is recorded once every owner has signed.</Note>}
                <Signature agree={agree} onAgree={(v) => { setAgree(v); setErrs({}) }} sig={sig} onSig={(v) => { setSig(v); setErrs({}) }} errs={errs} text={statementText} />
              </>}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {step > 0 && <button type="button" onClick={() => { setErrs({}); setStep(step - 1) }} className="btn-line"><ArrowLeft size={17} aria-hidden />Back</button>}
                <button type="button" onClick={next} className="btn-solid">{id === 'sign' ? <><CreditCard size={18} aria-hidden />Pay {usd(total)}</> : <>Continue<ArrowRight size={17} aria-hidden /></>}</button>
              </div>
            </motion.section>
          </AnimatePresence>
        </div>

        <aside className="xl:sticky xl:top-24 xl:self-start">
          <Card title="Order summary" icon={Receipt}>
            {h ? <>
              <ul className="space-y-2">{lines.map(([l, n]) => <li key={l} className="flex gap-3 text-[0.95rem]"><span className="min-w-0 flex-1">{l}</span><span className="font-semibold tabular-nums">{usd(n)}</span></li>)}</ul>
              <div className="mt-4 flex items-baseline justify-between border-t border-rule pt-4"><span className="font-semibold">Total</span><span className="font-display text-3xl text-brand-deep tabular-nums">{usd(total)}</span></div>
            </> : <p className="text-soft">Choose a horse to see the fee.</p>}
            <p className="mt-3 text-sm text-soft">Transfer fee: {usd(FEE.transfer[0])} for members, {usd(FEE.transfer[1])} for non-members, any age of horse (from December 1, 2026).{!member && <> <Link to="/account/membership" className="font-semibold text-brand underline">Members save {usd(FEE.transfer[1] - FEE.transfer[0])}</Link></>}</p>
          </Card>
          <div className="mt-4"><Handoff>Preview: Pay takes no money and emails are not sent. You can open each email and sign as the other owner.</Handoff></div>
        </aside>
      </div>
    </>
  )
}

/* ---------- one transfer: status, signatures, certificate, receipt ---------- */

export function TransferDetailPage() {
  const { id = '' } = useParams(), [params] = useSearchParams(), list = useTransfers()
  const t = list.find((x) => x.id === id) ?? getTransfer(id)
  const fresh = params.get('new') === '1'
  if (!t) return <Navigate replace to="/account/transfers" />
  return <TransferView t={t} fresh={fresh} />
}

function TransferView({ t, fresh }: { t: Transfer; fresh: boolean }) {
  const reqs = useRequests(t.requestIds)
  const signed = reqs.filter((r) => r.status === 'signed').length, declined = reqs.some((r) => r.status === 'declined')
  const at = t.stage === 'declined' ? 0 : ORDER.indexOf(t.stage), hand = !!t.seller
  const S = (i: number): 'done' | 'now' | 'next' => (at > i ? 'done' : at === i ? 'now' : 'next')
  const counter = t.role === 'seller' ? `to ${t.buyer.name}` : t.chain?.length ? `from ${t.chain[t.chain.length - 1].name}` : `from ${names(t.sellers)}`
  const head = useRef<HTMLHeadingElement>(null), [mail, setMail] = useState(false)
  useTitle(`Transfer ${t.number}`)
  useEffect(() => { head.current?.focus({ preventScroll: true }) }, [])
  const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '')
  const approve = () => {
    updateTransfer(t.id, { stage: 'done', doneAt: new Date().toISOString() })
    notify([t.buyer.email, t.buyer.number], { title: `${t.horse} is now in your name`, body: 'AHA recorded the transfer. The new certificate is in the mail.', link: hand ? `/transfer-offer/${t.id}` : `/account/transfers/${t.id}` })
    if (t.seller) notify([t.seller.number, t.seller.email], { title: `Transfer of ${t.horse} completed`, body: `${t.buyer.name} is now the recorded owner.`, link: `/account/transfers/${t.id}` })
  }
  const steps: { title: string; text: React.ReactNode; state: 'done' | 'now' | 'next'; action?: React.ReactNode }[] = [
    { title: 'Submitted and paid', text: `${new Date(t.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })} · ${usd(t.total)}`, state: 'done' },
    ...(hand ? [
      { title: "Buyer's documents", state: t.stage === 'declined' ? 'now' as const : S(0),
        text: t.stage === 'declined' ? <>{t.buyer.name} said the sale is not right: “{t.declinedReason}”. A registration specialist will contact you.</> : at > 0 ? `${t.buyer.name} checked the sale and signed${t.buyerDocs?.length ? ', with documents' : ''}, ${day(t.buyerAt)}.` : `We notified ${t.buyer.name} (${t.buyer.email}) to check the sale and sign.`,
        action: at === 0 && t.stage !== 'declined' ? <button type="button" onClick={() => setMail(!mail)} aria-expanded={mail} className="btn-line !min-h-10 !px-4 text-sm"><Mail size={16} aria-hidden />{mail ? 'Hide' : 'Preview:'} the buyer's email</button> : undefined },
      { title: 'Your documents', state: t.stage === 'declined' ? 'next' as const : S(1),
        text: at > 1 ? `You sent ${t.cert === 'original' ? 'the certificate scans' : 'the affidavit'}, ${day(t.sellerAt)}.` : at === 1 ? (t.cert === 'original' ? 'Your turn: upload the Certificate of Registration, front and back.' : 'Your turn: upload the signed Duplicate Certificate Request and Affidavit.') : `After the buyer, you upload the ${t.cert === 'original' ? 'certificate' : 'affidavit'}.` },
    ] : []),
    ...(t.requestIds.length || !hand ? [{ title: 'Owner signatures', state: !t.requestIds.length || at > 2 ? 'done' as const : at === 2 ? 'now' as const : 'next' as const,
      text: !t.requestIds.length ? 'Not needed: you are the only recorded owner and you signed.' : declined ? 'An owner declined. A registration specialist will contact you.' : `${signed} of ${reqs.length} signed${at > 2 ? '' : '. We emailed each owner a signing link.'}` }] : []),
    { title: t.cert === 'lost' ? 'Duplicate certificate' : 'Original certificate received', state: at > 3 || (t.cert === 'lost' && at >= 3) ? 'done' : S(3),
      text: t.cert === 'lost' ? 'AHA issues a duplicate from the signed affidavit, with the transfer. There is nothing to mail.' : at > 3 ? `Received ${day(t.certAt)}.` : <>Mail the original certificate, signed on the back by the seller, to:<br /><b>{AHA_ADDRESS.join(', ')}</b></>,
      action: at === 3 && t.cert === 'original' ? <button type="button" onClick={() => updateTransfer(t.id, { stage: 'review', certAt: new Date().toISOString() })} className="btn-line !min-h-10 !px-4 text-sm"><MailCheck size={16} aria-hidden />Preview: AHA receives it</button> : undefined },
    { title: 'Registry review', state: S(4), text: at > 4 ? 'Checked by Registry Services.' : `Registry Services checks the papers${t.rush ? ' (rush: front of the line)' : ''}. Usually 2 to 3 weeks.`,
      action: at === 4 ? <button type="button" onClick={approve} className="btn-line !min-h-10 !px-4 text-sm"><BadgeCheck size={16} aria-hidden />Preview: approve transfer</button> : undefined },
    { title: 'Ownership recorded', state: at === 5 ? 'done' : 'next', text: at === 5 ? `${t.buyer.name} is now the recorded owner. The new certificate is mailed to the buyer.` : `${t.buyer.name} becomes the recorded owner and gets the new certificate.` },
  ]
  return (
    <>
      {fresh
        ? <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand to-brand-deep p-6 text-white md:p-8">
          <Emblem className="absolute -right-10 -top-10 size-56 text-white/[0.07]" />
          <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', bounce: 0.5, duration: 0.7 }} className="grid size-16 place-items-center rounded-full bg-white text-brand shadow-lg"><Check size={34} strokeWidth={3} aria-hidden /></motion.span>
          <p className="mt-5 inline-flex items-center gap-2 text-sm uppercase tracking-[0.14em] text-brand-pale"><PartyPopper size={16} aria-hidden />Payment successful</p>
          <h1 ref={head} tabIndex={-1} className="mt-1 text-[clamp(1.9rem,1.5rem+1.4vw,2.6rem)] leading-tight outline-none">Transfer {t.number} submitted</h1>
          <p className="mt-2 max-w-[62ch] text-white/85">{t.horse}, {t.role === 'seller' ? 'sold' : 'bought'} {counter}. {hand ? `We notified ${t.buyer.name} to check the sale and sign. You'll get a notification when it is your turn.` : t.requestIds.length ? `We emailed ${t.role === 'buyer' ? (t.sellers.length > 1 ? 'the sellers' : 'the seller') : t.requestIds.length > 1 ? 'the co-owners' : 'the co-owner'} to sign.` : t.cert === 'original' ? 'Next, mail the original certificate to AHA.' : 'It now goes to the Registry for review.'}</p>
        </div>
        : <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1"><Link to="/account/transfers" className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand hover:underline"><ArrowLeft size={17} aria-hidden />My transfers</Link>
            <h1 ref={head} tabIndex={-1} className="text-[clamp(1.9rem,1.5rem+1.4vw,2.6rem)] leading-tight text-brand-deep outline-none">Transfer {t.number}</h1>
            <p className="text-soft">{t.horse}, {t.role === 'seller' ? 'sold' : 'bought'} {counter}</p></div>
          <StagePill t={t} />
        </div>}

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          {t.stage === 'seller' && <SellerDocsPanel t={t} />}
          <Card title="Where it stands" icon={ArrowLeftRight}>
            <ol className="relative">
              {steps.map((s, i) => (
                <li key={s.title} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < steps.length - 1 && <span className={`absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5 ${s.state === 'done' ? 'bg-brand' : 'bg-rule'}`} aria-hidden />}
                  <span className={`relative grid size-8 shrink-0 place-items-center rounded-full ${s.state === 'done' ? 'bg-brand text-white' : s.state === 'now' ? 'border-2 border-brand bg-white text-brand' : 'border-2 border-rule bg-white text-soft'}`}>{s.state === 'done' ? <Check size={16} strokeWidth={3} aria-hidden /> : <CircleDot size={14} aria-hidden />}</span>
                  <div className="min-w-0 flex-1">
                    <p className={`font-semibold ${s.state === 'next' ? 'text-soft' : ''}`}>{s.title}{s.state === 'now' && <span className="ml-2 rounded-full bg-[#fdf1e3] px-2 py-0.5 text-xs font-semibold text-[#6b3a06]">Now</span>}</p>
                    <p className="text-[0.95rem] text-soft">{s.text}</p>
                    {s.action && <div className="mt-2">{s.action}</div>}
                  </div>
                </li>
              ))}
            </ol>
            {mail && at === 0 && <div className="mt-4"><BuyerEmail t={t} onClose={() => setMail(false)} /></div>}
          </Card>
          {t.requestIds.length > 0 && <SignatureRequests ids={t.requestIds} />}
        </div>
        <aside className="space-y-4">
          <Card title="Details" icon={FileText}>
            <dl className="grid gap-2 text-[0.95rem]">
              {[['Horse', t.horse], ['Registration', t.reg], ['Seller', names(t.sellers)], ['Buyer', t.buyer.name], ['Date of sale', fmt(t.saleDate)], ...(t.chain?.length ? [['Owners in between', t.chain.map((c) => c.name).join(', ')]] : []), ['Certificate', t.cert === 'lost' ? 'Duplicate' : 'Original']].map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-rule pb-2 last:border-0"><dt className="text-soft">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}
            </dl>
          </Card>
          {!hand && !!t.buyerDocs?.length && <Card title="Your documents" icon={FileUp}><DocList docs={t.buyerDocs} /></Card>}
          {hand && <Card title="Documents" icon={FileUp}>
            <p className="text-sm font-semibold text-soft">From the buyer</p>
            <div className="mt-2"><DocList docs={t.buyerDocs} empty={at > 0 ? 'None: their signature was enough.' : 'Nothing yet.'} /></div>
            <p className="mt-4 text-sm font-semibold text-soft">From you</p>
            <div className="mt-2"><DocList docs={t.sellerDocs} empty={at === 1 ? 'Your turn: upload above.' : 'Nothing yet.'} /></div>
          </Card>}
          <Card title="Receipt" icon={Receipt}>
            <ul className="space-y-2">{t.lines.map(([l, n]) => <li key={l} className="flex gap-3 text-[0.95rem]"><span className="min-w-0 flex-1">{l}</span><span className="font-semibold tabular-nums">{usd(n)}</span></li>)}</ul>
            <div className="mt-4 flex items-baseline justify-between border-t border-rule pt-4"><span className="font-semibold">Total paid</span><span className="font-display text-3xl text-brand-deep tabular-nums">{usd(t.total)}</span></div>
            <button type="button" onClick={printDoc} className="btn-line mt-4 w-full"><Printer size={18} aria-hidden />Print or save as PDF</button>
          </Card>
          <div className="flex flex-col gap-3"><Link to="/account/transfers" className="btn-solid">My transfers<ArrowRight size={17} aria-hidden /></Link></div>
        </aside>
      </div>
      <PrintSheet>
        <ReceiptDoc title={`Transfer of ownership, ${t.horse}`} number={t.number} paid={new Date(t.createdAt)}
          billTo={[sample.name, `Account ${sample.number}`, sample.address[0], `${sample.address[1]}, ${sample.address[2]} ${sample.address[3]}`, sample.email]}
          facts={[['Horse', t.horse], ['Registration', t.reg], ['Seller', names(t.sellers)], ['Buyer', t.buyer.name], ['Date of sale', fmt(t.saleDate)], ['Certificate', t.cert === 'lost' ? 'Duplicate requested' : 'Original to be mailed']]}
          lines={t.lines} total={t.total}
          note={t.cert === 'original' ? `Mail the original Certificate of Registration to ${AHA_ADDRESS.join(', ')}. Write ${t.number} on the envelope.` : 'A duplicate certificate will be issued to the buyer with the transfer.'} />
      </PrintSheet>
    </>
  )
}

function StagePill({ t }: { t: Transfer }) {
  const l = { buyer: 'Waiting for the buyer', seller: t.cert === 'lost' ? 'Your turn: affidavit' : 'Your turn: certificate', signatures: 'Waiting for signatures', certificate: 'Waiting for certificate', review: 'In Registry review', done: 'Completed', declined: 'Buyer said not right' }[t.stage]
  return t.stage === 'seller' ? <span className="inline-flex items-center gap-1.5 rounded-full bg-brand px-3 py-1 text-sm font-semibold text-white"><FileUp size={14} aria-hidden />{l}</span> : <Pill ok={t.stage === 'done'}>{l}</Pill>
}

/** Where a sale stands, seen by the buyer. */
function BuyerPill({ t }: { t: Transfer }) {
  const l = { buyer: 'Your turn: check and sign', seller: 'Waiting for the seller', signatures: 'Waiting for signatures', certificate: 'Waiting for certificate', review: 'In Registry review', done: 'In your name', declined: 'You said not right' }[t.stage]
  return <Pill ok={t.stage === 'done'}>{l}</Pill>
}

/* ---------- my transfers and horses ---------- */

export function TransfersPage() {
  const all = useTransfers(), horses = useMemo(() => registry(all), [all]), mine = horses.filter((h) => h.owners.includes(ME))
  const isMe = (p?: { number: string; email: string }) => !!p && (p.number === sample.number || p.email.toLowerCase() === sample.email.toLowerCase())
  // transfers this account started, and sales another account started with this account as the buyer
  // (older seller-started transfers have no seller account on them: match the recorded owner's name)
  const list = all.filter((t) => (t.seller ? isMe(t.seller) : t.role === 'buyer' ? isMe(t.buyer) : t.sellers.includes(sample.name)))
  const incoming = all.filter((t) => t.seller && !isMe(t.seller) && isMe(t.buyer))
  return (
    <>
      <PageHead title="Transfers" intro="Your horses on record and every transfer you have started." />
      <div className="mb-6 flex flex-wrap gap-3"><Link to="/account/transfer" className="btn-solid"><ArrowLeftRight size={18} aria-hidden />Start a transfer</Link><Link to="/registration/transfers" className="btn-line">How transfers work</Link></div>
      {incoming.length > 0 && <Card title="Sold to you" icon={ShieldCheck} className="mb-6">
        <ul className="divide-y divide-rule">{incoming.map((t) => (
          <li key={t.id}><Link to={`/transfer-offer/${t.id}`} className="group flex flex-wrap items-center gap-3 py-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-tint text-brand"><ShieldCheck size={18} aria-hidden /></span>
            <span className="min-w-0 flex-1"><b className="block group-hover:text-brand">{t.horse}</b><span className="text-sm text-soft">{t.number} · Sold to you by {t.seller?.name} · {fmt(t.saleDate)}</span></span>
            {t.stage === 'buyer' ? <span className="inline-flex items-center gap-1.5 rounded-full bg-brand px-3 py-1 text-sm font-semibold text-white"><FileUp size={14} aria-hidden />Your turn: check and sign</span> : <BuyerPill t={t} />}
          </Link></li>))}</ul>
      </Card>}
      <Card title="My transfers" icon={ArrowLeftRight}>
        {list.length
          ? <ul className="divide-y divide-rule">{list.map((t) => (
            <li key={t.id}><Link to={`/account/transfers/${t.id}`} className="group flex flex-wrap items-center gap-3 py-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-tint text-brand">{t.role === 'seller' ? <Tag size={18} aria-hidden /> : <ShieldCheck size={18} aria-hidden />}</span>
              <span className="min-w-0 flex-1"><b className="block group-hover:text-brand">{t.horse}</b><span className="text-sm text-soft">{t.number} · {t.role === 'seller' ? `Sold to ${t.buyer.name}` : `Bought from ${names(t.sellers)}`} · {fmt(t.saleDate)}</span></span>
              <StagePill t={t} />
            </Link></li>))}</ul>
          : <p className="text-soft">No transfers yet.</p>}
      </Card>
      <Card title="My horses" icon={UserRound} className="mt-6">
        <ul className="grid gap-3 md:grid-cols-2">{mine.map((h) => {
          const p = pendingFor(h, list)
          return (
            <li key={h.reg} className="flex flex-wrap items-start gap-3 rounded-2xl border border-rule p-4">
              <span className="min-w-0 flex-1"><HorseLine h={h} /></span>
              {p ? <Link to={`/account/transfers/${p.id}`} className="text-sm font-semibold text-[#8a4b08] underline">Transfer {p.number}</Link>
                : AHA_REGISTERED(h) ? <Link to={`/account/transfer?role=seller&horse=${encodeURIComponent(h.reg)}`} className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"><SignIcon size={15} aria-hidden />Transfer</Link>
                  : <span className="text-sm text-soft">Other registry</span>}
            </li>
          )
        })}</ul>
      </Card>
    </>
  )
}
