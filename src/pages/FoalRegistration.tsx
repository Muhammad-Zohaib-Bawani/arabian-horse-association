// Foal registration interview, built from "AHA Registration Application Interview Flow".
// Runs on sample horses and owners only; nothing is sent or charged.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  AlertTriangle, ArrowLeft, Bell, Clock, Copy, Eraser, ExternalLink, Inbox, XCircle, Signature as Signature_, Type, Upload, ArrowRight, Camera, Check, CheckCircle2, Dna, FileUp, Info, Mail, PenLine, Search, Send, ShoppingCart, Sparkles, Trash2, X,
} from 'lucide-react'
import { useTitle } from '../lib'
import { sample, useMode } from './accountMode'
import { createRequests, emailFor, getRequest, ROLE_LABEL, statement, updateRequest, useRequests, type SignRequest, type SignRole } from './signRequests'
import { emblem } from '../data/logo'
import { advanceTransfer } from './transfers'

/* ---------- sample registry data ---------- */

type Breed = 'PB' | 'HA' | 'AA' | 'TB' | 'QH'
type Horse = { name: string; reg: string; color: string; breed: Breed; sex: 'mare' | 'stallion'; owners: [string, string][]; report?: Record<string, [string, string[]]> }
const BREED: Record<Breed, string> = { PB: 'Purebred Arabian', HA: 'Half-Arabian', AA: 'Anglo-Arabian', TB: 'Thoroughbred (Jockey Club)', QH: 'Quarter Horse' }
const ME = sample.name

const HORSES: Horse[] = [
  { name: 'DESERT ROSE AF', reg: 'AHR*612034', color: 'Grey', breed: 'PB', sex: 'mare', owners: [['2019-03-01', ME]] },
  { name: 'DESERT ROSALIND', reg: 'AHR*609112', color: 'Bay', breed: 'PB', sex: 'mare', owners: [['2018-06-10', ME]] },
  { name: 'MOONLIGHT SONATA', reg: 'AHR*598877', color: 'Chestnut', breed: 'PB', sex: 'mare', owners: [['2014-05-10', 'Casey Morgan'], ['2025-11-01', ME]] },
  { name: 'STARLIT DANCER', reg: 'JC 1503318', color: 'Chestnut', breed: 'TB', sex: 'mare', owners: [['2017-01-01', 'Avery Lane']] },
  { name: 'PRAIRIE BELLE', reg: 'AQHA 5822190', color: 'Palomino', breed: 'QH', sex: 'mare', owners: [['2020-02-02', ME]] },
  { name: 'ATLAS OF THE SANDS', reg: 'AHR*590001', color: 'Grey', breed: 'PB', sex: 'stallion', owners: [['2012-01-01', 'Silver Ridge Arabians']], report: { 'DESERT ROSE AF': ['Artificial Insemination', ['2025-04-14', '2025-04-16']] } },
  { name: 'EMBER KNIGHT', reg: 'AHR*601555', color: 'Chestnut', breed: 'PB', sex: 'stallion', owners: [['2016-08-01', ME]], report: { 'MOONLIGHT SONATA': ['Natural (Hand) Service', ['2025-03-22']] } },
  { name: 'NOBLE QUEST', reg: 'AHR*579420', color: 'Bay', breed: 'PB', sex: 'stallion', owners: [['2010-04-04', 'Taylor Quinn']] },
  { name: 'GOLDEN HALO', reg: 'HA 0712345', color: 'Palomino', breed: 'HA', sex: 'stallion', owners: [['2019-09-09', ME]] },
]
const TAKEN: [string, string][] = [
  ...HORSES.map((h) => [h.name, 'registered'] as [string, string]), ['AL AMEERA', 'registered'], ['MAGIC MOMENT', 'registered'], ['BINT BAHRAIN', 'registered'],
  ['SAND DANCER', 'pending foal'], ['ROYAL EMBER', 'pending foal'],
]

const METHODS = ['Natural (Hand) Service', 'Artificial Insemination', 'Pasture Breeding', 'Transported Semen', 'Foreign semen imported']
const PB_COLORS = ['Bay', 'Grey', 'Chestnut', 'Black', 'Roan']
const CROSS_COLORS = [...PB_COLORS, 'Black Bay', 'Brown', 'Liver Chestnut', 'Buckskin', 'Palomino', 'Dun', 'Champagne', 'Grullo', 'White']
const PATTERNS = ['Solid', 'Blanket', 'Blanket Roan', 'Blanket Snowflake', 'Leopard', 'Leopard Blanket', 'Leopard Roan', 'Overo', 'Overo Roan', 'Overo Snowflake', 'Overo Tovero', 'Roan', 'Sabino', 'Sabino Overo', 'Sabino Roan', 'Snowflake', 'Snowflake Roan', 'Tobiano', 'Tobiano Blanket', 'Tobiano Roan', 'Tovero', 'Tovero Roan']
const SIDES = ['Front', 'Back', 'Left', 'Right'] as const
const HOOVES = ['Left front', 'Right front', 'Left hind', 'Right hind'] as const
const FEES: [number, string, number, number][] = [[6, 'Birth to 6 months', 100, 155], [12, '6 to 12 months', 115, 170], [24, '12 to 24 months', 190, 245], [Infinity, 'After 24 months', 350, 405]]

