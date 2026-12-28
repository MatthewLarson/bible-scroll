/* Each page's browser title and search description, shared by the build (which writes them into every page's own HTML file)
   and the browser (which sets them as the reader moves around), so the two always agree. */
(function(root, make){ if(typeof module === 'object' && module.exports) module.exports = make(); else root.HEAD = make(); })(this, function(){
  const SITE = 'Codex Collection', ORIGIN = 'https://codexcollection.com';
  const text = s => String(s == null ? '' : s).replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  /* whole sentences while they fit, otherwise cut at a word */
  const short = (s, max = 158) => { s = text(s); if(s.length <= max) return s;
    const cut = s.slice(0, max + 1), end = Math.max(...['. ', '? ', '! ', '." ', '?" ', '!" ', '.) '].map(x => { const i = cut.lastIndexOf(x); return i < 0 ? -1 : i + x.length - 1; }));
    return end >= 80 ? cut.slice(0, end) : cut.slice(0, max - 1).replace(/\s+\S*$/, '').replace(/[\s,;:(\u2013\u2014-]+$/, '') + '\u2026'; };
  /* the address of a page that has its own file ends in "/": Render serves Rut/3/index.html at /Rut/3/ but not at /Rut/3.
     Verse addresses (/Rut/3/9) have no file and stay as they are */
  const slash = h => h.replace(/^(\/[^/?]+(?:\/[^/?]+)?)(?=\?|$)/, '$1/');
  /* search results show about 60 characters: the site's name goes on only where it fits (Google prints the name itself anyway) */
  const page = (path, title, desc) => ({path, title: title ? (t => t.length > 45 ? t : `${t} \u00b7 ${SITE}`)(text(title)) : `${SITE}: Read the words. Understand the world. Decide for yourself.`, desc: short(desc), url: ORIGIN + encodeURI(slash(path))});
  const chName = (b, n) => b.vc.length === 1 ? b.name : `${b.name.replace(/^Psalms$/, 'Psalm')} ${n}`;
  const PAGES = {
    home: ['/', '', 'Ancient biblical and related writings translated into clear, everyday English from the original languages, with notes on history, culture, manuscripts and every major interpretation. Read the words. Understand the world. Decide for yourself.'],
    library: ['/library', 'The scrolls', 'Every book on the site: the 66 books of the Bible, books some churches hold as Scripture, early Christian writings, and writings of other peoples.'],
    resources: ['/resources', 'Resources', 'Study resources for the Bible and related writings: topic pages across every book, and historical timelines.'],
    topics: ['/topics', 'Topics', 'People, places, ideas, symbols, words, events and more, each followed through the whole Bible and the writings around it on one page.'],
    timelines: ['/timelines', 'Timelines', 'Historical charts of the Bible and world history to explore, with links to the books and topics they show.'],
    articles: ['/articles', 'Articles', 'Articles on the Bible, its history, its manuscripts and the writings around it.'],
    mission: ['/mission', 'Our mission', 'Why Codex Collection exists: everyone should be able to study ancient religious writings in depth and decide for themselves.'],
    privacy: ['/privacy', 'Privacy notice', 'What Codex Collection records when you visit, which companies are involved, and how to opt out. No accounts, no ads, nothing to buy.'],
    releases: ['/releases', 'Releases', 'What is new on Codex Collection: the books, notes and features added in each release.']};
  return {SITE, text, short, chName, slash, isSite: p => Object.values(PAGES).some(x => x[0] === p),
    site: k => Object.assign(page(...PAGES[k]), {desc:PAGES[k][2]}),   // written for the page, so never cut; home's is the one in app/shell.html
    book: (b, book) => page(`/${b.id}`, book ? `${b.name}: ${b.conv ? 'Conversational' : 'Plain'} English Translation & Commentary` : b.name, book && book.lead ? book.lead.join(' ') : `${b.name} in its original language and in English.`),
    chapter: (b, c) => page(`/${b.id}/${c.n}`, (t => t.length > 65 ? `${chName(b, c.n)} Commentary: ${text(c.title)}` : t)(`${chName(b, c.n)} Commentary & Translation: ${text(c.title)}`), (c.sum || []).join(' ')),
    /* ask: the question the topic answers, if content/seo.json has one */
    topic: (id, title, lead, ask) => page(`/topic/${id}`, ask || `${text(title)} | Topic Study`, lead),
    timeline: T => page(`/timeline/${T.id}`, T.title, T.summary),
    article: a => page(`/articles/${a.id}`, a.title, a.summary)};
});
