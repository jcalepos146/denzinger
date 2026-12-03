/* The source library: read the collection's documents whole.
   Routes (in the address after #):
     /                    documents, by collection and date
     /doc/<id>[/<entry>]  one document from beginning to end, optionally opened at an entry
     /enchiridion         the sections of the Enchiridion
     /s/<n>[/<entry>]     one section of the Enchiridion, in Denzinger's order
     /editions            the printed source editions
     /search/<words>      every text, English and Latin
     /recent              what was read last on this device
   The catalogue is loaded once; a section's text is loaded when it is first read. */
(function () {
  'use strict';
  const view = document.getElementById('view');
  const qInput = document.getElementById('q');
  const store = {
    get(k, d) { try { const v = localStorage.getItem('srclib:' + k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem('srclib:' + k, JSON.stringify(v)); } catch (_) { /* private window */ } },
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fold = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/j/g, 'i').replace(/v/g, 'u');
  const label = id => {
    const base = id.replace(/-\d+$/, '');
    return /^[A-Z]{2}/.test(base) ? base.replace(/^([A-Z]{2,})(\d)/, '$1 $2') : 'n. ' + base;
  };
  const reEsc = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const enc = id => encodeURIComponent(id).replace(/\*/g, '%2A');
  const readerLink = id => '../n/' + encodeURIComponent(id.replace(/\*/g, '_s')) + '/';
  const COVERAGE = {
    'full-text': ['Full text', 'full'], excerpts: ['Selection', ''], summary: ['Summary', ''],
    editorial: ['Editorial note', ''], unreviewed: ['Unreviewed', ''], none: ['External only', 'none'],
  };

  let CAT = null;
  const texts = new Map();   // section number -> rows
  const where = new Map();   // entry id -> section number, filled as sections load
  const docById = new Map();

  // ------------------------------------------------------------------ settings
  const prefs = { size: store.get('size', 0), latin: store.get('latin', 'off'), theme: store.get('theme', 'auto') };
  function applyPrefs() {
    document.documentElement.style.setProperty('--size', (1.15 + prefs.size * 0.1).toFixed(2) + 'rem');
    if (prefs.theme === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', prefs.theme);
    for (const r of document.querySelectorAll('input[name="latin"]')) r.checked = r.value === prefs.latin;
    for (const r of document.querySelectorAll('input[name="theme"]')) r.checked = r.value === prefs.theme;
  }
  const optBtn = document.getElementById('optBtn');
  const opts = document.getElementById('opts');
  optBtn.addEventListener('click', () => {
    opts.hidden = !opts.hidden;
    optBtn.setAttribute('aria-expanded', String(!opts.hidden));
  });
  opts.addEventListener('click', ev => {
    const b = ev.target.closest('[data-size]');
    if (!b) return;
    prefs.size = Math.max(-3, Math.min(6, prefs.size + Number(b.dataset.size)));
    store.set('size', prefs.size); applyPrefs();
  });
  opts.addEventListener('change', ev => {
    const t = ev.target;
    if (t.name === 'latin') { prefs.latin = t.value; store.set('latin', t.value); route(); }
    if (t.name === 'theme') { prefs.theme = t.value; store.set('theme', t.value); }
    applyPrefs();
  });
  applyPrefs();

  // ------------------------------------------------------------------ data
  async function getJSON(path) {
    const res = await fetch(path);
    if (!res.ok) throw new Error(path + ': ' + res.status);
    return res.json();
  }
  async function section(n) {
    if (!texts.has(n)) {
      const rows = await getJSON('data/text/' + n + '.json');
      texts.set(n, rows);
      for (const r of rows) where.set(r.id, n);
    }
    return texts.get(n);
  }
  async function allSections(progress) {
    let done = 0;
    const todo = CAT.sections.map(s => s.n);
    const queue = todo.slice();
    async function worker() {
      while (queue.length) {
        const n = queue.shift();
        await section(n);
        done++; if (progress) progress(done, todo.length);
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()]);
  }

  // ------------------------------------------------------------------ recent reading
  function remember(kind, id, title, entry) {
    const list = store.get('recent', []).filter(r => !(r.kind === kind && r.id === id));
    list.unshift({ kind, id, title, entry: entry || null, at: Date.now() });
    store.set('recent', list.slice(0, 12));
  }
  function trackPosition(kind, id, title) {
    if (!('IntersectionObserver' in window)) return;
    let timer = 0;
    const io = new IntersectionObserver(items => {
      const top = items.filter(i => i.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (!top) return;
      clearTimeout(timer);
      timer = setTimeout(() => remember(kind, id, title, top.target.dataset.id), 400);
    }, { rootMargin: '-20% 0px -60% 0px' });
    for (const el of view.querySelectorAll('.ent')) io.observe(el);
    current.observer = io;
  }
  const current = { observer: null };

  // ------------------------------------------------------------------ rendering helpers
  function tag(cov) {
    const c = COVERAGE[cov] || [cov, ''];
    return `<span class="tag ${c[1]}">${esc(c[0])}</span>`;
  }
  function paras(list, words) {
    return list.map(p => `<p>${words ? highlight(p, words) : esc(p)}</p>`).join('');
  }
  function entryHtml(r, base, words, lastTopic) {
    let head = '';
    if (r.topic && r.topic !== lastTopic) head += `<h2 class="topic">${esc(r.topic)}</h2>`;
    if (r.source && r.topic !== lastTopic) head += `<p class="src">${esc(r.source)}</p>`;
    const ds = r.ds && r.ds.length ? `<span>DS ${esc(r.ds.join(', '))}</span>` : '';
    const en = paras(r.text, words);
    const la = r.la && prefs.latin !== 'off' ? `<div class="la" lang="la">${words ? highlight(r.la, words) : esc(r.la)}</div>` : '';
    const body = prefs.latin === 'side' && la ? `<div class="pair"><div>${en}</div>${la}</div>` : en + la;
    return head + `<article class="ent" id="e-${esc(r.id)}" data-id="${esc(r.id)}">
      <a class="no" href="${base}/${enc(r.id)}" title="Link to this passage">${esc(label(r.id))}${ds}</a>
      ${body}
      <p class="tools"><a href="${readerLink(r.id)}">Open in the Denzinger reader</a>${r.scan ? ` · <a href="#/scan/${esc(r.scan)}">Whole document from the scan</a>` : ''}${(r.at || []).map(([ia, leaf, cite, how]) =>
        ` · <a href="#/book/${esc(ia)}/n${leaf}" title="${how === 'text' ? 'Found by matching the Latin against the scan' : 'Found by the cited column or page; not checked against the text'}">${esc(cite)}${how === 'text' ? '' : ' (near)'}</a>`).join('')}</p>
    </article>`;
  }
  function highlight(text, words) {
    if (!words.length) return esc(text);
    // match on folded text, mark the same span of the original
    const src = String(text);
    const map = []; let flat = '';
    for (let i = 0; i < src.length; i++) {
      const f = fold(src[i]);
      for (let k = 0; k < f.length; k++) { flat += f[k]; map.push(i); }
    }
    const marks = [];
    for (const w of words) {
      let at = flat.indexOf(w);
      while (at !== -1) {
        if (!at || !/[a-z0-9]/.test(flat[at - 1])) marks.push([map[at], map[at + w.length - 1] + 1]);
        at = flat.indexOf(w, at + w.length);
      }
    }
    if (!marks.length) return esc(src);
    marks.sort((a, b) => a[0] - b[0]);
    let out = '', pos = 0;
    for (const [a, b] of marks) {
      if (a < pos) continue;
      out += esc(src.slice(pos, a)) + '<mark>' + esc(src.slice(a, b)) + '</mark>';
      pos = b;
    }
    return out + esc(src.slice(pos));
  }
  function setTab(name) {
    for (const a of document.querySelectorAll('.tabs a')) {
      if (a.dataset.tab === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
  }
  function show(html, opts) {
    if (current.observer) { current.observer.disconnect(); current.observer = null; }
    view.className = (opts && opts.cls) || '';
    view.innerHTML = html;
    document.title = ((opts && opts.title) ? opts.title + ' · ' : '') + 'Source Library · Eodem Sensu';
  }
  function scrollToEntry(id) {
    const el = id && document.getElementById('e-' + id);
    if (el) { el.classList.add('hit'); el.scrollIntoView({ block: 'start' }); }
    else window.scrollTo(0, 0);
  }

  // ------------------------------------------------------------------ views
  function viewDocs() {
    setTab('docs');
    const cols = [...new Set(CAT.docs.map(d => d.collection))];
    const saved = store.get('docFilter', { q: '', cov: 'all' });
    show(`<h1>Documents</h1>
      <p class="lede">${CAT.docs.length} catalogued documents, from the councils of the early Church to Leo XIV. Each opens as one continuous text; a selection says so. The rest of the collection is read in order under <a href="#/enchiridion">Enchiridion</a>.</p>
      <div class="controls">
        <input type="search" id="docQ" placeholder="Filter by title, issuer or year" value="${esc(saved.q)}" aria-label="Filter documents">
        <select id="docCov" aria-label="What the collection holds">
          <option value="all">All documents</option>
          <option value="text">With text here</option>
          <option value="full-text">Full text</option>
          <option value="none">External only</option>
        </select>
        <span class="count" id="docCount" role="status"></span>
      </div>
      <div id="docList"></div>`, { cls: '' });
    const qEl = document.getElementById('docQ'), covEl = document.getElementById('docCov');
    covEl.value = saved.cov;
    function draw() {
      const words = fold(qEl.value).trim().split(/\s+/).filter(Boolean);
      const cov = covEl.value;
      store.set('docFilter', { q: qEl.value, cov });
      let n = 0, html = '';
      for (const c of cols) {
        const rows = CAT.docs.filter(d => d.collection === c).filter(d => {
          if (cov === 'text' && !d.entries.length) return false;
          if ((cov === 'full-text' || cov === 'none') && d.coverage !== cov) return false;
          const hay = fold([d.title, d.issuer, d.genre, d.year, d.collection].join(' '));
          return words.every(w => hay.includes(w));
        });
        if (!rows.length) continue;
        n += rows.length;
        html += `<h2>${esc(c)}</h2><ul class="list">` + rows.map(d => `<li><a class="row" href="#/doc/${esc(d.id)}">
          <span class="yr">${esc(d.year || '')}</span><span class="t">${esc(d.title)}${tag(d.coverage)}</span>
          <span class="m">${esc([d.issuer, d.genre].filter(Boolean).join(' · '))}${d.entries.length ? ' · ' + d.entries.length + (d.entries.length === 1 ? ' passage' : ' passages') : ''}</span></a></li>`).join('') + '</ul>';
      }
      document.getElementById('docList').innerHTML = html || '<p class="empty">No document matches.</p>';
      document.getElementById('docCount').textContent = n + ' of ' + CAT.docs.length;
    }
    qEl.addEventListener('input', draw); covEl.addEventListener('change', draw);
    draw();
  }

  async function viewDoc(id, entry) {
    setTab('docs');
    const d = docById.get(id);
    if (!d) return notFound();
    show('<p class="loading">Loading the text…</p>', { title: d.title });
    const need = [...new Set(d.entries.map(e => e[1]))];
    await Promise.all(need.map(section));
    const rows = d.entries.map(([eid, n]) => texts.get(n).find(r => r.id === eid)).filter(Boolean);
    const facts = [
      ['Issued by', d.issuer], ['Kind', d.genre], ['Date', d.date || d.year], ['Held here', (COVERAGE[d.coverage] || [d.coverage])[0] + (d.totalSections ? ` (${rows.length} of ${d.totalSections} sections)` : rows.length ? ` (${rows.length} passages)` : '')],
      ['Translation', d.translation], ['Checked', d.textVerification], ['Reuse', d.rights],
    ].filter(f => f[1]);
    const links = d.links.map(l => `<a class="btn" href="${esc(l.url)}" rel="noreferrer">${esc(l.label)}${l.language ? ' (' + esc(l.language) + ')' : ''}</a>`
      + (iaLink(l.url) ? ` <a class="btn" href="${iaLink(l.url)}">Read the scan here</a>` : '')).join(' ');
    const complete = (d.full || []).map(f => `<a class="btn primary" href="#/full/${esc(d.id)}/${esc(f.file)}">${f.site
        ? `Complete ${esc(LANG[f.language] || f.language)} · translated for this site${f.reviewed ? '' : ', unreviewed'}`
        : `Complete ${esc(LANG[f.language] || f.language)} text · ${esc(f.published)}`}</a>`).join(' ')
      + (d.scans || []).map(id => { const s = scanInfo(id); return s ? ` <a class="btn" href="#/scan/${esc(id)}">Whole document in ${esc(s.series)} ${esc(s.volume)} · scan text</a>` : ''; }).join('');
    let last = null;
    const body = rows.map(r => { const h = entryHtml(r, '#/doc/' + esc(d.id), null, last); last = r.topic; return h; }).join('');
    const official = d.indexed
      ? ` The complete English text, ${d.indexed.articles} articles, is on the <a href="${esc(d.indexed.url)}" rel="noreferrer">Holy See’s website</a>. Its reuse is not established, so it is not reproduced here, but search finds the articles that contain your words.` : '';
    const notice = d.coverage === 'none'
      ? `<p class="note">The collection does not hold this text${d.full ? ', except the complete text above' : ''}.${official || ' Read it at the source above.'}</p>`
      : d.coverage !== 'full-text' ? `<p class="note">These are the passages the collection holds, not the whole document.${d.full ? ' The complete text is above.' : ''}${official}</p>` : '';
    show(`<header class="doc-head">
        <p class="by">${esc(d.collection)}</p>
        <h1>${esc(d.title)}</h1>
        ${d.summary ? `<p class="lede">${esc(d.summary)}</p>` : ''}
        <dl class="facts">${facts.map(f => `<dt>${esc(f[0])}</dt><dd>${esc(f[1])}</dd>`).join('')}</dl>
        ${complete ? `<p class="jump">${complete}</p>` : ''}
        ${links ? `<p class="jump">${links}</p>` : ''}
        ${rows.length > 3 ? `<p class="jump"><label>Go to <select id="go">${rows.map(r => `<option value="${esc(r.id)}">${esc(label(r.id))}${r.topic ? ' · ' + esc(r.topic.slice(0, 60)) : ''}</option>`).join('')}</select></label></p>` : ''}
      </header>${notice}<div class="text">${body}</div>
      <nav class="pager"><a href="#/">← All documents</a></nav>`, { title: d.title, cls: prefs.latin === 'side' ? 'side' : '' });
    bindGo('#/doc/' + d.id);
    scrollToEntry(entry);
    remember('doc', d.id, d.title, entry);
    trackPosition('doc', d.id, d.title);
  }

  function viewSections() {
    setTab('enchiridion');
    let html = `<h1>Enchiridion</h1>
      <p class="lede">Denzinger's collection in its own order, ${CAT.sections.length} sections from the creeds to the present, each read continuously. Numbers link to the same passage in the Denzinger reader.</p>`;
    let cent = null;
    html += CAT.sections.map(s => {
      const c = s.year ? (s.year < 0 ? 'Before Christ' : Math.floor((s.year - 1) / 100) + 1 + suffix(Math.floor((s.year - 1) / 100) + 1) + ' century') : '';
      const h = c !== cent ? (cent = c, `</ul><h2 class="cent">${esc(c)}</h2><ul class="list">`) : '';
      return h + `<li><a class="row" href="#/s/${s.n}"><span class="yr">${esc(label(s.first).replace(/^n\. /, ''))}</span>
        <span class="t">${esc(s.name)}</span><span class="m">${esc(s.dates)} · ${s.count} ${s.count === 1 ? 'entry' : 'entries'}</span></a></li>`;
    }).join('');
    show((html + '</ul>').replace('</ul><h2', '<h2'), { title: 'Enchiridion' });
  }
  function suffix(n) { return (n % 100 >= 11 && n % 100 <= 13) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'); }

  async function viewSection(n, entry) {
    setTab('enchiridion');
    const i = CAT.sections.findIndex(s => s.n === n);
    if (i < 0) return notFound();
    const s = CAT.sections[i];
    show('<p class="loading">Loading the text…</p>', { title: s.name });
    const rows = await section(n);
    let last = null;
    const body = rows.map(r => { const h = entryHtml(r, '#/s/' + n, null, last); last = r.topic; return h; }).join('');
    const prev = CAT.sections[i - 1], next = CAT.sections[i + 1];
    show(`<header class="doc-head"><p class="by">Enchiridion · ${esc(s.dates)}</p><h1>${esc(s.name)}</h1>
        <p class="lede">${s.count} ${s.count === 1 ? 'entry' : 'entries'}, ${esc(label(s.first))} to ${esc(label(s.last))}.</p>
        ${rows.length > 3 ? `<p class="jump"><label>Go to <select id="go">${rows.map(r => `<option value="${esc(r.id)}">${esc(label(r.id))}${r.topic ? ' · ' + esc(r.topic.slice(0, 60)) : ''}</option>`).join('')}</select></label></p>` : ''}
      </header><div class="text">${body}</div>
      <nav class="pager">${prev ? `<a href="#/s/${prev.n}">← ${esc(prev.name)}</a>` : '<span></span>'}${next ? `<a href="#/s/${next.n}">${esc(next.name)} →</a>` : ''}</nav>`,
    { title: s.name, cls: prefs.latin === 'side' ? 'side' : '' });
    bindGo('#/s/' + n);
    scrollToEntry(entry);
    remember('s', String(n), s.name, entry);
    trackPosition('s', String(n), s.name);
  }
  function bindGo(base) {
    const go = document.getElementById('go');
    if (go) go.addEventListener('change', () => { location.hash = base + '/' + enc(go.value); });
  }

  function viewEditions() {
    setTab('editions');
    show(`<h1>Source editions</h1>
      <p class="lede">${CAT.editions.length} printed and online editions behind the collection's texts: bullaria, conciliar collections, Migne and the Acta. A link may open a page, a whole volume or a complete document; check the scan before citing.</p>
      <div class="controls"><input type="search" id="edQ" placeholder="Filter by title, edition or language" aria-label="Filter editions"><span class="count" id="edCount" role="status"></span></div>
      <ul class="list" id="edList"></ul>`, { title: 'Source editions' });
    const q = document.getElementById('edQ');
    const rows = CAT.editions.map(e => [e, fold([e.title, e.edition, e.language].join(' '))]);
    function draw() {
      const words = fold(q.value).trim().split(/\s+/).filter(Boolean);
      const hit = rows.filter(([, h]) => words.every(w => h.includes(w))).map(([e]) => e);
      document.getElementById('edList').innerHTML = hit.map(e => `<li style="padding:.6rem 0">
        <div class="t" style="font:500 1.05rem var(--serif)">${esc(e.title)}</div>
        <div class="m" style="color:var(--muted);font-size:.9rem">${esc(e.edition)}${e.language ? ' · ' + esc(e.language) : ''} · <a href="${esc(e.url)}" rel="noreferrer">Open the edition</a>${iaLink(e.url) ? ` · <a href="${iaLink(e.url)}">Read the scan here</a>` : ''}</div>
        ${e.transcription ? `<details><summary>${esc(e.textStatus || 'Transcription')}</summary><p class="la" lang="la">${esc(e.transcription)}</p></details>` : ''}</li>`).join('');
      document.getElementById('edCount').textContent = hit.length + ' of ' + rows.length;
    }
    q.addEventListener('input', draw); draw();
  }

  function viewRecent() {
    setTab('recent');
    const list = store.get('recent', []);
    show(`<h1>Recent</h1><p class="lede">What you last read on this device, opened where you left off. Nothing is sent anywhere.</p>
      ${list.length ? '<ul class="list">' + list.map(r => `<li><a class="row" href="#/${esc(r.kind)}/${esc(r.id)}${r.entry ? '/' + enc(r.entry) : ''}">
        <span class="yr">${r.entry ? esc(r.kind === 'book' ? 'scan ' + (Number(r.entry.slice(1)) + 1) : r.kind === 'full' ? '¶ ' + r.entry : label(r.entry).replace(/^n\. /, '')) : ''}</span><span class="t">${esc(r.title)}</span>
        <span class="m">${new Date(r.at).toLocaleDateString()}</span></a></li>`).join('') + '</ul>'
        : '<p class="empty">Nothing read yet.</p>'}`, { title: 'Recent' });
  }

  let searchRun = 0;
  async function viewSearch(raw) {
    setTab('');
    const run = ++searchRun;
    qInput.value = raw;
    const quoted = /^\s*["“].*["”]\s*$/.test(raw);
    const words = fold(raw.replace(/["“”]/g, ' ')).trim().split(/\s+/).filter(w => w.length > 1);
    if (!words.length) { show('<h1>Search</h1><p class="empty">Type at least two letters.</p>', { title: 'Search' }); return; }
    show(`<h1>Search</h1><p class="lede" id="prog">Loading every text…</p>`, { title: raw });
    await allSections((a, b) => { const p = document.getElementById('prog'); if (p && run === searchRun) p.textContent = `Loading every text… ${a} of ${b}`; });
    if (run !== searchRun) return;
    // whole words, matched at the start of a word; the exact phrase ranks first
    const B = '(?:^|[^a-z0-9])';
    const re = words.map(w => new RegExp(B + reEsc(w)));
    const phrase = new RegExp(B + words.map(w => reEsc(w)).join('[^a-z0-9]+'));
    const hits = [];
    for (const s of CAT.sections) {
      for (const r of texts.get(s.n)) {
        const en = fold(r.text.join(' ') + ' ' + (r.topic || ''));
        const la = r.la ? fold(r.la) : '';
        const ph = words.length > 1 && (phrase.test(en) ? 'en' : phrase.test(la) ? 'la' : '');
        if (quoted && words.length > 1 && !ph) continue;
        const enAll = re.every(x => x.test(en));
        if (ph || enAll || re.every(x => x.test(en) || x.test(la))) hits.push([r, s, ph || (enAll ? 'en' : 'la'), ph ? 0 : 1]);
      }
    }
    hits.sort((a, b) => a[3] - b[3]);
    const nPhrase = hits.filter(h => !h[3]).length;
    const shown = hits.slice(0, 300);
    const rows = shown.map(([r, s, lang]) => {
      const doc = docById.get(r.doc);
      const base = doc ? '#/doc/' + doc.id : '#/s/' + s.n;
      const src = lang === 'la' ? r.la : r.text.join(' ');
      return `<li><div class="where"><a href="${base}/${enc(r.id)}">${esc(label(r.id))}</a> · ${esc(doc ? doc.title : s.name)}${lang === 'la' ? ' · Latin' : ''}</div>
        <p class="snip" ${lang === 'la' ? 'lang="la"' : ''}>${snippet(src, words)}</p></li>`;
    }).join('');
    const said = words.length > 1
      ? `${nPhrase} ${nPhrase === 1 ? 'passage has' : 'passages have'} the phrase “${esc(words.join(' '))}”` + (quoted ? '' : `, and ${hits.length - nPhrase} more have all the words`)
      : `${hits.length} ${hits.length === 1 ? 'passage has' : 'passages have'} “${esc(words[0])}”`;
    const [fullHits, official, scanHits] = await Promise.all([searchFull(words, re, phrase, quoted), searchIndex(words), searchScans(words, re, phrase, quoted)]);
    if (run !== searchRun) return;
    const fullRows = fullHits.slice(0, 100).map(([t, k, para]) => `<li><div class="where"><a href="#/full/${esc(t.doc)}/${esc(t.file)}/${k + 1}">¶ ${k + 1}</a> · ${esc(docById.get(t.doc).title)} · ${t.basis === 'site-translation' ? `${esc(LANG[t.language] || t.language)} translated for this site${t.review.status === 'reviewed' ? '' : ', unreviewed'}` : `complete ${esc(LANG[t.language] || t.language)} text, ${esc(t.published)}`}</div>
        <p class="snip" lang="${esc(t.language)}">${snippet(para, words)}</p></li>`).join('');
    const offRows = official.slice(0, 150).map(([doc, url, art]) => `<li><div class="where"><a href="${esc(url)}" rel="noreferrer">${esc(/^\d/.test(art[0]) ? 'Article ' + art[0] : art[0])}</a> · ${esc(doc.title)} · official text on vatican.va</div>
        <p class="snip">${esc(art[1])} …</p></li>`).join('');
    show(`<h1>Search</h1><p class="lede">${said}${hits.length > shown.length ? `; the first ${shown.length} are shown` : ''}. Words match from their start; accents, <i>j/i</i> and <i>u/v</i> are ignored. Put a phrase in quotation marks to find only the phrase.</p>
      ${rows ? `<ul class="hits">${rows}</ul>` : '<p class="empty">Nothing found in the collection’s passages.</p>'}
      ${fullRows ? `<h2>In the complete texts</h2><p class="lede">${fullHits.length} ${fullHits.length === 1 ? 'paragraph' : 'paragraphs'} of public-domain texts shown here whole.</p><ul class="hits">${fullRows}</ul>` : ''}
      ${scanHits.length ? `<h2>In documents from the scans</h2><p class="lede">${scanHits.length} ${scanHits.length === 1 ? 'page' : 'pages'} of whole documents cut from public-domain volumes; machine-read text, uncorrected.</p><ul class="hits">${scanHits.slice(0, 100).map(([s, t, i]) => `<li><div class="where"><a href="#/scan/${esc(s.id)}/n${t.from + i}">${esc(t.labels[i] ? 'p. ' + t.labels[i] : 'scan ' + (t.from + i + 1))}</a> · ${esc(s.title)} · ${esc(s.series)} ${esc(s.volume)}</div><p class="snip" lang="la">${snippet(t.pages[i].replace(/\s+/g, ' '), words)}</p></li>`).join('')}</ul>` : ''}
      ${offRows ? `<h2>In official texts not reproduced here</h2><p class="lede">${official.length} ${official.length === 1 ? 'article contains' : 'articles contain'} all the words (in any order). The text itself is on the Holy See’s website; only its first words are shown.</p><ul class="hits">${offRows}</ul>` : ''}`, { title: raw });
  }

  // ------------------------------------------------------------------ complete texts
  const LANG = { la: 'Latin', en: 'English', grc: 'Greek', it: 'Italian', fr: 'French', de: 'German', es: 'Spanish' };
  const fullCache = new Map();
  async function fullText(file) {
    if (!fullCache.has(file)) fullCache.set(file, getJSON('data/full/' + file + '.json'));
    return fullCache.get(file);
  }
  async function searchFull(words, re, phrase, quoted) {
    const files = CAT.docs.flatMap(d => (d.full || []).map(f => [d, f]));
    const out = [];
    for (const [d, f] of files) {
      const t = await fullText(f.file);
      t.file = f.file;
      t.paragraphs.forEach((p, k) => {
        const x = fold(p);
        const ph = words.length > 1 && phrase.test(x);
        if (ph || (!quoted && re.every(r => r.test(x)))) out.push([t, k, p, ph ? 0 : 1]);
      });
    }
    return out.sort((a, b) => a[3] - b[3]);
  }
  async function viewFull(id, file) {
    setTab('docs');
    const d = docById.get(id);
    const f = d && (d.full || []).find(x => x.file === file.split('/')[0]);
    if (!f) return notFound();
    const para = Number(file.split('/')[1]) || 0;
    show('<p class="loading">Loading the text…</p>', { title: d.title });
    const t = await fullText(f.file);
    // one note per supplied passage, after its last paragraph
    const supplied = new Map((t.supplements || []).map(s => {
      const a = Math.min(...s.paragraphs), b = Math.max(...s.paragraphs);
      return [b, `${a === b ? '¶ ' + a + ' is' : '¶ ' + a + '–' + b + ' are'} missing from the web transcription; supplied from the printed edition (${s.from})`];
    }));
    // a translation made for this site: beside its public-domain original, paragraph for paragraph
    const site = t.basis === 'site-translation';
    const orig = site ? (d.full || []).find(x => x.file === t.from) : null;
    const origLang = orig ? (LANG[orig.language] || orig.language) : '';
    const beside = k => orig ? ` · <a class="no" href="#/full/${esc(id)}/${esc(orig.file)}/${k + 1}" title="The same paragraph in the original">${esc(origLang)}</a>` : '';
    const body = t.paragraphs.map((p, k) => `<article class="ent" id="e-p${k + 1}" data-id="p${k + 1}"><a class="no" href="#/full/${esc(id)}/${esc(f.file)}/${k + 1}">¶ ${k + 1}</a>${beside(k)}<p>${esc(p)}</p>${supplied.has(k + 1) ? `<p class="note">${esc(supplied.get(k + 1))}.</p>` : ''}</article>`).join('');
    const scan = t.scan ? ` <a class="btn" href="#/book/${esc(t.scan.ia)}/n${t.scan.leaf}">The printed edition (scan)</a>` : '';
    // a text transcribed straight from the scan has no web page of its own to point back to
    const fromScan = t.scan && String(t.url).startsWith(`https://archive.org/details/${t.scan.ia}/`);
    const origin = site ? (orig ? `<a class="btn" href="#/full/${esc(id)}/${esc(orig.file)}">The ${esc(origLang)} original</a>` : '')
      : fromScan ? '' : `<a class="btn" href="${esc(t.url)}" rel="noreferrer">The page it was taken from</a>`;
    const reviewed = site && t.review.status === 'reviewed';
    const how = site ? `Translated for this site from the ${esc(origLang)} of ${esc(orig ? orig.edition : t.from)}${reviewed ? '' : '; not yet reviewed by an editor'}. Each paragraph renders the paragraph of the same number in the original; quote the original, not this translation.`
      : fromScan ? 'Transcribed from the printed edition and divided as it divides the text; check quotations against the scan.'
      : 'Copied from the page above and divided as it divides the text; check quotations against the printed edition.';
    const made = site ? `<dt>Translated</dt><dd>${esc(t.translator)}, ${esc(t.translated)}</dd><dt>Review</dt><dd>${reviewed
      ? `Reviewed by ${esc(t.review.reviewer)}, ${esc(t.review.date)}` : 'Not yet reviewed'}${t.review.note ? ' · ' + esc(t.review.note) : ''}</dd>` : '';
    const fixes = (t.corrections || []).length ? `<dt>Corrected</dt><dd>${t.corrections.map(c => `${esc(c.was)} → ${esc(c.now)}`).join('; ')} (against the printed edition)</dd>` : '';
    show(`<header class="doc-head"><p class="by"><a href="#/doc/${esc(id)}">${esc(d.title)}</a> · complete text</p>
        <h1>${esc(d.title)}</h1>
        <dl class="facts"><dt>Edition</dt><dd>${esc(t.edition)}</dd>${t.transcription ? `<dt>Transcription</dt><dd>${esc(t.transcription)}</dd>` : ''}
        <dt>Language</dt><dd>${esc(LANG[t.language] || t.language)}</dd>${made}<dt>Reuse</dt><dd>${esc(t.basisNote)}</dd>${fixes}</dl>
        <p class="jump">${origin}${scan} <a class="btn" href="#/doc/${esc(id)}">The collection’s passages, in English</a></p>
      </header><p class="note">${how}</p>
      <div class="text" lang="${esc(t.language)}">${body}</div>
      <nav class="pager"><a href="#/doc/${esc(id)}">← ${esc(d.title)}</a></nav>`, { title: d.title + ' (complete)' });
    scrollToEntry(para ? 'p' + para : null);
    remember('full', id + '/' + f.file, d.title + ' (complete ' + (LANG[t.language] || t.language) + ')', para ? String(para) : null);
  }

  // the word index of official texts that are not reproduced: shards by the first two letters of a word
  const shardCache = new Map();
  let previews = null;
  function shard(prefix) {
    if (!shardCache.has(prefix)) shardCache.set(prefix, getJSON('data/ix/' + encodeURIComponent(prefix) + '.json').catch(() => ({})));
    return shardCache.get(prefix);
  }
  async function searchIndex(words) {
    if (!CAT.complete || !CAT.complete.indexed) return [];
    if (!previews) previews = getJSON('data/ix/_articles.json');
    const sets = [];
    for (const w of words) {
      const sh = await shard(w.slice(0, 2));
      const hit = new Set();
      for (const [word, postings] of Object.entries(sh)) {
        if (!word.startsWith(w)) continue;
        for (const [doc, ...arts] of postings) for (const a of arts) hit.add(doc + ':' + a);
      }
      sets.push(hit);
    }
    const [first, ...rest] = sets.sort((a, b) => a.size - b.size);
    const keys = [...first].filter(k => rest.every(s => s.has(k)));
    const pv = await previews;
    return keys.map(k => k.split(':').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1])
      .map(([doc, a]) => [docById.get(pv[doc].doc) || { title: pv[doc].doc }, pv[doc].url, pv[doc].articles[a]]);
  }

  // ------------------------------------------------------------------ books: public-domain scans read live from the Internet Archive
  const IA = 'https://archive.org';
  function iaLink(url) {
    const m = /^https:\/\/archive\.org\/details\/([A-Za-z0-9._-]+)(?:\/page\/(n?\d+))?/.exec(url || '');
    if (!m) return '';
    const page = m[2] ? (m[2][0] === 'n' ? m[2] : 'p' + m[2]) : '';
    return '#/book/' + m[1] + (page ? '/' + page : '');
  }
  function shelfBook(ia) {
    for (const s of CAT.shelf || []) for (const b of s.books) if (b.ia === ia) return [s, b];
    return [null, null];
  }
  function viewBooks() {
    setTab('books');
    const shelf = CAT.shelf || [];
    const total = shelf.reduce((n, s) => n + s.books.length, 0);
    show(`<h1>Books</h1>
      <p class="lede">${total} volumes printed before ${CAT.complete ? CAT.complete.publishedBefore : 1931}, in the public domain: the great collections of councils, bulls, Fathers and acts. Each opens here page by page, with the OCR text from the Internet Archive and the scan beside it, and can be searched inside. Nothing is copied into this site; the pages are read from the Internet Archive when you open them.</p>
      ${(CAT.scans || []).length ? `<details><summary><b>Documents cut from these volumes</b> · ${CAT.scans.length}</summary>
        <p class="lede">Whole documents found in the scans from the collection’s passages, each with its pages and the scan beside the text.</p>
        <ul class="list">${CAT.scans.map(s => `<li><a class="row" href="#/scan/${esc(s.id)}"><span class="yr">${esc(s.year)}</span><span class="t">${esc(s.title)}</span>
        <span class="m">${esc(s.series)} ${esc(s.volume)} · scans ${s.from + 1}–${s.to + 1} · ${s.entries} ${s.entries === 1 ? 'entry' : 'entries'}</span></a></li>`).join('')}</ul></details>` : ''}
      <div class="controls"><input type="search" id="bkQ" placeholder="Filter by title, passage, volume or year" aria-label="Filter books"><span class="count" id="bkCount" role="status"></span></div>
      <div id="bkList"></div>`, { title: 'Books' });
    const q = document.getElementById('bkQ');
    function draw() {
      const words = fold(q.value).trim().split(/\s+/).filter(Boolean);
      let n = 0;
      const html = shelf.map(s => {
        const links = s.links || [];
        const books = s.books.filter(b => {
          const labels = links.filter(l => l.ia === b.ia).map(l => l.label);
          const text = fold([s.title, b.title, b.volume, b.year, ...labels].join(' '));
          return words.every(w => text.includes(w));
        });
        n += books.length;
        if (!books.length) return '';
        const readingLinks = links.filter(l => books.some(b => b.ia === l.ia));
        return `<details ${words.length ? 'open' : ''}><summary><b>${esc(s.title)}</b> · ${books.length} ${books.length === 1 ? 'volume' : 'volumes'}</summary>
          <p class="lede">${esc(s.about)}</p><ul class="list">${books.map(b => `<li><a class="row" href="#/book/${esc(b.ia)}">
          <span class="yr">${esc(b.volume || '')}</span><span class="t">${esc(b.title)}</span><span class="m">${esc(b.year)} · ${esc(b.ia)}</span></a></li>`).join('')}</ul>
          ${readingLinks.length ? `<ul aria-label="Reading links">${readingLinks.map(l => `<li>
            <a href="#/book/${esc(l.ia)}/n${l.leaf}">${esc(l.label)}</a>
            ${l.translationUrl ? ` · <a href="${esc(l.translationUrl)}" rel="noreferrer" aria-label="English scan of ${esc(l.label)}">English scan at Internet Archive</a>` : ''}
          </li>`).join('')}</ul>` : ''}</details>`;
      }).join('');
      document.getElementById('bkList').innerHTML = html || '<p class="empty">No book matches.</p>';
      document.getElementById('bkCount').textContent = n + ' of ' + total;
    }
    q.addEventListener('input', draw); draw();
  }

  // ------------------------------------------------------------------ whole documents cut from the scans
  const scanCache = new Map();
  function scanInfo(id) { return (CAT.scans || []).find(s => s.id === id); }
  function scanText(id) {
    if (!scanCache.has(id)) scanCache.set(id, getJSON('data/ocr/' + encodeURIComponent(id) + '.json'));
    return scanCache.get(id);
  }
  async function viewScan(id, at) {
    setTab('books');
    const info = scanInfo(id);
    if (!info) return notFound();
    show('<p class="loading">Loading the text…</p>', { title: info.title });
    const t = await scanText(id);
    const showScan = store.get('scan', true);
    const body = t.pages.map((p, i) => {
      const leaf = t.from + i, lab = t.labels[i] ? 'p. ' + t.labels[i] : 'scan ' + (leaf + 1);
      return `<section class="scanpage" id="e-n${leaf}"><h2 class="topic"><a href="#/book/${esc(t.ia)}/n${leaf}">${esc(lab)}</a> <span class="count">scan ${leaf + 1}</span></h2>
        <div class="${showScan ? 'pair page' : 'page'}"><pre class="ocr" lang="la">${esc(p || '(no text on this page)')}</pre>
        ${showScan ? `<img class="scan" loading="lazy" alt="Scan ${leaf + 1}" src="${IA}/download/${encodeURIComponent(t.ia)}/page/n${leaf}_w800.jpg">` : ''}</div></section>`;
    }).join('');
    show(`<header class="doc-head"><p class="by"><a href="#/books">Books</a> · documents from the scans</p>
        <h1>${esc(t.title)}</h1>
        <dl class="facts"><dt>Printed in</dt><dd>${esc(t.seriesTitle)}${t.volume ? ', vol. ' + esc(t.volume) : ''} (${esc(t.year)}), scans ${t.from + 1}–${t.to + 1}</dd>
        <dt>Bounds</dt><dd>${esc(t.bounds)}</dd><dt>Text</dt><dd>${esc(t.note)}</dd><dt>Reuse</dt><dd>Printed ${esc(t.year)}; in the public domain in the United States.</dd>
        <dt>Entries</dt><dd>${t.entries.length} in this collection: ${t.entries.slice(0, 12).map(eid => esc(label(eid))).join(', ')}${t.entries.length > 12 ? '…' : ''}</dd></dl>
        <p class="jump"><a class="btn" href="#/book/${esc(t.ia)}/n${t.from}">Open the whole volume here</a> <button type="button" id="scTog" aria-pressed="${showScan}">Scan beside the text</button></p>
      </header>
      <p class="note">The bounds are found from the printed volume and may take in the end of the document before or the start of the one after. The text is machine-read and uncorrected.</p>
      <div class="scanpages">${body}</div>`, { title: t.title, cls: showScan ? 'wide' : '' });
    document.getElementById('scTog').addEventListener('click', () => { store.set('scan', !showScan); route(); });
    scrollToEntry(at || null);
    remember('scan', id, t.title + ' (scan text)', null);
  }
  async function searchScans(words, re, phrase, quoted) {
    const out = [];
    await Promise.all((CAT.scans || []).map(async s => {
      const t = await scanText(s.id);
      t.pages.forEach((p, i) => {
        const x = fold(p);
        if (re.every(r => r.test(x)) && (!quoted || words.length < 2 || phrase.test(x))) out.push([s, t, i, phrase.test(x) ? 0 : 1]);
      });
    }));
    return out.sort((a, b) => a[3] - b[3]);
  }

  function onScan(ia, k) {
    const ids = ((CAT.onScan || {})[ia] || {})[String(k)] || [];
    if (!ids.length) return '';
    return `<p class="note">On this scan, matched against the collection’s Latin: ${ids.map(([id, n, doc]) =>
      `<a href="${docById.has(doc) ? '#/doc/' + esc(doc) : '#/s/' + n}/${enc(id)}">${esc(label(id))}</a>`).join(', ')}.</p>`;
  }
  const books = new Map();
  async function gunzipBytes(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error('the Internet Archive answered ' + res.status);
    if (!('DecompressionStream' in window)) throw new Error('this browser cannot unpack the page text');
    return new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }
  async function loadBook(ia) {
    if (books.has(ia)) return books.get(ia);
    const p = (async () => {
      const md = await (await fetch(`${IA}/metadata/${encodeURIComponent(ia)}`)).json();
      if (!md || !md.metadata) throw new Error('the Internet Archive has no item ' + ia);
      const m = md.metadata;
      const year = parseInt(String(m.year || m.date || '').match(/\d{4}/) || '', 10);
      const [series, entry] = shelfBook(ia);
      if (!(year < 1931) && !(entry && entry.year < 1931)) throw new Error('this item is not shown here: it is not known to have been published before 1931');
      const names = (md.files || []).map(f => f.name);
      const find = suffix => names.find(n => n.endsWith(suffix));
      const dl = name => `${IA}/download/${encodeURIComponent(ia)}/${name.split('/').map(encodeURIComponent).join('/')}`;
      const book = { ia, title: Array.isArray(m.title) ? m.title.join(' ') : m.title || ia, year: entry ? entry.year : year, series, entry,
        volume: (entry && entry.volume) || m.volume || '', pages: [], labels: [], leaves: true };
      const st = find('_hocr_searchtext.txt.gz'), pi = find('_hocr_pageindex.json.gz');
      if (st && pi) {
        const [bytes, index] = await Promise.all([gunzipBytes(dl(st)), gunzipBytes(dl(pi))]);
        const dec = new TextDecoder('utf-8');
        const idx = JSON.parse(dec.decode(index));
        // the page index counts characters (code points), not bytes
        const all = dec.decode(bytes);
        const chars = /[\uD800-\uDBFF]/.test(all) ? Array.from(all) : null;
        book.pages = idx.map(([a, b]) => chars ? chars.slice(a, b).join('') : all.slice(a, b));
        const pn = find('_page_numbers.json');
        if (pn) {
          try {
            const nums = await (await fetch(dl(pn))).json();
            (nums.pages || []).forEach((x, k) => { if (x && x.pageNumber) book.labels[k] = String(x.pageNumber); });
          } catch (_) { /* page numbers are a convenience */ }
        }
      } else {
        const txt = find('_djvu.txt');
        if (!txt) throw new Error('the Internet Archive has no OCR text for this item');
        const all = await (await fetch(dl(txt))).text();
        book.leaves = false;  // no page breaks: divide the text into parts
        for (let i = 0; i < all.length; i += 6000) book.pages.push(all.slice(i, i + 6000));
      }
      return book;
    })();
    books.set(ia, p);
    p.catch(() => books.delete(ia));
    return p;
  }
  async function viewBook(ia, pos) {
    setTab('books');
    if (!books.has(ia)) show('<p class="loading">Opening the book at the Internet Archive… A whole volume’s text is downloaded once, which can take ten seconds or more; after that every page turns at once.</p>', { title: ia });
    const book = await loadBook(ia);
    let k = 0;
    if (/^n\d+$/.test(pos || '')) k = Number(pos.slice(1));
    else if (/^p.+$/.test(pos || '')) { const at = book.labels.indexOf(pos.slice(1)); k = at >= 0 ? at : 0; }
    k = Math.max(0, Math.min(book.pages.length - 1, k));
    const lab = i => book.leaves ? (book.labels[i] ? 'p. ' + book.labels[i] : 'scan ' + (i + 1)) : 'part ' + (i + 1);
    const showScan = store.get('scan', true) && book.leaves;
    const text = book.pages[k] || '';
    const base = '#/book/' + encodeURIComponent(ia) + '/n';
    show(`<header class="doc-head"><p class="by"><a href="#/books">Books</a>${book.series ? ' · ' + esc(book.series.title) : ''}</p>
        <h1>${esc(book.title)}</h1>
        <p class="lede">${book.volume ? 'Volume ' + esc(book.volume) + ' · ' : ''}${esc(book.year)} · public domain · OCR text and scan from the <a href="${IA}/details/${encodeURIComponent(ia)}${book.leaves ? '/page/n' + k : ''}" rel="noreferrer">Internet Archive</a></p>
        <div class="bookbar">
          <a class="btn" href="${base}${Math.max(0, k - 1)}" ${k ? '' : 'aria-disabled="true"'} id="bkPrev">‹ Previous</a>
          <span class="at">${esc(lab(k))} <span class="count">of ${book.pages.length} ${book.leaves ? 'scans' : 'parts'}</span></span>
          <a class="btn" href="${base}${Math.min(book.pages.length - 1, k + 1)}" id="bkNext">Next ›</a>
          ${book.leaves ? `<form id="bkGo" class="inline"><input id="bkPage" placeholder="Page" aria-label="Go to printed page" size="6"> <button>Go</button></form>
          <button type="button" id="bkScan" aria-pressed="${showScan}">Scan</button>` : ''}
        </div>
        <form id="bkFind" class="controls"><input type="search" id="bkFindQ" placeholder="Search inside this book" aria-label="Search inside this book"><button>Search</button></form>
        <div id="bkHits"></div>
        ${onScan(ia, k)}
      </header>
      <div class="${showScan ? 'pair page' : 'page'}">
        <pre class="ocr" lang="${esc(book.series ? book.series.language : 'la')}">${esc(text.trim() || '(no text on this page)')}</pre>
        ${showScan ? `<img class="scan" alt="Scan of ${esc(lab(k))}" loading="lazy" src="${IA}/download/${encodeURIComponent(ia)}/page/n${k}_w800.jpg">` : ''}
      </div>
      <p class="note">OCR is the Internet Archive’s machine reading of the scan, uncorrected: check every quotation against the image.</p>`,
    { title: book.title + ' · ' + lab(k), cls: showScan ? 'wide' : '' });
    window.scrollTo(0, 0);
    remember('book', ia, book.title + (book.volume ? ' ' + book.volume : ''), 'n' + k);
    const go = document.getElementById('bkGo');
    if (go) go.addEventListener('submit', ev => {
      ev.preventDefault();
      const v = document.getElementById('bkPage').value.trim();
      const at = book.labels.findIndex(x => x && x.toLowerCase() === v.toLowerCase());
      if (at >= 0) location.hash = base + at;
      else if (/^\d+$/.test(v)) location.hash = base + Math.min(book.pages.length - 1, Number(v) - 1);
    });
    const sc = document.getElementById('bkScan');
    if (sc) sc.addEventListener('click', () => { store.set('scan', !showScan); route(); });
    document.getElementById('bkFind').addEventListener('submit', ev => {
      ev.preventDefault();
      const words = fold(document.getElementById('bkFindQ').value).trim().split(/\s+/).filter(w => w.length > 1);
      if (!words.length) return;
      const res = [];
      book.pages.forEach((p, i) => { const f = fold(p); if (words.every(w => f.includes(w))) res.push(i); });
      document.getElementById('bkHits').innerHTML = `<p class="count">${res.length} ${res.length === 1 ? 'page' : 'pages'} with ${words.map(w => '“' + esc(w) + '”').join(' and ')}</p>`
        + '<ul class="hits">' + res.slice(0, 100).map(i => `<li><div class="where"><a href="${base}${i}">${esc(lab(i))}</a></div><p class="snip">${snippet(book.pages[i], words)}</p></li>`).join('') + '</ul>';
    });
  }
  document.addEventListener('keydown', ev => {
    if (!/^#\/book\//.test(location.hash) || /input|textarea/i.test((document.activeElement || {}).tagName || '')) return;
    if (ev.key === 'ArrowLeft') { const a = document.getElementById('bkPrev'); if (a) location.hash = a.getAttribute('href'); }
    if (ev.key === 'ArrowRight') { const a = document.getElementById('bkNext'); if (a) location.hash = a.getAttribute('href'); }
  });
  function snippet(text, words) {
    const f = fold(text);
    let at = Math.min(...words.map(w => { const m = f.match(new RegExp('(?:^|[^a-z0-9])' + reEsc(w))); return m ? m.index : Infinity; }));
    if (!isFinite(at)) at = 0;
    const start = Math.max(0, at - 120), end = Math.min(text.length, at + 220);
    return (start ? '… ' : '') + highlight(text.slice(start, end), words) + (end < text.length ? ' …' : '');
  }

  function notFound() {
    show('<h1>Not found</h1><p>That text is not in the library. <a href="#/">See all documents</a>.</p>', { title: 'Not found' });
  }

  // ------------------------------------------------------------------ routing
  async function route() {
    const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    const [kind, a, ...rest] = h.split('/');
    const b = rest.join('/');
    try {
      if (!kind) viewDocs();
      else if (kind === 'doc') await viewDoc(a, b);
      else if (kind === 'enchiridion') viewSections();
      else if (kind === 's') await viewSection(Number(a), b);
      else if (kind === 'editions') viewEditions();
      else if (kind === 'recent') viewRecent();
      else if (kind === 'full') await viewFull(a, b);
      else if (kind === 'books') viewBooks();
      else if (kind === 'book') await viewBook(a, b);
      else if (kind === 'scan') await viewScan(a, b);
      else if (kind === 'search') await viewSearch([a, b].filter(Boolean).join('/'));
      else notFound();
    } catch (err) {
      show(`<h1>Could not open this</h1><p>${esc(err.message)}. If you are offline, open it again once you are connected.</p>`);
    }
  }
  document.getElementById('find').addEventListener('submit', ev => {
    ev.preventDefault();
    const v = qInput.value.trim();
    if (v) location.hash = '#/search/' + encodeURIComponent(v);
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === '/' && document.activeElement === document.body) { ev.preventDefault(); qInput.focus(); }
  });
  window.addEventListener('hashchange', route);

  getJSON('data/catalog.json').then(cat => {
    CAT = cat;
    for (const d of cat.docs) docById.set(d.id, d);
    route();
  }).catch(err => show(`<h1>The library did not load</h1><p>${esc(err.message)}</p>`));

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {});
  }
})();
