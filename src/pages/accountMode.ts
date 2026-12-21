// Shared state for the member-area preview: the signed-in account and the member/non-member switch.
// Preview only: accounts made on "Create an account" are kept in this browser (localStorage), never sent anywhere.
import { createContext, useContext } from 'react'

export type Mode = 'guest' | 'member'
export type Account = { name: string; number: string; email: string; address: string[]; phones: [string, string, boolean][]; birth: string }

const DEMO: Account = {
  name: 'Jordan Rivera', number: '1000001', email: 'jordan.rivera@example.com',
  address: ['1200 Sample Ranch Rd', 'Denver', 'Colorado', '80202', 'United States'],
  phones: [['Mobile', '303 555 0142', true], ['Home', '', false]], birth: '04/12/1988',
}
/** Every account in this preview signs in with this temporary password. */
export const PREVIEW_PASSWORD = 'Abcd110#'
const ACCOUNTS = 'aha-preview-accounts', SESSION = 'aha-preview-session'

const stored = (): Record<string, Account> => { try { return JSON.parse(localStorage.getItem(ACCOUNTS) ?? '{}') } catch { return {} } }
const find = (number: string) => (number === DEMO.number ? DEMO : stored()[number])

/** Opens a new account with a fresh 7-digit account number. */
export function createAccount(a: Omit<Account, 'number'>): Account {
  const all = stored()
  let number = ''
  do number = String(1200000 + Math.floor(Math.random() * 800000)); while (all[number] || number === DEMO.number)
  const acc = { ...a, number }
  localStorage.setItem(ACCOUNTS, JSON.stringify({ ...all, [number]: acc }))
  return acc
}
/** Checks the account number and password; on success that account becomes the signed-in one. */
export function signIn(number: string, password: string) {
  const acc = find(number.trim())
  if (!acc || password !== PREVIEW_PASSWORD) return false
  sessionStorage.setItem(SESSION, acc.number)
  return true
}
export const signOut = () => { sessionStorage.removeItem(SESSION); sessionStorage.removeItem(MEMBERSHIP) }

/** The signed-in account, or the sample one when nobody has signed in. Read once per page load. */
export const sample: Account = (typeof window !== 'undefined' && find(sessionStorage.getItem(SESSION) ?? '')) || DEMO

/** A membership bought in this preview. Kept for the browser session, so the account stays a member on reload. */
export type Membership = {
  order: string; boughtAt: string; label: string; term: string; expires: string | null
  club: string | null; lines: [string, number][]; total: number
}
const MEMBERSHIP = 'aha-preview-membership'
export const storedMembership = (): Membership | null => { try { return JSON.parse(sessionStorage.getItem(MEMBERSHIP) ?? 'null') } catch { return null } }
export const storeMembership = (m: Membership | null) => (m ? sessionStorage.setItem(MEMBERSHIP, JSON.stringify(m)) : sessionStorage.removeItem(MEMBERSHIP))

export const ModeCtx = createContext<{ mode: Mode; setMode: (m: Mode) => void; membership: Membership | null; buy: (m: Membership) => void }>({ mode: 'guest', setMode: () => {}, membership: null, buy: () => {} })
export const useMode = () => useContext(ModeCtx)
