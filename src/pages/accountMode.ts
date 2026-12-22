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
/** A second built-in account, so a sale can be tested from both sides in any browser. */
const MOHSIN: Account = {
  name: 'Mohsin Test', number: '1234567', email: 'mohsin.test@example.com',
  address: ['1 Test Lane', 'Denver', 'Colorado', '80202', 'United States'],
  phones: [['Mobile', '303 555 0100', true], ['Home', '', false]], birth: '01/01/1990',
}
const BUILT_IN: Record<string, Account> = { [DEMO.number]: DEMO, [MOHSIN.number]: MOHSIN }
/** Every account in this preview signs in with this temporary password. */
export const PREVIEW_PASSWORD = 'Abcd110#'
const ACCOUNTS = 'aha-preview-accounts', SESSION = 'aha-preview-session'

const stored = (): Record<string, Account> => { try { return JSON.parse(localStorage.getItem(ACCOUNTS) ?? '{}') } catch { return {} } }
const find = (number: string) => BUILT_IN[number] ?? stored()[number]
const PASSWORDS = 'aha-preview-passwords'
const passwords = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(PASSWORDS) ?? '{}') } catch { return {} } }

/** Every account in this preview: the sample one and those made on "Create an account". */
export const allAccounts = (): Account[] => Object.values({ ...stored(), ...BUILT_IN })

/** The account with this number and email address, if both match. */
export function findAccount(number: string, email: string) {
  const acc = find(number.trim())
  return acc && acc.email.toLowerCase() === email.trim().toLowerCase() ? acc : undefined
}
/** Sets a new password for the account (kept in this browser only). */
export function setPassword(number: string, pw: string) { localStorage.setItem(PASSWORDS, JSON.stringify({ ...passwords(), [number]: pw })) }

// "Set your password" links emailed after sign up: one per new account, good for 48 hours, used once.
const SETUP = 'aha-preview-setup', SETUP_HOURS = 48
type Setup = { key: string; expires: number }
const setups = (): Record<string, Setup> => { try { return JSON.parse(localStorage.getItem(SETUP) ?? '{}') } catch { return {} } }
/** The link in the welcome email that lets a new account set its first password. */
export function setupLink(number: string) { const s = setups()[number]; return s ? `/login/set-password?account=${number}&key=${s.key}` : '' }
export const SETUP_LINK_HOURS = SETUP_HOURS
/** Whether a set-password link is good: 'ok', or why not. */
export function checkSetup(number: string, key: string): { state: 'ok' | 'used' | 'expired' | 'invalid'; acc?: Account } {
  const acc = find(number), s = setups()[number]
  if (!acc) return { state: 'invalid' }
  if (!s) return { state: passwords()[number] ? 'used' : 'invalid', acc }
  if (s.key !== key) return { state: 'invalid', acc }
  return { state: s.expires < Date.now() ? 'expired' : 'ok', acc }
}
/** Sets the first password from the emailed link; the link then stops working. */
export function finishSetup(number: string, pw: string) {
  setPassword(number, pw)
  const all = setups(); delete all[number]; localStorage.setItem(SETUP, JSON.stringify(all))
}

/** Opens a new account with a fresh 7-digit account number, and a link to set its password. */
export function createAccount(a: Omit<Account, 'number'>): Account {
  const all = stored()
  let number = ''
  do number = String(1200000 + Math.floor(Math.random() * 800000)); while (all[number] || BUILT_IN[number])
  const acc = { ...a, number }
  localStorage.setItem(ACCOUNTS, JSON.stringify({ ...all, [number]: acc }))
  const key = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('')
  localStorage.setItem(SETUP, JSON.stringify({ ...setups(), [number]: { key, expires: Date.now() + SETUP_HOURS * 36e5 } }))
  return acc
}
/** Checks the account number and password; on success that account becomes the signed-in one. */
export function signIn(number: string, password: string) {
  const acc = find(number.trim())
  // a new account has no password until it is set from the emailed link
  const pw = passwords()[acc?.number ?? ''] ?? (acc && setups()[acc.number] ? null : PREVIEW_PASSWORD)
  if (!acc || password !== pw) return false
  sessionStorage.setItem(SESSION, acc.number)
  return true
}
const MODE = 'aha-preview-mode'
/** The member / no-membership switch, kept for the browser session so the site header can follow it. */
export const storedMode = (): Mode | null => (typeof window !== 'undefined' ? (sessionStorage.getItem(MODE) as Mode | null) : null)
export const storeMode = (m: Mode) => { sessionStorage.setItem(MODE, m); window.dispatchEvent(new Event('aha-mode-changed')) }
/** The account that signed in during this browser session, or null. */
export const signedIn = (): Account | null => (typeof window !== 'undefined' && find(sessionStorage.getItem(SESSION) ?? '')) || null
export const signOut = () => { sessionStorage.removeItem(SESSION); sessionStorage.removeItem(MEMBERSHIP); sessionStorage.removeItem(DATASOURCE); sessionStorage.removeItem(MODE) }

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

/** A DataSource subscription bought in this preview. */
export type Subscription = { order: string; boughtAt: string; plan: string; label: string; until: string; member: boolean; lines: [string, number][]; total: number }
const DATASOURCE = 'aha-preview-datasource'
export const storedSub = (): Subscription | null => { try { return JSON.parse(sessionStorage.getItem(DATASOURCE) ?? 'null') } catch { return null } }
export const storeSub = (m: Subscription | null) => (m ? sessionStorage.setItem(DATASOURCE, JSON.stringify(m)) : sessionStorage.removeItem(DATASOURCE))
export const subActive = (s: Subscription | null) => !!s && new Date(s.until).getTime() > Date.now()

type Ctx = {
  mode: Mode; setMode: (m: Mode) => void; membership: Membership | null; buy: (m: Membership) => void
  sub: Subscription | null; subscribe: (s: Subscription) => void
}
export const ModeCtx = createContext<Ctx>({ mode: 'guest', setMode: () => {}, membership: null, buy: () => {}, sub: null, subscribe: () => {} })
export const useMode = () => useContext(ModeCtx)

/** Sends an account email through the dev server (vite.config.ts → Resend). Resolves to an error message, or null when sent. */
export async function sendEmail(acc: Account, mail: { kind: 'welcome'; link: string } | { kind: 'reset-code'; code: string }): Promise<string | null> {
  try {
    const res = await fetch('/api/send-email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to: acc.email, name: acc.name, number: acc.number, ...mail }) })
    if (res.ok) return null
    return ((await res.json().catch(() => ({}))) as { error?: string }).error ?? `The email service answered ${res.status}.`
  } catch { return 'The email service could not be reached.' }
}
