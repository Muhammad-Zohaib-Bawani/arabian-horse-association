// Printable documents (receipts, pedigrees). The screen page is hidden while printing and a clean
// letter-size sheet is printed instead, so "Save as PDF" gives a proper document, not a screenshot of the portal.
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { emblem } from '../data/logo'

const ON = 'print-doc'
/** Prints the sheet mounted on this page. */
export function printDoc() {
  document.documentElement.classList.add(ON)
  window.print()
}

/** Mount once on a page that has something to print. Ctrl+P prints it too. */
export function PrintSheet({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const on = () => document.documentElement.classList.add(ON), off = () => document.documentElement.classList.remove(ON)
    window.addEventListener('beforeprint', on); window.addEventListener('afterprint', off)
    return () => { off(); window.removeEventListener('beforeprint', on); window.removeEventListener('afterprint', off) }
  }, [])
  return createPortal(<div className="print-sheet" aria-hidden>{children}</div>, document.body)
}

/** AHA letterhead with the document title on the right. */
export function Letterhead({ title, sub }: { title: string; sub?: string }) {
  return (
    <header className="flex items-center gap-4 border-b-2 border-plum pb-4">
      <svg viewBox={emblem.vb} className="size-14 text-plum" aria-hidden><path fill="currentColor" fillRule="evenodd" d={emblem.d} /></svg>
      <div className="flex-1">
        <p className="font-display text-[17pt] leading-tight text-plum">Arabian Horse Association</p>
        <p className="text-[8.5pt] text-soft">6030 Greenwood Plaza Blvd, Suite 100 · Greenwood Village, CO 80111 · 303-696-4500 · arabianhorses.org</p>
      </div>
      <div className="text-right"><p className="font-display text-[16pt] leading-tight text-plum-deep">{title}</p>{sub && <p className="text-[9pt] text-soft">{sub}</p>}</div>
    </header>
  )
}

const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' })

/** A paid receipt: who, what, line items, total. */
export function ReceiptDoc({ title, number, paid, billTo, facts, lines, total, note }: {
  title: string; number: string; paid: Date; billTo: string[]; facts: [string, string][]; lines: [string, number][]; total: number; note?: string
}) {
  return (
    <div className="mx-auto max-w-[7.5in] text-[10.5pt] leading-snug text-ink">
      <Letterhead title="Receipt" sub={`No. ${number}`} />
      <div className="mt-6 grid grid-cols-2 gap-6">
        <div><p className="text-[8.5pt] uppercase tracking-[0.12em] text-soft">Billed to</p>{billTo.map((l) => <p key={l}>{l}</p>)}</div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 self-start">
          <dt className="text-soft">Date paid</dt><dd className="text-right">{paid.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</dd>
          <dt className="text-soft">Payment</dt><dd className="text-right">Card (preview, not charged)</dd>
          <dt className="text-soft">Status</dt><dd className="text-right font-semibold text-[#1d6b3a]">Paid</dd>
        </dl>
      </div>
      <h1 className="mt-7 font-display text-[15pt] text-plum-deep">{title}</h1>
      {facts.length > 0 && (
        <dl className="mt-2 grid grid-cols-2 gap-x-8 gap-y-1 rounded-md bg-mist p-3">
          {facts.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-soft">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}
        </dl>
      )}
      <table className="mt-5 w-full border-collapse">
        <thead><tr className="border-b border-ink/60 text-left text-[9pt] uppercase tracking-[0.08em] text-soft"><th className="py-1.5 font-semibold">Description</th><th className="py-1.5 text-right font-semibold">Amount</th></tr></thead>
        <tbody>{lines.map(([l, n]) => <tr key={l} className="border-b border-rule"><td className="py-2 pr-4">{l}</td><td className="py-2 text-right tabular-nums">{money(n)}</td></tr>)}</tbody>
        <tfoot><tr><td className="pt-3 text-right font-semibold">Total paid</td><td className="w-32 pt-3 text-right font-display text-[15pt] text-plum-deep tabular-nums">{money(total)}</td></tr></tfoot>
      </table>
      {note && <p className="mt-6 rounded-md border border-rule p-3 text-[9.5pt]">{note}</p>}
      <footer className="mt-10 border-t border-rule pt-3 text-[8.5pt] text-soft">
        Thank you for supporting the Arabian horse. Questions about this receipt: info@arabianhorses.org or 303-696-4500.
        This is a design preview: no payment was taken.
      </footer>
    </div>
  )
}
