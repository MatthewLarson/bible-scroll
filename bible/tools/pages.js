/* One HTML file per page of the public site (Rut/index.html, Rut/3/index.html, topic/hesed/index.html; Render serves it at
   /Rut/3/, so that is the address the site uses). Each holds the page's own title, description, structured data and text, for
   search engines, link previews and readers without JavaScript, and it is what a reader sees first: <html class="pre"> shows the
   text in #leaf until the app has drawn the page. An address without a file (/Rut/3/9) gets index.html, the home page's file,
   which keeps its own text hidden anywhere but at /. */
const fs = require('fs'), path = require('path'), HEAD = require('./head.js');
const HOME = 'https://codexcollection.com';
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const para = s => [].concat(s || []).map(x => /^\s*<(p|h\d|ul|ol|div|table)/.test(x) ? x : `<p>${x}</p>`).join('');
/* the opening paragraph, in the size the app gives it: the reader sees no jump, and the page counts as shown from the first view */
const lede = s => para(s).replace('<p>', '<p class="lede">');
const a = (h, t) => `<a href="${esc(HEAD.slash(h))}">${esc(HEAD.text(t))}</a>`;
const list = xs => xs.length ? `<ul>${xs.map(([h, t]) => `<li>${a(h, t)}</li>`).join('')}</ul>` : '';
const NOTE = {word:'Translation and original language', history:'History and culture', echo:'Scripture connection', symbol:'Symbol', views:'Interpretations',
  israel:'Israel and the church', canon:'Compared with the Bible', myth:'Other traditions', spec:'Claude\u2019s theory, not established scholarship'};

/* ---------- structured data (schema.org), describing only what the page shows ---------- */
const ORG = {'@type':'Organization', '@id':HOME + '/#org', name:HEAD.SITE, url:HOME + '/', logo:HOME + '/img/og-image.png'};
const crumbsLD = trail => ({'@type':'BreadcrumbList', itemListElement:trail.map(([h, t], i) => ({'@type':'ListItem', position:i + 1, name:HEAD.text(t), item:HOME + encodeURI(HEAD.slash(h))}))});
const article = (p, headline, more) => Object.assign({'@type':'Article', headline:HEAD.text(headline).slice(0, 110), description:p.desc, inLanguage:'en', mainEntityOfPage:p.url,
  image:HOME + '/img/og-image.png', author:ORG, publisher:{'@id':ORG['@id']}, isAccessibleForFree:true}, more);
const ld = graph => `<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org', '@graph':graph}).replace(/</g, '\\u003c')}</script>`;

/* the page's own title, description and address in place of the shell's */
function withHead(shell, p){
  const swap = (s, re, to) => { if(!re.test(s)) throw new Error(`app/shell.html has no ${re}`); return s.replace(re, () => to); };
  shell = swap(shell, /<title>[^<]*<\/title>/, `<title>${esc(p.title)}</title>\n<link rel="canonical" href="${esc(p.url)}">`);
  for(const [k, v] of [['name="description"', p.desc], ['property="og:title"', p.title], ['property="og:description"', p.desc], ['property="og:url"', p.url]])
    shell = swap(shell, new RegExp(`<meta ${k} content="[^"]*">`), `<meta ${k} content="${esc(v)}">`);
  return shell;
}
const SLOT = '<div class="leaf" id="leaf"></div>', HTML = '<html lang="en">', END = '<!--HEAD_END-->';
/* mode: the header the app will show for this kind of page, so nothing moves when it takes over */
const modeOf = p => p.startsWith('/topic/') ? 'class="mode-topic"' : HEAD.isSite(p) ? `class="mode-lib" data-page="${p.split('/')[1] || 'home'}"` : '';
function fillIn(page, html, headEnd, mode){
  for(const x of [SLOT, HTML, END]) if(!page.includes(x)) throw new Error(`the page shell has lost ${x}`);
  return page.replace(HTML, () => '<html lang="en" class="pre">').replace(END, () => `${headEnd}\n<body ${mode}>`).replace(SLOT, () => `<div class="leaf" id="leaf">${html}</div>`);
}

