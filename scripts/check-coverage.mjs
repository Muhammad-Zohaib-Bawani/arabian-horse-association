// Compares every crawled page with the generated content: words, links and images must all survive.
// usage: node scripts/check-coverage.mjs <crawl working folder>
import fs from 'node:fs'
import path from 'node:path'
import { load } from 'cheerio'

const W = process.argv[2], C = path.resolve(import.meta.dirname, '../public/content')
const map = JSON.parse(fs.readFileSync(path.join(W, 'sources.json')))
const manifest = JSON.parse(fs.readFileSync(path.join(W, 'crawl/manifest.json')))
const DATE = /(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) [A-Z][a-z]{2} \d\d 00:00:00 M[SD]T \d{4}/g
const words = (s) => s.replace(DATE, ' ').toLowerCase().normalize('NFKD').match(/[a-z0-9]{2,}/g) ?? []
const text = (h) => load(h.replace(/></g, '> <')).text()
const flat = (bs) => bs.map((b) => b.t === 'acc' ? b.items.map((i) => `<p>${i.title}</p>${flat(i.blocks)}`).join('')
  : b.t === 'slider' ? b.items.map((i) => `<a href="${i.href ?? ''}"><img src="${i.img}"></a>${i.text}`).join('')
  : b.t === 'media' ? `<p>${b.title}</p><img src="${b.img}">${b.html}`
  : b.t === 'regionmap' ? b.areas.map((a) => `<a href="${a.href}">${a.title}</a>`).join('') + `<img src="${b.img}">` : b.html ?? '').join(' ')

let bad = 0, tw = 0, mw = 0, tl = 0, ti = 0, mi = 0
for (const [route, file] of Object.entries(map)) {
  const $ = load(fs.readFileSync(path.join(W, 'crawl', file), 'utf8'))
  const root = $('#contentcontainer').first()
  root.find('script,style,select,input,noscript,title,#getLocalFilter').remove()
  const page = JSON.parse(fs.readFileSync(path.join(C, (route === '/' ? 'home' : route.slice(1).replaceAll('/', '__')) + '.json')))
  const out = `<p>${page.title}</p>` + flat(page.blocks), $o = load(out)
  const count = new Map()
  for (const w of words(text(out))) count.set(w, (count.get(w) ?? 0) + 1)
  // an events form is replaced by the live calendar component
  if (page.blocks.some((b) => b.t === 'events')) root.find('#eventListForm').remove()
  const miss = [], src = words(text(root.html() ?? ''))
  for (const w of src) { const n = count.get(w) ?? 0; if (n) count.set(w, n - 1); else miss.push(w) }
  const links = (q) => q('a[href],area[href]').toArray().filter((a) => a.attribs.href.trim() && !/^(javascript|#$)/i.test(a.attribs.href) && (q(a).text().trim() || q(a).find('img').length || a.name === 'area')).length
  const a = links($), b = $o('a[href]').toArray().filter((x) => x.attribs.href).length
  const inRoot = root.find('a[href],area[href]').toArray().filter((x) => x.attribs.href.trim() && !/^#?$/.test(x.attribs.href.trim()) && ($(x).text().replace(/\s/g, '') || $(x).find('img').length || x.name === 'area')).length
  const imgs = new Set(root.find('img[src]').toArray().map((i) => { const u = new URL(i.attribs.src, 'https://www.arabianhorses.org'); return manifest[u.href] ?? i.attribs.src }))
  const have = new Set($o('img').toArray().map((i) => i.attribs.src)), lost = [...imgs].filter((i) => !have.has(i))
  tw += src.length; mw += miss.length; tl += inRoot; ti += imgs.size; mi += lost.length
  if (miss.length || lost.length || b < inRoot) { bad++; console.log(`${route}\n   words ${src.length} missing ${miss.length}: ${miss.slice(0, 18).join(' ')}\n   links ${inRoot} -> ${b}  images lost: ${lost.slice(0, 4).join(', ')}`) }
  void a
}
console.log(`\n${Object.keys(map).length} pages, ${bad} with differences. Words ${tw}, missing ${mw}. Links ${tl}. Images ${ti}, missing ${mi}.`)
