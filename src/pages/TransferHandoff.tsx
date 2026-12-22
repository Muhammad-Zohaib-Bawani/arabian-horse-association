// The hand-off between the two sides of a seller-started sale:
// the seller pays and names the buyer -> the buyer is notified, checks the sale and signs (a Bill of Sale is optional)
// -> the seller is notified and uploads the Certificate of Registration (or, if it is lost, AHA's duplicate request
// and affidavit) -> the buyer sees it, and AHA takes over.
// Preview only: files stay in this browser, nothing is sent.
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, Check, CircleDot, FileText, FileUp, Image as ImageIcon, Mail, Send, Trash2, Upload, X } from 'lucide-react'
import { useTitle } from '../lib'
import { Card } from './Account'
import { sample } from './accountMode'
import { Err, fmt, newSig, Note, Signature, sigLabel, sigProblem, type Errors, type Sig } from './FoalRegistration'
import { notify } from './notifications'
import { afterDocs, getTransfer, ORDER, updateTransfer, useTransfers, type Doc, type Transfer } from './transfers'

const names = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0] ?? '')
const kb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)
const KEEP = 700 * 1024, MAX = 10 * 1048576
const OK_TYPE = /\.(pdf|jpe?g|png|heic)$/i

export type Need = { kind: string; label: string; hint: string; required: boolean }
/** AHA's form for a lost certificate; the transfer details go at the bottom of it. */
export const DUP_FORM = '/files/export/content.export/aha-forms/Form_DUP.pdf'
// AHA: the seller's signed section on the back of the certificate records the sale. A Bill of Sale is only
// required for a sale that is not on the certificate, so for a direct sale it is optional.
export const BUYER_NEEDS: Need[] = [
  { kind: 'bill', label: 'Bill of Sale', hint: 'The seller’s signed section (on the back of the certificate, or on AHA’s affidavit if it is lost) records this sale. Add a Bill of Sale only if you have one.', required: false },
  { kind: 'other', label: 'Other document', hint: 'A purchase agreement, or anything else the Registry should see.', required: false },
]
/** A lost certificate: AHA's duplicate request and affidavit, signed by the recorded owner and notarized, or with a copy of their driver's license instead. */
export const lostCertNeeds = (notarized: boolean): Need[] => [
  { kind: 'affidavit', label: 'Duplicate Certificate Request and Affidavit', hint: 'AHA’s form, filled in and signed by the recorded owner, with this transfer written at the bottom.', required: true },
  { kind: 'license', label: 'Driver’s license of the recorded owner', hint: notarized ? 'Not needed, the affidavit is notarized.' : 'A clear photo of the front. It stands in for a notary.', required: !notarized },
]
export const sellerNeeds = (t: Transfer, notarized = false): Need[] => t.cert === 'original'
  ? [
    { kind: 'certFront', label: 'Certificate of Registration, front', hint: 'A clear photo or scan of the whole page.', required: true },
    { kind: 'certBack', label: 'Certificate of Registration, back', hint: 'With the Seller section filled in and signed by every recorded owner.', required: true },
  ]
  : lostCertNeeds(notarized)

/** What to do when the certificate is lost, and whether the affidavit is notarized. */
export function LostCertNote({ notarized, onNotarized }: { notarized: boolean; onNotarized: (v: boolean) => void }) {
  return <>
    <Note>The certificate is lost, so AHA needs its <a href={DUP_FORM} target="_blank" rel="noreferrer" className="font-semibold underline">Duplicate Certificate Request and Affidavit Form</a>, signed by the recorded owner, with this transfer written at the bottom. Have it notarized, or add a photo of the owner’s driver’s license instead.</Note>
    <label className="flex cursor-pointer items-start gap-3 font-medium"><input type="checkbox" checked={notarized} onChange={(e) => onNotarized(e.target.checked)} className="mt-1 size-5 shrink-0 accent-[var(--brand)]" />The affidavit is notarized</label>
  </>
}

