import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, ExternalLink, X } from 'lucide-react'
import type { View } from '../ui'

/** Shows a photo gallery or a PDF over the current page. */
export default function Viewer() {
  const ref = useRef<HTMLDialogElement>(null), [v, setV] = useState<View | null>(null)
  useEffect(() => {
    const on = (e: Event) => { setV((e as CustomEvent<View>).detail); ref.current?.showModal() }
    addEventListener('aha:view', on)
    return () => removeEventListener('aha:view', on)
  }, [])
  const step = (d: number) => setV((s) => (s?.kind === 'img' ? { ...s, at: (s.at + d + s.items.length) % s.items.length } : s))
  const img = v?.kind === 'img' ? v.items[v.at] : null, many = v?.kind === 'img' && v.items.length > 1
  const ic = 'grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/15'
  const href = v?.kind === 'pdf' ? v.href : img?.src, label = v?.kind === 'pdf' ? v.label : img?.alt
  return (
    <dialog ref={ref} aria-label={label || 'Preview'} onClose={() => setV(null)} onClick={(e) => { if ((e.target as HTMLElement).dataset.close !== undefined || e.target === e.currentTarget) ref.current?.close() }}
      onKeyDown={(e) => { if (many && e.key === 'ArrowRight') step(1); if (many && e.key === 'ArrowLeft') step(-1) }}
      className="pop on-dark m-auto h-[94dvh] max-h-none w-[min(1180px,96vw)] max-w-none overflow-hidden rounded-2xl bg-brand-deep p-0 text-white">
      {v && (
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-1 py-1.5 pl-5 pr-2">
            <p className="min-w-0 flex-1 truncate font-semibold">{label}{many && v.kind === 'img' && <span className="ml-3 font-normal text-white/75">{v.at + 1} of {v.items.length}</span>}</p>
            <a className={ic} href={href} target="_blank" rel="noopener" aria-label="Open in a new tab"><ExternalLink size={20} /></a>
            <a className={ic} href={href} download aria-label="Download"><Download size={20} /></a>
            <button type="button" autoFocus className={ic} aria-label="Close" onClick={() => ref.current?.close()}><X size={22} /></button>
          </div>
          {v.kind === 'pdf'
            ? <iframe src={v.href} title={v.label} className="w-full flex-1 border-0 bg-white" />
            : <div data-close className="relative grid min-h-0 flex-1 place-items-center p-4">
                <img key={img!.src} src={img!.src} alt={img!.alt} className="enter max-h-full max-w-full rounded-lg object-contain" />
                {many && <><button type="button" aria-label="Previous image" className={`${ic} absolute left-3 bg-brand-deep/80`} onClick={() => step(-1)}><ChevronLeft /></button><button type="button" aria-label="Next image" className={`${ic} absolute right-3 bg-brand-deep/80`} onClick={() => step(1)}><ChevronRight /></button></>}
              </div>}
        </div>
      )}
    </dialog>
  )
}
