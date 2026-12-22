import { readFileSync, writeFile } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv, type Plugin } from 'vite'

// where Brevo emails load their images from: the repo's emails/ folder on GitHub (public)
const IMG = 'https://raw.githubusercontent.com/Muhammad-Zohaib-Bawani/arabian-horse-association/main/emails'
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/**
 * Stand-in backend for the preview: POST /api/send-email sends the account emails through Brevo (when BREVO_API_KEY is set) or Resend.
 *   { kind: 'welcome', to, name, number, link }  the welcome email (emails/welcome-account.html) with the set-password link
 *   { kind: 'reset-code', to, name, number, code } the 6-digit password reset code
 * Runs inside the Vite dev and preview servers, so the API keys stay on the server and never reach the browser.
 * ponytail: dev/preview only; a production build needs the same handler as a real API route (serverless function).
 */
function mailer(env: Record<string, string>): Plugin {
  const send = async (req: IncomingMessage, res: ServerResponse) => {
    const reply = (status: number, body: object) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body)) }
    if (req.method !== 'POST') return reply(405, { error: 'Use POST.' })
    const brevo = !!env.BREVO_API_KEY
    if (!brevo && !env.RESEND_API_KEY) return reply(500, { error: 'Set BREVO_API_KEY or RESEND_API_KEY in .env.local.' })
    let raw = ''
    for await (const chunk of req) { raw += chunk; if (raw.length > 4000) return reply(413, { error: 'Request too large.' }) }
    let b: Record<string, unknown>
    try { b = JSON.parse(raw) } catch { return reply(400, { error: 'Bad JSON.' }) }
    const { kind, to, name, number, link, code } = b as Record<string, string>
    if (typeof to !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || typeof name !== 'string' || !name || name.length > 120 || !/^\d{7}$/.test(String(number)))
      return reply(400, { error: 'Missing or invalid fields.' })

    const first = name.split(' ')[0], origin = req.headers.origin ?? `http://${req.headers.host}`
    let subject: string, html: string, text: string, attachments: { filename: string; content: string; content_id: string }[] = []
    if (kind === 'welcome') {
      // only links into this site's set-password page, so the endpoint can't be used to mail arbitrary links
      if (typeof link !== 'string' || !/^\/login\/set-password\?account=\d{7}&key=[0-9a-f]{24}$/.test(link)) return reply(400, { error: 'Bad set-password link.' })
      const fields: Record<string, string> = {
        first_name: first, full_name: name, account_number: number, email: to, set_password_url: origin + link, link_hours: '48',
        membership_url: `${origin}/membership/join`, help_url: `${origin}/contact`, year: String(new Date().getFullYear()),
      }
      subject = 'New customer password requested'
      html = readFileSync('emails/welcome-account.html', 'utf8').replace(/\{\{(\w+)\}\}/g, (all, k: string) => (k in fields ? esc(fields[k]) : all))
      // Brevo has no inline (cid:) images, so there the images load from a public URL
      if (brevo) html = html.replace(/cid:aha-logo/g, `${IMG}/aha-logo.png`).replace(/cid:welcome-home/g, `${IMG}/welcome-home.jpg`)
      text = `Hello ${first},\n\nWelcome to the Arabian Horse Association! Your account number is ${number}.\nSet up your password within 48 hours:\n${fields.set_password_url}\n\nQuestions? info.registry@arabianhorses.org or 303-696-4500, Option 2.`
      // Resend: inline images (cid:), so they show even when the site runs on localhost
      if (!brevo) attachments = [['aha-logo', 'aha-logo.png'], ['welcome-home', 'welcome-home.jpg']].map(([id, f]) => ({ filename: f, content: readFileSync(`emails/${f}`).toString('base64'), content_id: id }))
    } else if (kind === 'reset-code') {
      if (!/^\d{6}$/.test(String(code))) return reply(400, { error: 'Bad code.' })
      subject = 'Your AHA password reset code'
      html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#1c2430">
        <h2 style="color:#4a2050">Reset your password</h2>
        <p>Hi ${esc(first)}, use this code to reset the password for account ${esc(number)}. It works for 10 minutes.</p>
        <p style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#4a2050;margin:24px 0">${esc(code)}</p>
        <p style="color:#5b6472;font-size:13px">If you didn't ask for this, ignore this email. Your password stays the same.</p></div>`
      text = `Hi ${first},\n\nYour AHA password reset code for account ${number}: ${code}\nIt works for 10 minutes. If you didn't ask for this, ignore this email.`
    } else return reply(400, { error: 'Unknown email kind.' })

    if (brevo) try {
      // sender: an address verified in Brevo (Senders & IPs), as "Name <email>"
      const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(env.BREVO_FROM ?? ''), fromName = m?.[1] || 'AHA', fromEmail = m?.[2] ?? (env.BREVO_FROM ?? '').trim()
      if (!fromEmail) return reply(500, { error: 'BREVO_FROM is not set in .env.local.' })
      const r = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ sender: { name: fromName, email: fromEmail }, to: [{ email: to, name }], subject, htmlContent: html, textContent: text }),
      })
      const out = (await r.json().catch(() => ({}))) as { messageId?: string; message?: string }
      return r.ok ? reply(200, { id: out.messageId }) : reply(502, { error: out.message ?? `Brevo answered ${r.status}.` })
    } catch { return reply(502, { error: 'Could not reach Brevo.' }) }

    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST', headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: env.RESEND_FROM || 'AHA <onboarding@resend.dev>', to: [to], subject, html, text, ...(attachments.length && { attachments }) }),
      })
      const out = (await r.json().catch(() => ({}))) as { id?: string; message?: string }
      return r.ok ? reply(200, { id: out.id }) : reply(502, { error: out.message ?? `Resend answered ${r.status}.` })
    } catch { return reply(502, { error: 'Could not reach Resend.' }) }
  }
  return {
    name: 'aha-mailer',
    configureServer: (s) => { s.middlewares.use('/api/send-email', send) },
    configurePreviewServer: (s) => { s.middlewares.use('/api/send-email', send) },
  }
}

