/* One HTML file per page of the public site (Rut/index.html, Rut/3/index.html, topic/hesed/index.html; Render serves it at /Rut/3/, so that is
   the address the site uses), so a search engine, a link preview or a
   reader without JavaScript gets the page's own title, description and text. The text sits in #leaf, hidden, until the app
   draws the page; <noscript> shows it when there is no JavaScript. An address without a file (/Rut/3/9) still gets index.html. */
const fs = require('fs'), path = require('path'), HEAD = require('./head.js');
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const para = s => [].concat(s || []).map(x => /^\s*<(p|h\d|ul|ol|div|table)/.test(x) ? x : `<p>${x}</p>`).join('');
const list = xs => `<ul>${xs.map(([h, t]) => `<li><a href="${esc(HEAD.slash(h))}">${esc(HEAD.text(t))}</a></li>`).join('')}</ul>`;

/* the page's own title, description and address in place of the shell's */
function withHead(shell, p){
  const swap = (s, re, to) => { if(!re.test(s)) throw new Error(`app/shell.html has no ${re}`); return s.replace(re, () => to); };
  shell = swap(shell, /<title>[^<]*<\/title>/, `<title>${esc(p.title)}</title>\n<link rel="canonical" href="${esc(p.url)}">`);
  for(const [k, v] of [['name="description"', p.desc], ['property="og:title"', p.title], ['property="og:description"', p.desc], ['property="og:url"', p.url]])
    shell = swap(shell, new RegExp(`<meta ${k} content="[^"]*">`), `<meta ${k} content="${esc(v)}">`);
  return shell;
}
/* a verse with its hidden passages (sensitive.json) left as their summaries, as the site first shows it */
const verse = (x, v) => { let t = x.plain.v[v] || '';
  x.sensitive.filter(s => s.v === v).forEach(s => { if(!t.includes(s.a)) throw new Error(`${x.id} ${v}: hidden passage not found`); t = t.replace(s.a, () => `[Hidden passage: ${s.summary}]`); });
  return `<sup>${v.split(':')[1]}</sup> ${esc(t)}`; };

/* d: {books:[catalog entries published], B, TOPICS, TIMELINES, ARTICLES, PAGES, RELEASES} -> [{path, title, desc, url, html}] */
function pages(d){
  const out = [], add = (p, html) => out.push(Object.assign(p, {html}));
  const outside = b => b.t === 'X' ? '<p>A writing outside the 66 books of the Bible.</p>' : '';
  const bookLinks = d.books.map(b => [`/${b.id}`, b.name]), topicLinks = Object.keys(d.TOPICS).map(id => [`/topic/${id}`, d.TOPICS[id].title]).sort((a, b) => a[1].localeCompare(b[1]));
  const sites = {library:list(bookLinks), topics:list(topicLinks), mission:para((d.PAGES.mission || {}).html), privacy:para((d.PAGES.privacy || {}).html),
    timelines:list(Object.values(d.TIMELINES).map(T => [`/timeline/${T.id}`, T.title])),
    resources:list([['/topics', 'Topics'], ['/timelines', 'Timelines']]), releases:d.RELEASES.map(r => `<h2>${esc(r.date)}: ${r.title}</h2>${para(r.summary)}`).join(''),
    articles:list(Object.values(d.ARTICLES).map(a => [`/articles/${a.id}`, a.title]))};
  for(const k in sites){ const p = HEAD.site(k); add(p, `<h1>${esc(p.title.split(' \u00b7 ')[0])}</h1><p>${esc(p.desc)}</p>${sites[k]}`); }
  for(const b of d.books){ const x = d.B[b.id], own = b.style === 'conversational' ? 'Conversational English Translation' : 'Plain English Translation';
    const chs = x.chapters.map(c => [`/${b.id}/${c.n}`, `${HEAD.chName(b, c.n)}: ${HEAD.text(c.title)}`]);
    add(HEAD.book(b, x.book), `<h1>${esc(b.name)}</h1><p>${x.book.subtitle || ''}</p>${outside(b)}${para(x.book.lead)}<h2>Chapters</h2>${list(chs)}`);
    x.chapters.forEach((c, i) => {
      const secs = x.plain.sec.map(s => [s, s.vs.filter(v => +v.split(':')[0] === c.n)]).filter(s => s[1].length);
      add(HEAD.chapter(b, c), `<h1>${esc(HEAD.chName(b, c.n))}: ${c.title}</h1>${outside(b)}${para(c.sum)}<h2>${own}</h2>`
        + secs.map(([s, vs]) => `${s.h ? `<h3>${esc(s.h)}</h3>` : ''}<p>${vs.map(v => verse(x, v)).join(' ')}</p>`).join('')
        + list([[`/${b.id}`, b.name], ...[chs[i-1], chs[i+1]].filter(Boolean)])); }); }
  const names = Object.fromEntries(d.books.map(b => [b.id, b.name]));
  for(const id in d.TOPICS){ const T = d.TOPICS[id];
    add(HEAD.topic(id, T.title, T.lead), `<h1>${T.title}</h1>${para(T.lead)}${T.sections.map(s => `<h2>${s.h}</h2>${para(s.b)}${s.refs ? `<p>${s.refs}</p>` : ''}`).join('')}`
      + list((T.books || []).filter(b => names[b]).map(b => [`/${b}`, names[b]]))); }
  for(const T of Object.values(d.TIMELINES)) add(HEAD.timeline(T), `<h1>${T.title}</h1>${para(T.summary)}${T.about || ''}`);
  for(const a of Object.values(d.ARTICLES)) add(HEAD.article(a), `<h1>${a.title}</h1>${a.html}`);
  return out;
}
/* write every page's file, and remove the files of pages that are gone */
function writePages(dir, page, list){
  const want = new Set(['index.html']), SLOT = '<div class="leaf" id="leaf"></div>', keep = new Set(['data', 'img', 'tiles']);
  if(!page.includes(SLOT) || !page.includes('<!--HEAD_END-->')) throw new Error('app/shell.html has lost #leaf or its <!--HEAD_END--> mark');
  for(const p of list){ const f = p.path.slice(1) + '/index.html'; want.add(f); fs.mkdirSync(path.dirname(path.join(dir, f)), {recursive:true});
    fs.writeFileSync(path.join(dir, f), withHead(page, p).replace('<!--HEAD_END-->', () => '<noscript><style>.stage,.foot{display:none!important} .article{display:block!important}</style></noscript>')
      .replace(SLOT, () => `<div class="leaf" id="leaf">${p.html}</div>`)); }
  (function prune(rel){ for(const f of fs.readdirSync(path.join(dir, rel), {withFileTypes:true})){ const r = rel ? `${rel}/${f.name}` : f.name;
    if(f.isDirectory()){ if(rel || !keep.has(f.name)){ prune(r); if(!fs.readdirSync(path.join(dir, r)).length) fs.rmdirSync(path.join(dir, r)); } } else if(r.endsWith('.html') && !want.has(r)) fs.unlinkSync(path.join(dir, r)); } })('');
}
module.exports = {pages, writePages, withHead};
