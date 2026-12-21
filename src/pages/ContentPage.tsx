import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowLeft, ArrowRight, ChevronDown } from 'lucide-react'
import { emblem } from '../data/logo'
import { sectionImg } from '../ui'
import { nav, pageKey, titleOf, titles, type Page, useJson, useTitle } from '../lib'
import { Blocks, reveal } from '../components/Blocks'
import { SmartLink } from '../components/Shell'
import NotFound from './NotFound'

export function PageHead({ title, route }: { title: string; route: string }) {
  const parts = route.split('/').filter(Boolean)
  const crumbs = parts.slice(0, -1).map((_, i) => '/' + parts.slice(0, i + 1).join('/')).filter((r) => titleOf(r))
  const pic = sectionImg(route)
  return (
    <div className="on-dark relative isolate overflow-hidden bg-brand text-white">
      {pic
        ? <img src={pic} alt="" className="head-pic absolute inset-y-0 right-0 -z-10 h-full w-full object-cover object-[50%_25%] opacity-25 mix-blend-luminosity md:w-[58%] md:opacity-80" />
        : <svg viewBox={emblem.vb} aria-hidden="true" className="absolute -right-16 top-1/2 -z-10 h-[190%] -translate-y-1/2 text-brand-deep/60"><path fill="currentColor" fillRule="evenodd" d={emblem.d} /></svg>}
      <div className="wrap enter py-12 md:py-20">
        <nav aria-label="Breadcrumb"><ol className="flex flex-wrap gap-x-2 text-[0.95rem] text-white/85">
          {[['/', 'Home'], ...crumbs.map((r) => [r, titleOf(r)!])].map(([r, l]) => <li key={r} className="after:ml-2 after:content-['/'] last:after:content-none">{titles[r] ? <Link to={r} className="hover:underline">{l}</Link> : l}</li>)}
        </ol></nav>
        <h1 className="mt-3 max-w-[24ch] text-[clamp(2.1rem,1.4rem+2.8vw,3.6rem)] leading-[1.1]">{title}</h1>
      </div>
    </div>
  )
}

/** The heading the reader is on, for the "On this page" list. */
function useSpy(ids: string[]) {
  const [on, set] = useState(''), key = ids.join()
  useEffect(() => {
    const read = () => {
      let hit = ''
      for (const id of key.split(',')) { const el = document.getElementById(id); if (el?.offsetParent && el.getBoundingClientRect().top < 160) hit = id }
      set(hit)
    }
    read(); addEventListener('scroll', read, { passive: true })
    return () => removeEventListener('scroll', read)
  }, [key])
  return on
}

function NextPrev({ route }: { route: string }) {
  const section = nav.find((n) => route === n.href || route.startsWith(n.href + '/'))
  const list = section ? [{ label: section.label, href: section.href, kind: 'int' }, ...section.children].filter((c) => c.kind === 'int' && (c.href === section.href || c.href.startsWith(section.href + '/'))) : []
  const i = list.findIndex((c) => c.href === route)
  if (i < 0 || list.length < 2) return null
  const prev = list[i - 1], next = list[i + 1]
  const c = 'group flex min-h-24 items-center gap-4 rounded-2xl border border-rule p-5 transition-colors hover:border-brand hover:bg-brand-tint'
  return (
    <nav aria-label="Continue in this section" className="mt-16 grid gap-4 sm:grid-cols-2">
      {prev && <Link to={prev.href} className={c}><ArrowLeft className="shrink-0 text-brand transition-transform group-hover:-translate-x-1" /><span><span className="block text-sm text-soft">Previous</span><span className="font-display text-xl text-brand-deep">{prev.label}</span></span></Link>}
      {next && <Link to={next.href} className={`${c} justify-end text-right sm:col-start-2`}><span><span className="block text-sm text-soft">Next</span><span className="font-display text-xl text-brand-deep">{next.label}</span></span><ArrowRight className="shrink-0 text-brand transition-transform group-hover:translate-x-1" /></Link>}
    </nav>
  )
}

