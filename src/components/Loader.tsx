import { useEffect, useState, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'
import { emblem } from '../data/logo'
import { loading } from '../lib'

/** Blurs the whole portal and flips the AHA emblem in place while a page or its content loads. */
export default function Loader() {
  const busy = useSyncExternalStore(loading.subscribe, loading.get) > 0
  const { pathname } = useLocation()
  // a short beat on every page change, so navigation always reads as a transition
  const [moving, setMoving] = useState(true)
  useEffect(() => {
    setMoving(true)
    const t = setTimeout(() => setMoving(false), 450)
    return () => clearTimeout(t)
  }, [pathname])

  const show = busy || moving
  // keep it mounted briefly after hiding so it can fade out
  const [mounted, setMounted] = useState(show)
  useEffect(() => {
    if (show) { setMounted(true); return }
    const t = setTimeout(() => setMounted(false), 300)
    return () => clearTimeout(t)
  }, [show])
  if (!mounted) return null

  return (
    <div role="status" aria-live="polite" aria-label="Loading" className={`page-loader ${show ? 'is-on' : ''}`}>
      <div className="page-loader-coin">
        <svg viewBox={emblem.vb} aria-hidden="true" className="h-[62%] w-[62%]"><path fill="currentColor" fillRule="evenodd" d={emblem.d} /></svg>
      </div>
      <span className="sr-only">Loading</span>
    </div>
  )
}
