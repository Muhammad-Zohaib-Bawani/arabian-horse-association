// Converts the crawled arabianhorses.org HTML into clean content JSON for the React app.
// usage: node scripts/build-content.mjs <crawl working folder>
import fs from 'node:fs'
import path from 'node:path'
import { load } from 'cheerio'
import { makeCleaner, txt } from './clean.mjs'

const W = process.argv[2]
const ROOT = path.resolve(import.meta.dirname, '..')
const HOST = 'https://www.arabianhorses.org'
const rd = (f) => JSON.parse(fs.readFileSync(path.join(W, f), 'utf8'))
const crawl = rd('crawl/index.json')
const manifest = rd('crawl/manifest.json')
const login = rd('login/index.json')
const events = rd('events.json')
const DOC = /\.(pdf|docx?|xlsx?|pptx?|csv)$/i
const IMG = /\.(png|jpe?g|gif|svg|webp)$/i

const isGated = (v) => /\/login\/(signIn|marketplace)/.test(v.final || '')
const route = (p) => {
  p = decodeURIComponent(p).replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/\/+$/, '')
  return p || '/'
}
const LOGIN_ROUTES = {
  '/login/calendar': '/calendar', '/login/contact': '/contact', '/login/contact.jsp': '/contact',
  '/login/leadership/staffList': '/staff', '/search': '/search',
}