/**
 * Stand-in database for the preview: the app mirrors its shared browser data (transfers, notifications,
 * accounts…) here, so every browser on this dev server sees the same sale and the same notifications.
 *   GET  /api/shared?since=<version>  → 204 if nothing changed, else { version, data }
 *   PATCH /api/shared { key, list, set, del, order } → { version }: merges changed entries by id, so
 *         browsers editing different entries never wipe each other. { key, value } (PUT or PATCH, as older
 *         tabs send it) merges the value's entries in without removing anyone else's.
 * Kept in .preview-shared.json (git-ignored). ponytail: dev/preview only; a real portal has a real database.
 */
const SHARED_FILE = '.preview-shared.json'
function sharedStore(): Plugin {
  const file = new URL(SHARED_FILE, import.meta.url)
  let state: { version: number; data: Record<string, string> } = { version: 0, data: {} }
  try { state = JSON.parse(readFileSync(file, 'utf8')) } catch { /* first run */ }
  let timer: ReturnType<typeof setTimeout> | undefined
  const persist = () => { clearTimeout(timer); timer = setTimeout(() => writeFile(file, JSON.stringify(state), () => {}), 300) }
  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const reply = (status: number, body?: object) => { res.statusCode = status; if (!body) return res.end(); res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body)) }
    if (req.method === 'GET') {
      const since = new URL(req.url ?? '/', 'http://x').searchParams.get('since')
      return since !== null && Number(since) === state.version ? reply(204) : reply(200, state)
    }
    if (req.method !== 'PATCH' && req.method !== 'PUT') return reply(405, { error: 'Use GET or PATCH.' })
    let raw = ''
    for await (const chunk of req) { raw += chunk; if (raw.length > 25e6) return reply(413, { error: 'Too large.' }) }
    let b: { key?: unknown; value?: unknown; list?: unknown; set?: Record<string, unknown>; del?: unknown; order?: unknown }
    try { b = JSON.parse(raw) } catch { return reply(400, { error: 'Bad JSON.' }) }
    if (typeof b.key !== 'string' || !/^aha-[a-z-]+$/.test(b.key)) return reply(400, { error: 'Need a key.' })
    const key = b.key
    // a whole value, as tabs still on the older code send it: merge its entries in, never drop others'
    if (typeof b.value === 'string') {
      let whole: unknown
      try { whole = JSON.parse(b.value) } catch { whole = undefined }
      if (Array.isArray(whole) && whole.every((x) => x && typeof x === 'object' && typeof x.id === 'string')) b = { key: b.key, list: true, set: Object.fromEntries(whole.map((x) => [x.id, x])), del: [], order: whole.map((x) => x.id) }
      else if (whole && typeof whole === 'object' && !Array.isArray(whole)) b = { key: b.key, list: false, set: whole as Record<string, unknown>, del: [], order: Object.keys(whole) }
    }
    if (typeof b.value === 'string') state.data[key] = b.value
    else if (b.set && typeof b.set === 'object' && Array.isArray(b.del) && Array.isArray(b.order)) {
      const del = new Set(b.del.map(String)), set = b.set, order = b.order.map(String)
      let cur: unknown
      try { cur = JSON.parse(state.data[key] ?? (b.list ? '[]' : '{}')) } catch { cur = b.list ? [] : {} }
      if (b.list) {
        const old = (Array.isArray(cur) ? cur : []) as { id: string }[], have = new Set(old.map((x) => x.id))
        // new entries go where the writer put them relative to the rest: before the old ones if first, else after
        const fresh = order.filter((id) => id in set && !have.has(id)), firstOld = order.findIndex((id) => have.has(id))
        const head = fresh.filter((id) => firstOld < 0 || order.indexOf(id) < firstOld), tail = fresh.filter((id) => !head.includes(id))
        const kept = old.filter((x) => !del.has(x.id)).map((x) => (x.id in set ? set[x.id] : x))
        state.data[key] = JSON.stringify([...head.map((id) => set[id]), ...kept, ...tail.map((id) => set[id])])
      } else {
        const obj = { ...(cur && typeof cur === 'object' && !Array.isArray(cur) ? cur : {}), ...set } as Record<string, unknown>
        del.forEach((id) => delete obj[id])
        state.data[key] = JSON.stringify(obj)
      }
    } else return reply(400, { error: 'Need value, or set, del and order.' })
    state.version++; persist()
    return reply(200, { version: state.version })
  }
  return {
    name: 'aha-shared-store',
    configureServer: (s) => { s.middlewares.use('/api/shared', handle) },
    configurePreviewServer: (s) => { s.middlewares.use('/api/shared', handle) },
  }
}

export default defineConfig(({ mode }) => ({
  // '' prefix: read BREVO_* / RESEND_* too; only VITE_* ever reach the browser bundle, so the key stays server-side
  plugins: [react(), tailwindcss(), mailer(loadEnv(mode, process.cwd(), '')), sharedStore()],
  server: { port: 5199, strictPort: true, watch: { ignored: ['**/public/files/**', `**/${SHARED_FILE}`] } },
}))
