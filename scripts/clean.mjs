// Turns the old CMS markup (inline styles, layout tables, empty spacer paragraphs) into small semantic HTML.
import { load } from 'cheerio'

export const txt = (s) => (s || '').replace(/[ ​﻿]/g, ' ').replace(/\s+/g, ' ').trim()

// The old server printed raw Java dates several times per row; collapse them to "Jan 21 – 24, 2027".
const D = '(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) [A-Z][a-z]{2} \\d\\d 00:00:00 M[SD]T \\d{4}'
function fixDates(s) {
  const f = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
  return s
    .replace(new RegExp(`Event ID: ${D}`, 'g'), 'Event ID: ')
    .replace(new RegExp(`${D}(?:[\\s,-]*${D})*`, 'g'), (m) => {
      const u = [...new Set(m.match(new RegExp(D, 'g')))].map((a) => new Date(a.replace(/ M[SD]T /, ' ') + ' UTC'))
      const a = u[0], b = u[u.length - 1], y = b.getUTCFullYear()
      if (+a === +b) return `${f(a)}, ${y}`
      return a.getUTCMonth() === b.getUTCMonth() ? `${f(a)} – ${b.getUTCDate()}, ${y}` : `${f(a)} – ${f(b)}, ${y}`
    })
}

function convertTable($, t) {
  const rows = [], carry = {}
  t.find('tr').filter((_, r) => $(r).closest('table')[0] === t[0]).each((_, r) => {
    const row = []
    let x = 0
    const skip = () => { while (carry[x] > 0) { row[x] = null; carry[x]--; x++ } }
    $(r).children('td,th').each((_, c) => {
      skip()
      const cs = +(c.attribs.colspan || 1), rs = +(c.attribs.rowspan || 1)
      row[x] = { c, cs, rs }
      for (let i = 0; i < cs; i++) { if (i) row[x + i] = null; if (rs > 1) carry[x + i] = rs - 1 }
      x += cs
    })
    skip()
    rows.push(row)
  })
  const filled = (k) => !!k && (!!txt($(k.c).text()) || $(k.c).find('img,iframe,a[id]').length > 0)
  const n = Math.max(0, ...rows.map((r) => r.length))
  const used = [...Array(n).keys()].filter((i) => rows.some((r) => filled(r[i])))
  const live = rows.filter((r) => r.some(filled))
  const inner = (k) => $(k.c).html() || ''
  if (!live.length) return void t.remove()
  const multi = live.filter((r) => used.filter((i) => filled(r[i])).length > 1)
  if (!multi.length) return void t.replaceWith(live.map((r) => r.filter(filled).map((k) => `<div>${inner(k)}</div>`).join('')).join(''))

  const gridOf = (cells) => `<div class="grid g${Math.min(cells.length, 6)}">${cells.map((h) => `<div class="cell">${h}</div>`).join('')}</div>`
  if (t.find('img,iframe').length) {
    const out = []
    let grid = null
    const flush = () => { if (grid) out.push(gridOf(used.filter((i) => grid[i]).map((i) => grid[i]))); grid = null }
    for (const r of live) {
      const cells = used.filter((i) => filled(r[i]))
      const pics = cells.filter((i) => $(r[i].c).find('img,iframe').length)
      if (cells.length === 1 && r[cells[0]].cs > 1 && r[cells[0]].cs >= n - 1) { flush(); out.push(`<div>${inner(r[cells[0]])}</div>`); continue }
      if (cells.length === 2 && pics.length === 1) {
        flush()
        const [a, b] = cells, rev = pics[0] === b
        out.push(`<div class="media${rev ? ' rev' : ''}"><div class="m-img">${inner(r[rev ? b : a])}</div><div class="m-txt">${inner(r[rev ? a : b])}</div></div>`)
        continue
      }
      if (pics.length) flush() // a row of pictures starts a new set of cards; text rows below it belong to them
      grid ||= {}
      for (const i of cells) grid[i] = (grid[i] || '') + `<div>${inner(r[i])}</div>`
    }
    flush()
    return void t.replaceWith(out.join(''))
  }
  if (live.length === 1) return void t.replaceWith(gridOf(live[0].filter(filled).map(inner)))

  let html = '<div class="table-wrap"><table data-k="1"><tbody>', first = true
  for (const r of live) {
    const cells = r.filter(Boolean), f = cells.filter(filled)
    const bold = (k) => txt($(k.c).find('strong,b,h1,h2,h3,h4').first().text()).length > 0
    if (f.length === 1 && (f[0].cs >= Math.max(2, n - 1) || (f[0] === r[used[0]] && bold(f[0])))) {
      html += `<tr class="sub"><th colspan="${used.length}">${inner(f[0]).replace(/<\/?(h\d|p)[^>]*>/g, ' ')}</th></tr>`
      first = true
      continue
    }
    const head = first && f.length > 1 && f.every((k) => txt($(k.c).find('strong,b').text()).length >= txt($(k.c).text()).length * 0.9)
    const tag = head ? 'th' : 'td'
    html += `<tr${head ? ' class="head"' : ''}>`
    for (const i of used) {
      const k = r[i]
      if (!k) { if (i >= r.length) html += `<${tag}></${tag}>`; continue }
      const span = used.filter((u) => u >= i && u < i + k.cs).length
      html += `<${tag}${span > 1 ? ` colspan="${span}"` : ''}${k.rs > 1 ? ` rowspan="${k.rs}"` : ''}>${inner(k)}</${tag}>`
    }
    html += '</tr>'
    first = false
  }
  t.replaceWith(html + '</tbody></table></div>')
}