/** A sample file for the preview, drawn as an image: lets you try the flow without a real document. */
function sampleDoc(kind: string, label: string, t: Transfer): Doc {
  const c = document.createElement('canvas'); c.width = 600; c.height = 780
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 780); g.strokeStyle = '#642f6c'; g.lineWidth = 6; g.strokeRect(24, 24, 552, 732)
  g.fillStyle = '#4a2050'; g.font = 'bold 30px Georgia'; g.fillText(label.split(',')[0], 56, 100)
  g.font = '20px Arial'; g.fillStyle = '#2b2230'
  ;[`Horse: ${t.horse}`, `Registration: ${t.reg}`, `Seller: ${names(t.sellers)}`, `Buyer: ${t.buyer.name}`, `Date of sale: ${fmt(t.saleDate)}`].forEach((l, i) => g.fillText(l, 56, 170 + i * 44))
  g.fillStyle = '#b07cb8'; g.font = 'italic 22px Georgia'; g.fillText('Sample document for the preview', 56, 700)
  const url = c.toDataURL('image/jpeg', 0.6)
  return { kind, name: `${label.toLowerCase().replace(/\W+/g, '-')}-sample.jpg`, size: Math.round(url.length * 0.75), type: 'image/jpeg', url, at: new Date().toISOString() }
}

export function FileField({ need, doc, onDoc, error, t }: { need: Need; doc?: Doc; onDoc: (d?: Doc) => void; error?: string; t: Transfer }) {
  const input = useRef<HTMLInputElement>(null), [drag, setDrag] = useState(false), [bad, setBad] = useState('')
  const take = (f?: File) => {
    if (!f) return
    if (!OK_TYPE.test(f.name)) { setBad('Use a PDF, JPG, PNG or HEIC file.'); return }
    if (f.size > MAX) { setBad(`That file is ${kb(f.size)}. The limit is 10 MB.`); return }
    setBad('')
    const base: Doc = { kind: need.kind, name: f.name, size: f.size, type: f.type, at: new Date().toISOString() }
    if (f.size > KEEP) { onDoc(base); return }
    const r = new FileReader(); r.onload = () => onDoc({ ...base, url: String(r.result) }); r.readAsDataURL(f)
  }
  const msg = bad || error
  return (
    <div>
      <p className="font-semibold">{need.label}{!need.required && <span className="font-normal text-soft"> (optional)</span>}</p>
      <p className="text-sm text-soft">{need.hint}</p>
      {doc
        ? <div className="mt-2 flex items-center gap-3 rounded-2xl border-2 border-[#1d5b33]/30 bg-[#e8f5ec] p-3">
          <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-white text-[#1d5b33]">{doc.url && doc.type.startsWith('image') ? <img src={doc.url} alt="" className="size-full object-cover" /> : <FileText size={20} aria-hidden />}</span>
          <span className="min-w-0 flex-1"><b className="block truncate">{doc.name}</b><span className="text-sm text-soft">{kb(doc.size)} · ready to send</span></span>
          <button type="button" onClick={() => onDoc(undefined)} aria-label={`Remove ${doc.name}`} className="grid size-10 place-items-center rounded-full text-soft hover:bg-white hover:text-[#b3142b]"><Trash2 size={18} /></button>
        </div>
        : <>
          <button type="button" onClick={() => input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files[0]) }}
            className={`mt-2 flex w-full flex-col items-center gap-1 rounded-2xl border-2 border-dashed p-5 text-center transition-colors ${drag ? 'border-brand bg-brand-tint' : msg ? 'border-[#b3142b] bg-[#fdf0f2]' : 'border-rule hover:border-brand-pale hover:bg-mist'}`}>
            <Upload size={22} className="text-brand" aria-hidden />
            <span className="font-semibold text-brand">Choose a file<span className="font-normal text-soft"> or drag it here</span></span>
            <span className="text-sm text-soft">PDF, JPG, PNG or HEIC, up to 10 MB</span>
          </button>
          <button type="button" onClick={() => { setBad(''); onDoc(sampleDoc(need.kind, need.label, t)) }} className="mt-1 text-sm font-semibold text-brand hover:underline">Preview: use a sample file</button>
        </>}
      <input ref={input} type="file" accept=".pdf,.jpg,.jpeg,.png,.heic,application/pdf,image/*" className="sr-only" tabIndex={-1} aria-label={need.label} onChange={(e) => { take(e.target.files?.[0]); e.target.value = '' }} />
      <Err msg={msg} />
    </div>
  )
}

