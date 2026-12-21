// Signature requests for foal registrations: when another owner must sign, AHA emails them a link.
// Preview only: requests live in this browser (localStorage); no email is actually sent.
import { useEffect, useState } from 'react'

export type SignRole = 'foaling' | 'breeding' | 'sire' | 'seller' | 'coowner'
export type SignStatus = 'sent' | 'signed' | 'declined'
export type SignRequest = {
  id: string; createdAt: string; sentAt: string; reminders: number
  foal: string; breed: string; foaling: string; dam: string; sire: string; method: string; dates: string[]
  applicant: string; applicantNumber: string; applicantEmail: string
  signer: string; email: string; role: SignRole
  status: SignStatus; doneAt?: string; how?: string; reason?: string
  /** Set on requests for a transfer of ownership; the foal fields then describe the horse being sold. */
  transfer?: { number: string; reg: string; buyer: string; sellers: string[]; saleDate: string; sex: string; color: string; foaled: number }
}

export const ROLE_LABEL: Record<SignRole, string> = {
  foaling: 'Recorded owner of the dam at foaling',
  breeding: 'Recorded owner of the dam at breeding',
  sire: 'Recorded owner of the sire at breeding',
  seller: 'Recorded owner (seller)',
  coowner: 'Recorded co-owner',
}

/** The statement the signer certifies, worded as on the applicant's own signature steps. */
export function statement(r: Pick<SignRequest, 'role' | 'dam' | 'sire' | 'foal' | 'transfer'>) {
  if (r.transfer) {
    const day = new Date(`${r.transfer.saleDate}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    return r.role === 'coowner'
      ? `I certify that I am a recorded co-owner of ${r.foal} (${r.transfer.reg}) and that I agree to its sale to ${r.transfer.buyer} on ${day}. I release my ownership in the horse and its registration to the buyer.`
      : `I certify that I am the recorded owner of ${r.foal} (${r.transfer.reg}), that I sold this horse to ${r.transfer.buyer} on ${day}, and that I transfer all my ownership in the horse and its registration to the buyer.`
  }
  if (r.role === 'sire') return `I certify that I was the recorded owner of ${r.sire} at the time of breeding, and that this stallion was bred to ${r.dam} on the dates given.`
  const at = r.role === 'foaling' ? 'foaling' : 'breeding'
  const then = r.role === 'foaling' ? 'I will be the first recorded foal owner' : 'I will be the recorded breeder of this foal'
  return `I certify as the Recorded Owner of Dam at time of ${at} that the above listed pedigree and particulars are correct to the best of my knowledge and belief. I further agree that the foal will be subject to registration requirements as described in the AHA Handbook and that ${then}.`
}

/** Sample owners have no email on file in the preview, so one is made from the name. */
export const emailFor = (name: string) => `${name.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '')}@example.com`

const KEY = 'aha-sign-requests', CHANGED = 'aha-sign-requests-changed'
const all = (): Record<string, SignRequest> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} } }
const save = (v: Record<string, SignRequest>) => { localStorage.setItem(KEY, JSON.stringify(v)); window.dispatchEvent(new Event(CHANGED)) }

export const getRequest = (id: string): SignRequest | undefined => all()[id]

export function createRequests(list: Omit<SignRequest, 'id' | 'createdAt' | 'sentAt' | 'reminders' | 'status'>[]) {
  const now = new Date().toISOString(), store = all()
  const made = list.map((r) => ({ ...r, id: crypto.randomUUID().slice(0, 13), createdAt: now, sentAt: now, reminders: 0, status: 'sent' as const }))
  made.forEach((r) => { store[r.id] = r })
  save(store)
  return made.map((r) => r.id)
}

export function updateRequest(id: string, patch: Partial<SignRequest>) {
  const store = all()
  if (!store[id]) return
  store[id] = { ...store[id], ...patch }
  save(store)
}

/** Live view of some requests: updates when they change here or in another tab. */
export function useRequests(ids: string[]) {
  const key = ids.join(',')
  const read = () => key.split(',').filter(Boolean).map(getRequest).filter(Boolean) as SignRequest[]
  const [list, setList] = useState(read)
  useEffect(() => {
    const sync = () => setList(read())
    sync()
    window.addEventListener(CHANGED, sync); window.addEventListener('storage', sync)
    return () => { window.removeEventListener(CHANGED, sync); window.removeEventListener('storage', sync) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return list
}