export const todayISO = () => new Date().toISOString().slice(0, 10)
export const fmt = (d: string) => (d ? new Date(`${d}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '')
const usd = (n: number) => `$${n.toLocaleString('en-US')}`
const days = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 864e5)
const ownerAt = (h: Horse | null, date: string) => (h ? [...h.owners].reverse().find(([since]) => !date || since <= date)?.[1] ?? h.owners[0][1] : '')
const nameKey = (s: string) => s.toUpperCase().replace(/[\s-]/g, '')

function foalBreed(dam: Horse | null, sire: Horse | null): Breed | null {
  if (!dam || !sire) return null
  if (dam.breed === 'PB' && sire.breed === 'PB') return 'PB'
  const other = dam.breed === 'PB' ? sire.breed : sire.breed === 'PB' ? dam.breed : null
  if (!other) return null
  return other === 'TB' || other === 'AA' ? 'AA' : 'HA'
}
function feeFor(foaling: string) {
  const months = foaling ? (Date.now() - new Date(foaling).getTime()) / (864e5 * 30.44) : 0
  return FEES.find(([max]) => months < max)!
}
function nameProblem(name: string) {
  const n = name.trim().toUpperCase()
  if (!n) return 'Enter a name.'
  if (!/^[A-Z -]+$/.test(n)) return 'Use letters, spaces and hyphens only: no numbers or other characters.'
  if (n.length > 21) return `That is ${n.length} characters. The limit is 21 letters and spaces.`
  const hit = TAKEN.find(([t]) => nameKey(t) === nameKey(n))
  if (hit) return `${hit[0]} is already ${hit[1] === 'registered' ? 'a registered horse' : 'a pending foal'}. Names may sound alike but must be spelled differently; spaces do not count.`
  return ''
}

/* ---------- form state ---------- */

type Photo = { url: string; file: string }
type SigMode = 'type' | 'draw' | 'upload'
export type Sig = { mode: SigMode; text: string; drawn: string; img: string; file: string }
export const newSig = (): Sig => ({ mode: 'type', text: '', drawn: '', img: '', file: '' })
export function sigProblem(s: Sig, who = ME) {
  if (s.mode === 'type') return s.text.trim().toLowerCase() === who.toLowerCase() ? '' : s.text.trim() ? `The typed name must match the account holder exactly: ${who}.` : `Type your full name, ${who}.`
  if (s.mode === 'draw') return s.drawn ? '' : 'Draw your signature in the box.'
  return s.img ? '' : 'Upload or take a photo of your signature.'
}
export const sigLabel = (s: Sig) => (s.mode === 'type' ? `typed (${s.text.trim()})` : s.mode === 'draw' ? 'drawn' : 'uploaded photo')
const blank = {
  foaling: '', dam: null as Horse | null, damOk: false, sire: null as Horse | null, sireOk: false,
  method: '', serial: '', foreignDoc: '', dates: [''] as string[], usedReport: false,
  name: '', color: '', pattern: 'Solid', sex: '', gelding: '',
  foalingChoice: '', transferTo: '', attestFoaling: false, sigFoaling: newSig(),
  breedingChoice: '', breeder: '', attestBreeding: false, sigBreeding: newSig(),
  sireSign: false, sigSire: newSig(),
  dna: 'email', dnaEmail: sample.email, dnaAddress: `${sample.name}\n${sample.address[0]}\n${sample.address[1]}, CO ${sample.address[3]}`,
  photos: {} as Partial<Record<(typeof SIDES)[number], Photo>>, certPhoto: '', markings: '', hooves: {} as Partial<Record<(typeof HOOVES)[number], string>>,
  chip: null as boolean | null, chips: [''] as string[],
}
type Form = typeof blank
export type Errors = Record<string, string>

type Step = { id: string; group: string; title: string; when?: (f: Form) => boolean }
const STEPS: Step[] = [
  { id: 'foaling', group: 'Foal and parents', title: 'Foaling date' },
  { id: 'dam', group: 'Foal and parents', title: 'Dam' },
  { id: 'sire', group: 'Foal and parents', title: 'Sire' },
  { id: 'method', group: 'Breeding', title: 'Breeding method' },
  { id: 'dates', group: 'Breeding', title: 'Service dates' },
  { id: 'name', group: 'Name and description', title: 'Name request' },
  { id: 'color', group: 'Name and description', title: 'Body color' },
  { id: 'sex', group: 'Name and description', title: 'Sex' },
  { id: 'gelding', group: 'Name and description', title: 'Gelding date', when: (f) => f.sex === 'Gelding' },
  { id: 'damFoaling', group: 'Owners and signatures', title: 'Dam owner at foaling' },
  { id: 'attestFoaling', group: 'Owners and signatures', title: 'Foal owner attestation', when: (f) => f.foalingChoice === 'me' },
  { id: 'damBreeding', group: 'Owners and signatures', title: 'Dam owner at breeding' },
  { id: 'attestBreeding', group: 'Owners and signatures', title: 'Breeder attestation', when: (f) => f.breedingChoice === 'me' },
  { id: 'sireOwner', group: 'Owners and signatures', title: 'Sire owner at breeding' },
  { id: 'dna', group: 'DNA and identification', title: 'DNA kit' },
  { id: 'markings', group: 'DNA and identification', title: 'Markings and photos' },
  { id: 'chip', group: 'DNA and identification', title: 'Microchip' },
  { id: 'review', group: 'Review and fees', title: 'Review and fees' },
]

function validate(id: string, f: Form, breed: Breed | null): Errors {
  const e: Errors = {}, now = todayISO(), firstService = [...f.dates].filter(Boolean).sort()[0] ?? ''
  if (id === 'foaling') {
    if (!f.foaling) e.foaling = 'Enter the foaling date.'
    else if (f.foaling > now) e.foaling = 'The foaling date cannot be in the future.'
  }
  if (id === 'dam' && !(f.dam && f.damOk)) e.dam = f.dam ? 'Confirm this is the right dam, or search again.' : 'Find and choose the dam.'
  if (id === 'sire') {
    if (!(f.sire && f.sireOk)) e.sire = f.sire ? 'Confirm this is the right sire, or search again.' : 'Find and choose the sire.'
    else if (!breed) e.sire = 'At least one parent must be a registered Purebred Arabian for the foal to be registered with AHA.'
  }
  if (id === 'method') {
    if (!f.method) e.method = 'Choose how the mare was bred.'
    if (f.method === 'Transported Semen' && !/^[A-Z0-9-]{5,}$/i.test(f.serial.trim())) e.serial = 'Enter the Transported/Stored Semen Certificate serial number.'
    if (f.method === 'Foreign semen imported' && !f.foreignDoc) e.foreignDoc = 'Upload a scan of the foreign breeding document.'
  }
  if (id === 'dates') {
    const ds = f.dates.filter(Boolean)
    if (!ds.length) e.dates = 'Enter at least one service date.'
    else if (ds.some((d) => f.foaling && d >= f.foaling)) e.dates = 'Service dates must be before the foaling date.'
  }
  if (id === 'name') { const p = nameProblem(f.name); if (p) e.name = p }
  if (id === 'color') {
    if (!f.color) e.color = 'Choose the body color.'
    else if (f.color === 'Grey' && f.dam?.color !== 'Grey' && f.sire?.color !== 'Grey') e.color = 'A grey foal needs at least one grey parent, and neither parent is grey.'
    else if (f.dam?.color === 'Chestnut' && f.sire?.color === 'Chestnut' && !/Chestnut/.test(f.color)) e.color = 'Two chestnut parents produce a chestnut foal.'
    if (breed !== 'PB' && !f.pattern) e.pattern = 'Choose a pattern, or Solid.'
  }
  if (id === 'sex' && !f.sex) e.sex = 'Choose the sex.'
  if (id === 'gelding') {
    if (!f.gelding) e.gelding = 'Enter the gelding date.'
    else if (f.gelding > now) e.gelding = 'The gelding date cannot be in the future.'
    else if (f.foaling && f.gelding < f.foaling) e.gelding = 'The gelding date cannot be before the foaling date.'
  }
  if (id === 'damFoaling') {
    if (!f.foalingChoice) e.foalingChoice = 'Choose one.'
    if (f.foalingChoice === 'transfer' && !f.transferTo.trim()) e.transferTo = 'Enter who the foal transfers to.'
  }
  if (id === 'attestFoaling' || id === 'attestBreeding') {
    const k = id === 'attestFoaling' ? 'Foaling' : 'Breeding'
    if (!f[`attest${k}`]) e.attest = 'You must agree to continue.'
    const p = sigProblem(f[`sig${k}`]); if (p) e.sig = p
  }
  if (id === 'damBreeding') {
    if (!f.breedingChoice) e.breedingChoice = 'Choose one.'
    if (f.breedingChoice === 'designate' && !f.breeder.trim()) e.breeder = 'Enter who will be listed as breeder.'
  }
  if (id === 'sireOwner' && f.method !== 'Transported Semen' && ownerAt(f.sire, firstService) === ME) {
    if (!f.sireSign) e.attest = 'Confirm you owned the sire at the time of breeding.'
    const p = sigProblem(f.sigSire); if (p) e.sig = p
  }
  if (id === 'dna') {
    if (f.dna === 'email' && !/^\S+@\S+\.\S+$/.test(f.dnaEmail)) e.dna = 'Enter the email address for the DNA kit.'
    if (f.dna === 'mail' && f.dnaAddress.trim().split('\n').length < 3) e.dna = 'Enter a full mailing address: name, street, city and postal code.'
  }
  if (id === 'markings') {
    const missing = SIDES.filter((s) => !f.photos[s])
    if (missing.length) e.photos = `Add a photo of the ${missing.join(', ').toLowerCase()}.`
    else if (!f.certPhoto) e.certPhoto = 'Choose the photo for the certificate.'
  }
  if (id === 'chip') {
    if (f.chip === null) e.chip = 'Choose yes or no.'
    if (f.chip && f.chips.some((c) => !/^\d{9,15}$/.test(c.trim()))) e.chips = 'Microchip numbers are 9 to 15 digits.'
  }
  return e
}

/* ---------- small pieces ---------- */

export const Err = ({ msg, id }: { msg?: string; id?: string }) => (msg ? <p id={id} role="alert" className="mt-2 flex gap-2 text-[0.95rem] text-[#b3142b]"><AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden />{msg}</p> : null)
export const Note = ({ children, tone = 'info' }: { children: React.ReactNode; tone?: 'info' | 'ok' | 'warn' }) => {
  const c = tone === 'ok' ? 'bg-[#e6f4ec] text-[#1d4d2f]' : tone === 'warn' ? 'bg-[#fdf1e3] text-[#6b3a06]' : 'bg-brand-tint'
  const I = tone === 'ok' ? CheckCircle2 : tone === 'warn' ? AlertTriangle : Info
  return <div className={`flex gap-3 rounded-xl p-4 text-[0.95rem] ${c}`}><I size={20} className={`mt-0.5 shrink-0 ${tone === 'info' ? 'text-brand' : ''}`} aria-hidden /><div className="min-w-0">{children}</div></div>
}
export function Options({ name, value, options, onChange, cols = 'sm:grid-cols-2', render }: { name: string; value: string; options: string[]; onChange: (v: string) => void; cols?: string; render?: (o: string) => React.ReactNode }) {
  return (
    <div role="radiogroup" className={`grid gap-3 ${cols}`}>
      {options.map((o) => (
        <label key={o} className={`relative flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 transition-colors ${value === o ? 'border-brand bg-brand-tint' : 'border-rule hover:border-brand-pale'}`}>
          <input type="radio" name={name} value={o} checked={value === o} onChange={() => onChange(o)} className="sr-only" />
          <span className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${value === o ? 'border-brand bg-brand text-white' : 'border-rule'}`}>{value === o && <Check size={12} strokeWidth={3} aria-hidden />}</span>
          <span className="min-w-0 font-medium">{render ? render(o) : o}</span>
        </label>
      ))}
    </div>
  )
}
export function Signature({ agree, onAgree, sig, onSig, errs, text, who = ME }: { agree: boolean; onAgree: (v: boolean) => void; sig: Sig; onSig: (v: Sig) => void; errs: Errors; text: string; who?: string }) {
  const touch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
  const tabs: [SigMode, string, typeof PenLine][] = [['type', 'Type', Type], ['draw', 'Draw', Signature_], ['upload', 'Upload', Upload]]
  const pick = (file?: File) => { if (file) onSig({ ...sig, img: URL.createObjectURL(file), file: file.name }) }
  return (
    <div className="space-y-4">
      <blockquote className="rounded-2xl border-l-4 border-brand bg-brand-tint p-5 text-[1.02rem] leading-relaxed">{text}</blockquote>
      <label className="flex cursor-pointer items-start gap-3 font-medium"><input type="checkbox" checked={agree} onChange={(e) => onAgree(e.target.checked)} className="mt-1 size-5 shrink-0 accent-[var(--brand)]" />Yes, I certify the statement above.</label>
      <Err msg={errs.attest} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_12rem]">
        <div className="min-w-0">
          <p className="font-semibold">Electronic signature</p>
          <p className="text-sm text-soft">Signing as <b className="text-ink">{who}</b>. Type, draw or upload your signature.</p>
          <div role="tablist" aria-label="How to sign" className="mt-2 inline-flex rounded-full border border-rule p-1">
            {tabs.map(([m, l, I]) => (
              <button key={m} type="button" role="tab" aria-selected={sig.mode === m} onClick={() => onSig({ ...sig, mode: m })} className={`relative inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors ${sig.mode === m ? 'text-white' : 'text-soft hover:text-brand'}`}>
                {sig.mode === m && <motion.span layoutId={`sigtab-${text.length}`} className="absolute inset-0 rounded-full bg-brand" transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }} />}
                <I size={16} className="relative" aria-hidden /><span className="relative">{l}</span>
              </button>
            ))}
          </div>
          <div role="tabpanel" className="mt-3">
            {sig.mode === 'type' && <>
              <span className="relative block"><PenLine size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-soft" aria-hidden /><input aria-label="Type your full name" value={sig.text} onChange={(e) => onSig({ ...sig, text: e.target.value })} placeholder={who} aria-invalid={!!errs.sig} className={`field !mt-0 pl-10 text-xl italic ${errs.sig ? '!border-[#b3142b]' : ''}`} style={{ fontFamily: 'var(--font-display)' }} /></span>
              {sig.text.trim() && sig.text.trim().toLowerCase() === who.toLowerCase() && <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1d6b3a]"><CheckCircle2 size={15} aria-hidden />Name matches {who === ME ? 'your account' : 'the request'}</p>}
            </>}
            {sig.mode === 'draw' && <SignaturePad value={sig.drawn} onChange={(drawn) => onSig({ ...sig, drawn })} invalid={!!errs.sig} />}
            {sig.mode === 'upload' && (sig.img
              ? <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-rule p-3"><img src={sig.img} alt="Your uploaded signature" className="h-24 max-w-[16rem] rounded-lg bg-white object-contain" /><div className="min-w-0 flex-1"><p className="truncate font-semibold">{sig.file}</p><button type="button" onClick={() => onSig({ ...sig, img: '', file: '' })} className="mt-1 font-semibold text-brand underline underline-offset-4">Replace</button></div></div>
              : <div className={`grid gap-3 ${touch ? 'sm:grid-cols-2' : ''}`}>
                {touch && <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-brand bg-brand-tint p-4 text-center font-semibold text-brand"><Camera size={26} aria-hidden />Take a photo<span className="text-sm font-normal text-soft">Sign on paper, then photograph it</span><input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} /></label>}
                <label className={`flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed p-4 text-center font-semibold transition hover:border-brand hover:bg-brand-tint ${errs.sig ? 'border-[#b3142b]' : 'border-rule'}`}><FileUp size={26} className="text-brand" aria-hidden />{touch ? 'Choose from photos' : 'Upload an image of your signature'}<span className="text-sm font-normal text-soft">PNG or JPG, on a plain background</span><input type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} /></label>
              </div>)}
          </div>
        </div>
        <div><p className="font-semibold">Signature date</p><p className="text-sm text-soft">Set automatically</p><p className="mt-1 flex min-h-12 items-center rounded-xl bg-brand-tint px-3">{fmt(todayISO())}</p></div>
      </div>
      <Err msg={errs.sig} />
    </div>
  )
}