/** The files on a transfer, either side. */
export function DocList({ docs, empty }: { docs?: Doc[]; empty?: string }) {
  if (!docs?.length) return empty ? <p className="text-sm text-soft">{empty}</p> : null
  return (
    <ul className="space-y-2">{docs.map((d) => (
      <li key={d.kind + d.name} className="flex items-center gap-3 rounded-xl border border-rule p-2.5">
        <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-brand-tint text-brand">{d.url && d.type.startsWith('image') ? <img src={d.url} alt="" className="size-full object-cover" /> : d.type.startsWith('image') ? <ImageIcon size={18} aria-hidden /> : <FileText size={18} aria-hidden />}</span>
        <span className="min-w-0 flex-1"><b className="block truncate text-[0.95rem]">{d.name}</b><span className="text-xs text-soft">{kb(d.size)} · {new Date(d.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span></span>
        {d.url ? <a href={d.url} target="_blank" rel="noreferrer" download={d.name} className="text-sm font-semibold text-brand hover:underline">Open</a> : <span className="text-xs text-soft">Kept by name in the preview</span>}
      </li>))}</ul>
  )
}

/** The email the buyer gets, shown on the seller's page so the preview can follow the link. */
export function BuyerEmail({ t, onClose }: { t: Transfer; onClose: () => void }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-rule bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-rule bg-mist px-4 py-2 text-xs text-soft"><Mail size={14} aria-hidden /><span className="flex-1">Preview of the email to the buyer, nothing is really sent</span><button type="button" onClick={onClose} aria-label="Close the email" className="grid size-7 place-items-center rounded-full hover:bg-white"><X size={14} /></button></div>
      <div className="p-5 text-[0.95rem]">
        <p className="text-soft">From: AHA Registry Services · To: {t.buyer.email}</p>
        <p className="mt-1 font-semibold">{t.seller?.name ?? names(t.sellers)} sold you {t.horse}: your part of the transfer</p>
        <p className="mt-3">Hello {t.buyer.name.split(' ')[0]}, {t.seller?.name ?? names(t.sellers)} has told AHA they sold you <b>{t.horse}</b> ({t.reg}) on {fmt(t.saleDate)}. To put the horse in your name, check the sale and sign.</p>
        <Link to={`/transfer-offer/${t.id}`} className="btn-solid mt-4"><FileUp size={18} aria-hidden />Open the transfer</Link>
        <p className="mt-4 text-sm text-soft">Not your purchase? Open the link and tell us. Questions: Registry Services, 303.696.4500, option 2.</p>
      </div>
    </div>
  )
}

/** The seller's second turn, once the buyer has sent their documents. */
export function SellerDocsPanel({ t }: { t: Transfer }) {
  const [notarized, setNotarized] = useState(false), lost = t.cert === 'lost'
  const needs = sellerNeeds(t, notarized)
  const [docs, setDocs] = useState<Record<string, Doc | undefined>>({}), [checked, setChecked] = useState(false), [errs, setErrs] = useState<Errors>({})
  const send = () => {
    const e: Errors = {}
    needs.forEach((n) => { if (n.required && !docs[n.kind]) e[n.kind] = `Upload the ${n.label}.` })
    if (!checked) e.checked = "Tick the box once you have checked the buyer's details."
    setErrs(e)
    if (Object.keys(e).length) { requestAnimationFrame(() => document.querySelector<HTMLElement>('[role=alert]')?.scrollIntoView({ block: 'center', behavior: 'smooth' })); return }
    updateTransfer(t.id, { sellerDocs: needs.map((n) => docs[n.kind]).filter((d): d is Doc => !!d), sellerAt: new Date().toISOString(), stage: afterDocs(t) })
    notify([t.buyer.email, t.buyer.number], { title: `${t.seller?.name ?? names(t.sellers)} sent the ${lost ? 'affidavit' : 'certificate'} for ${t.horse}`, body: 'Both sides are in. The transfer goes on to AHA Registry Services.', link: `/transfer-offer/${t.id}` })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  return (
    <Card title={lost ? 'Your turn: send the affidavit' : 'Your turn: send the certificate'} icon={FileUp} className="mb-6 ring-2 ring-brand">
      <p className="text-soft">{t.buyer.name} checked the sale and signed{t.buyerSig ? ` (${t.buyerSig.replace(/[()]/g, '').replace('typed ', 'typed: ')})` : ''} on {new Date(t.buyerAt ?? '').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}{t.buyerDocs?.length ? ', and sent these:' : '. No documents attached.'}</p>
      <div className="mt-3"><DocList docs={t.buyerDocs} /></div>
      {(t.buyerAddress || t.buyerPhone) && <p className="mt-3 text-sm text-soft">Buyer’s mailing address: <b className="text-ink">{t.buyerAddress}</b>{t.buyerPhone && <> · phone <b className="text-ink">{t.buyerPhone}</b></>}</p>}
      <div className="mt-5 space-y-5 border-t border-rule pt-5">
        {lost && <LostCertNote notarized={notarized} onNotarized={(v) => { setNotarized(v); setErrs({}) }} />}
        {needs.map((n) => <FileField key={n.kind} need={n} t={t} doc={docs[n.kind]} error={errs[n.kind]} onDoc={(d) => { setDocs({ ...docs, [n.kind]: d }); setErrs({}) }} />)}
        <label className="flex cursor-pointer items-start gap-3 font-medium"><input type="checkbox" checked={checked} onChange={(e) => { setChecked(e.target.checked); setErrs({}) }} className="mt-1 size-5 shrink-0 accent-[var(--brand)]" />I checked the buyer’s details and documents, and they match the sale.</label>
        <Err msg={errs.checked} />
        {t.cert === 'original' && <Note>You still mail the original certificate to AHA afterwards. The scans let the Registry start checking straight away.</Note>}
        <button type="button" onClick={send} className="btn-solid"><Send size={18} aria-hidden />Send to AHA</button>
      </div>
    </Card>
  )
}

/* ---------- the buyer's page, opened from the email or the bell ---------- */

export function TransferOfferPage() {
  const { id = '' } = useParams(), list = useTransfers()
  const t = list.find((x) => x.id === id) ?? getTransfer(id)
  useTitle(t ? `Transfer of ${t.horse}` : 'Transfer')
  const [addr, setAddr] = useState(() => (sample.email.toLowerCase() === t?.buyer.email.toLowerCase() ? sample.address.filter(Boolean).join(', ') : ''))
  const [phone, setPhone] = useState(() => (sample.email.toLowerCase() === t?.buyer.email.toLowerCase() ? sample.phones[0]?.[1] ?? '' : ''))
  const [docs, setDocs] = useState<Record<string, Doc | undefined>>({})
  const [agree, setAgree] = useState(false), [sig, setSig] = useState<Sig>(newSig), [errs, setErrs] = useState<Errors>({})
  const [declining, setDeclining] = useState(false), [reason, setReason] = useState('')
  const head = useRef<HTMLHeadingElement>(null)
  useEffect(() => { head.current?.focus({ preventScroll: true }) }, [t?.stage])

  if (!t || !t.seller) return (
    <div className="wrap max-w-2xl py-16">
      <h1 className="text-4xl text-brand-deep">Transfer not found</h1>
      <p className="mt-3 text-soft">The link may be wrong, or it was opened in a different browser. In this preview, transfers only exist in the browser where the seller started them.</p>
      <Link to="/" className="btn-line mt-6">Go to the home page</Link>
    </div>
  )
  const seller = t.seller.name, at = ORDER.indexOf(t.stage)
  const statement = `I certify that I bought ${t.horse} (${t.reg}) from ${names(t.sellers)} on ${fmt(t.saleDate)}, that ${docs.bill ? 'the Bill of Sale I uploaded and ' : ''}the details I have given are true, and that I accept ownership of this horse as recorded by AHA.`

  const send = () => {
    const e: Errors = {}
    if (addr.trim().length < 8) e.addr = 'Enter your mailing address: the new certificate is mailed there.'
    if (phone.replace(/\D/g, '').length < 7) e.phone = 'Enter a phone number Registry Services can call.'
    BUYER_NEEDS.forEach((n) => { if (n.required && !docs[n.kind]) e[n.kind] = `Upload the ${n.label}.` })
    if (!agree) e.attest = 'Tick the box to certify the statement.'
    const p = sigProblem(sig, t.buyer.name); if (p) e.sig = p
    setErrs(e)
    if (Object.keys(e).length) { requestAnimationFrame(() => document.querySelector<HTMLElement>('[role=alert]')?.scrollIntoView({ block: 'center', behavior: 'smooth' })); return }
    updateTransfer(t.id, { stage: 'seller', buyerDocs: Object.values(docs).filter((d): d is Doc => !!d), buyerAt: new Date().toISOString(), buyerSig: sigLabel(sig), buyerAddress: addr.trim(), buyerPhone: phone.trim() })
    notify([t.seller?.number, t.seller?.email], { title: `${t.buyer.name} sent the documents for ${t.horse}`, body: 'Upload the Certificate of Registration to finish your part.', link: `/account/transfers/${t.id}` })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const decline = () => {
    if (!reason.trim()) { setErrs({ reason: 'Tell us what is wrong, so the seller and AHA can fix it.' }); return }
    updateTransfer(t.id, { stage: 'declined', declinedReason: reason.trim(), buyerAt: new Date().toISOString() })
    notify([t.seller?.number, t.seller?.email], { title: `${t.buyer.name} said the sale of ${t.horse} is not right`, body: `“${reason.trim()}” A registration specialist will contact you.`, link: `/account/transfers/${t.id}` })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const track: [string, string, 'done' | 'now' | 'next'][] = [
    ['Seller started the transfer and paid', `${seller}, ${new Date(t.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`, 'done'],
    ['You check the sale and sign', t.buyerAt ? `Sent ${new Date(t.buyerAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : 'Waiting for you', at > 0 ? 'done' : 'now'],
    [t.cert === 'lost' ? 'Seller sends the affidavit' : 'Seller sends the certificate', t.sellerAt ? `Received ${new Date(t.sellerAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : at === 1 ? `We told ${seller}. You will be notified when it arrives.` : 'After your part', at > 1 ? 'done' : at === 1 ? 'now' : 'next'],
    ['AHA Registry review', at === 5 ? 'Approved' : at > 1 ? 'Usually 2 to 3 weeks' : 'Last step', at === 5 ? 'done' : at > 1 ? 'now' : 'next'],
    ['The horse is in your name', at === 5 ? 'The new certificate is mailed to you.' : 'You get the new certificate by mail', at === 5 ? 'done' : 'next'],
  ]

  return (
    <div className="wrap max-w-3xl py-10 md:py-14">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand">Transfer of ownership · {t.number}</p>
      <h1 ref={head} tabIndex={-1} className="mt-1 text-[clamp(1.9rem,1.5rem+1.4vw,2.6rem)] leading-tight text-brand-deep outline-none">
        {t.stage === 'declined' ? 'You told us the sale is not right' : at === 0 ? `${seller} sold you ${t.horse}` : at === 5 ? `${t.horse} is now in your name` : 'Thank you, your part is done'}
      </h1>
      {t.stage === 'declined'
        ? <div className="mt-5"><Note tone="warn">You said: “{t.declinedReason}”. {seller} has been told, and a registration specialist will contact you both.</Note></div>
        : at === 0
          ? <p className="mt-3 text-lg text-soft">Hello {t.buyer.name}. To put {t.horse} in your name, check the sale and sign. Then {seller} sends the {t.cert === 'lost' ? 'duplicate certificate affidavit' : 'certificate'} and AHA does the rest.</p>
          : <div className="mt-5"><Note tone="ok">{at === 1 ? `We told ${seller} it is their turn. You will get a notification when the ${t.cert === 'lost' ? 'affidavit' : 'certificate'} arrives.` : at === 5 ? 'AHA recorded you as the owner. Keep this page for your records.' : `${seller} sent the ${t.cert === 'lost' ? 'affidavit' : 'certificate'}. The transfer is with AHA Registry Services.`}</Note></div>}

      <section aria-label="Progress" className="mt-6 rounded-2xl border border-rule bg-white p-5">
        <ol>{track.map(([title, text, state], i) => (
          <li key={title} className="relative flex gap-4 pb-5 last:pb-0">
            {i < track.length - 1 && <span className={`absolute left-[13px] top-7 h-[calc(100%-1.75rem)] w-0.5 ${state === 'done' ? 'bg-brand' : 'bg-rule'}`} aria-hidden />}
            <span className={`relative grid size-7 shrink-0 place-items-center rounded-full ${state === 'done' ? 'bg-brand text-white' : state === 'now' ? 'border-2 border-brand bg-white text-brand' : 'border-2 border-rule bg-white text-soft'}`}>{state === 'done' ? <Check size={14} strokeWidth={3} aria-hidden /> : <CircleDot size={12} aria-hidden />}</span>
            <span className="min-w-0"><b className={`block ${state === 'next' ? 'text-soft' : ''}`}>{title}</b><span className="text-sm text-soft">{text}</span></span>
          </li>))}</ol>
      </section>

      <section aria-label="The sale" className="mt-6 rounded-2xl border border-rule bg-white p-5">
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {[['Horse', `${t.horse}, ${t.reg}`], ['Seller', names(t.sellers)], ['Buyer', t.buyer.name], ['Date of sale', fmt(t.saleDate)], ['AHA Owner Number', t.buyer.number || 'New: AHA creates one for you'], ['Certificate', t.cert === 'lost' ? 'Lost: a duplicate is issued' : 'Original, the seller sends it']].map(([k, v]) => (
            <div key={k}><dt className="text-sm text-soft">{k}</dt><dd className="font-semibold">{v}</dd></div>
          ))}
        </dl>
        <p className="mt-3 border-t border-rule pt-3 text-sm text-soft">The seller paid the transfer fee. There is nothing for you to pay.</p>
      </section>

      {at > 0 && t.stage !== 'declined' && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <Card title="You sent" icon={FileText}><DocList docs={t.buyerDocs} empty="No documents: your signature was enough." /></Card>
          <Card title="From the seller" icon={FileUp}><DocList docs={t.sellerDocs} empty={`Waiting for ${seller}.`} /></Card>
        </div>
      )}

      {at === 0 && t.stage !== 'declined' && (declining
        ? <section className="mt-6 space-y-3">
          <label className="block font-semibold">What is not right?<textarea rows={3} value={reason} onChange={(e) => { setReason(e.target.value); setErrs({}) }} className="field mt-1 font-normal" placeholder="For example: I did not buy this horse, or the date of sale is wrong." /></label>
          <Err msg={errs.reason} />
          <div className="flex flex-wrap gap-3"><button type="button" onClick={decline} className="btn-solid">Send to the seller and AHA</button><button type="button" onClick={() => setDeclining(false)} className="btn-line">Back</button></div>
        </section>
        : <motion.div initial={false} className="mt-8 space-y-8">
          <section className="space-y-4">
            <h2 className="text-2xl text-brand-deep">1. Your details</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-rule p-4"><p className="text-sm text-soft">Name on the new certificate</p><p className="font-semibold">{t.buyer.name}</p><p className="mt-1 text-sm text-soft">Wrong name? Choose “This isn’t right” below.</p></div>
              <label className="block font-semibold">Phone<input inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setErrs({}) }} aria-invalid={!!errs.phone} className={`field mt-1 font-normal ${errs.phone ? '!border-[#b3142b]' : ''}`} /><Err msg={errs.phone} /></label>
            </div>
            <label className="block font-semibold">Mailing address<input autoComplete="street-address" value={addr} onChange={(e) => { setAddr(e.target.value); setErrs({}) }} aria-invalid={!!errs.addr} placeholder="Street, city, state, ZIP, country" className={`field mt-1 font-normal ${errs.addr ? '!border-[#b3142b]' : ''}`} /><span className="mt-1 block text-sm font-normal text-soft">The new Certificate of Registration is mailed here.</span><Err msg={errs.addr} /></label>
          </section>
          <section className="space-y-5">
            <h2 className="text-2xl text-brand-deep">2. Documents <span className="text-lg text-soft">(optional)</span></h2>
            {BUYER_NEEDS.map((n) => <FileField key={n.kind} need={n} t={t} doc={docs[n.kind]} error={errs[n.kind]} onDoc={(d) => { setDocs({ ...docs, [n.kind]: d }); setErrs({}) }} />)}
          </section>
          <section className="space-y-4">
            <h2 className="text-2xl text-brand-deep">3. Sign</h2>
            <Signature who={t.buyer.name} agree={agree} onAgree={(v) => { setAgree(v); setErrs({}) }} sig={sig} onSig={(v) => { setSig(v); setErrs({}) }} errs={errs} text={statement} />
          </section>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={send} className="btn-solid"><Send size={18} aria-hidden />Send to {seller.split(' ')[0]}</button>
            <button type="button" onClick={() => { setDeclining(true); setErrs({}) }} className="btn-line">This isn’t right</button>
          </div>
        </motion.div>)}

      <p className="mt-10 border-t border-rule pt-5 text-sm text-soft">Questions? Registry Services: 303.696.4500, option 2, or <a className="font-semibold text-brand underline" href="mailto:info@arabianhorses.org">info@arabianhorses.org</a>. {sample.email.toLowerCase() === t.buyer.email.toLowerCase() && <Link to="/account" className="inline-flex items-center gap-1 font-semibold text-brand hover:underline">My account<ArrowRight size={14} aria-hidden /></Link>}</p>
    </div>
  )
}
