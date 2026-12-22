// Transfers of ownership made in this preview. Kept in this browser (localStorage); nothing is sent.
import { useEffect, useState } from 'react'
import { REGISTRY, type RegHorse } from '../data/registry'
import { getRequest } from './signRequests'

// A seller-started sale first goes to the buyer (documents), then back to the seller (certificate), then on as before.
export type Stage = 'buyer' | 'seller' | 'signatures' | 'certificate' | 'review' | 'done' | 'declined'
export const ORDER: Stage[] = ['buyer', 'seller', 'signatures', 'certificate', 'review', 'done']
/** A file uploaded to a transfer. Small images and PDFs keep their contents so they can be opened; larger ones keep their name only. */
export type Doc = { kind: string; name: string; size: number; type: string; url?: string; at: string }
export type Transfer = {
  id: string; number: string; createdAt: string; role: 'seller' | 'buyer'
  reg: string; horse: string; sellers: string[]
  buyer: { name: string; email: string; number: string }
  saleDate: string; cert: 'original' | 'lost'; rush: boolean; member: boolean
  /** owners in between who bought the horse but never put it in their name, oldest first (the buyer bought from the last one) */
  chain?: { name: string; date: string }[]
  lines: [string, number][]; total: number; requestIds: string[]
  stage: Stage; certAt?: string; doneAt?: string
  /** set when the seller started it: the account to tell when the buyer has answered */
  seller?: { number: string; email: string; name: string }
  buyerDocs?: Doc[]; buyerAt?: string; buyerSig?: string; buyerAddress?: string; buyerPhone?: string
  sellerDocs?: Doc[]; sellerAt?: string; declinedReason?: string
}

const KEY = 'aha-transfers', CHANGED = 'aha-transfers-changed'
const all = (): Transfer[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') } catch { return [] } }
const save = (v: Transfer[]) => { localStorage.setItem(KEY, JSON.stringify(v)); window.dispatchEvent(new Event(CHANGED)) }

export const getTransfer = (id: string) => all().find((t) => t.id === id)
export function addTransfer(t: Omit<Transfer, 'id' | 'number' | 'createdAt'>) {
  const made: Transfer = { ...t, id: crypto.randomUUID().slice(0, 8), number: `T-${Date.now().toString().slice(-7)}`, createdAt: new Date().toISOString() }
  save([made, ...all()])
  return made
}
export function updateTransfer(id: string, patch: Partial<Transfer>) { save(all().map((t) => (t.id === id ? { ...t, ...patch } : t))) }

/** Live list: updates when a transfer changes here or in another tab. */
export function useTransfers() {
  const [list, setList] = useState(all)
  useEffect(() => {
    const sync = () => setList(all())
    window.addEventListener(CHANGED, sync); window.addEventListener('storage', sync)
    return () => { window.removeEventListener(CHANGED, sync); window.removeEventListener('storage', sync) }
  }, [])
  return list
}

/** Recorded owners after any finished transfer. */
export function ownersOf(h: RegHorse, list: Transfer[]) {
  const done = list.filter((t) => t.reg === h.reg && t.stage === 'done').sort((a, b) => (a.doneAt ?? '').localeCompare(b.doneAt ?? ''))
  return done.length ? [done[done.length - 1].buyer.name] : h.owners
}
export const pendingFor = (h: RegHorse, list: Transfer[]) => list.find((t) => t.reg === h.reg && t.stage !== 'done' && t.stage !== 'declined')
export const registry = (list: Transfer[]) => REGISTRY.map((h) => ({ ...h, owners: ownersOf(h, list) }))

/** Fee rule on arabianhorses.org from December 1, 2026: one flat transfer fee, by membership. */
export const FEE = { transfer: [35, 90], duplicate: [25, 80], rush: [50, 50] } as const

/** Where a transfer goes once both sides have sent their documents: wait for co-owners, then the certificate. */
export function afterDocs(t: Transfer): Stage {
  if (t.requestIds.some((id) => getRequest(id)?.status !== 'signed')) return 'signatures'
  return t.cert === 'lost' ? 'review' : 'certificate'
}

/** Once every owner has signed, the transfer waits for the certificate (or goes straight to review when it was lost). */
export function advanceTransfer(number: string) {
  const t = all().find((x) => x.number === number)
  if (!t || t.stage !== 'signatures') return
  if (t.requestIds.every((id) => getRequest(id)?.status === 'signed')) updateTransfer(t.id, { stage: t.cert === 'lost' ? 'review' : 'certificate' })
}