/** A pad you can sign on with a finger, stylus or mouse. Saves the drawing as a PNG data URL. */
function SignaturePad({ value, onChange, invalid }: { value: string; onChange: (img: string) => void; invalid: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), drawing = useRef(false), last = useRef<[number, number] | null>(null), [empty, setEmpty] = useState(!value)
  useEffect(() => {
    const c = ref.current!, ratio = window.devicePixelRatio || 1, { width, height } = c.getBoundingClientRect()
    c.width = width * ratio; c.height = height * ratio
    const ctx = c.getContext('2d')!
    ctx.scale(ratio, ratio); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 2.6; ctx.strokeStyle = '#1f1a2b'
    if (value) { const im = new Image(); im.onload = () => ctx.drawImage(im, 0, 0, width, height); im.src = value }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const at = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => { const r = e.currentTarget.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => { e.currentTarget.setPointerCapture(e.pointerId); drawing.current = true; last.current = at(e); move(e) }
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || !last.current) return
    const ctx = e.currentTarget.getContext('2d')!, p = at(e)
    ctx.lineWidth = e.pointerType === 'pen' && e.pressure ? 1.4 + e.pressure * 2.6 : 2.6
    ctx.beginPath(); ctx.moveTo(...last.current); ctx.lineTo(...p); ctx.stroke(); last.current = p; if (empty) setEmpty(false)
  }
  const up = () => { if (!drawing.current) return; drawing.current = false; last.current = null; onChange(ref.current!.toDataURL('image/png')) }
  const clear = () => { const c = ref.current!; c.getContext('2d')!.clearRect(0, 0, c.width, c.height); setEmpty(true); onChange('') }
  return (
    <div>
      <div className={`relative overflow-hidden rounded-2xl border-2 bg-white ${invalid && empty ? 'border-[#b3142b]' : 'border-rule'}`}>
        <canvas ref={ref} aria-label="Signature pad: draw your signature with a finger, stylus or mouse" role="img" className="block h-44 w-full cursor-crosshair touch-none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} />
        <span className="pointer-events-none absolute inset-x-6 bottom-10 border-b border-dashed border-rule" aria-hidden />
        {empty && <span className="pointer-events-none absolute inset-0 grid place-items-center text-soft">Sign here</span>}
        <span className="pointer-events-none absolute bottom-3 left-6 text-xs text-soft" aria-hidden>✕</span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-3 text-sm">
        <span className="text-soft">Use your finger, a stylus or the mouse.</span>
        <button type="button" onClick={clear} disabled={empty} className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 font-semibold text-brand hover:bg-brand-tint disabled:opacity-40"><Eraser size={16} aria-hidden />Clear</button>
      </div>
    </div>
  )
}
function HorseSearch({ sex, horse, ok, onPick, onConfirm, error }: { sex: Horse['sex']; horse: Horse | null; ok: boolean; onPick: (h: Horse | null) => void; onConfirm: (v: boolean) => void; error?: string }) {
  const [q, setQ] = useState(''), [similar, setSimilar] = useState('')
  const pool = HORSES.filter((h) => h.sex === sex)
  const words = (similar || q).toUpperCase().split(/\s+/).filter((w) => w.length >= 3)
  const list = similar
    ? pool.filter((h) => h.name !== similar && words.some((w) => h.name.split(' ').some((p) => p.startsWith(w.slice(0, 3)))))
    : q.trim() ? pool.filter((h) => `${h.name} ${h.reg}`.toUpperCase().includes(q.trim().toUpperCase())) : []
  if (horse) {
    return (
      <div className="space-y-4">
        <div className={`rounded-2xl border-2 p-5 ${ok ? 'border-[#1d6b3a] bg-[#f1f9f4]' : 'border-brand bg-brand-tint'}`}>
          <p className="text-sm font-semibold uppercase tracking-wide text-soft">{sex === 'mare' ? 'Dam' : 'Sire'}</p>
          <p className="font-display text-2xl text-brand-deep">{horse.name}</p>
          <dl className="mt-2 grid gap-x-6 gap-y-1 text-[0.97rem] sm:grid-cols-3">
            <div><dt className="text-sm text-soft">Registration number</dt><dd className="font-semibold">{horse.reg}</dd></div>
            <div><dt className="text-sm text-soft">Color</dt><dd className="font-semibold">{horse.color}</dd></div>
            <div><dt className="text-sm text-soft">Breed</dt><dd className="font-semibold">{BREED[horse.breed]}</dd></div>
          </dl>
        </div>
        {ok
          ? <div className="flex flex-wrap items-center gap-3"><span className="inline-flex items-center gap-2 font-semibold text-[#1d6b3a]"><CheckCircle2 size={20} aria-hidden />Confirmed</span><button type="button" onClick={() => { onPick(null); onConfirm(false) }} className="font-semibold text-brand underline underline-offset-4">Choose a different {sex === 'mare' ? 'dam' : 'sire'}</button></div>
          : <div><p className="font-semibold">Is this the correct {sex === 'mare' ? 'dam' : 'sire'}?</p>
            <div className="mt-2 flex flex-wrap gap-3"><button type="button" className="btn-solid" onClick={() => onConfirm(true)}><Check size={18} aria-hidden />Yes, that's correct</button><button type="button" className="btn-line" onClick={() => { setSimilar(horse.name); setQ(''); onPick(null) }}>No, show similar names</button></div></div>}
        <Err msg={error} />
      </div>
    )
  }
  return (
    <div>
      <label className="block font-semibold">Search by registered name or number
        <span className="relative mt-1 block"><Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-soft" aria-hidden /><input type="search" value={q} onChange={(e) => { setQ(e.target.value); setSimilar('') }} placeholder={sex === 'mare' ? 'e.g. DESERT ROSE' : 'e.g. ATLAS'} className="field !mt-0 pl-10 font-normal uppercase" autoComplete="off" /></span>
      </label>
      {similar && <p className="mt-3 text-soft">Horses with names like <b>{similar}</b>:</p>}
      <ul className="mt-3 space-y-2" aria-live="polite">
        {list.map((h) => (
          <li key={h.reg}><button type="button" onClick={() => { onPick(h); setSimilar('') }} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border border-rule bg-white p-4 text-left transition hover:border-brand hover:bg-brand-tint">
            <span className="min-w-0 flex-1 font-semibold">{h.name}</span><span className="text-sm text-soft">{h.reg} · {h.color} · {BREED[h.breed]}</span><ArrowRight size={18} className="text-brand" aria-hidden />
          </button></li>
        ))}
        {(q.trim() || similar) && !list.length && <li className="rounded-2xl border border-dashed border-rule p-4 text-soft">No {sex === 'mare' ? 'mares' : 'stallions'} match. Check the spelling, or try the registration number.</li>}
      </ul>
      {!q && !similar && <p className="mt-3 text-sm text-soft">Sample registry: try {pool.slice(0, 3).map((h) => h.name).join(', ')}.</p>}
      <Err msg={error} />
    </div>
  )
}

/* ---------- the interview ---------- */

type Signer = { name: string; role: SignRole }
type CartItem = { name: string; breed: Breed; foaling: string; fee: number; extras: [string, number][]; signers: Signer[]; dam: string; sire: string; method: string; dates: string[] }
const signerText = (s: Signer) => `${s.name} (${ROLE_LABEL[s.role].replace('Recorded owner of the ', '').replace(' at ', ' owner at ')})`

export function FoalRegistrationPage() {
  useTitle('Register a foal')
  const { mode } = useMode(), member = mode === 'member'
  const [f, setF] = useState<Form>(blank), [at, setAt] = useState('foaling'), [errs, setErrs] = useState<Errors>({}), [dir, setDir] = useState(1)
  const [cart, setCart] = useState<CartItem[]>([]), [view, setView] = useState<'form' | 'cart' | 'paid'>('form'), [sent, setSent] = useState<string[]>([])
  const head = useRef<HTMLHeadingElement>(null)
  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setF((p) => ({ ...p, [k]: v })); setErrs({}) }
  const breed = foalBreed(f.dam, f.sire)
  const steps = useMemo(() => STEPS.filter((s) => !s.when || s.when(f)), [f])
  const i = Math.max(0, steps.findIndex((s) => s.id === at)), step = steps[i]
  const groups = [...new Set(STEPS.map((s) => s.group))]
  const firstService = [...f.dates].filter(Boolean).sort()[0] ?? ''
  const damFoalingOwner = ownerAt(f.dam, f.foaling), damBreedingOwner = ownerAt(f.dam, firstService), sireOwner = ownerAt(f.sire, firstService)
  const report = f.sire?.report?.[f.dam?.name ?? '']
  const [, ageLabel, memberFee, otherFee] = feeFor(f.foaling)
  const fee = member ? memberFee : otherFee
  const extras: [string, number][] = [...(f.breedingChoice === 'designate' ? [['Breeder designation', 15] as [string, number]] : []), ...(f.foalingChoice === 'transfer' ? [['Transfer of foal', 15] as [string, number]] : [])]
  const signers = [
    damFoalingOwner !== ME && { name: damFoalingOwner, role: 'foaling' },
    damBreedingOwner !== ME && damBreedingOwner !== damFoalingOwner && { name: damBreedingOwner, role: 'breeding' },
    f.method !== 'Transported Semen' && sireOwner !== ME && { name: sireOwner, role: 'sire' },
  ].filter(Boolean) as Signer[]

  useEffect(() => { head.current?.focus({ preventScroll: true }) }, [at, view])
  const jump = (id: string) => { setDir(steps.findIndex((s) => s.id === id) < i ? -1 : 1); setErrs({}); setAt(id); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const next = () => {
    const e = validate(step.id, f, breed)
    setErrs(e)
    if (Object.keys(e).length) { requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid=true], [role=alert]')?.scrollIntoView({ block: 'center', behavior: 'smooth' })); return }
    const n = steps[i + 1]
    if (n) jump(n.id)
  }
  const back = () => steps[i - 1] && jump(steps[i - 1].id)
  // the first step that still fails validation, so review can't be reached by skipping ahead
  const firstBad = steps.find((s) => s.id !== 'review' && Object.keys(validate(s.id, f, breed)).length)
  const reachable = (id: string) => !firstBad || steps.findIndex((s) => s.id === id) <= steps.findIndex((s) => s.id === firstBad.id)

  const addToCart = () => {
    setCart((c) => [...c, { name: f.name.trim().toUpperCase(), breed: breed!, foaling: f.foaling, fee, extras, signers, dam: f.dam!.name, sire: f.sire!.name, method: f.method, dates: f.dates.filter(Boolean).sort() }])
    setView('cart'); window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const another = () => { setF(blank); setAt('foaling'); setErrs({}); setView('form') }
  // paying sends each other owner an email asking them to sign
  const pay = () => {
    setSent(createRequests(cart.flatMap((c) => c.signers.map((s) => ({
      foal: c.name, breed: BREED[c.breed], foaling: c.foaling, dam: c.dam, sire: c.sire, method: c.method, dates: c.dates,
      applicant: ME, applicantNumber: sample.number, applicantEmail: sample.email, signer: s.name, email: emailFor(s.name), role: s.role,
    })))))
    setView('paid'); window.scrollTo({ top: 0 })
  }
  const total = cart.reduce((s, c) => s + c.fee + c.extras.reduce((a, [, n]) => a + n, 0), 0)

  const photo = (side: (typeof SIDES)[number]) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return
    setF((p) => ({ ...p, photos: { ...p.photos, [side]: { url: URL.createObjectURL(file), file: file.name } }, certPhoto: p.certPhoto || side })); setErrs({})
  }

  if (view !== 'form') {
    return (
      <div className="max-w-3xl">
        <h1 ref={head} tabIndex={-1} className="text-[clamp(1.9rem,1.5rem+1.4vw,2.6rem)] leading-tight text-brand-deep outline-none">{view === 'paid' ? 'Applications submitted' : 'Registration cart'}</h1>
        {view === 'paid' && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-5 space-y-4">
            <Note tone="ok"><p className="font-semibold">Thank you. In the live system your payment would be taken here.</p><p>This preview takes no payment and sends nothing.</p></Note>
            <ol className="space-y-3">
              {[['Payment received', 'Your applications are paid and queued for the registration team.'], ['DNA kit sent', f.dna === 'mail' ? 'The DNA kit and hair sample envelope go out by mail. Kits are held until payment.' : 'The DNA kit and hair sample envelope are emailed to you. Kits are held until payment.'], ['eKit file sent to the lab', 'The lab is told to expect each foal’s sample.'], ['Signatures collected', 'Owners who still need to sign get an email request.']].map(([t, d], n) => (
                <li key={t} className="flex gap-4 rounded-2xl border border-rule bg-white p-4"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand font-semibold text-white">{n + 1}</span><span><b className="block">{t}</b><span className="text-soft">{d}</span></span></li>
              ))}
            </ol>
          </motion.div>
        )}
        <ul className="mt-6 space-y-3">
          {cart.map((c, n) => (
            <li key={n} className="rounded-2xl border border-rule bg-white p-5">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1"><p className="font-display text-xl text-brand-deep">{c.name}</p><p className="text-sm text-soft">{BREED[c.breed]} · foaled {fmt(c.foaling)}</p></div>
                <p className="font-display text-2xl tabular-nums text-brand-deep">{usd(c.fee + c.extras.reduce((a, [, x]) => a + x, 0))}</p>
                {view === 'cart' && <button type="button" aria-label={`Remove ${c.name}`} onClick={() => setCart(cart.filter((_, j) => j !== n))} className="grid size-11 place-items-center rounded-full text-soft hover:bg-brand-tint hover:text-[#b3142b]"><Trash2 size={18} aria-hidden /></button>}
              </div>
              {c.extras.length > 0 && <p className="mt-2 text-sm text-soft">Includes {c.extras.map(([l, x]) => `${l.toLowerCase()} ${usd(x)}`).join(', ')}</p>}
              {c.signers.length > 0 && view === 'cart' && <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-[#fdf1e3] px-3 py-1 text-sm text-[#6b3a06]"><Send size={14} aria-hidden />{view === 'cart' ? 'Will need signatures from' : 'Waiting on signatures'}: {c.signers.map(signerText).join('; ')}</p>}
            </li>
          ))}
          {!cart.length && <li className="rounded-2xl border border-dashed border-rule p-6 text-center text-soft">Your cart is empty.</li>}
        </ul>
        {view === 'cart' && (
          <>
            <div className="mt-5 flex items-baseline justify-between border-t border-rule pt-4"><span className="font-semibold">Total{member ? ' (member rates)' : ''}</span><span className="font-display text-3xl tabular-nums text-brand-deep">{usd(total)}</span></div>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" disabled={!cart.length} onClick={pay} className="btn-solid disabled:opacity-50"><ShoppingCart size={18} aria-hidden />Pay {usd(total)}</button>
              <button type="button" onClick={another} className="btn-line">Register another foal</button>
            </div>
            <p className="mt-3 text-sm text-soft">You can add several foals before paying. DNA kits are sent, and other owners are emailed to sign, once payment is made.</p>
          </>
        )}
        {view === 'paid' && sent.length > 0 && <SignatureRequests ids={sent} />}
        {view === 'paid' && <div className="mt-6 flex flex-wrap gap-3"><button type="button" onClick={() => { setCart([]); setSent([]); another() }} className="btn-solid">Register another foal</button><Link to="/account" className="btn-line">Back to my account</Link></div>}
      </div>
    )
  }

  const body: Record<string, React.ReactNode> = {
    foaling: <>
      <label className="block max-w-xs font-semibold">Foaling date<input type="date" max={todayISO()} value={f.foaling} onChange={(e) => set('foaling', e.target.value)} aria-invalid={!!errs.foaling} className={`field mt-1 font-normal ${errs.foaling ? '!border-[#b3142b]' : ''}`} /></label>
      <Err msg={errs.foaling} />
      {f.foaling && !errs.foaling && f.foaling <= todayISO() && <div className="mt-4"><Note>Applying now falls in the <b>{ageLabel.toLowerCase()}</b> fee band: {usd(memberFee)} for members, {usd(otherFee)} for non-members. Registering sooner costs less.</Note></div>}
    </>,
    dam: <HorseSearch sex="mare" horse={f.dam} ok={f.damOk} onPick={(h) => setF((p) => ({ ...p, dam: h, damOk: false, usedReport: false }))} onConfirm={(v) => set('damOk', v)} error={errs.dam} />,
    sire: <>
      <HorseSearch sex="stallion" horse={f.sire} ok={f.sireOk} onPick={(h) => setF((p) => ({ ...p, sire: h, sireOk: false, usedReport: false }))} onConfirm={(v) => set('sireOk', v)} error={errs.sire} />
      {f.dam && f.sire && f.sireOk && breed && <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-5 rounded-2xl bg-brand p-5 text-white">
        <p className="text-sm uppercase tracking-[0.14em] text-white/75">This foal will be registered as</p><p className="mt-1 font-display text-3xl">{BREED[breed]}</p>
        <p className="mt-1 text-white/80">{BREED[f.dam.breed]} dam × {BREED[f.sire.breed]} sire</p>
      </motion.div>}
    </>,
    method: <>
      {report && <div className="mb-5"><Note><p><b>Stallion report on file</b> for {f.sire?.name} × {f.dam?.name}: {report[0]}, {report[1].map(fmt).join(' and ')}.</p>
        {f.usedReport ? <p className="mt-2 inline-flex items-center gap-2 font-semibold text-[#1d6b3a]"><Check size={16} aria-hidden />Using the stallion report</p> : <button type="button" onClick={() => setF((p) => ({ ...p, method: report[0], dates: [...report[1]], usedReport: true }))} className="btn-solid mt-3">Confirm the report</button>}</Note></div>}
      <Options name="method" value={f.method} options={METHODS} onChange={(v) => setF((p) => ({ ...p, method: v, usedReport: false }))} />
      <Err msg={errs.method} />
      <AnimatePresence initial={false}>
        {f.method === 'Transported Semen' && <motion.div key="ts" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden"><label className="mt-5 block max-w-sm font-semibold">Transported/Stored Semen Certificate serial number<input value={f.serial} onChange={(e) => set('serial', e.target.value.toUpperCase())} aria-invalid={!!errs.serial} className={`field mt-1 font-normal ${errs.serial ? '!border-[#b3142b]' : ''}`} /></label><Err msg={errs.serial} /></motion.div>}
        {f.method === 'Foreign semen imported' && <motion.div key="fs" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
          <div className="mt-5 space-y-3"><label className={`flex cursor-pointer flex-wrap items-center gap-3 rounded-2xl border-2 border-dashed p-5 transition hover:border-brand ${errs.foreignDoc ? 'border-[#b3142b]' : 'border-rule'}`}><FileUp size={24} className="text-brand" aria-hidden /><span className="min-w-0 flex-1"><b className="block">{f.foreignDoc || 'Upload the foreign breeding document'}</b><span className="text-sm text-soft">PDF or image scan</span></span><input type="file" accept=".pdf,image/*" className="sr-only" onChange={(e) => set('foreignDoc', e.target.files?.[0]?.name ?? '')} /></label>
            <Err msg={errs.foreignDoc} /><p className="text-sm text-soft">A registration specialist checks the document for authenticity before the application is approved.</p></div>
        </motion.div>}
      </AnimatePresence>
    </>,
    dates: <>
      {f.usedReport && <div className="mb-4"><Note tone="ok">Filled in from the stallion report. Change them if they are wrong.</Note></div>}
      <ul className="space-y-3">
        {f.dates.map((d, n) => (
          <li key={n} className="flex items-end gap-2">
            <label className="block font-semibold">Service date {f.dates.length > 1 ? n + 1 : ''}<input type="date" max={f.foaling || todayISO()} value={d} onChange={(e) => set('dates', f.dates.map((x, j) => (j === n ? e.target.value : x)))} className="field mt-1 font-normal" /></label>
            {f.dates.length > 1 && <button type="button" aria-label={`Remove service date ${n + 1}`} onClick={() => set('dates', f.dates.filter((_, j) => j !== n))} className="grid size-12 place-items-center rounded-xl text-soft hover:bg-brand-tint hover:text-[#b3142b]"><X size={18} aria-hidden /></button>}
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => set('dates', [...f.dates, ''])} className="mt-3 font-semibold text-brand underline underline-offset-4">Add another date</button>
      <Err msg={errs.dates} />
      {firstService && f.foaling && (() => { const g = days(firstService, f.foaling); return g > 0 && (g < 300 || g > 380) ? <div className="mt-4"><Note tone="warn">That is {g} days from first service to foaling. Most Arabian pregnancies last 320 to 370 days, so check the dates.</Note></div> : null })()}
    </>,
    name: <>
      <label className="block max-w-lg font-semibold">First-choice name
        <input value={f.name} maxLength={30} onChange={(e) => set('name', e.target.value.toUpperCase())} aria-invalid={!!errs.name} aria-describedby="name-rules" className={`field mt-1 font-normal uppercase tracking-wide ${errs.name ? '!border-[#b3142b]' : ''}`} autoComplete="off" />
      </label>
      {(() => {
        const n = f.name.trim(), p = n ? nameProblem(n) : ''
        return (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm" aria-live="polite">
            <span className={`rounded-full px-3 py-1 font-semibold ${n.length > 21 ? 'bg-[#fbe9eb] text-[#b3142b]' : 'bg-brand-tint text-brand'}`}>{n.length} / 21</span>
            {n && !p && <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e6f4ec] px-3 py-1 font-semibold text-[#1d6b3a]"><CheckCircle2 size={15} aria-hidden />Available</span>}
          </div>
        )
      })()}
      <Err msg={errs.name} />
      <ul id="name-rules" className="mt-4 grid gap-2 text-[0.95rem] text-soft sm:grid-cols-2">
        {['Up to 21 letters and spaces', 'Hyphens allowed, no numbers or symbols', 'Must differ from every registered and pending horse', 'Spaces do not count: ALAMEERA matches AL AMEERA'].map((r) => <li key={r} className="flex gap-2"><Check size={16} className="mt-1 shrink-0 text-brand" aria-hidden />{r}</li>)}
      </ul>
    </>,
    color: <>
      <p className="mb-3 text-soft">{breed === 'PB' ? 'Purebred Arabians have one coat color.' : `${breed ? BREED[breed] : 'Crossbred'} foals have a coat color and can have a pattern.`} Parents: dam {f.dam?.color.toLowerCase()}, sire {f.sire?.color.toLowerCase()}.</p>
      <Options name="color" value={f.color} cols="grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" onChange={(v) => set('color', v)}
        options={breed === 'PB' ? PB_COLORS : [...CROSS_COLORS, ...(breed === 'AA' && f.dam?.color === 'Palomino' && f.sire?.color === 'Palomino' ? ['Cremello'] : [])]} />
      <Err msg={errs.color} />
      {breed !== 'PB' && <label className="mt-5 block max-w-sm font-semibold">Pattern<select value={f.pattern} onChange={(e) => set('pattern', e.target.value)} className="field mt-1 font-normal">{PATTERNS.map((p) => <option key={p}>{p}</option>)}</select></label>}
      <Err msg={errs.pattern} />
    </>,
    sex: <><Options name="sex" value={f.sex} options={['Mare', 'Stallion', 'Gelding']} cols="sm:grid-cols-3" onChange={(v) => set('sex', v)} /><Err msg={errs.sex} /></>,
    gelding: <><label className="block max-w-xs font-semibold">Gelding date<input type="date" min={f.foaling} max={todayISO()} value={f.gelding} onChange={(e) => set('gelding', e.target.value)} aria-invalid={!!errs.gelding} className={`field mt-1 font-normal ${errs.gelding ? '!border-[#b3142b]' : ''}`} /></label><Err msg={errs.gelding} /></>,
    damFoaling: <>
      <OwnerCard label="Recorded owner of the dam on the foaling date" who={damFoalingOwner} why={`${f.dam?.name}, ${fmt(f.foaling)}`} />
      <Options name="foalingChoice" value={f.foalingChoice} cols="" onChange={(v) => set('foalingChoice', v)}
        options={damFoalingOwner === ME ? ['me', 'transfer'] : ['verify', 'transfer']}
        render={(o) => o === 'me' ? <><b className="block">That's me, and I'll be the first foal owner</b><span className="text-sm text-soft">You sign the foal owner attestation next.</span></>
          : o === 'verify' ? <><b className="block">Correct. {damFoalingOwner} will be the first foal owner</b><span className="text-sm text-soft">We email {damFoalingOwner} to sign.</span></>
            : <><b className="block">Correct, but the foal is being transferred</b><span className="text-sm text-soft">Adds a foal transfer ({usd(15)}).{damFoalingOwner !== ME ? ` ${damFoalingOwner} still signs as owner at foaling.` : ''}</span></>} />
      <Err msg={errs.foalingChoice} />
      {f.foalingChoice === 'transfer' && <><label className="mt-4 block max-w-sm font-semibold">Transfer the foal to<input value={f.transferTo} onChange={(e) => set('transferTo', e.target.value)} placeholder={damFoalingOwner === ME ? 'New owner’s name' : ME} className="field mt-1 font-normal" /></label>{damFoalingOwner !== ME && !f.transferTo && <button type="button" onClick={() => set('transferTo', ME)} className="mt-2 font-semibold text-brand underline underline-offset-4">Transfer to me</button>}<Err msg={errs.transferTo} /></>}
    </>,
    attestFoaling: <Signature agree={f.attestFoaling} onAgree={(v) => set('attestFoaling', v)} sig={f.sigFoaling} onSig={(v) => set('sigFoaling', v)} errs={errs}
      text="I certify as the Recorded Owner of Dam at time of foaling that the above listed pedigree and particulars are correct to the best of my knowledge and belief. I further agree that the foal will be subject to registration requirements as described in the AHA Handbook and that I will be the first recorded foal owner." />,
    damBreeding: <>
      <OwnerCard label="Recorded owner of the dam on the first service date" who={damBreedingOwner} why={`${f.dam?.name}, ${fmt(firstService)}`} />
      <Options name="breedingChoice" value={f.breedingChoice} cols="" onChange={(v) => set('breedingChoice', v)}
        options={damBreedingOwner === ME ? ['me', 'designate'] : ['verify', 'designate']}
        render={(o) => o === 'me' ? <><b className="block">That's me, list me as the breeder</b><span className="text-sm text-soft">You sign the breeder attestation next.</span></>
          : o === 'verify' ? <><b className="block">Correct. {damBreedingOwner} will be the breeder</b><span className="text-sm text-soft">We email {damBreedingOwner} to sign.</span></>
            : <><b className="block">Correct, but someone else is designated breeder</b><span className="text-sm text-soft">Adds a breeder designation ({usd(15)}), signed by {damBreedingOwner === ME ? 'you' : damBreedingOwner}.</span></>} />
      <Err msg={errs.breedingChoice} />
      {f.breedingChoice === 'designate' && <><label className="mt-4 block max-w-sm font-semibold">Designated breeder<input value={f.breeder} onChange={(e) => set('breeder', e.target.value)} className="field mt-1 font-normal" /></label>{damBreedingOwner !== ME && !f.breeder && <button type="button" onClick={() => set('breeder', ME)} className="mt-2 font-semibold text-brand underline underline-offset-4">Designate me</button>}<Err msg={errs.breeder} /></>}
    </>,
    attestBreeding: <Signature agree={f.attestBreeding} onAgree={(v) => set('attestBreeding', v)} sig={f.sigBreeding} onSig={(v) => set('sigBreeding', v)} errs={errs}
      text="I certify as the Recorded Owner of Dam at time of breeding that the above listed pedigree and particulars are correct to the best of my knowledge and belief. I further agree that the foal will be subject to registration requirements as described in the AHA Handbook and that I will be the recorded breeder of this foal." />,
    sireOwner: f.method === 'Transported Semen'
      ? <Note tone="ok"><p><b>No sire owner signature needed.</b> Transported semen certificate <b>{f.serial}</b> stands in for the stallion owner's signature, because stored semen can be used by any owner in the stallion's history who holds valid certificates.</p></Note>
      : <>
        <OwnerCard label="Recorded owner of the sire on the first service date" who={sireOwner} why={`${f.sire?.name}, ${fmt(firstService)}`} />
        {f.method === 'Foreign semen imported' && <div className="mb-4"><Note>The foreign breeding certificate you uploaded is checked alongside this signature.</Note></div>}
        {sireOwner === ME
          ? <Signature agree={f.sireSign} onAgree={(v) => set('sireSign', v)} sig={f.sigSire} onSig={(v) => set('sigSire', v)} errs={errs} text={`I certify that I was the recorded owner of ${f.sire?.name} at the time of breeding, and that this stallion was bred to ${f.dam?.name} on the dates given.`} />
          : <Note><p className="flex items-center gap-2 font-semibold"><Send size={16} aria-hidden />We'll ask {sireOwner} to sign</p><p>Once you pay, they get an email to confirm they owned {f.sire?.name} at the time of breeding. The application waits for their signature, and you can follow it after payment.</p></Note>}
      </>,
    dna: <>
      <p className="mb-4 flex items-center gap-2 font-semibold"><Dna size={20} className="text-brand" aria-hidden />A DNA sample is required for this registration.</p>
      <Options name="dna" value={f.dna} cols="sm:grid-cols-2" onChange={(v) => set('dna', v)} options={['email', 'mail']}
        render={(o) => o === 'email' ? <><b className="block">Email me the kit</b><span className="text-sm text-soft">DNA kit and hair sample envelope to print</span></> : <><b className="block">Mail me the kit</b><span className="text-sm text-soft">Sent to a postal address</span></>} />
      {f.dna === 'email'
        ? <label className="mt-4 block max-w-md font-semibold">Email address<span className="relative mt-1 block"><Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-soft" aria-hidden /><input type="email" value={f.dnaEmail} onChange={(e) => set('dnaEmail', e.target.value)} className="field !mt-0 pl-10 font-normal" /></span></label>
        : <label className="mt-4 block max-w-md font-semibold">Mailing address<textarea rows={4} value={f.dnaAddress} onChange={(e) => set('dnaAddress', e.target.value)} className="field mt-1 font-normal" /></label>}
      <Err msg={errs.dna} />
      <p className="mt-3 text-sm text-soft">The kit is sent once the registration is paid.</p>
    </>,
    markings: <>
      <p className="text-soft">Show any white markings, tattoos, brands or other identifying marks. Take each photo in daylight with the whole horse in frame, standing square.</p>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {SIDES.map((s) => {
          const p = f.photos[s]
          return (
            <div key={s} className="min-w-0">
              <label className={`group relative grid aspect-[4/3] cursor-pointer place-items-center overflow-hidden rounded-2xl border-2 transition ${p ? (f.certPhoto === s ? 'border-brand' : 'border-rule') : `border-dashed ${errs.photos ? 'border-[#b3142b]' : 'border-rule'} hover:border-brand hover:bg-brand-tint`}`}>
                {p ? <img src={p.url} alt={`${s} view`} className="absolute inset-0 size-full object-cover" /> : <span className="grid justify-items-center gap-1 text-center text-soft"><Camera size={26} className="text-brand" aria-hidden /><b className="text-ink">{s}</b><span className="text-xs">Add photo</span></span>}
                <input type="file" accept="image/*" aria-label={`${s} photo`} className="sr-only" onChange={photo(s)} />
                {p && <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2 text-sm font-semibold text-white">{s}</span>}
              </label>
              {p && <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm font-medium"><input type="radio" name="cert" checked={f.certPhoto === s} onChange={() => set('certPhoto', s)} className="accent-[var(--brand)]" />Use on certificate</label>}
            </div>
          )
        })}
      </div>
      <Err msg={errs.photos || errs.certPhoto} />
      <fieldset className="mt-6">
        <legend className="font-semibold">Hooves</legend>
        <p className="text-sm text-soft">Optional. Mark each hoof's color.</p>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {HOOVES.map((h) => (
            <div key={h} className="flex flex-wrap items-center gap-2 rounded-xl border border-rule p-3"><span className="w-24 shrink-0 text-sm font-semibold">{h}</span>
              {['Light', 'Dark', 'Partial colored'].map((c) => <button key={c} type="button" aria-pressed={f.hooves[h] === c} onClick={() => set('hooves', { ...f.hooves, [h]: f.hooves[h] === c ? '' : c })} className={`min-h-10 rounded-full border px-3 text-sm font-medium transition ${f.hooves[h] === c ? 'border-brand bg-brand text-white' : 'border-rule hover:border-brand'}`}>{c}</button>)}
            </div>
          ))}
        </div>
      </fieldset>
      <label className="mt-6 block font-semibold">Other markings (optional)<textarea rows={3} value={f.markings} onChange={(e) => set('markings', e.target.value)} placeholder="e.g. star and strip, left hind sock, freeze brand on neck" className="field mt-1 font-normal" /></label>
    </>,
    chip: <>
      <Options name="chip" value={f.chip === null ? '' : f.chip ? 'Yes' : 'No'} options={['Yes', 'No']} cols="sm:grid-cols-2" onChange={(v) => set('chip', v === 'Yes')} />
      <Err msg={errs.chip} />
      {f.chip && <div className="mt-4 space-y-3">{f.chips.map((c, n) => (
        <div key={n} className="flex items-end gap-2"><label className="block flex-1 font-semibold sm:max-w-sm">Microchip number {f.chips.length > 1 ? n + 1 : ''}<input inputMode="numeric" value={c} onChange={(e) => set('chips', f.chips.map((x, j) => (j === n ? e.target.value.replace(/\D/g, '').slice(0, 15) : x)))} className="field mt-1 font-normal tabular-nums" /></label>
          {f.chips.length > 1 && <button type="button" aria-label={`Remove microchip ${n + 1}`} onClick={() => set('chips', f.chips.filter((_, j) => j !== n))} className="grid size-12 place-items-center rounded-xl text-soft hover:bg-brand-tint"><X size={18} aria-hidden /></button>}</div>
      ))}<button type="button" onClick={() => set('chips', [...f.chips, ''])} className="font-semibold text-brand underline underline-offset-4">Add another microchip</button><Err msg={errs.chips} /></div>}
    </>,
    review: <Review f={f} breed={breed} steps={steps} jump={jump} fee={[ageLabel, fee, member]} extras={extras} pending={signers.map(signerText)} owners={[damFoalingOwner, damBreedingOwner, sireOwner]} onAdd={addToCart} />,
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand">Registration application</p>
          <h1 className="text-[clamp(1.9rem,1.5rem+1.4vw,2.6rem)] leading-tight text-brand-deep">Register a foal</h1>
        </div>
        {cart.length > 0 && <button type="button" onClick={() => setView('cart')} className="btn-line"><ShoppingCart size={18} aria-hidden />Cart ({cart.length})</button>}
      </div>
      <div className="grid gap-8 xl:grid-cols-[15rem_minmax(0,1fr)]">
        <nav aria-label="Application steps" className="xl:sticky xl:top-24 xl:self-start">
          <div className="xl:hidden">
            <div className="flex justify-between text-sm"><span className="font-semibold">{step.group}</span><span className="text-soft">Step {i + 1} of {steps.length}</span></div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-brand-tint"><motion.div className="h-full rounded-full bg-brand" animate={{ width: `${((i + 1) / steps.length) * 100}%` }} /></div>
          </div>
          <ol className="hidden space-y-4 xl:block">
            {groups.map((g) => {
              const inG = steps.filter((s) => s.group === g), cur = step.group === g, done = inG.every((s) => steps.indexOf(s) < i)
              return (
                <li key={g}>
                  <p className={`flex items-center gap-2 text-sm font-semibold ${cur ? 'text-brand' : done ? 'text-ink' : 'text-soft'}`}><span className={`grid size-6 place-items-center rounded-full text-xs ${done ? 'bg-brand text-white' : cur ? 'border-2 border-brand' : 'border-2 border-rule'}`}>{done ? <Check size={13} strokeWidth={3} aria-hidden /> : groups.indexOf(g) + 1}</span>{g}</p>
                  {cur && <ul className="ml-3 mt-2 space-y-0.5 border-l-2 border-rule pl-3">
                    {inG.map((s) => <li key={s.id}><button type="button" disabled={!reachable(s.id)} onClick={() => jump(s.id)} aria-current={s.id === at ? 'step' : undefined} className={`w-full rounded-lg px-2 py-1.5 text-left text-sm transition ${s.id === at ? 'bg-brand-tint font-semibold text-brand' : 'text-soft hover:text-brand disabled:hover:text-soft'}`}>{s.title}</button></li>)}
                  </ul>}
                </li>
              )
            })}
          </ol>
        </nav>
        <div className="min-w-0">
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.section key={at} custom={dir} initial={{ opacity: 0, x: dir * 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -16, transition: { duration: 0.12 } }} transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-3xl border border-rule bg-white p-5 shadow-[0_18px_40px_-30px_var(--brand)] md:p-8" aria-labelledby="step-title">
              <p className="text-sm text-soft">{step.group}</p>
              <h2 id="step-title" ref={head} tabIndex={-1} className="mb-5 text-2xl text-brand-deep outline-none md:text-[1.75rem]">{PROMPT[step.id] ?? step.title}</h2>
              <form noValidate onSubmit={(e) => { e.preventDefault(); next() }}>
                {body[step.id]}
                {step.id !== 'review' && (
                  <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-rule pt-5">
                    {i > 0 && <button type="button" onClick={back} className="btn-line"><ArrowLeft size={18} aria-hidden />Back</button>}
                    <button className="btn-solid ml-auto">Continue<ArrowRight size={18} aria-hidden /></button>
                  </div>
                )}
              </form>
            </motion.section>
          </AnimatePresence>
          <p className="mt-4 flex items-center gap-2 text-sm text-soft"><Sparkles size={15} aria-hidden />Preview with sample horses and owners. Nothing is sent, saved or charged.</p>
        </div>
      </div>
    </>
  )
}

const PROMPT: Record<string, string> = {
  foaling: "What is the foal's foaling date?", dam: "Who is the foal's dam?", sire: "Who is the foal's sire?", method: 'How was the mare bred?', dates: 'What were the breeding service dates?',
  name: 'What is your first-choice name for this foal?', color: "What is the foal's body color?", sex: "What is the foal's sex?", gelding: 'What was the gelding date?',
  damFoaling: 'Who owned the dam when the foal was born?', attestFoaling: 'Foal owner attestation', damBreeding: 'Who owned the dam when she was bred?', attestBreeding: 'Breeder attestation',
  sireOwner: 'Who owned the sire when the mare was bred?', dna: 'How should we send the DNA kit?', markings: 'Markings and identification', chip: 'Has this foal been microchipped?', review: 'Review your application',
}

function OwnerCard({ label, who, why }: { label: string; who: string; why: string }) {
  const me = who === ME
  return (
    <div className="mb-5 flex flex-wrap items-center gap-4 rounded-2xl border border-rule p-4">
      <span className={`grid size-12 place-items-center rounded-full font-display text-lg ${me ? 'bg-brand text-white' : 'bg-brand-tint text-brand'}`} aria-hidden>{who.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>
      <div className="min-w-0 flex-1"><p className="text-sm text-soft">{label}</p><p className="text-lg font-semibold">{who}{me && <span className="ml-2 rounded-full bg-brand-tint px-2 py-0.5 align-middle text-xs font-semibold text-brand">You</span>}</p><p className="text-sm text-soft">From AHA ownership records: {why}</p></div>
    </div>
  )
}

function Review({ f, breed, steps, jump, fee, extras, pending, owners, onAdd }: {
  f: Form; breed: Breed | null; steps: Step[]; jump: (id: string) => void; fee: [string, number, boolean]; extras: [string, number][]; pending: string[]; owners: string[]; onAdd: () => void
}) {
  const bad = steps.filter((s) => s.id !== 'review' && Object.keys(validate(s.id, f, breed)).length)
  const rows: [string, string, React.ReactNode][] = [
    ['foaling', 'Foaling date', fmt(f.foaling)],
    ['sire', 'Breed', breed ? BREED[breed] : ''],
    ['dam', 'Dam', `${f.dam?.name} (${f.dam?.reg})`], ['sire', 'Sire', `${f.sire?.name} (${f.sire?.reg})`],
    ['method', 'Breeding', `${f.method}${f.method === 'Transported Semen' ? `, certificate ${f.serial}` : ''}${f.foreignDoc ? `, ${f.foreignDoc}` : ''}`],
    ['dates', 'Service dates', f.dates.filter(Boolean).map(fmt).join(', ')],
    ['name', 'Name', <b key="n" className="tracking-wide">{f.name}</b>], ['color', 'Color', `${f.color}${breed !== 'PB' && f.pattern !== 'Solid' ? `, ${f.pattern}` : ''}`],
    ['sex', 'Sex', `${f.sex}${f.sex === 'Gelding' ? `, gelded ${fmt(f.gelding)}` : ''}`],
    ...(f.foalingChoice === 'me' ? [['attestFoaling', 'Foal owner signature', `Signed by you, ${sigLabel(f.sigFoaling)}`] as [string, string, React.ReactNode]] : []),
    ...(f.breedingChoice === 'me' ? [['attestBreeding', 'Breeder signature', `Signed by you, ${sigLabel(f.sigBreeding)}`] as [string, string, React.ReactNode]] : []),
    ['damFoaling', 'Foal owner', f.foalingChoice === 'transfer' ? `${owners[0]}, transferring to ${f.transferTo}` : owners[0]],
    ['damBreeding', 'Breeder', f.breedingChoice === 'designate' ? `${f.breeder} (designated by ${owners[1]})` : owners[1]],
    ['sireOwner', 'Sire owner signature', f.method === 'Transported Semen' ? 'Not needed: transported semen certificate' : owners[2] === ME ? `Signed by you, ${sigLabel(f.sigSire)}` : `Requested from ${owners[2]}`],
    ['dna', 'DNA kit', f.dna === 'email' ? `Email to ${f.dnaEmail}` : 'By mail'],
    ['markings', 'Photos', `${Object.keys(f.photos).length} photos, ${f.certPhoto.toLowerCase()} view on certificate`],
    ['chip', 'Microchip', f.chip ? f.chips.join(', ') : 'None'],
  ]
  const total = fee[1] + extras.reduce((s, [, n]) => s + n, 0)
  return (
    <div className="space-y-6">
      {bad.length > 0 && <Note tone="warn"><p className="font-semibold">Some answers still need attention:</p><ul className="mt-1">{bad.map((s) => <li key={s.id}><button type="button" onClick={() => jump(s.id)} className="underline underline-offset-4">{s.title}</button></li>)}</ul></Note>}
      <dl className="divide-y divide-rule rounded-2xl border border-rule">
        {rows.map(([id, k, v], n) => (
          <div key={n} className="grid gap-1 px-4 py-3 sm:grid-cols-[11rem_minmax(0,1fr)_auto] sm:items-center">
            <dt className="text-sm text-soft">{k}</dt><dd className="min-w-0 [overflow-wrap:anywhere]">{v}</dd>
            <button type="button" onClick={() => jump(id)} className="justify-self-start text-sm font-semibold text-brand underline-offset-4 hover:underline sm:justify-self-end" aria-label={`Change ${k.toLowerCase()}`}>Change</button>
          </div>
        ))}
      </dl>
      {pending.length > 0 && <Note><p className="font-semibold">Signatures we'll request</p><p>{pending.join('; ')}. Each gets an email, and the application waits until they sign.</p></Note>}
      <div className="rounded-2xl bg-brand-tint p-5">
        <h3 className="text-xl text-brand-deep">Registration fee</h3>
        <p className="text-sm text-soft">Worked out from the foal's age today ({fee[0].toLowerCase()}) and {fee[2] ? 'member' : 'non-member'} rates.</p>
        <ul className="mt-3 space-y-1.5">
          <li className="flex justify-between gap-3"><span>{breed ? BREED[breed] : ''} registration</span><span className="tabular-nums font-semibold">{usd(fee[1])}</span></li>
          {extras.map(([l, n]) => <li key={l} className="flex justify-between gap-3"><span>{l}</span><span className="tabular-nums font-semibold">{usd(n)}</span></li>)}
        </ul>
        <div className="mt-3 flex items-baseline justify-between border-t border-brand-pale pt-3"><span className="font-semibold">Total</span><span className="font-display text-3xl tabular-nums text-brand-deep">{usd(total)}</span></div>
        {!fee[2] && <p className="mt-2 text-sm"><Link to="/account/membership" className="font-semibold text-brand underline underline-offset-4">Members pay {usd(55)} less</Link> on every foal registration.</p>}
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => jump(steps[steps.length - 2].id)} className="btn-line"><ArrowLeft size={18} aria-hidden />Back</button>
        <button type="button" disabled={bad.length > 0} onClick={onAdd} className="btn-solid ml-auto disabled:cursor-not-allowed disabled:opacity-50"><ShoppingCart size={18} aria-hidden />Add to cart</button>
      </div>
    </div>
  )
}

/* ---------- signature requests by email ---------- */

const signLink = (id: string) => `${window.location.origin}/sign/${id}`
const when = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '')
const STATUS: Record<SignRequest['status'], [string, string, typeof Clock]> = {
  sent: ['Waiting to sign', 'bg-[#fdf1e3] text-[#6b3a06]', Clock],
  signed: ['Signed', 'bg-[#e6f4ec] text-[#1d4d2f]', CheckCircle2],
  declined: ['Declined', 'bg-[#fbe9eb] text-[#8a1022]', XCircle],
}

/** After payment: each email request, its status, and the email itself. */
export function SignatureRequests({ ids }: { ids: string[] }) {
  const list = useRequests(ids), [open, setOpen] = useState<SignRequest | null>(null), [copied, setCopied] = useState('')
  const waiting = list.filter((r) => r.status === 'sent').length, sale = !!list[0]?.transfer
  const after = sale ? 'the transfer moves on to the AHA Registry once every signature is in' : 'applications are reviewed once every signature is in'
  const copy = (id: string) => { navigator.clipboard?.writeText(signLink(id)); setCopied(id); setTimeout(() => setCopied(''), 1600) }
  return (
    <section aria-labelledby="sig-req" className="mt-8">
      <h2 id="sig-req" className="text-2xl text-brand-deep">Signature requests</h2>
      <p className="mt-1 text-soft">{waiting ? `We emailed ${list.length === 1 ? 'the other owner' : `${list.length} owners`} to sign. Still waiting on ${waiting === 1 ? 'one signature' : `${waiting} signatures`}; ${after}.` : list.some((r) => r.status === 'declined') ? 'Every owner has answered. A declined request needs a registration specialist to follow up.' : `Every requested signature is in. Your ${sale ? 'transfer' : 'application'} moves on to AHA registration staff.`}</p>
      <ul className="mt-4 space-y-3">
        {list.map((r) => {
          const [label, tone, I] = STATUS[r.status]
          return (
            <li key={r.id} className="rounded-2xl border border-rule bg-white p-5">
              <div className="flex flex-wrap items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-tint font-display text-brand" aria-hidden>{r.signer.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{r.signer}</p>
                  <p className="text-sm text-soft">{ROLE_LABEL[r.role]} · {r.foal}</p>
                  <p className="text-sm text-soft">{r.email} · sent {when(r.sentAt)}{r.reminders ? ` · ${r.reminders} reminder${r.reminders > 1 ? 's' : ''}` : ''}</p>
                </div>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${tone}`}><I size={15} aria-hidden />{label}</span>
              </div>
              {r.status === 'signed' && <p className="mt-3 text-sm text-[#1d4d2f]">Signed {when(r.doneAt)}, {r.how}.</p>}
              {r.status === 'declined' && <p className="mt-3 text-sm text-[#8a1022]">Declined {when(r.doneAt)}{r.reason ? `: “${r.reason.replace(/[.!?]+$/, '')}”` : ''}. A registration specialist will contact you.</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => setOpen(r)} className="btn-line !min-h-10 !px-4 text-sm"><Mail size={16} aria-hidden />View email</button>
                {r.status === 'sent' && <>
                  <button type="button" onClick={() => updateRequest(r.id, { sentAt: new Date().toISOString(), reminders: r.reminders + 1 })} className="btn-line !min-h-10 !px-4 text-sm"><Bell size={16} aria-hidden />Send reminder</button>
                  <button type="button" onClick={() => copy(r.id)} className="btn-line !min-h-10 !px-4 text-sm">{copied === r.id ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}{copied === r.id ? 'Link copied' : 'Copy signing link'}</button>
                </>}
              </div>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-sm text-soft">Preview: emails are not really sent. Open “View email” to see what the owner receives and sign as them.</p>
      <AnimatePresence>{open && <EmailPreview r={open} onClose={() => setOpen(null)} />}</AnimatePresence>
    </section>
  )
}

/** The email an owner receives, shown in a simple mail window. */
function EmailPreview({ r, onClose }: { r: SignRequest; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    box.current?.focus()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])
  const role = r.role === 'sire' ? `owned the sire, ${r.sire},` : `owned the dam, ${r.dam},`, t = r.transfer
  const rows: [string, string][] = t
    ? [['Horse', `${r.foal}, ${r.breed}`], ['Registration', t.reg], ['Described as', `${t.color} ${t.sex.toLowerCase()}, foaled ${t.foaled}`], ['Sire × dam', `${r.sire || 'Unknown'} × ${r.dam || 'Unknown'}`], ['Date of sale', fmt(t.saleDate)], ['Buyer', t.buyer], ['You sign as', ROLE_LABEL[r.role]]]
    : [['Foal', `${r.foal}, ${r.breed}`], ['Foaled', fmt(r.foaling)], ['Dam', r.dam], ['Sire', r.sire], ['Breeding', `${r.method}, ${r.dates.map(fmt).join(', ')}`], ['You sign as', ROLE_LABEL[r.role]]]
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[70] grid place-items-center bg-ink/50 p-4" onClick={onClose}>
      <motion.div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Email to ${r.signer}`} initial={{ y: 16, scale: 0.98 }} animate={{ y: 0, scale: 1 }} exit={{ y: 16, scale: 0.98 }}
        onClick={(e) => e.stopPropagation()} className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl outline-none">
        <div className="flex items-center gap-3 border-b border-rule bg-mist px-5 py-3">
          <Inbox size={18} className="text-brand" aria-hidden /><span className="flex-1 font-semibold">Email preview</span>
          <button type="button" aria-label="Close" onClick={onClose} className="grid size-10 place-items-center rounded-full hover:bg-white"><X size={18} aria-hidden /></button>
        </div>
        <dl className="grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-1 border-b border-rule px-5 py-3 text-sm">
          <dt className="text-soft">From</dt><dd>AHA Registration &lt;registration@arabianhorses.org&gt;</dd>
          <dt className="text-soft">To</dt><dd>{r.signer} &lt;{r.email}&gt;</dd>
          <dt className="text-soft">Subject</dt><dd className="font-semibold">Your signature is needed: {t ? `transfer of ${r.foal}` : `foal registration for ${r.foal}`}</dd>
          <dt className="text-soft">Sent</dt><dd>{when(r.sentAt)}</dd>
        </dl>
        <div className="overflow-y-auto bg-mist p-4 sm:p-6">
          <article className="mx-auto max-w-lg overflow-hidden rounded-xl bg-white shadow-sm">
            <header className="flex items-center gap-3 bg-brand px-6 py-4 text-white">
              <svg viewBox={emblem.vb} aria-hidden="true" className="size-9"><path fill="currentColor" fillRule="evenodd" d={emblem.d} /></svg>
              <span className="font-display text-lg leading-tight">Arabian Horse<br />Association</span>
            </header>
            <div className="space-y-4 px-6 py-6 text-[0.98rem]">
              <p>Hello {r.signer},</p>
              {t
                ? <p><b>{r.applicant}</b> (AHA account {r.applicantNumber}) has asked AHA to transfer <b>{r.foal}</b> to <b>{t.buyer}</b>. AHA records list you as {r.role === 'coowner' ? 'a co-owner' : 'the recorded owner'} of this horse, so your signature is needed before the transfer can be recorded.</p>
                : <p><b>{r.applicant}</b> (AHA account {r.applicantNumber}) has applied to register the foal <b>{r.foal}</b>. AHA records show you {role} so your signature is needed before the application can be reviewed.</p>}
              <table className="w-full text-sm"><tbody>
                {rows.map(([k, v]) => (
                  <tr key={k} className="border-b border-rule last:border-0"><th scope="row" className="w-28 py-2 pr-3 text-left font-normal text-soft">{k}</th><td className="py-2">{v}</td></tr>
                ))}
              </tbody></table>
              <p className="text-center"><Link to={`/sign/${r.id}`} onClick={onClose} className="btn-solid">Review and sign</Link></p>
              <p className="text-sm text-soft">It takes about a minute. You can type, draw or upload your signature. If any detail is wrong, you can decline and tell us why.</p>
              <p className="text-sm text-soft">This link is for you only and expires in 30 days. If you were not expecting this email, contact AHA Registration at 303-696-4500.</p>
            </div>
            <footer className="border-t border-rule px-6 py-3 text-xs text-soft">Arabian Horse Association · 6030 Greenwood Plaza Blvd, Suite 100 · Greenwood Village, CO 80111</footer>
          </article>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-rule px-5 py-3">
          <a href={`/sign/${r.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-brand underline underline-offset-4"><ExternalLink size={16} aria-hidden />Open as {r.signer} in a new tab</a>
          <span className="text-sm text-soft">Sign there and this status updates here.</span>
        </div>
      </motion.div>
    </motion.div>
  )
}

/** The page the emailed link opens: the other owner reviews the application and signs or declines. */
export function SignRequestPage() {
  const { id = '' } = useParams()
  const [r] = useRequests([id]), [loaded] = useState(() => !!getRequest(id))
  useTitle(r ? `Sign for ${r.foal}` : 'Signature request')
  const t = r?.transfer
  const [agree, setAgree] = useState(false), [sig, setSig] = useState<Sig>(newSig), [errs, setErrs] = useState<Errors>({})
  const [declining, setDeclining] = useState(false), [reason, setReason] = useState('')
  const head = useRef<HTMLHeadingElement>(null)
  useEffect(() => { head.current?.focus({ preventScroll: true }) }, [r?.status])

  if (!r) return (
    <div className="wrap max-w-2xl py-16">
      <h1 className="text-4xl text-brand-deep">Signature request not found</h1>
      <p className="mt-3 text-soft">{loaded ? 'This request was removed.' : 'The link may have expired or been opened in a different browser. In this preview, requests only exist in the browser where the registration was paid.'}</p>
      <Link to="/" className="btn-line mt-6">Go to the home page</Link>
    </div>
  )

  const sign = () => {
    const e: Errors = {}
    if (!agree) e.attest = 'Tick the box to certify the statement.'
    const p = sigProblem(sig, r.signer); if (p) e.sig = p
    setErrs(e)
    if (Object.keys(e).length) return
    updateRequest(r.id, { status: 'signed', doneAt: new Date().toISOString(), how: sigLabel(sig) })
    if (r.transfer) advanceTransfer(r.transfer.number)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const decline = () => {
    if (!reason.trim()) { setErrs({ reason: 'Tell us what is wrong, so the applicant and AHA can fix it.' }); return }
    updateRequest(r.id, { status: 'declined', doneAt: new Date().toISOString(), reason: reason.trim() })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const done = r.status !== 'sent'

  return (
    <div className="wrap max-w-3xl py-10 md:py-14">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand">Signature request</p>
      <h1 ref={head} tabIndex={-1} className="mt-1 text-[clamp(1.9rem,1.5rem+1.4vw,2.6rem)] leading-tight text-brand-deep outline-none">
        {r.status === 'signed' ? 'Thank you, your signature is in' : r.status === 'declined' ? 'You declined this request' : t ? `Sign for the sale of ${r.foal}` : `Sign for the foal ${r.foal}`}
      </h1>
      {done
        ? <div className="mt-5"><Note tone={r.status === 'signed' ? 'ok' : 'warn'}>
          {r.status === 'signed'
            ? <p>You signed on {when(r.doneAt)}, {r.how}. {r.applicant} can see that you signed, and the {t ? 'transfer' : 'application'} moves on to AHA registration staff. You can close this page.</p>
            : <p>You declined on {when(r.doneAt)}: “{r.reason?.replace(/[.!?]+$/, '')}”. {r.applicant} has been told, and a registration specialist will follow up.</p>}
        </Note></div>
        : <p className="mt-3 text-lg text-soft">Hello {r.signer}. {t ? `${r.applicant} has asked AHA to transfer this horse to ${t.buyer}` : `${r.applicant} has applied to register this foal`}, and AHA records list you as the <b className="text-ink">{ROLE_LABEL[r.role].toLowerCase()}</b>. Please check the details, then sign.</p>}

      <section aria-label="Application details" className="mt-6 rounded-2xl border border-rule bg-white p-5">
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {(t
            ? [['Horse', r.foal], ['Registration', t.reg], ['Breed', r.breed], ['Described as', `${t.color} ${t.sex.toLowerCase()}, foaled ${t.foaled}`], ['Sire', r.sire || 'Unknown'], ['Dam', r.dam || 'Unknown'], ['Date of sale', fmt(t.saleDate)], ['Buyer', t.buyer], ['Recorded owners', t.sellers.join(' and ')], ['Requested by', `${r.applicant} (account ${r.applicantNumber})`]]
            : [['Foal name requested', r.foal], ['Breed', r.breed], ['Foaling date', fmt(r.foaling)], ['Applicant', `${r.applicant} (account ${r.applicantNumber})`], ['Dam', r.dam], ['Sire', r.sire], ['Breeding method', r.method], ['Service dates', r.dates.map(fmt).join(', ')]]).map(([k, v]) => (
            <div key={k}><dt className="text-sm text-soft">{k}</dt><dd className="font-semibold">{v}</dd></div>
          ))}
        </dl>
      </section>

      {!done && (declining
        ? <section className="mt-6 space-y-3">
          <h2 className="text-2xl text-brand-deep">Why can't you sign?</h2>
          <label className="block font-semibold">What is wrong<textarea rows={4} value={reason} onChange={(e) => { setReason(e.target.value); setErrs({}) }} placeholder={t ? 'For example: I did not sell this horse, or the date of sale is wrong.' : 'For example: I did not own the mare on that date, or the service dates are wrong.'} aria-invalid={!!errs.reason} className={`field mt-1 font-normal ${errs.reason ? '!border-[#b3142b]' : ''}`} /></label>
          <Err msg={errs.reason} />
          <div className="flex flex-wrap gap-3"><button type="button" onClick={decline} className="btn-solid">Decline request</button><button type="button" onClick={() => { setDeclining(false); setErrs({}) }} className="btn-line">Back to signing</button></div>
        </section>
        : <section className="mt-6">
          <h2 className="mb-3 text-2xl text-brand-deep">Your signature</h2>
          <Signature who={r.signer} agree={agree} onAgree={(v) => { setAgree(v); setErrs({}) }} sig={sig} onSig={(v) => { setSig(v); setErrs({}) }} errs={errs} text={statement(r)} />
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button type="button" onClick={sign} className="btn-solid"><Signature_ size={18} aria-hidden />Sign and submit</button>
            <button type="button" onClick={() => { setDeclining(true); setErrs({}) }} className="font-semibold text-brand underline underline-offset-4">Something is wrong, I can't sign</button>
          </div>
        </section>)}
      <p className="mt-8 text-sm text-soft">Preview: nothing is sent. Your answer is saved in this browser so the applicant's page can show it.</p>
    </div>
  )
}