/* a verse with its hidden passages (sensitive.json) left as their summaries, as the site first shows it */
const verse = (x, v) => { let t = x.plain.v[v] || '';
  x.sensitive.filter(s => s.v === v).forEach(s => { if(!t.includes(s.a)) throw new Error(`${x.id} ${v}: hidden passage not found`); t = t.replace(s.a, () => `[Hidden passage: ${s.summary}]`); });
  return `<sup>${v.split(':')[1]}</sup> ${esc(t)}`; };

/* d: {books:[catalog entries published], B, TOPICS, TIMELINES, ARTICLES, PAGES, RELEASES, R (refs.js)} -> [{path, title, desc, url, html, trail, ld}] */
function pages(d){
  const out = [], names = Object.fromEntries(d.books.map(b => [b.id, b.name]));
  /* trail: the page's place in the site, shown at the top and given to search engines */
  const add = (p, trail, html, main) => { trail = [['/', 'Home'], ...trail];
    out.push(Object.assign(p, {trail, ld:ld([...(main ? [main] : []), crumbsLD(trail)]),
      html:`<nav class="crumbs" aria-label="Where this page is">${trail.map(([h, t], i) => i < trail.length - 1 ? a(h, t) : esc(HEAD.text(t))).join(' \u203a ')}</nav>${html}`})); };
  const outside = b => b.t === 'X' ? '<p>A writing outside the 66 books of the Bible.</p>' : '';
  /* every reference to a chapter the site has becomes a link to it, the first time a page names it */
  const linked = (html, ctx, own) => { const seen = new Set([own]); let inA = 0, before = '';
    return html.split(/(<[^>]+>)/).map(seg => {
      if(seg[0] === '<'){ if(/^<a[\s>]/i.test(seg)) inA++; else if(/^<\/a>/i.test(seg)) inA--; if(/^<\/?(p|li|div|h\d|ul|td|dd)\b/i.test(seg)) before = ''; return seg; }
      const pre = before; before = (before + seg).slice(-30); if(inA || !/\d/.test(seg)) return seg;
      let at = 0, s = ''; for(const r of d.R.findRefs(seg, ctx, false, pre)){ const k = `/${r.book}/${r.c}`;
        if(!names[r.book] || !d.B[r.book].chapters.some(c => c.n === r.c) || seen.has(k)) continue; seen.add(k);
        s += seg.slice(at, r.start) + `<a href="${HEAD.slash(k)}">${seg.slice(r.start, r.end)}</a>`; at = r.end; }
      return s + seg.slice(at); }).join(''); };
  const topicLinks = ids => list([...new Set(ids)].filter(id => d.TOPICS[id]).map(id => [`/topic/${id}`, d.TOPICS[id].title]));
  const bare = t => HEAD.text(t).replace(/^[^\p{L}\d]+|^(The|A) /u, '');

  const sites = {
    library:['66 books of the Bible', d.books.filter(b => b.t !== 'X'), 'Writings outside the 66 books', d.books.filter(b => b.t === 'X')].map(x => typeof x === 'string' ? `<h2>${x}</h2>` : list(x.map(b => [`/${b.id}`, b.name]))).join(''),
    topics:[...new Set(Object.values(d.TOPICS).map(T => T.kind))].sort().map(k => `<h2>${k}</h2>` + list(Object.keys(d.TOPICS).filter(id => d.TOPICS[id].kind === k).map(id => [`/topic/${id}`, d.TOPICS[id].title]).sort((x, y) => bare(x[1]).localeCompare(bare(y[1]))))).join(''),
    mission:para((d.PAGES.mission || {}).html), privacy:para((d.PAGES.privacy || {}).html),
    timelines:list(Object.values(d.TIMELINES).map(T => [`/timeline/${T.id}`, T.title])),
    resources:list([['/topics', 'Topics'], ['/timelines', 'Timelines']]),
    releases:d.RELEASES.map(r => `<h2>${esc(r.date)}: ${r.title}</h2>${para(r.summary)}`).join(''),
    articles:list(Object.values(d.ARTICLES).map(x => [`/articles/${x.id}`, x.title]))};
  for(const k in sites){ const p = HEAD.site(k), name = p.title.split(' \u00b7 ')[0]; add(p, [[p.path, name]], `<h1>${esc(name)}</h1><p>${esc(p.desc)}</p>${sites[k]}`); }

  for(const b of d.books){ const x = d.B[b.id], bk = x.book, own = b.conv ? 'Conversational English Translation' : 'Plain English Translation';
    const chs = x.chapters.map(c => [`/${b.id}/${c.n}`, `${HEAD.chName(b, c.n)}: ${HEAD.text(c.title)}`]), trail = [['/library', 'The scrolls'], [`/${b.id}`, b.name]];
    const made = `<p>The ${own} of ${esc(b.name)} was made for this site${b.conv ? '' : ' from the original-language text'}. ${a('/mission', 'How the translations and notes are made')}</p>`;
    const pb = HEAD.book(b, bk), bookLD = {'@type':'Book', '@id':pb.url + '#book', name:b.name, url:pb.url, inLanguage:'en', publisher:ORG, isAccessibleForFree:true};
    add(pb, trail, linked(`<h1>${esc(b.name)}</h1><p>${bk.subtitle || ''}</p>${lede(bk.lead)}${outside(b)}`
      + ((bk.facts || []).length ? `<h2>${esc(b.name)} at a glance</h2><ul>${bk.facts.map(([k, v]) => `<li><b>${k}:</b> ${v}</li>`).join('')}</ul>` : '')
      + (bk.audience ? `<h2>Who it was written for, and why</h2>${para([bk.audience.to, bk.audience.why])}` : '')
      + (bk.authorship || []).map(([k, v], i) => (i ? '' : '<h2>Who wrote it, and when</h2>') + `<p><b>${k}.</b> ${v}</p>`).join('')
      + `<h2>Chapters</h2>${list(chs)}${made}` + ((bk.topics || []).length ? `<h2>Big topics</h2>${topicLinks(bk.topics)}` : ''), b.id), Object.assign({description:pb.desc}, bookLD));
    x.chapters.forEach((c, i) => { const p = HEAD.chapter(b, c), name = HEAD.chName(b, c.n), here = v => +String(v).split(':')[0] === c.n;
      const secs = x.plain.sec.map(s => [s, s.vs.filter(here)]).filter(s => s[1].length);
      const notes = x.notes.filter(n => here(n.v)), vars = x.variants.filter(v => here(v.v));
      const one = b.vc.length === 1;
      add(p, one ? [...trail.slice(0, 2), [p.path, c.title]] : [...trail, [p.path, name]], linked(`<h1>${esc(name)}: ${c.title}</h1>${lede(c.sum)}${outside(b)}<h2>${esc(name)} in the ${own}</h2>`
        + secs.map(([s, vs]) => `${s.h ? `<h3>${esc(s.h)}</h3>` : ''}<p>${vs.map(v => verse(x, v)).join(' ')}</p>`).join('')
        + (notes.length ? `<h2>Notes on ${esc(name)}</h2>` + notes.map(n => `<p><b>${n.v} ${n.t}</b> <i>(${NOTE[n.type]})</i></p>${para(n.b || n.p)}`).join('') : '')
        + (vars.length ? `<h2>Where the manuscripts differ</h2>` + vars.map(v => `<p><b>${v.v} ${v.t}</b></p>${para([v.p, v.why].filter(Boolean))}`).join('') : ''), b.id, `/${b.id}/${c.n}`)
        + ((x.chTopics[c.n] || []).length ? `<h2>Topics in ${esc(name)}</h2>${topicLinks(x.chTopics[c.n])}` : '') + made
        + `<h2>Keep reading</h2>${list([chs[i-1], chs[i+1], [`/${b.id}`, `${b.name}: introduction and all chapters`]].filter(Boolean))}`,
        article(p, `${name}: ${HEAD.text(c.title)}`, {isPartOf:{'@type':'Book', '@id':bookLD['@id'], name:b.name, url:pb.url}})); }); }

  for(const id in d.TOPICS){ const T = d.TOPICS[id], p = HEAD.topic(id, T.title, T.lead, T.ask), by = {};
    (T.notes || []).filter(n => names[n.book]).forEach(n => (by[n.book] = by[n.book] || []).push(n));
    add(p, [['/topics', 'Topics'], [p.path, T.title]], linked(`<h1>${T.title}</h1>${T.ask ? `<p>${esc(T.ask)}</p>` : ''}${lede(T.lead)}${(T.aka || []).length ? `<p>Also called: ${T.aka.map(esc).join(', ')}.</p>` : ''}`
      + T.sections.map(s => `<h2>${s.h}</h2>${para(s.b)}${s.refs ? `<p>${s.refs}</p>` : ''}`).join(''), null, null)
      + (Object.keys(by).length ? `<h2>Notes on the passages</h2>` + Object.keys(by).map(k => `<h3>${esc(names[k])}</h3><ul>${by[k].slice(0, 12).map(n => `<li>${a(`/${k}/${n.v.split(':')[0]}`, `${names[k]} ${n.v}`)} ${n.t}. ${n.p || ''}</li>`).join('')}</ul>`).join('') : '')
      + ((T.related || []).length ? `<h2>Related topics</h2>${topicLinks(T.related)}` : '')
      + ((T.books || []).some(k => names[k]) ? `<h2>Books that speak of it</h2>${list(T.books.filter(k => names[k]).map(k => [`/${k}`, names[k]]))}` : ''),
      article(p, T.title)); }
  for(const T of Object.values(d.TIMELINES)){ const p = HEAD.timeline(T); add(p, [['/timelines', 'Timelines'], [p.path, T.title]], `<h1>${T.title}</h1>${para(T.summary)}${T.about || ''}`); }
  for(const x of Object.values(d.ARTICLES)){ const p = HEAD.article(x); add(p, [['/articles', 'Articles'], [p.path, x.title]], `<h1>${x.title}</h1>${x.html}`, article(p, x.title, {datePublished:x.date})); }
  return out;
}
/* write every page's file, and remove the files of pages that are gone */
function writePages(dir, page, list){
  const want = new Set(['index.html']), keep = new Set(['data', 'img', 'tiles']);
  for(const p of list){ const f = p.path.slice(1) + '/index.html'; want.add(f); fs.mkdirSync(path.dirname(path.join(dir, f)), {recursive:true});
    fs.writeFileSync(path.join(dir, f), fillIn(withHead(page, p), p.html, p.ld, modeOf(p.path))); }
  (function prune(rel){ for(const f of fs.readdirSync(path.join(dir, rel), {withFileTypes:true})){ const r = rel ? `${rel}/${f.name}` : f.name;
    if(f.isDirectory()){ if(rel || !keep.has(f.name)){ prune(r); if(!fs.readdirSync(path.join(dir, r)).length) fs.rmdirSync(path.join(dir, r)); } } else if(r.endsWith('.html') && !want.has(r)) fs.unlinkSync(path.join(dir, r)); } })('');
}
/* index.html answers / and every address without a file, so it has no canonical address of its own (the app sets it) and drops
   its text at once anywhere but at / */
function homePage(page, H, books){
  const html = `<h1>${esc(H.title)}</h1>${H.lead}${H.cards.map(c => `<h2>${c.h}</h2>${c.html}`).join('')}<h2>Start reading</h2>${list(H.start.map(id => [`/${id}`, books.find(b => b.id === id).name]))}`
    + `<h2>Explore</h2>${list([['/library', 'All the scrolls: every book and writing'], ['/topics', 'Topics: people, places, ideas and more'], ['/timelines', 'Timelines'], ['/mission', 'Our mission and how the collection is made'], ['/releases', 'What is new'], ['/privacy', 'Privacy notice']])}`;
  const guard = `<script>if(location.pathname !== '/') document.documentElement.className = '';</script>`;
  return fillIn(page, html, guard + '\n' + ld([{'@type':'WebSite', '@id':HOME + '/#site', name:HEAD.SITE, url:HOME + '/', inLanguage:'en', publisher:{'@id':ORG['@id']}}, ORG]), '');
}
module.exports = {pages, writePages, homePage};