export function makeCleaner({ link, local, pretty, missing }) {
  return function clean(html, page) {
    if (!html) return ''
    const $ = load(`<div id="__r">${html}</div>`, null, false)
    const R = $('#__r')
    R.find('script,style,link,meta,title,noscript,input,button,select,object,embed').remove()
    R.find('*').addBack().contents().filter((_, n) => n.type === 'comment' || n.type === 'directive').remove()
    R.find('center').each((_, e) => { e.name = 'div' })

    R.find('img').each((_, e) => {
      const $e = $(e), st = $e.attr('style') || '', src = local($e.attr('src') || '')
      if (!src) { missing($e.attr('src'), page); $e.remove(); return }
      const w = +((st.match(/(?:^|[;\s])width:\s*(\d+)px/) || [])[1] || ($e.attr('width') || '').replace(/\D/g, '') || 0)
      const name = src.split('/').pop()
      const cls = [
        /icon/i.test(name) && w <= 160 ? 'icon' : '',
        /float:\s*right/.test(st) || $e.attr('align') === 'right' ? 'fr' : '',
        /float:\s*left/.test(st) || $e.attr('align') === 'left' ? 'fl' : '',
      ].filter(Boolean).join(' ')
      e.attribs = { src, alt: pretty($e.attr('alt') || $e.attr('title') || name), loading: 'lazy' }
      if (w > 1 && w < 1000) e.attribs.style = `--w:${w}px`
      if (cls) e.attribs.class = cls
    })
    R.find('iframe').each((_, e) => {
      const $e = $(e), s = $e.attr('src') || '', video = /youtube|vimeo/.test(s)
      e.attribs = { src: s.replace('www.youtube.com/embed', 'www.youtube-nocookie.com/embed'), title: $e.attr('title') || (video ? 'Video' : 'Embedded document'), loading: 'lazy', allowfullscreen: '' }
      $e.wrap(`<div class="${video ? 'video' : 'embed'}"></div>`)
    })
    R.find('a').each((_, e) => {
      const $e = $(e), id = $e.attr('id') || $e.attr('name'), l = $e.attr('href') && link($e.attr('href'), page), a = {}
      if (id) a.id = id.trim()
      if (l) {
        a.href = l.href
        if (['doc', 'ext', 'dead', 'member', 'img'].includes(l.kind)) { a.class = l.kind; a.target = '_blank'; a.rel = 'noopener' }
        if (l.kind === 'doc') a['data-ext'] = l.href.split('.').pop().toLowerCase()
        if (l.kind === 'member') a.title = 'Opens the member area on arabianhorses.org'
      }
      e.attribs = a
      if (!a.href && !a.id) $e.replaceWith($e.contents())
    })
    R.find('*').each((_, e) => {
      if (['a', 'img', 'iframe'].includes(e.name) || /^(video|embed)$/.test(e.attribs.class || '')) return
      const st = e.attribs.style || '', keep = {}
      if (e.attribs.id) keep.id = e.attribs.id
      for (const k of ['colspan', 'rowspan', 'start']) if (e.attribs[k]) keep[k] = e.attribs[k]
      const red = /(?:^|[;\s])color:\s*(#f00\b|#ff0000|red|#e03e2d|#c00\b|#ba372a|rgb\(\s*2\d\d,\s*\d{1,2},)/i.test(st) || /^(red|#ff0000)$/i.test(e.attribs.color || '')
      if (red && txt($(e).text())) keep.class = 'hl'
      const ev = (e.attribs.class || '').match(/tableCell|tableRow|tableSeparate|regionContactInfo/)
      if (ev) keep.class = ev[0]
      e.attribs = keep
    })
    R.find('font,span,u,form,fieldset,bdi,o\\:p').each((_, e) => {
      if (e.attribs.class === 'hl' || e.attribs.id) e.name = 'span'
      else $(e).replaceWith($(e).contents())
    })

    for (let guard = 0; guard < 400; guard++) { // innermost tables first
      const t = R.find('table').filter((_, e) => !e.attribs['data-k'] && !$(e).find('table').toArray().some((x) => !x.attribs['data-k'])).first()
      if (!t.length) break
      convertTable($, t)
    }
    R.find('[data-k]').removeAttr('data-k')

    for (let i = 0; i < 4; i++) {
      R.find('p,div,h1,h2,h3,h4,h5,h6,strong,b,em,i,li,ul,ol,sup,sub,blockquote,span').each((_, e) => {
        if (!txt($(e).text()) && !e.attribs.id && !$(e).find('img,iframe,[id]').length) $(e).remove()
      })
    }
    R.find('hr').remove()
    R.find('a').each((_, e) => { if (!e.attribs.id && !txt($(e).text()) && !$(e).find('img,iframe,[id]').length) $(e).remove() })
    R.find('h1,h2,h3,h4,h5,h6').each((_, e) => {
      const $e = $(e), s = txt($e.text())
      if (!s) { e.name = 'div'; return }
      if ($e.find('img,iframe,table,div,ul').length) { e.name = 'div'; e.attribs.class = 'lead'; return }
      if (s.length > 170) { e.name = 'p'; e.attribs.class = 'lead'; return }
      $e.find('strong,b').each((_, b) => { $(b).replaceWith($(b).contents()) })
      e.name = e.name === 'h1' ? 'h2' : e.name === 'h5' || e.name === 'h6' ? 'h4' : e.name
    })
    R.find('p,h2,h3,h4,li,td,th,div').each((_, e) => {
      for (const last of [false, true]) for (;;) {
        const c = e.children[last ? e.children.length - 1 : 0]
        if (c && (c.name === 'br' || (c.type === 'text' && !txt(c.data) && e.children.length > 1))) $(c).remove()
        else break
      }
    })
    R.find('a').each((_, e) => { if ($(e).find('img').length && !txt($(e).text())) e.attribs['data-img'] = '' })
    return fixDates((R.html() || '').replace(/(?:&nbsp;| )+/g, ' ')).replace(/(<br>\s*){3,}/g, '<br><br>').replace(/\n\s*\n+/g, '\n').trim()
  }
}
