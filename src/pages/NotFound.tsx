import { Link, useLocation } from 'react-router-dom'
import { OLD, useTitle } from '../lib'

export default function NotFound() {
  const { pathname } = useLocation()
  useTitle('Page not found')
  return (
    <div className="wrap py-24">
      <h1 className="text-5xl text-brand-deep">We can’t find that page</h1>
      <p className="mt-4 max-w-[60ch]">It may have moved, or it may sit in the member area of the current site.</p>
      <div className="mt-8 flex flex-wrap gap-3"><Link to="/search" className="btn-solid">Search the site</Link><a href={OLD + pathname} target="_blank" rel="noopener" className="btn-line">Open on arabianhorses.org</a></div>
    </div>
  )
}