function Rail({ route, page }: { route: string; page: Page }) {
  const section = nav.find((n) => route === n.href || route.startsWith(n.href + '/'))
  const kids = Object.keys(titles).filter((r) => r.startsWith(route + '/') && r.split('/').length === route.split('/').length + 1 && !section?.children.some((c) => c.href === r))
  const item = 'block rounded-lg px-3 py-2 leading-snug transition-colors', spy = useSpy(page.toc.map((t) => t.id))
  const head = 'mb-2 px-3 text-lg text-brand-deep'
  return (
    <div className="space-y-8">
      {page.toc.length > 0 && (
        <nav aria-label="On this page"><h2 className={head}>On this page</h2>
          <ul>{page.toc.map((t) => <li key={t.id} className="relative">{spy === t.id && <motion.span layoutId="toc-bar" className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-brand" />}<button type="button" aria-current={spy === t.id ? 'location' : undefined} onClick={() => { history.replaceState(history.state, '', '#' + t.id); reveal(t.id) }} className={`${item} w-full text-left hover:bg-brand-tint hover:text-brand aria-[current]:font-semibold aria-[current]:text-brand`}>{t.label}</button></li>)}</ul>
        </nav>
      )}
      {section && (
        <nav aria-label={section.label}><h2 className={head}>{section.label}</h2>
          <ul>{section.children.map((c) => (
            <li key={c.href + c.label}>{c.kind === 'int'
              ? <NavLink to={c.href} className={({ isActive }) => `${item} ${isActive ? 'bg-brand-tint font-semibold text-brand' : 'hover:bg-brand-tint hover:text-brand'}`}>{c.label}</NavLink>
              : <SmartLink href={c.href} className={`${item} hover:bg-brand-tint hover:text-brand`}>{c.label}</SmartLink>}</li>
          ))}</ul>
        </nav>
      )}
      {kids.length > 0 && route !== section?.href && <nav aria-label="More in this section"><h2 className={head}>More in {titleOf(route)}</h2><ul>{kids.map((r) => <li key={r}><Link to={r} className={`${item} hover:bg-brand-tint hover:text-brand`}>{titles[r]}</Link></li>)}</ul></nav>}
      {page.aside.length > 0 && <nav aria-label="Related"><h2 className={head}>Related</h2><ul>{page.aside.map((a) => <li key={a.href}><SmartLink href={a.href} className={`${item} hover:bg-brand-tint hover:text-brand`}>{a.label}</SmartLink></li>)}</ul></nav>}
    </div>
  )
}

export default function ContentPage({ route }: { route: string }) {
  const { hash } = useLocation()
  const { data: page, error } = useJson<Page>(titles[route] ? pageKey(route) : null)
  useTitle(page?.title)
  useEffect(() => {
    if (!page) return
    if (hash.length > 1) { const t = setTimeout(() => reveal(hash.slice(1)), 60); return () => clearTimeout(t) }
  }, [page, hash])
  if (!titles[route]) return <NotFound />
  return (
    <>
      <PageHead title={page?.title ?? titles[route]} route={route} />
      <div className="wrap grid gap-x-14 gap-y-8 pt-10 lg:grid-cols-[250px_minmax(0,1fr)] lg:pt-14">
        {page && (
          <>
            <aside className="hidden lg:block"><div className="sticky top-28 max-h-[calc(100vh-8rem)] overflow-y-auto pb-6 [scrollbar-width:thin]"><Rail route={route} page={page} /></div></aside>
            <details className="group rounded-xl border border-rule lg:hidden"><summary className="flex min-h-12 list-none items-center justify-between px-4 font-semibold text-brand">In this section<ChevronDown size={20} className="transition-transform group-open:rotate-180" /></summary><div className="p-2 pb-5"><Rail route={route} page={page} /></div></details>
            <article className="enter min-w-0">{page.blocks.length ? <Blocks blocks={page.blocks} /> : <p>This page has no public content on the current site. Choose a page from the menu.</p>}<NextPrev route={route} /></article>
          </>
        )}
        {error && <p className="lg:col-start-2">This page could not be loaded. Refresh to try again.</p>}
        {!page && !error && <div role="status" aria-label="Loading" className="min-h-[60vh] space-y-4 lg:col-start-2">{[70, 95, 90, 60].map((w) => <div key={w} className="skeleton h-5 rounded" style={{ width: `${w}%` }} />)}</div>}
      </div>
    </>
  )
}
