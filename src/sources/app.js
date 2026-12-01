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
      <p class="tools"><a href="${readerLink(r.id)}">Open in the Denzinger reader</a></p>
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
    const links = d.links.map(l => `<a class="btn" href="${esc(l.url)}" rel="noreferrer">${esc(l.label)}${l.language ? ' (' + esc(l.language) + ')' : ''}</a>`).join(' ');
    let last = null;
    const body = rows.map(r => { const h = entryHtml(r, '#/doc/' + esc(d.id), null, last); last = r.topic; return h; }).join('');
    const notice = d.coverage === 'none'
      ? '<p class="note">The collection does not hold this text. Read it at the source below.</p>'
      : d.coverage !== 'full-text' ? '<p class="note">This is a selection, not the whole document. The full text is at the source linked above.</p>' : '';
    show(`<header class="doc-head">
        <p class="by">${esc(d.collection)}</p>
        <h1>${esc(d.title)}</h1>
        ${d.summary ? `<p class="lede">${esc(d.summary)}</p>` : ''}
        <dl class="facts">${facts.map(f => `<dt>${esc(f[0])}</dt><dd>${esc(f[1])}</dd>`).join('')}</dl>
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
        <div class="m" style="color:var(--muted);font-size:.9rem">${esc(e.edition)}${e.language ? ' · ' + esc(e.language) : ''} · <a href="${esc(e.url)}" rel="noreferrer">Open the edition</a></div>
        ${e.transcription ? `<details><summary>${esc(e.textStatus || 'Transcription')}</summary><p class="la" lang="la">${esc(e.transcription)}</p></details>` : ''}</li>`).join('');
      document.getElementById('edCount').textContent = hit.length + ' of ' + rows.length;
    }
    q.addEventListener('input', draw); draw();
  }

  function viewRecent() {
    setTab('recent');
    const list = store.get('recent', []);
    show(`<h1>Recent</h1><p class="lede">What you last read on this device, opened where you left off. Nothing is sent anywhere.</p>
      ${list.length ? '<ul class="list">' + list.map(r => `<li><a class="row" href="#/${r.kind === 'doc' ? 'doc' : 's'}/${esc(r.id)}${r.entry ? '/' + enc(r.entry) : ''}">
        <span class="yr">${r.entry ? esc(label(r.entry).replace(/^n\. /, '')) : ''}</span><span class="t">${esc(r.title)}</span>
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
    show(`<h1>Search</h1><p class="lede">${said}${hits.length > shown.length ? `; the first ${shown.length} are shown` : ''}. Words match from their start; accents, <i>j/i</i> and <i>u/v</i> are ignored. Put a phrase in quotation marks to find only the phrase.</p>
      ${rows ? `<ul class="hits">${rows}</ul>` : '<p class="empty">Nothing found.</p>'}`, { title: raw });
  }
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