// ---------- route table ----------
const alias = {}
const sources = {}
for (const [u, v] of Object.entries(crawl.pages)) {
  if (v.status !== 200 || isGated(v)) continue
  const from = new URL(u), to = new URL(v.final)
  if (to.hostname !== 'www.arabianhorses.org') continue
  const r = route(from.pathname)
  if (LOGIN_ROUTES[to.pathname]) { alias[r] = LOGIN_ROUTES[to.pathname]; continue }
  if (/^\/(system|login)\//.test(to.pathname)) continue
  const c = route(to.pathname)
  alias[r] = c
  if (!sources[c] || r === c) sources[c] = v.file
}
alias['/Convention'] = '/membership/convention'
delete sources['/Convention']
const lower = {}
for (const c of Object.keys(sources)) lower[c.toLowerCase()] = c
for (const k of Object.keys(alias)) {
  let g = 0
  while (alias[alias[k]] && alias[alias[k]] !== alias[k] && g++ < 5) alias[k] = alias[alias[k]]
}

// rider photos are served from one path and told apart only by ?id=
const fileKey = (x) => decodeURIComponent(x.pathname) + (/\/arrp\/photo$/.test(x.pathname) ? x.search : '')
// public recreational-riding profiles, addressed by ?arrpCustNum= on the old site
const riders = fs.existsSync(path.join(W, 'riders.json')) ? rd('riders.json') : {}
for (const [id, v] of Object.entries(riders)) sources[`/riders/${id}`] = v.file
const unresolved = new Map(), gatedLinks = new Set(), docs = new Map()
const byPath = new Map(Object.entries(manifest).map(([k, v]) => [fileKey(new URL(k)), v]))

function local(u) {
  try { return byPath.get(fileKey(new URL(u, HOST))) || null } catch { return null }
}

function link(raw, page) {
  const h = (raw || '').trim().replace(/^mailto:\/+/i, 'mailto:')
  if (!h || /^javascript:/i.test(h)) return null
  if (/^(mailto|tel):/i.test(h)) return { href: h, kind: 'mail' }
  if (h.startsWith('#')) return { href: h, kind: 'hash' }
  let x
  try { x = new URL(h, HOST + page.url) } catch { return { href: h, kind: 'ext' } }
  if (!/^https?:$/.test(x.protocol)) return null
  if (!/^(www\.)?arabianhorses\.org$/i.test(x.hostname)) return { href: x.href, kind: 'ext' }
  const p = decodeURIComponent(x.pathname)
  if (/https?:\//.test(p)) { // an absolute URL pasted after a site path on the old site
    return { href: p.slice(p.search(/https?:\//)).replace(/^(https?:)\/+/, '$1//') + x.search, kind: 'ext' }
  }
  if (DOC.test(p) || IMG.test(p)) {
    const f = local(x.href)
    if (f) return { href: f, kind: DOC.test(p) ? 'doc' : 'img' }
    unresolved.set(x.href, page.route)
    return { href: x.href, kind: 'dead' }
  }
  if (/^\/login\/club\/clubDetail/.test(p) && x.searchParams.get('region')) {
    const num = x.searchParams.get('num')
    return { href: `/clubs/region-${x.searchParams.get('region')}${num ? '#club-' + num : ''}`, kind: 'int' }
  }
  const lr = LOGIN_ROUTES[p.replace(/\/$/, '')]
  if (lr) return { href: lr, kind: 'int' }
  const rider = /\/participant(\.html)?$/.test(p) && x.searchParams.get('arrpCustNum')
  if (rider && riders[rider]) return { href: `/riders/${rider}`, kind: 'int' }
  if (/\/arrp\/photo$/.test(p) && local(x.href)) return { href: local(x.href), kind: 'img' }
  const r = route(p)
  const c = alias[r] || lower[r.toLowerCase()]
  if (c) return { href: c + x.hash, kind: 'int' }
  if (local(x.href)) return { href: local(x.href), kind: 'doc' }
  const v = crawl.pages[HOST + x.pathname]
  if (v && v.status === 200 && !v.final.startsWith(HOST)) return { href: v.final, kind: 'ext' }
  if (v && v.status === 404) { unresolved.set(x.href, page.route); return { href: x.href, kind: 'dead' } }
  gatedLinks.add(p)
  return { href: x.href, kind: 'member' }
}

const pretty = (s) => txt((s || '').replace(/\.(png|jpe?g|gif).*$/i, '').replace(/^(AHA|AHYA|VL|Reg|Affinity|Benefit)_/i, '').replace(/[_-]+/g, ' '))
const clean = makeCleaner({ link, local, pretty, missing: (src, page) => unresolved.set(src, page.route) })
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

// ---------- block extraction ----------
const NESTED = '.outerAccordion,.sliderWrap,.sliderWrapYouth,.imageLeftContentRightPost,.get-local,#eventListForm,map[name],.title,.headline,.youthPostTitle,.youthPostSubTitle,.subTitle,.html,.youthPostHtml'
function blocksOf($, el, page, out = []) {
  let buf = ''
  const push = (b) => {
    const l = out[out.length - 1]
    if (b.t === 'html' && l?.t === 'html') l.html += '\n' + b.html
    else out.push(b)
  }
  const flush = () => {
    const h = buf && clean(buf, page); buf = ''
    if (h && (txt(load(h).text()) || /<(img|iframe)|\sid=/.test(h))) push({ t: 'html', html: h })
  }
  $(el).contents().each((_, n) => {
    if (n.type === 'text') { if (txt(n.data)) buf += esc(n.data); return }
    if (n.type !== 'tag') return
    const $n = $(n), c = n.attribs.class || ''
    if (/\b(sliderWrap|sliderWrapYouth)\b/.test(c)) {
      flush()
      const items = $n.find('img').toArray().map((e) => {
        const im = $(e), src = local(im.attr('src') || ''), a = im.closest('a').attr('href')
        const slide = im.closest('[class^="slick"] > div')
        return src && {
          img: src, w: +im.attr('width') || 0, h: +im.attr('height') || 0,
          alt: pretty(im.attr('title') || src.split('/').pop()), href: (a && link(a, page)?.href) || null,
          text: clean(slide.find('.htmlText').html() || (txt(slide.text()) && slide.clone().find('img').remove().end().html()) || '', page),
        }
      }).filter(Boolean)
      const uniq = items.filter((x, i) => items.findIndex((y) => y.img === x.img && y.href === x.href) === i)
      if (uniq.length) push({ t: 'slider', items: uniq })
    } else if (/\bouterAccordion\b/.test(c)) {
      flush()
      $n.find('h1,h2,h3,h4,.title,.headline').not('.panel-title').toArray().filter((h) => !$(h).closest('.panel-group,.panel').length && txt($(h).text()))
        .forEach((h) => push({ t: 'html', html: `<h2>${esc(txt($(h).text()))}</h2>` }))
      push({
        t: 'acc',
        items: $n.find('h3.panel-title').toArray().map((h) => ({
          title: txt($(h).text()),
          blocks: (() => {
            const panel = $(h).nextAll('div').first(), inner = panel.find('.panel-body').first()
            return blocksOf($, inner.length ? inner : panel, page)
          })(),
        })),
      })
    } else if (/\bimageLeftContentRightPost\b/.test(c)) {
      flush()
      const im = $n.find('.image img').first()
      push({
        t: 'media', img: local(im.attr('src') || ''), alt: pretty(im.attr('title')),
        title: txt($n.find('.titleBanner').text()),
        html: clean(($n.find('.imageLeftContentRightPost-Details').html() || '') + ($n.find('.link').html() ? `<p>${$n.find('.link').html()}</p>` : ''), page),
      })
    } else if (/\bget-local\b/.test(c)) {
      flush(); push({ t: 'map', set: $n.find('#getLocalFilter').length ? 'all' : 'farms' })
    } else if (n.attribs.id === 'eventListForm') {
      flush(); push({ t: 'events' })
    } else if (n.name === 'p' && $n.find('map[name]').length) {
      flush()
      const im = $n.find('img[usemap]').first()
      push({
        t: 'regionmap', img: local(im.attr('src')), w: +im.attr('width'), h: +im.attr('height'),
        areas: $n.find('area').toArray().map((a) => ({
          title: a.attribs.title, href: link(a.attribs.href, page)?.href,
          points: a.attribs.coords.replace(/\s+/g, '').replace(/,$/, ''),
        })),
      })
    } else if (/(^|\s)(title|subTitle|headline|youthPostTitle|youthPostSubTitle|subHeading)(\s|$)/.test(c)) {
      flush()
      const s = txt($n.text())
      if ($n.find('img').length) buf += $.html(n)
      else if (s) push({ t: 'html', html: `<h2>${esc(s)}</h2>` })
    } else if (['div', 'center', 'section', 'form'].includes(n.name) && $n.find(NESTED).length) {
      flush()
      if (n.attribs.id && !/container|accordion/i.test(n.attribs.id)) push({ t: 'html', html: `<a id="${n.attribs.id}"></a>` })
      blocksOf($, n, page, out)
    } else buf += $.html(n)
  })
  flush()
  return out
}

// ---------- pages ----------
const read = (f) => load(fs.readFileSync(path.join(W, 'crawl', f), 'utf8'))
const pages = {}
const ASIDE = {
  '/competition/horse-welfare': 'Report Abuse & Neglect', '/competition/national-events/show-archive': 'Show Archive',
  '/competition/national-events/national-results': 'Results', '/discover/video': 'Video Library',
  '/competition/national-events/media-info': 'Media Info', '/competition/censures-suspensions': 'Censures & Suspensions',
}
// menu labels that do not stand on their own as a page title
const TITLES = {
  '/competition/national-events/us-nationals': 'U.S. Nationals',
  '/competition/national-events/sport-horse-nationals': 'Sport Horse Nationals',
  '/competition/national-events/youth-nationals': 'Youth & Mid Summer Nationals',
  '/competition/national-events/youth-nationals/program': 'Youth Nationals Program',
  '/competition/national-events/show-archive/ranch-horse-champ': 'Ranch Horse Championships',
  '/membership/join': 'Join AHA', '/discover/annual_report': 'Annual Report', '/discover/video/competition/prize-money': 'Prize Money',
}
// shown on every page of the old site; the new header, footer and page CTA cover them
const EVERYWHERE = new Set(['/discover/programs', '/discover/discovery-farms/visit', '/calendar', '/membership', '/membership/handbook', '/additional/forms', '/discover/discovery-farms'])
for (const [r, f] of Object.entries(sources)) {
  const $ = read(f)
  const entry = Object.values(crawl.pages).find((v) => v.file === f) ?? Object.values(riders).find((v) => v.file === f)
  const page = { route: r, url: new URL(entry.final).pathname }
  const root = $('#contentcontainer').first()
  if (!root.length) { console.log('no content', r); continue }
  let title = txt($('title').first().text()).replace(/^ArabianHorses\.org - /, '')
  const bl = blocksOf($, root, page)
  if (r !== '/' && bl[0]?.t === 'html') {
    const m = bl[0].html.match(/^\s*((?:<a id="[^"]*"><\/a>|<div>|\s)*)<h[23][^>]*>([\s\S]*?)<\/h[23]>/)
    const s = m && txt(load(m[2]).text())
    if (s && s.length < 90) {
      title = r.startsWith('/riders/') ? s.toLowerCase().replace(/(^|[\s\-'.])([a-z])/g, (_, a, b) => a + b.toUpperCase()) : s
      bl[0].html = (m[1] + bl[0].html.slice(m[0].length)).trim()
      if (!bl[0].html) bl.shift()
    }
  }
  title = TITLES[r] ?? title
  const aside = []
  $('#sidebarcontainer a').each((_, a) => {
    const l = link($(a).attr('href'), page)
    if (!l) return
    const href = l.href.replace(/#$/, ''), im = $(a).find('img').first()
    const label = txt($(a).text()) || ASIDE[href] || pretty(im.attr('title') || im.attr('src')?.split('/').pop()).replace(/^Sidebar /, '')
    if (EVERYWHERE.has(href) || !label || href === r || aside.some((x) => x.href === href)) return
    aside.push({ href, label, kind: l.kind })
  })
  let n = 0
  const toc = []
  const anchor = (bs, top) => bs.forEach((b) => {
    if (b.t === 'html') b.html = b.html.replace(/<(h2|h3)((?:\s[^>]*)?)>([\s\S]*?)<\/\1>/g, (_, tag, at, s) => {
      const label = txt(load(s).text()), id = (at.match(/id="([^"]+)"/) || [])[1] || `s${++n}`
      if (top && label && label.length < 80) toc.push({ id, label, l: +tag[1] })
      return `<${tag} id="${id}">${s}</${tag}>`
    })
    if (b.t === 'acc') b.items.forEach((i) => anchor(i.blocks, false))
  })
  anchor(bl, true)
  const h2 = toc.filter((x) => x.l === 2), top = h2.length >= 2 ? h2 : toc
  const scan = (bs) => bs.forEach((b) => {
    if (b.html) {
      const $$ = load(b.html)
      $$('a.doc').each((_, a) => {
        const href = a.attribs.href, s = txt($$(a).text()) || txt($$(a).find('img').attr('alt') || '')
        const file = pretty(decodeURIComponent(href.split('/').pop()).replace(/\.\w+$/, ''))
        const vague = !s || /^(click here|here|pdf|view|download|english|rules|link|form)\.?$/i.test(s)
        if (!docs.has(href)) docs.set(href, { href, label: vague ? file : s, ext: a.attribs['data-ext'], page: r })
      })
    }
    if (b.t === 'slider') b.items.forEach((i) => { if (i.href && DOC.test(i.href) && !docs.has(i.href)) docs.set(i.href, { href: i.href, label: i.alt, ext: i.href.split('.').pop().toLowerCase(), page: r }) })
    if (b.t === 'acc') b.items.forEach((i) => scan(i.blocks))
  })
  scan(bl)
  for (const a of aside) if (a.kind === 'doc' && !docs.has(a.href)) docs.set(a.href, { href: a.href, label: a.label, ext: a.href.split('.').pop().toLowerCase(), page: r })
  pages[r] = { title, toc: top.length >= 3 ? top : [], aside, blocks: bl }
}

// ---------- navigation ----------
const top = { url: '/', route: '/' }
const $h = read(sources['/'])
const nav = $h('.topHomeNav ul.topNav > li').toArray().map((li) => {
  const a = $h(li).children('a').first()
  if (!a.length) return null
  return {
    label: txt(a.text()), href: link(a.attr('href'), top).href,
    children: $h(li).find('ul.submenu > li > a').toArray().map((x) => {
      const l = link($h(x).attr('href'), top)
      return { label: txt($h(x).text()), href: l.href, kind: l.kind }
    }),
  }
}).filter(Boolean)

// ---------- map pins ----------
const local_ = sources['/additional/events/local'] || sources['/additional/involved/get-local']
const gl = fs.readFileSync(path.join(W, 'crawl', local_), 'utf8')
const places = []
for (const m of gl.matchAll(/mapElements\['(\w+)'\]\[\d+\]\['marker'\] = new google\.maps\.Marker\(\{map: map, title: "(?:[^"\\]|\\.)*",\s*position: \{lat: ([-\d.]+), lng: ([-\d.]+)\}[\s\S]*?\['infoContent'\] = ([\s\S]*?);\s*google/g)) {
  const html = [...m[4].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((x) => x[1]).join('').replace(/\\x(..)/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
  const $$ = load(html)
  const more = $$('a').filter((_, a) => /More/.test($$(a).text())).attr('href')
  const mail = txt($$('a[href^="mailto"]').first().text()), web = $$('a[href^="http"]').first().attr('href')
  const name = txt($$('h4').text())
  $$('h4,a,b').remove()
  const lines = ($$('.infoWindow').html() || '').split(/<br\s*\/?>/).map((s) => txt(load(s).text())).filter(Boolean)
  const ml = more && link(more, top)
  places.push({ type: m[1] === 'CLUB' ? 'club' : 'farm', name, lat: +m[2], lng: +m[3], lines, mail: mail || null, web: web || null, more: ml && ml.kind === 'int' ? ml.href : null })
}

// ---------- clubs, staff, contact ----------
const cap = (s) => txt(s).toLowerCase().replace(/(^|[\s\-/('.])([a-z])/g, (_, a, b) => a + b.toUpperCase())
const readLogin = (p) => load(fs.readFileSync(path.join(W, 'login', login[HOST + p].file), 'utf8'))
const clubs = {}
for (let i = 1; i <= 18; i++) {
  const $c = readLogin(`/login/club/clubDetail?region=${i}`)
  const w = $c('.body-wrapper').first()
  w.find('script').remove()
  const people = (el) => $c(el).find('h3').toArray().map((h) => {
    let s = ''
    for (let n = h.next; n; n = n.next) s += n.type === 'text' ? n.data : n.name === 'br' ? '\n' : n.name === 'a' ? '' : n.type === 'tag' ? ' ' + $c(n).text() : ''
    const mail = $c(h).nextAll('a[href^="mailto"]').first().attr('href')
    return { role: txt($c(h).text()), lines: s.split('\n').map(txt).filter(Boolean), mail: mail ? mail.replace(/^mailto:\/*/i, '').toLowerCase() : null }
  })
  const lead = w.find('h3').filter((_, h) => /Director/.test($c(h).text())).first().closest('.row')
  const titles = w.find('[id$="-title"]').toArray()
  const siteImg = w.find('img[alt="club website"]').first()
  clubs[i] = {
    area: cap(txt(w.find('h1').first().text()).replace(/^Clubs in Region \d+/, '')),
    site: siteImg.closest('[id$="-detail"]').length ? null : siteImg.parent().attr('href') || null,
    directors: people(lead).filter((p) => p.lines.length),
    clubs: titles.map((h) => {
      const num = h.attribs.id.replace('-title', ''), d = w.find(`[id="${num}-detail"]`)
      const p = people(d), acts = p.find((x) => /Activities/.test(x.role))
      return {
        num, name: txt($c(h).text()).replace(/^\d+\s*/, ''),
        web: d.find('img[alt="club website"]').parent().attr('href') || null,
        fb: d.find('img[alt="facebook"]').parent().attr('href') || null,
        people: p.filter((x) => !/Activities|Dues/.test(x.role) && (x.lines.length || x.mail)),
        dues: p.find((x) => /Dues/.test(x.role))?.lines ?? [],
        activities: acts ? acts.lines.join(' ').split(/\s*,\s*/).filter(Boolean) : [],
        notes: d.find('.col-xs,.col-xs-6').toArray().filter((e) => !$c(e).find('h3,img').length).map((e) => txt($c(e).text())).filter(Boolean),
      }
    }),
  }
}
const $s = readLogin('/login/leadership/staffList')
const staff = []
$s('.body-wrapper').first().find('h2, table.outer').each((_, e) => {
  if (e.name === 'h2') {
    const t = txt($s(e).text())
    if (!/Directory/.test(t)) staff.push({ dept: cap(t), people: [] })
  } else $s(e).find('tr').each((_, r) => {
    const c = $s(r).find('td').toArray().map((x) => txt($s(x).text()))
    if (c[1]) staff[staff.length - 1]?.people.push({ role: c[0], name: cap(c[1]), phone: c[2], mail: ($s(r).find('a').attr('href') || '').replace(/^mailto:\/*/, '') })
  })
})
const $k = readLogin('/login/contact')
const subjects = $k('#contactReason option').toArray().map((o) => txt($k(o).text())).filter((s) => s && !s.startsWith('--'))

// every file the old site linked to must stay reachable from the library
for (const [u, from] of Object.entries(crawl.docs)) {
  const f = local(u)
  if (!f || !DOC.test(f) || docs.has(f)) continue
  const r = from[0] ? route(new URL(from[0]).pathname) : '/'
  docs.set(f, { href: f, label: pretty(decodeURIComponent(f.split('/').pop()).replace(/\.\w+$/, '')), ext: f.split('.').pop().toLowerCase(), page: alias[r] || r, orphan: true })
}

// ---------- output ----------
const D = path.join(ROOT, 'src/data'), PD = path.join(ROOT, 'public/content')
fs.mkdirSync(D, { recursive: true })
fs.mkdirSync(PD, { recursive: true })
const key = (r) => (r === '/' ? 'home' : r.slice(1).replace(/\//g, '__'))
const plain = (bs) => bs.map((b) => b.t === 'acc'
  ? b.items.map((i) => i.title + ' ' + plain(i.blocks)).join(' ')
  : (b.title || '') + ' ' + (b.html ? load(b.html.replace(/></g, '> <')).text() : '')).join(' ')
const w = (f, o) => fs.writeFileSync(f, JSON.stringify(o))
const index = []
for (const [r, p] of Object.entries(pages)) {
  w(path.join(PD, key(r) + '.json'), p)
  index.push({ r, t: p.title, x: txt(plain(p.blocks)).slice(0, 6000) })
}
w(path.join(D, 'site.json'), {
  nav, subjects,
  titles: Object.fromEntries(Object.entries(pages).map(([r, p]) => [r, p.title])),
  alias: Object.fromEntries(Object.entries(alias).filter(([a, b]) => a !== b)),
})
w(path.join(PD, '_search.json'), index)
w(path.join(PD, '_docs.json'), [...docs.values()])
w(path.join(PD, '_events.json'), events)
w(path.join(PD, '_places.json'), places)
w(path.join(PD, '_clubs.json'), clubs)
w(path.join(PD, '_staff.json'), staff)
w(path.join(W, 'sources.json'), sources)
w(path.join(W, 'report.json'), { unresolved: [...unresolved], gated: [...gatedLinks].sort() })
const list = [...docs.values()]
console.log({
  pages: Object.keys(pages).length, docs: list.length, orphanDocs: list.filter((d) => d.orphan).length, places: places.length,
  clubs: Object.values(clubs).reduce((a, c) => a + c.clubs.length, 0), staff: staff.reduce((a, d) => a + d.people.length, 0),
  unresolved: unresolved.size, memberLinks: gatedLinks.size,
})
console.log(Object.keys(pages).sort().map((r) => `${r} | ${pages[r].title} | ${pages[r].blocks.map((b) => b.t).join(',').slice(0, 60)}`).join('\n'))
