(() => {
'use strict';
/* data comes inline (the single page for Claude) or from window.DZ_DATA, which the Pages loader fetches */
const DATA = id => { const d = window.DZ_DATA; if (d && id in d) return d[id]; const el = document.getElementById(id); if (!el) throw new Error('no ' + id); return JSON.parse(el.textContent); };
let SITE = {};
try { SITE = DATA('site-data') || {}; } catch (_) {}
const PAGES = SITE.mode === 'pages';
const ARTIFACT_URL = PAGES ? (SITE.url || location.href.split('#')[0]) : 'https://claude.ai/artifact/7zZixgAnh8J2dPf5MX9Hdq';
/* Sealed research: untested work published only encrypted (data/sealed.json). Once opened with the password it is
   kept for this tab only (sessionStorage) and merged in here, before anything is indexed. */
const SEAL_KEY = 'dz-sealed-research';
const UNSEALED = (() => { try { const s = sessionStorage.getItem(SEAL_KEY); return s ? JSON.parse(s) : null; } catch (_) { return null; } })();
const RAW = DATA('data');
const SINCE = DATA('since-data').sort((a, b) => a.date.localeCompare(b.date));
const DISPUTED = (() => {
  const list = DATA('disputed-data');
  if (!UNSEALED) return list;
  const rel = UNSEALED.disputed_related || {};
  for (const q of list) if (rel[q.id]) q.related = rel[q.id];
  return list.concat(UNSEALED.disputed || []);
})();
const THREADS = DATA('threads-data');
const CHANGES = (() => { try { return DATA('changes-data'); } catch (_) { return []; } })();
const HERM = (() => { try { return DATA('hermeneutics-data'); } catch (_) { return { principles: [], method: [] }; } })();
const CONT = (() => { try { return DATA('continuity-data'); } catch (_) { return null; } })();
const SEALED = CONT && CONT.sealed ? CONT.sealed : null;
if (CONT && UNSEALED && UNSEALED.continuity) {
  const s = UNSEALED.continuity, full = new Map(s.cases.map(c => [c.id, c]));
  const refsOf = c => [...new Set([...c.texts.flatMap(t => t.refs || []), ...c.propositions.map(p => p.ref).filter(Boolean), ...(c.refs_extra || [])])];
  CONT.cases = CONT.cases.map(c => c.sealed && full.has(c.id) ? { ...full.get(c.id), refs: refsOf(full.get(c.id)) } : c);
  CONT.gate = s.gate;
  CONT.backlog = CONT.backlog.concat(s.backlog || []).sort((a, b) => parseInt(a.id.slice(2), 10) - parseInt(b.id.slice(2), 10));
  for (const ch of CONT.meta.changes) if (s.meta_changes && s.meta_changes[ch.version]) ch.change = s.meta_changes[ch.version];
}
const SEALED_TARGETS = new Set(SEALED ? [...SEALED.cases.map(c => 'case-' + c.id), ...SEALED.disputed.map(q => 'q-' + q.id)] : []);
const CASES = CONT ? CONT.cases.filter(c => !c.sealed) : [];
const CASE_BY_ID = new Map(CASES.map(c => [c.id, c]));
const PROP_INDEX = new Map(); for (const c of CASES) for (const p of c.propositions) PROP_INDEX.set(p.id, [c, p]);
const LIBRARY = DATA('library-data');
const SOURCES = new Map(LIBRARY.records.map(r => [r.id, r]));
const CENS = RAW.censures || [];
const QUALITY = RAW.quality || {};
const CURATED = RAW.curated || [];
const BOOKS = RAW.books.map(([name, test, aliases], i) => ({ i, name, test, aliases, refs: new Map(), count: 0 }));
const ERAS = RAW.eras.map((e, i) => ({ i, name: e.n, dates: e.d, sub: e.s, year: e.y, app: !!e.a, sup: !!e.sup, entries: [] }));
const ENTRIES = RAW.entries.map((r, k) => {
  const f = r[6] || {};
  return { documentId: f.doc, k, id: r[0], era: ERAS[r[1]], ses: r[2], topic: r[3], src: r[4], paras: r[5], note: !!f.n, kinds: f.k || [], sc: f.s || [], weight: f.w || 'papal', cens: f.c === undefined ? null : f.c, cur: f.h === undefined ? null : f.h, sup: !!f.sup, links: f.L || [], ds: f.x || [], lx: !!f.lx, dsHow: f.xh || '', year: Math.abs(f.y || 0), yearExact: f.y > 0, citedBy: f.cb || [], rc: f.rc || [] };
});
const byId = new Map(), byBase = new Map(), byDS = new Map();
for (const e of ENTRIES) {
  for (const n of e.ds) { if (!byDS.has(+n)) byDS.set(+n, []); byDS.get(+n).push(e); }
  e.era.entries.push(e);
  byId.set(e.id, e);
  const base = parseInt(e.id, 10);
  if (!byBase.has(base)) byBase.set(base, e);
}
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ');
for (const e of ENTRIES) {
  e.hay = ' ' + norm(e.paras.join(' ')) + ' ';
  e.meta = ' ' + norm((e.topic || '') + ' ' + (e.src || '') + ' ' + e.era.name) + ' ';
  const seen = new Set();
  for (const [b, c, v] of e.sc) {
    const key = c + ':' + v;
    const bk = BOOKS[b];
    if (!bk.refs.has(c)) bk.refs.set(c, new Map());
    const ch = bk.refs.get(c);
    if (!ch.has(v)) ch.set(v, []);
    if (!seen.has(b + ':' + key)) { ch.get(v).push(e); bk.count++; seen.add(b + ':' + key); }
  }
}
/* which guide items discuss each entry */
const DISCUSSED = new Map();
const addDisc = (id, item) => { if (!DISCUSSED.has(id)) DISCUSSED.set(id, []); DISCUSSED.get(id).push(item); };
for (const d of DISPUTED) for (const r of d.refs) addDisc(r, { href: '#q-' + d.id, label: d.title, kind: 'Disputed question' });
for (const s of SINCE) for (const r of s.refs) addDisc(r, { href: '#since-' + s.id, label: s.title, kind: 'Since 1950' });
for (const t of THREADS) for (const st of t.steps) if (st.ref) addDisc(st.ref, { href: '#thread-' + t.id, label: t.title + ' (thread)', kind: 'Thread' });
for (const p of HERM.principles) for (const r of p.refs) addDisc(r, { href: '#herm-' + p.id, label: p.title + ' (hermeneutics)', kind: 'Hermeneutics' });
for (const c of CASES) for (const r of c.refs || []) addDisc(r, { href: '#case-' + c.id, label: 'Case ' + c.id + ': ' + c.title + ' (research)', kind: 'Research case' });
const DISP_BY_ID = new Map(DISPUTED.map(d => [d.id, d]));
/* the Roman Catechism, chapter by chapter */
const RC = RAW.rc || { parts: [] };
const RC_CH = new Map();
for (const p of RC.parts) for (const ch of p.chapters) RC_CH.set(ch.id, Object.assign({}, ch, { part: p }));
const RC_YEAR = 1566;
function rcShort(ch) {
  const m = ch.title.match(/^(Article \d+|\w+ and \w+ Commandments|\w+ Commandment|\w+ Petition|Introduction|The seal of the Lord's Prayer)/);
  const part = ch.part.title.replace(/^Part [IVX]+\.\s*/, '');
  return m ? `${part}, ${m[1]}` : `${part}: ${ch.title}`;
}
const SINCE_BY_ID = new Map(SINCE.map(s => [s.id, s]));

const kind = er => /^Creeds/.test(er.name) ? 'Creeds' : /Council|Synod/i.test(er.name) ? 'Council' : 'Pontificate';
const PERIODS = [
  ['All periods', 0, 9999], ['To 600', 0, 599], ['600–1100', 600, 1099], ['1100–1500', 1100, 1499],
  ['1500–1700', 1500, 1699], ['1700–1850', 1700, 1849], ['1850 on', 1850, 9999],
];
const KINDS = [
  ['', 'All kinds'],
  ['creed', 'Creeds'],
  ['definition', 'Defining formulas'],
  ['anathema', 'Anathemas'],
  ['condemned', 'Condemned propositions'],
  ['pbc', 'Biblical Commission'],
  ['curia', 'Holy Office & congregations'],
];
const KIND_LABEL = Object.fromEntries(KINDS);
const LEVELS = {
  dogma: ['Restates dogma', 'Repeats revealed doctrine already defined or held by divine and Catholic faith. Nothing new is defined.'],
  definitive: ['Definitive', 'Teaching to be firmly held as definitive, though not proposed as formally revealed.'],
  authentic: ['Authentic teaching', 'Owed religious submission of mind and will (Lumen Gentium 25), without being infallible.'],
  discipline: ['Discipline', 'Law, liturgy or practice. Binds in obedience and can be changed by competent authority.'],
  prudential: ['Prudential', 'Applications of principle to circumstances. Owed serious respect; reasoned disagreement is possible (Donum Veritatis 24).'],
  dialogue: ['Ecumenical agreement', 'A joint statement with other Christians, not a magisterial definition in itself.'],
  study: ['Study or address', 'A study or other material whose status requires examination. Official papal addresses can exercise authentic magisterium; the label alone does not decide assent.'],
  private: ['Private opinion', 'An interview, press conference or book written as a private person. Not an act of the Magisterium; it carries the weight of its reasons.'],
};
const WEIGHTS = {
  'papal-def': ['Papal definition', 'dogma', 'A pope defining a doctrine of faith or morals to be held by the whole Church, in the form Vatican I describes (ex cathedra).'],
  'conc-def': ['Conciliar definition', 'dogma', 'An ecumenical council\'s creed or defining formula. What is proposed as to be believed is dogma; the reasons given for it are not themselves defined.'],
  'conc-canon': ['Conciliar canon', 'definitive', 'A canon of an ecumenical council, usually with an anathema. Most concern faith; some concern discipline, and theologians weigh each one by its content.'],
  'conc-decree': ['Conciliar decree', 'authentic', 'Doctrinal chapters, reform decrees and letters of an ecumenical council. Authoritative teaching; only what is proposed as defined is infallible.'],
  'papal-teaching': ['Papal teaching', 'authentic', 'Encyclicals, bulls and letters of popes. Owed religious assent; infallible only when the conditions of a definition are met or the teaching is otherwise definitive.'],
  'particular': ['Particular council', 'study', 'A regional council or synod. Its authority comes from its reception and from papal approval; some, like Orange II, became widely normative.'],
  'curia': ['Curial response', 'prudential', 'A reply or decree of a Roman congregation. Examine its issuing body, content, approval and intended force; a doctrinal judgment and a changeable disciplinary decision need different assessments. After 1958 the Doctrine of the Faith has its own genre label.'],
  'pbc': ['Biblical Commission', 'prudential', 'A response of the Pontifical Biblical Commission (1902 onward). Binding as a disciplinary safeguard in its time; see the disputed question on these decrees.'],
  'condemned': ['Condemned proposition', 'definitive', 'A proposition the Church censured. What is rejected is the proposition in its condemned sense; its contradictory is not thereby defined, and the weight depends on the censure.'],
  'creed': ['Creed', 'dogma', 'A creed, profession of faith or the early formulas collected at the start of the book.'],
  'note': ['Editorial note', 'study', 'A cross-reference or note by the editors, not a text of the Magisterium.'],
  'cdf': ['Doctrine of the Faith', 'authentic', 'A doctrinal document of the Congregation (since 2022 the Dicastery) for the Doctrine of the Faith, approved by the pope and published by his order. Part of the ordinary Magisterium and owed religious assent; it is the pope\'s own act when he approves it in specific form.'],
  'liturgy': ['Liturgical norm', 'discipline', 'A rite, liturgical book or norm of the Roman congregations for worship. Binds as law and can be changed by competent authority; what it presupposes about the faith keeps its own weight.'],
  'catechism': ['Catechism', 'authentic', 'The Catechism of the Catholic Church (1992, Latin edition 1997), promulgated as "a sure norm for teaching the faith". Each statement keeps the weight of the teaching it presents.'],
  'papal-address': ['Address or homily', 'study', 'A pope\'s address, homily, message, catechesis or letter to a particular group. His ordinary teaching, but its weight depends on the manner of speaking and how often it is repeated (Lumen Gentium 25); document genre alone does not establish a ranking.'],
  'interview': ['Interview', 'private', 'An interview, press conference or book a pope wrote as a private theologian. Not an act of the Magisterium.'],
  'commission': ['Commission or council study', 'study', 'A publication of a pontifical council or commission. A commission study is not magisterial merely because the Vatican publishes it. Examine the issuing body, approval and teaching intent of each document; curial instructions and theological studies can have different status.'],
  'synod': ['Synod of Bishops', 'study', 'A document or message of the Synod of Bishops. Consultative unless the pope makes it his own.'],
  'bishops': ['Bishops\' conference', 'study', 'A statement of a conference of bishops. Authentic conference magisterium requires the conditions described in Apostolos Suos 22 and its complementary norms: unanimity, or approval by at least two thirds followed by the Holy See’s recognitio. Not every conference publication has that status.'],
  'ecumenical': ['Ecumenical agreement', 'dialogue', 'A joint declaration or agreed statement with other Christians. Binds the Church only so far as it restates Catholic doctrine.'],
  'supplement': ['Not in Denzinger', 'study', 'Added to this site: decrees of Constance and Basel that Denzinger leaves out, mostly because no pope approved them or they came from a schismatic assembly, papal acts of Florence and Trent that its older numbering omits, and witnesses to the Synod of Sutri (1046). Some are summaries; others are given in full, with the source of each translation stated.'],
};
const GRADES = {
  dogma: ['Defined dogma', 'dogma'], definitive: ['Definitive', 'definitive'], authentic: ['Authoritative teaching', 'authentic'],
  discipline: ['Discipline', 'discipline'], condemned: ['Condemned, graded censures', 'definitive'], 'condemned-heresy': ['Condemned as heresy', 'definitive'],
  profession: ['Profession of faith', 'dogma'], disputed: ['Weight disputed', 'prudential'],
  act: ['Juridical act', 'discipline'], void: ['Without authority', 'study'],
  prudential: ['Prudential decision', 'prudential'], witness: ['Historical witness', 'study'], editorial: ['Editorial note', 'study'],
};
const wKey = w => w === 'papal' ? 'papal-teaching' : w;
const hasWeight = (e, weight) => wKey(e.weight) === weight || (weight === 'papal-def' && !!sourceOf(e)?.papalDefinition);
const levelOf = e => e.cur !== null && CURATED[e.cur] && GRADES[CURATED[e.cur].g] ? GRADES[CURATED[e.cur].g][1] : (WEIGHTS[wKey(e.weight)] || WEIGHTS['papal-teaching'])[1];
const W = w => WEIGHTS[wKey(w)] || WEIGHTS['papal-teaching'];
const CATS = {
  open: ['Open questions', 'Matters the Church has left open, or where definitions leave room for argument.'],
  fact: ['Historical questions', 'What actually happened, and the category of dogmatic facts.'],
  censure: ['Condemned propositions', 'What exactly was condemned, and whether the words can bear an orthodox sense.'],
  formula: ['Formulas with an orthodox sense', 'Wordings once in tension with the Latin formula, accepted in the sense intended.'],
  continuity: ['Contested continuity', 'Where newer teaching and older texts must be read together.'],
  discipline: ['Discipline and prudence', 'Changes of law, liturgy and policy that do not touch doctrine.'],
};

const $ = id => document.getElementById(id);
const view = $('view'), rail = $('rail'), qInput = $('q');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => n.toLocaleString('en-US');
// Ids: 1839 (Denzinger), C1, B1 and S1 (supplement), LG11 (a document after 1958 and its article, shown "LG 11").
const dispId = id => id.replace(/-\d+$/, '').replace(/^([A-Z]{2,})(\d)/, '$1 $2');
const nlab = id => /^[A-Z]{2}/.test(id) ? dispId(id) : /^[A-Z]/.test(id) ? 'Suppl. ' + id : 'n. ' + dispId(id);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} },
};

let state = { view: 'home', era: null, query: '', topic: null, kind: '', weight: '', period: 0, limit: 60, sinceLevel: '', dispCat: '', cmpA: null };
const Cite = { open: null };
const pageUrl = e => PAGES && SITE.url ? `${SITE.url}n/${encodeURIComponent(e.id.replace(/\*/g, '_s'))}/` : `${ARTIFACT_URL}#n${e.id}`;
let highlightTerms = [];

/* ---------- saved entries and notes ---------- */
const Marks = {
  map: new Map(), mode: 'local', db: null, col: null, editing: null,
  keyOf: id => id.replace(/\*/g, '_s'),
  idOf: k => k.replace(/_s/g, '*'),
  loadLocal() {
    try { const raw = JSON.parse(store.get('denz:marks') || '{}'); for (const [k, v] of Object.entries(raw)) this.map.set(k, v); } catch (_) {}
  },
  saveLocal() {
    const o = {}; for (const [k, v] of this.map) o[k] = v;
    store.set('denz:marks', JSON.stringify(o));
  },
  get(id) { return this.map.get(id) || null; },
  list() { return [...this.map.entries()].filter(([id]) => byId.has(id)).map(([id, v]) => ({ e: byId.get(id), ...v })).sort((a, b) => a.e.k - b.e.k); },
  async init(db, user) {
    try {
      const uid = user ? await user.id() : null;
      if (!db || !uid) return;
      this.db = db;
      this.col = db.collection('data/users/' + uid);
      let first = true;
      this.col.onSnapshot(snap => {
        const cloud = new Map();
        for (const d of snap.docs) if (d.exists) cloud.set(this.idOf(d.id), d.data());
        if (first) {
          first = false;
          this.mode = 'cloud';
          // carry anything saved in this browser before signing in up to the account
          const pending = [...this.map.entries()].filter(([id]) => !cloud.has(id));
          (async () => { for (const [id, v] of pending) { try { await this.col.doc(this.keyOf(id)).set(v); } catch (_) { break; } } })();
          for (const [id, v] of pending) cloud.set(id, v);
        }
        this.map = cloud;
        this.saveLocal();
        updateSavedCount();
        refreshMarks();
      }, () => { this.mode = 'local'; });
    } catch (_) { /* stays in this browser */ }
  },
  async set(id, patch) {
    const cur = { b: false, note: '', ...(this.map.get(id) || {}), ...patch, t: Date.now() };
    const empty = !cur.b && !(cur.note || '').trim();
    if (empty) this.map.delete(id); else this.map.set(id, cur);
    this.saveLocal();
    updateSavedCount();
    if (this.mode === 'cloud' && this.col) {
      try {
        const ref = this.col.doc(this.keyOf(id));
        if (empty) await ref.delete(); else await ref.set(cur);
      } catch (err) {
        this.mode = 'local';
        toast('Saved in this browser only. Your account could not store it.');
      }
    }
  },
};
/* ---------- reviews ---------- */
const rvKey = k => k.replace(/[^A-Za-z0-9_.~:@+-]/g, '_');
const Reviews = {
  map: new Map(), col: null, user: null, uid: null, canWrite: null, names: {}, ready: false, failed: false, editing: null, open: new Set(),
  async init(db, user) {
    try {
      this.user = user;
      this.uid = user ? await user.id() : null;
      this.canWrite = user ? await user.can('data.write') : null;
      this.col = db.collection('reviews');
      this.col.onSnapshot(async snap => {
        const m = new Map();
        for (const d of snap.docs) if (d.exists) m.set(d.id, d.data());
        this.map = m; this.ready = true;
        await this.resolveNames();
        refreshReviews();
      }, () => { this.failed = true; refreshReviews(); });
    } catch (_) { this.failed = true; refreshReviews(); }
  },
  async resolveNames() {
    if (!this.user) return;
    const ids = new Set();
    for (const v of this.map.values()) { if (v.by) ids.add(v.by); for (const c of v.comments || []) if (c.by) ids.add(c.by); }
    if (!ids.size) return;
    try { const ps = await this.user.profiles([...ids]); for (const id of ids) this.names[id] = (ps[id] && ps[id].name) || ''; } catch (_) {}
  },
  name(id) { return id && id === this.uid ? 'you' : (this.names[id] || 'a reviewer'); },
  get(key) { return this.map.get(rvKey(key)) || null; },
  async save(key, status, text) {
    const k = rvKey(key);
    const cur = this.map.get(k) || {};
    const comments = [...(cur.comments || []), { by: this.uid, t: Date.now(), status, text }].slice(-40);
    await this.col.doc(k).set({ status, by: this.uid, t: Date.now(), comments });
  },
};
const RV_LABEL = { reviewed: ['Reviewed', 'rv-ok'], correction: ['Needs correction', 'rv-fix'], none: ['Not reviewed', 'rv-none'] };
const fmtDate = t => new Date(t).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
function reviewInner(key) {
  if (!Reviews.ready) {
    return `<div class="rvline"><span class="rv rv-none">Not reviewed</span><span>${Reviews.failed || !window.claude ? 'Reviews are shared through Claude and need this page opened there.' : 'Loading reviews…'}</span></div>`;
  }
  const r = Reviews.get(key);
  const st = r && r.status && RV_LABEL[r.status] ? r.status : 'none';
  const who = r && r.status && r.status !== 'none' ? ` by ${esc(Reviews.name(r.by))} on ${fmtDate(r.t)}` : '';
  const comments = (r && r.comments || []).filter(c => c.text).slice().reverse();
  const shown = Reviews.open.has(key) ? comments : comments.slice(0, 2);
  let h = `<div class="rvline"><span class="rv ${RV_LABEL[st][1]}">${RV_LABEL[st][0]}</span><span>${who}</span>
    ${Reviews.canWrite === false ? '' : `<button class="tool" data-rv-open="${esc(key)}">${r ? 'Update review' : 'Review this'}</button>`}</div>`;
  if (Reviews.editing === key) {
    h += `<div class="rvedit"><div><label><input type="radio" name="rvst" value="reviewed" ${st !== 'correction' ? 'checked' : ''}> Reviewed and sound</label><label><input type="radio" name="rvst" value="correction" ${st === 'correction' ? 'checked' : ''}> Needs correction</label></div>
      <textarea id="rvText" aria-label="Review comment" placeholder="What did you check, or what needs correcting?"></textarea>
      <div class="row" style="display:flex;gap:.4rem;flex-wrap:wrap"><button class="btn small primary" data-rv-save="${esc(key)}">Save review</button><button class="btn small" data-rv-cancel="1">Cancel</button></div></div>`;
  }
  if (shown.length) h += `<div class="cm">${shown.map(c => `<div><small>${esc(Reviews.name(c.by))}, ${fmtDate(c.t)}${c.status ? ' · ' + RV_LABEL[c.status][0] : ''}</small><br>${esc(c.text)}</div>`).join('')}${comments.length > shown.length ? `<button class="tool" data-rv-more="${esc(key)}" style="margin-top:.3rem">Show all ${comments.length} comments</button>` : ''}</div>`;
  return h;
}
function issueUrl(title, item, page) {
  const q = new URLSearchParams({ template: 'correction.yml', title, item, page });
  return `https://github.com/${SITE.repo}/issues/new?${q.toString()}`;
}
function reviewRow(key) {
  if (PAGES) {
    if (!SITE.repo) return '';
    const it = reviewItems().find(x => x.key === key);
    const label = it ? it.label : key;
    return `<div class="review"><div class="rvline"><a class="xref" href="${esc(issueUrl('Correction: ' + label, label, ARTIFACT_URL + (it ? it.href : '')))}" target="_blank" rel="noopener">Suggest a correction ↗</a></div></div>`;
  }
  return `<div class="review" data-review-key="${esc(key)}">${reviewInner(key)}</div>`; }
function refreshReviews() {
  document.querySelectorAll('[data-review-key]').forEach(el => { if (Reviews.editing !== el.dataset.reviewKey) el.innerHTML = reviewInner(el.dataset.reviewKey); });
  if (state.view === 'edition') { const el = $('rvProgress'); if (el) el.innerHTML = reviewProgress(); }
}
function reviewItems() {
  return [
    ...SINCE.map(s => ({ key: 'since:' + s.id, label: s.title, href: '#since-' + s.id, group: 'Since 1950' })),
    ...DISPUTED.map(d => ({ key: 'q:' + d.id, label: d.title, href: '#q-' + d.id, group: 'Disputed questions' })),
    ...THREADS.map(t => ({ key: 'thread:' + t.id, label: t.title, href: '#thread-' + t.id, group: 'Doctrinal threads' })),
    ...[...RC_CH.values()].map(c => ({ key: 'rc:' + c.id, label: 'Roman Catechism: ' + c.title, href: '#rc-' + c.id, group: 'Roman Catechism' })),
    ...CASES.map(c => ({ key: 'case:' + c.id, label: 'Research case ' + c.id + ': ' + c.title, href: '#case-' + c.id, group: 'Continuity research' })),
    { key: 'cont:guide', label: 'Hermeneutic of ecclesial continuity (guide)', href: '#continuity', group: 'Continuity research' },
    ...CURATED.map(c => ({ key: 'w:' + c.from, label: `${nlab(c.from)}${c.to !== c.from ? "–" + dispId(c.to) : ""}: ${GRADES[c.g][0]}`, href: '#n' + c.from, group: 'Hand-checked weights' })),
  ];
}
function reviewProgress() {
  if (!Reviews.ready) return `<p>${Reviews.failed || !window.claude ? 'Review status is stored through Claude and appears when this page is opened there.' : 'Loading reviews…'}</p>`;
  const items = reviewItems();
  const groups = {};
  for (const it of items) {
    const r = Reviews.get(it.key); const st = r && r.status ? r.status : 'none';
    (groups[it.group] = groups[it.group] || { reviewed: 0, correction: 0, none: 0, fix: [] })[st]++;
    if (st === 'correction') groups[it.group].fix.push(it);
  }
  return `<div class="tablewrap"><table class="wtable"><thead><tr><th>Section</th><th>Reviewed</th><th>Needs correction</th><th>Not reviewed</th></tr></thead><tbody>${Object.entries(groups).map(([g, c]) => `<tr><td>${g}</td><td>${c.reviewed}</td><td>${c.correction}</td><td>${c.none}</td></tr>`).join('')}</tbody></table></div>
    ${Object.values(groups).some(c => c.fix.length) ? `<h3 style="font-size:1rem;margin:1rem 0 .3rem">Flagged for correction</h3><div class="tips">${Object.values(groups).flatMap(c => c.fix).map(it => `<div><a class="xref" href="${it.href}">${esc(it.label)}</a></div>`).join('')}</div>` : ''}`;
}

function updateSavedCount() {
  const n = Marks.list().length;
  $('savedCount').textContent = n ? String(n) : '';
}

/* ---------- text rendering ---------- */
function termRegex(terms) {
  if (!terms.length) return null;
  const parts = terms.map(t => t.split(' ').map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^A-Za-z0-9]+'));
  parts.sort((a, b) => b.length - a.length);
  return new RegExp('\\b(' + parts.join('|') + ')', 'gi');
}
function linkNums(list) {
  return list.replace(/\d{1,4}[a-z]?\*?/g, num => {
    const target = byId.get(num) || byBase.get(parseInt(num, 10));
    return target ? `<a class="xref" href="#n${esc(target.id)}">${num}</a>` : num;
  });
}
function renderText(text, re) {
  let h = esc(text);
  h = h.replace(/\[([^\[\]]{2,80}?\d+\s?:\s?\d+[^\[\]]{0,40}?)\]/g, '<span class="cite">[$1]</span>');
  if (re) h = h.replace(/(<[^>]*>)|([^<]+)/g, (m, tag, txt) => tag ? tag : txt.replace(re, '<mark>$1</mark>'));
  h = h.replace(/(^|[^A-Za-z])((?:Kch|Kirch|R|H|L|M|EP|RS)\.?\s)?(nn?\.\s?)(\d{1,4}[a-z]?(?:\s?(?:,|and|-|–|f\.|ff\.)\s?\d{1,4}[a-z]?)*)/g,
    (m, pre, other, lab, list) => other ? m : pre + lab + linkNums(list));
  // supplement entries cited in parentheses, e.g. (C9) or (B13–B15)
  h = h.replace(/\(((?:[CBFTS]\d{1,2}(?:–[CBFTS]\d{1,2})?)(?:,\s*[CBFTS]\d{1,2}(?:–[CBFTS]\d{1,2})?)*)\)/g, (m, list) =>
    '(' + list.replace(/[CBFTS]\d{1,2}/g, id => byId.has(id) && byId.get(id).sup ? `<a class="xref" href="#n${id}">${id}</a>` : id) + ')');
  h = h.replace(/\b(MG|ML)(\s+)(\d{1,3})(\s*,\s*\d{1,4}(?:\s?[A-D]\b)?)/g, (m, ser, sp, vol, rest) => {
    const host = ser === 'MG' ? 'graeca' : 'latina';
    return `<a class="xref" href="http://${host}.patristica.net/#t${String(vol).padStart(3, '0')}" target="_blank" rel="noopener" title="${ser === 'MG' ? 'Patrologia Graeca' : 'Patrologia Latina'} volume ${vol} at patristica.net">${ser}${sp}${vol}${rest}</a>`;
  });
  return h;
}
function refLinks(refs) {
  return refs.map(r => { const e = byId.get(r); return e ? `<a class="xref" href="#n${esc(r)}">${esc(nlab(r))}</a>` : ''; }).join(' ');
}

/* ---------- contents rail ---------- */
function ordinal(n) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
const GUIDES = [
  ['#home', 'Introduction', ''],
  ['#library', 'Sources and coverage', LIBRARY.records.length + ' records'],
  ['#coverage', 'Coverage and requests', ''],
  ['#threads', 'Doctrinal threads', THREADS.length + ' threads'],
  ['#since', 'Since 1950', SINCE.length + ' documents'],
  ['#disputed', 'Disputed questions', DISPUTED.length + ' questions'],
  ['#catechism', 'Roman Catechism', RC_CH.size + ' chapters'],
  ['#timeline', 'Timeline', ''],
  ['#ask', 'Ask or check a statement', ''],
  ['#compare', 'Compare two texts', ''],
  ['#weights', 'Weight and censures', ''],
  ['#checked', 'Hand-checked weights', CURATED.length + ' ranges'],
  ['#hermeneutics', 'Hermeneutics', HERM.principles.length + ' principles'],
  ['#continuity', 'Continuity research', CASES.length + ' cases'],
  ['#reading', 'Reading a condemnation', ''],
  ['#scripture', 'Scripture index', ''],
  ['#concordance', 'Old and new numbers', ''],
  ['#topics', 'Topics', ''],
  ['#saved', 'Saved and notes', ''],
  ['#edition', 'About this edition', ''],
];
function buildRail() {
  let html = PAGES ? '<h2>Research workspace</h2><div class="workspace-links"><a href="sources/">Source Library</a><a href="dogmatica/">Dogmatica</a><a href="research/">Research Atlas</a><a href="progress/">Development &amp; roadmap</a></div>' : '';
  html += '<h2>Guides and indexes</h2>';
  for (const [href, name, ct] of GUIDES) html += `<button class="era-btn guide-btn" data-go="${href}"><span class="nm">${name}</span><span class="ct">${ct}</span></button>`;
  let group = null;
  for (const er of [...ERAS.filter(x => !x.sup), ...ERAS.filter(x => x.sup).sort((a, b) => a.year - b.year)]) {
    const g = er.sup ? 'Supplement · not in Denzinger' : er.app ? 'Appendix · 5000 and following' : er.i === 0 ? 'The Creeds' : ordinal(Math.floor(er.year / 100) + 1) + ' century';
    if (g !== group) { html += `<h2>${g}</h2>`; group = g; }
    const first = dispId(er.entries[0].id), last = dispId(er.entries[er.entries.length - 1].id);
    html += `<button class="era-btn ${kind(er) === 'Council' ? 'council' : ''}" data-era="${er.i}">
      <span class="nm">${esc(er.name)}</span><span class="dt">${esc(er.dates)}</span>
      <span class="ct">${first === last ? first : first + '–' + last}</span></button>`;
  }
  rail.innerHTML = html;
  rail.addEventListener('click', ev => {
    const b = ev.target.closest('.era-btn');
    if (!b) return;
    closeNav();
    go(b.dataset.go || '#e' + b.dataset.era);
  });
}
function markRail() {
  rail.querySelectorAll('.era-btn.active').forEach(b => b.classList.remove('active'));
  let b = null;
  if (state.view === 'read' && state.era) b = rail.querySelector(`[data-era="${state.era.i}"]`);
  else {
    const map = { coverage: '#coverage', library: '#library', source: '#library', home: '#home', catechism: '#catechism', timeline: '#timeline', since: '#since', disputed: '#disputed', scripture: '#scripture', book: '#scripture', topics: '#topics', saved: '#saved', threads: '#threads', thread: '#threads', ask: '#ask', compare: '#compare', weights: '#weights', checked: '#checked', reading: '#reading', hermeneutics: '#hermeneutics', continuity: '#continuity', case: '#continuity', edition: '#edition', concordance: '#concordance' };
    if (map[state.view]) b = rail.querySelector(`[data-go="${map[state.view]}"]`);
  }
  if (b) {
    b.classList.add('active');
    const r = b.getBoundingClientRect(), rr = rail.getBoundingClientRect();
    if (r.top < rr.top + 40 || r.bottom > rr.bottom - 40) rail.scrollTop += r.top - rr.top - rr.height / 3;
  }
}

/* ---------- home ---------- */
const NOTABLE = [
  ['39', 'The Athanasian Creed (Quicumque)'], ['54', 'The Nicene Creed'], ['86', 'The Nicene-Constantinopolitan Creed'],
  ['148', 'Chalcedon: the two natures of Christ'], ['783', 'Trent: Scripture and Tradition'], ['793', 'Trent: the Decree on Justification'],
  ['1641', 'The Immaculate Conception'], ['1700', 'The Syllabus of Errors'], ['1792', 'Vatican I: Faith'],
  ['1839', 'Vatican I: Papal infallibility'], ['2071', 'Pascendi: the doctrines of the Modernists'], ['2333', 'The Assumption of Mary'],
];
/* ---------- text for today ---------- */
let TODAY_POOL = null;
function todayEntry() {
  if (!TODAY_POOL) TODAY_POOL = ENTRIES.filter(e => !e.sup && !e.note && e.weight !== 'note' && ['dogma', 'definitive', 'authentic'].includes(levelOf(e)) && (() => { const n = e.paras.join(' ').length; return n > 280 && n < 2600; })());
  const d = new Date();
  const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  let h = day * 2654435761 % 4294967296; h = (h ^ (h >>> 15)) >>> 0;
  return TODAY_POOL[h % TODAY_POOL.length];
}
function todayHtml() {
  const e = todayEntry();
  if (!e) return '';
  const text = e.paras.join(' ');
  const ex = text.length > 420 ? text.slice(0, 420).replace(/\s\S*$/, '') + '…' : text;
  return `<h2 class="sect-h">Text for today</h2>
    <a class="today" href="#n${esc(e.id)}">
      <span class="ctx"><b>${esc(nlab(e.id))}</b>${e.ds.length ? ' · ' + esc(dsText(e)) : ''} · ${esc(e.era.name)} · ${e.year}</span>
      ${e.topic ? `<span class="tt">${esc(e.topic)}</span>` : ''}
      <span class="ex">${esc(ex)}</span>
      <span class="go">Read in context →</span>
    </a>`;
}
function renderHome() {
  const last = store.get('denz:last');
  const lastE = last && byId.get(last);
  const nCouncils = ERAS.filter(e => kind(e) === 'Council').length;
  const kindCounts = Object.fromEntries(KINDS.slice(1).map(([k]) => [k, ENTRIES.filter(e => e.kinds.includes(k)).length]));
  view.className = 'col';
  view.innerHTML = `
    <section class="hero">
      <div class="eyebrow">Sources of Catholic Dogma · Enchiridion Symbolorum in English · older numbering</div>
      <h1>Eodem Sensu</h1>
      <p>Denzinger's handbook of creeds, conciliar definitions and papal documents, from the Apostles' Creed to Pius XII, with guides to what has been taught since 1950 and to the questions still argued over. <i>Eodem sensu</i>, “in the same sense”: Vincent of Lérins’ rule, taken up by Vatican I, that doctrine grows only in the same dogma, the same sense and the same meaning.</p>
      <div class="stats">
        <div><b>${fmt(ENTRIES.length)}</b>numbered entries</div>
        <div><b>${ERAS.length}</b>pontificates, councils and creeds</div>
        <div><b>${nCouncils}</b>councils and synods</div>
      </div>
      <div class="actions">
        ${lastE ? `<a class="btn primary" href="#n${esc(lastE.id)}">Continue at ${esc(nlab(lastE.id))}</a><a class="btn" href="#n1">Start at n. 1</a>` : `<a class="btn primary" href="#n1">Start reading at n. 1</a>`}
      </div>
    </section>
    ${todayHtml()}
    ${CHANGES.length ? `<h2 class="sect-h">Recently added</h2>
    <div class="tips news">${CHANGES.slice(0, 3).map(c => `<div><span class="count">${esc(new Date(c.date + 'T12:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }))}</span> <a href="${esc(c.href)}"><b>${esc(c.title)}</b></a><br>${esc(c.summary)}</div>`).join('')}
    ${PAGES && SITE.url ? `<div><a href="${esc(SITE.url)}feed.xml">Follow additions by feed (Atom)</a></div>` : ''}</div>` : ''}
    <h2 class="sect-h">Guides and indexes</h2>
    <div class="guides">
      <a class="guide" href="#coverage"><b>Coverage and requests</b><span>What is included, what still needs review, and how to propose a source or save a research gap.</span></a>
      ${PAGES ? '<a class="guide" href="sources/"><b>Source Library</b><span>Read each document whole, from beginning to end, with the Latin beside the English, and search every text. A companion site built from the same data.</span></a>' : ''}
      <a class="guide" href="#library"><b>Sources and coverage</b><span>Find documents, check which passages are included, and open complete primary sources. Provenance and review status for every entry.</span></a>
      <a class="guide" href="#catechism"><b>Roman Catechism</b><span>The Catechism of the Council of Trent, chapter by chapter, with the texts in this collection that each chapter explains.</span></a>
      <a class="guide" href="#timeline"><b>Timeline</b><span>Every entry by date and weight: where definitions, canons and condemnations cluster across twenty centuries.</span></a>
      ${PAGES ? '<a class="guide" href="research/"><b>Research atlas</b><span>Explore the theological knowledge graph, proposition register and preconciliar research books.</span></a><a class="guide" href="dogmatica/"><b>Dogmatica</b><span>Systematic theology, draft propositions, schools and source review.</span></a><a class="guide" href="progress/"><b>Development &amp; roadmap</b><span>Track the eleven workstreams, milestone progress, evidence and the next development wave.</span></a>' : ''}
      <a class="guide" href="#threads"><b>Doctrinal threads</b><span>One doctrine at a time, traced in order from the early Church to Leo XIV, with a note on each step.</span></a>
      <a class="guide" href="#ask"><b>Ask or check a statement</b><span>Ask a question, or test a statement against the texts; an AI answers from the entries and cites each by number.</span></a>
      <a class="guide" href="#since"><b>Since 1950</b><span>Vatican II to Leo XIV, sorted by weight: restated dogma, definitive teaching, authentic teaching, discipline and prudence.</span></a>
      <a class="guide" href="#disputed"><b>Disputed questions</b><span>Open questions, contested continuity, and condemned propositions that can bear an orthodox sense.</span></a>
      <a class="guide" href="#concordance"><b>Old and new numbers</b><span>Every entry's older number beside its DS number, with the Latin text under any entry.</span></a>
      <a class="guide" href="#scripture"><b>Scripture index</b><span>Every bracketed Scripture reference, by book, chapter and verse.</span></a>
      <a class="guide" href="#topics"><b>Topics</b><span>The section headings of the whole collection, A to Z.</span></a>
      <a class="guide" href="#weights"><b>Weight and censures</b><span>What each kind of text binds, the theological notes, and the grades of censure.</span></a>
      <a class="guide" href="#hermeneutics"><b>Hermeneutics</b><span>How to read magisterial texts: development in the same sense, weight, occasion, formula and truth, principle and application, each grounded in the texts.</span></a>
      <a class="guide" href="#continuity"><b>Continuity research</b><span>A research layer, not Church teaching: 24 hard cases tested proposition by proposition, from the Jansenist bulls to Constance, Basel and Vatican I, with verdicts that stay unresolved where the evidence does.</span></a>
      <a class="guide" href="#reading"><b>Reading a condemnation</b><span>Why a condemned proposition is read in the sense condemned, how that sense is established, and the case of Unigenitus.</span></a>
      <a class="guide" href="#e${ERAS.find(x => x.sup).i}"><b>Constance and Basel</b><span>The conciliar decrees Denzinger leaves out, from Haec Sancta to Basel's "three truths," with their standing.</span></a>
      <a class="guide" href="#compare"><b>Compare two texts</b><span>Read two entries side by side, with the guides that discuss them together.</span></a>
    </div>
    <h2 class="sect-h">Browse by kind of text</h2>
    <div class="chips">${KINDS.slice(1).map(([k, label]) => `<a class="chip" href="#kind-${k}" style="text-decoration:none">${label}<span>${fmt(kindCounts[k])}</span></a>`).join('')}</div>
    <h2 class="sect-h">Frequently cited</h2>
    <div class="notable">${NOTABLE.map(([n, t]) => { const e = byId.get(n); return e ? `<a href="#n${n}"><span class="n">${n}</span><span class="t">${t}<span class="s">${esc(e.era.name)}${e.era.dates ? ' · ' + esc(e.era.dates) : ''}</span></span></a>` : ''; }).join('')}</div>
    <h2 class="sect-h">Searching</h2>
    <div class="tips">
      <div>Type words to find entries that contain all of them: <code>grace merit</code></div>
      <div>Put an exact phrase in quotes: <code>"ex cathedra"</code></div>
      <div>Type a number to jump straight to it: <code>1839</code> or <code>n. 2333</code></div>
      <div>Or a new number, after DS or DH: <code>DS 3074</code>, <code>DH 3074</code> (the same number), or a span: <code>dh:3000-3075</code></div>
      <div>Type a Scripture reference: <code>Matt 16:18</code> or <code>John 6</code></div>
      <div>Narrow by pope, council or date: <code>pope:"Pius IX"</code> <code>council:trent</code> <code>year:1850-1900</code> <code>before:800</code></div>
      <div>By document: <code>document:"Mediator Dei"</code>, issuing body: <code>issuer:"Doctrine of the Faith"</code>, or coverage: <code>coverage:excerpts</code></div>
      <div>By weight or kind: <code>weight:dogma</code> <code>weight:condemned</code> <code>kind:anathema</code>, or leave a word out with <code>-word</code></div>
      <div>In the Latin text, accents ignored: <code>latin:"ex cathedra"</code></div>
      <div>Press <code>/</code> anywhere to start a search, and <code>Esc</code> to clear it.</div>
    </div>
    <p class="colophon">Text of the English translation as published on patristica.net (archived from catecheticsonline.com), with the older Denzinger numbering used before the 32nd edition of 1963, lightly corrected for scanning errors. Numbers linked in red point to other entries in this collection; references to Rouët de Journel (R) and Kirch (Kch) are left as printed. The Since 1950 and Disputed questions guides are summaries written for this site, read according to the hermeneutic of continuity, with links to the official texts.</p>`;
}

/* ---------- reader ---------- */
function markHtml(e) {
  const m = Marks.get(e.id);
  let h = '';
  if (Marks.editing === e.id) {
    h += `<div class="noteedit"><textarea id="noteText" aria-label="Your note on ${esc(nlab(e.id))}" placeholder="Your note on ${esc(nlab(e.id))}">${esc(m && m.note || '')}</textarea>
      <div class="row"><button class="btn small primary" data-note-save="${esc(e.id)}">Save note</button><button class="btn small" data-note-cancel="1">Cancel</button>${m && m.note ? `<button class="btn small" data-note-del="${esc(e.id)}">Delete note</button>` : ''}</div></div>`;
  } else if (m && m.note) {
    h += `<div class="mynote">${esc(m.note)}</div>`;
  }
  return h;
}
function weightPill(w) { const x = W(w); return `<a class="pill lv-${x[1]}" href="#weights" style="text-decoration:none" title="${esc(x[2])}">${x[0]}</a>`; }
function censHtml(e) {
  if (e.cens === null || !CENS[e.cens]) return '';
  const c = CENS[e.cens];
  const at = c.at && c.at !== e.id ? ` <span>(verdict at <a class="xref" href="#n${esc(c.at)}">${esc(nlab(c.at))}</a>)</span>` : '';
  return `<span>Censured as ${esc(c.w.join(', '))}${c.r ? ', respectively' : ''}</span>${at}`;
}
function curPill(e) {
  if (e.cur === null || !CURATED[e.cur]) return '';
  const g = GRADES[CURATED[e.cur].g];
  return `<span class="pill lv-${g[1]}" title="Editorial assessment: ${esc(CURATED[e.cur].n)}">Editorial grade · ${g[0]}</span>`;
}
function curNote(e) {
  const c = CURATED[e.cur];
  return `<div class="curnote"><b>Editorial assessment · ${GRADES[c.g][0]}${c.to !== c.from ? ` (${esc(nlab(c.from))}–${esc(dispId(c.to))})` : ''}.</b> ${renderText(c.n, null)}${reviewRow('w:' + c.from)}</div>`;
}
function entryHtml(e, re, showCur) {
  const m = Marks.get(e.id);
  const papal = sourceOf(e)?.papalDefinition;
  const papalTag = papal ? `<a class="pill" href="#weight-papal-def" title="Papal definition collection · ${esc(papal.note)}">${esc(papal.label)}</a>` : '';
  const tags = `<div class="wline">${dsTag(e)}${weightPill(e.weight)}${papalTag}${curPill(e)}${censHtml(e)}${e.kinds.filter(k => k === 'definition' || k === 'anathema').map(k => `<span class="tag">${KIND_LABEL[k]}</span>`).join('')}</div>`;
  const disc = DISCUSSED.get(e.id);
  const side = Latin.mode === 'side' && !e.sup;
  const body = `<div class="body">${tags}${e.paras.map(p => `<p>${renderText(p, re)}</p>`).join('')}</div>`;
  return `<section class="entry${e.note ? ' note' : ''}${m ? ' has-mark' : ''}" id="n${esc(e.id)}">
    <a class="num" href="#n${esc(e.id)}" aria-label="Entry ${esc(e.id)}">${esc(dispId(e.id))}${m && m.b ? '<span class="saved-dot" title="Saved">●</span>' : ''}</a>
    ${side ? `<div class="pair">${body}${latinHtml(e)}</div>` : body}
    ${!side && !e.sup && latinShown(e.id) ? latinHtml(e) : ''}
    ${sourceContext(e)}
    ${relationsHtml(e)}
    ${e.links.length ? `<div class="discussed">Full text: ${e.links.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join(' · ')}</div>` : ''}
    ${e.cur !== null && CURATED[e.cur] && (showCur || CURATED[e.cur].from === e.id) ? curNote(e) : ''}
    ${e.cens !== null && CENS[e.cens] || e.weight === 'condemned' ? `<div class="discussed">Condemned in a determinate sense: <a href="#reading">how to read a condemnation</a></div>` : ''}
    ${disc ? `<div class="discussed">Discussed in ${disc.slice(0, 4).map(d => `<a href="${d.href}">${esc(d.label)}</a>`).join(', ')}</div>` : ''}
    ${e.citedBy.length ? `<div class="discussed">Cited by ${e.citedBy.map(id => `<a href="#n${esc(id)}">${esc(nlab(id))}</a>`).join(', ')}</div>` : ''}
    ${e.rc.length ? `<div class="discussed">Roman Catechism: ${e.rc.map(id => { const c = RC_CH.get(id); return c ? `<a href="#rc-${esc(id)}" title="${esc(c.title)}">${esc(rcShort(c))}</a>` : ''; }).join('; ')}</div>` : ''}
    ${Cite.open === e.id ? citePanel(e) : ''}
    <div class="slot-note" style="display:contents">${markHtml(e)}</div>
    <div class="tools">
      <button class="tool" data-save="${esc(e.id)}" aria-pressed="${!!(m && m.b)}">${m && m.b ? 'Saved' : 'Save'}</button>
      <button class="tool" data-note="${esc(e.id)}">${m && m.note ? 'Edit note' : 'Add note'}</button>
      ${e.sup || Latin.mode === 'side' ? '' : `<button class="tool" data-latin="${esc(e.id)}" aria-pressed="${latinShown(e.id)}">Latin</button>`}
      <button class="tool" data-cmp="${esc(e.id)}">${state.cmpA === e.id ? 'Picked for compare' : 'Compare'}</button>
      <button class="tool" data-link="${esc(e.id)}">Copy link</button>
      <button class="tool" data-citep="${esc(e.id)}" aria-pressed="${Cite.open === e.id}">Cite</button>
      <button class="tool" data-copy="${esc(e.id)}">Copy text</button>
      ${PAGES && SITE.repo ? `<a class="tool" style="text-decoration:none" href="${esc(issueUrl('Correction: ' + nlab(e.id), nlab(e.id), pageUrl(e)))}" target="_blank" rel="noopener">Report a problem ↗</a>` : ''}
    </div>
  </section>`;
}
function refreshEntry(id) {
  const el = document.getElementById('n' + id);
  if (!el) return;
  const e = byId.get(id);
  const tmp = document.createElement('div');
  tmp.innerHTML = entryHtml(e, termRegex(highlightTerms));
  el.replaceWith(tmp.firstElementChild);
  if (Marks.editing === id) { const t = $('noteText'); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } }
}
function refreshMarks() {
  if (state.view === 'read' || state.view === 'source') document.querySelectorAll('.entry').forEach(el => { if (Marks.editing !== el.id.slice(1)) refreshEntry(el.id.slice(1)); });
  if (state.view === 'saved') renderSaved();
}
function seeAlso(er) {
  const sups = ERAS.filter(x => x.sup);
  const link = (x, t) => x ? `<p class="checked" style="margin:.2rem 0 .4rem">${t} <a class="xref" href="#e${x.i}">${esc(x.name)}</a></p>` : '';
  if (/Constance/.test(er.name) && !er.sup) return link(sups.find(x => /Constance/.test(x.name)), 'See also the decrees this collection leaves out:');
  if (/Florence/.test(er.name) && !er.sup) return link(sups.find(x => /Basel/.test(x.name)), 'For the Council of Basel, which this collection leaves out, see') + link(sups.find(x => /Florence/.test(x.name)), 'For the later bulls of union, see');
  if (/Trent|Pius IV/.test(er.name) && !er.sup) return link(sups.find(x => /Trent/.test(x.name)), 'For the bull confirming the council, see');
  if (/Leo IX/.test(er.name) && !er.sup) return link(sups.find(x => /Sutri/.test(x.name)), 'For the Synod of Sutri (1046) and the deposition of Gregory VI, which preceded this pontificate, see');
  if (er.sup && /Sutri/.test(er.name)) return `<p class="checked" style="margin:.2rem 0 .4rem">Added to this site. Contemporary and near-contemporary witnesses to the Synod of Sutri (1046), where three claimants to the papacy were removed and Clement II elected; Denzinger has no texts for these years. The translations were contributed to the site and are not yet checked against the editions. See the disputed question on Sutri, Constance and Vatican I.</p>`;
  if (er.sup && /Florence|Trent/.test(er.name)) return `<p class="checked" style="margin:.2rem 0 .4rem">Added to this site. Papal acts that the older numbering of Denzinger leaves out, given in full; each source line says where the text comes from.</p>`;
  if (er.sup) return `<p class="checked" style="margin:.2rem 0 .4rem">Added to this site. Denzinger leaves these texts out, mostly because no pope approved them or they came from a schismatic assembly. Some are translated in full; the others summarize the decrees and link to the full texts.</p>`;
  return '';
}
function latinSeg() {
  const b = (m, label) => `<button data-latin-mode="${m}" aria-pressed="${Latin.mode === m}">${label}</button>`;
  return `<span class="seg" role="group" aria-label="Latin text"><span class="lbl">Latin</span>${b('off', 'Off')}${b('under', 'Below')}${b('side', 'Side by side')}</span>`;
}
function renderEra(er, focusId) {
  const re = termRegex(highlightTerms);
  view.className = Latin.mode === 'side' && !er.sup ? 'col side' : 'col';
  const first = dispId(er.entries[0].id), last = dispId(er.entries[er.entries.length - 1].id);
  let html = `<header class="era-head">
    <div class="eyebrow">${er.sup ? 'Supplement · not in Denzinger' : kind(er)}${er.app ? ' · Appendix' : ''}</div>
    <h1>${esc(er.name)}</h1>
    ${seeAlso(er)}
    <div class="meta">${er.dates ? `<span>${esc(er.dates)}</span>` : ''}${er.sub ? `<span>${esc(er.sub)}</span>` : ''}<span>${/^\d/.test(first) ? 'n. ' : ''}${first === last ? first : first + '–' + last}</span><span>${er.entries.length} ${er.entries.length === 1 ? 'entry' : 'entries'}</span></div>
    <div class="era-tools">${er.sup ? '' : latinSeg()}${PAGES ? '<button class="btn small" data-print="1">Print</button>' : ''}</div>
  </header>`;
  let ses = null, topic, src;
  for (const e of er.entries) {
    if (e.ses && e.ses !== ses) { html += `<div class="session">${esc(e.ses)}</div>`; ses = e.ses; topic = undefined; }
    if (e.topic !== topic || (e.src && e.src !== src)) {
      if (e.topic && e.topic !== topic) html += `<h2 class="topic">${renderText(e.topic, re)}</h2>`;
      if (e.src && e.src !== src) { const dc = docOf(e.id); html += `<p class="src">${renderText(e.src, re)}${dc && DOCS.get(dc).length > 1 && DOCS.get(dc)[0] === e ? ` <a class="xref" href="#doc-${dc}">${(LIBRARY.records.find(r => r.id === LIBRARY.entryMap[e.id]) || {}).coverage === 'full-text' ? 'Read the whole document' : 'Read selected passages'}</a>` : ''}</p>`; }
      topic = e.topic; src = e.src;
    }
    html += entryHtml(e, re);
  }
  const prev = ERAS[er.i - 1], next = ERAS[er.i + 1];
  html += `<nav class="pager">
    ${prev ? `<button data-go="#e${prev.i}"><small>Previous</small><span>${esc(prev.name)}</span></button>` : '<span></span>'}
    ${next ? `<button class="next" data-go="#e${next.i}"><small>Next</small><span>${esc(next.name)}</span></button>` : ''}
  </nav>`;
  view.innerHTML = html;
  if (focusId) {
    const el = document.getElementById('n' + focusId);
    if (el) {
      el.scrollIntoView({ block: 'start' });
      window.scrollBy(0, -(document.querySelector('.top').offsetHeight + 12));
      el.classList.add('flash');
      store.set('denz:last', focusId);
    }
  } else {
    window.scrollTo(0, 0);
    store.set('denz:last', er.entries[0].id);
  }
}
/* ---------- source catalogue and document context ---------- */
const COVERAGE_LABEL = { none: 'External full text only', excerpts: 'Selected excerpts', summary: 'Editorial summary', editorial: 'Editorial material', unreviewed: 'Local text · extent unreviewed', 'full-text': 'Complete local text' };
const LIB_FILTER = { q: '', collection: '', coverage: '' };
const LIBRARY_ERAS = [
  ['Early Church', 'Before 600', 599],
  ['Early Middle Ages', '600–1099', 1099],
  ['Medieval councils and papacy', '1100–1499', 1499],
  ['Reformation and Catholic reform', '1500–1699', 1699],
  ['Eighteenth and early nineteenth centuries', '1700–1849', 1849],
  ['Vatican I and the preconciliar papacy', '1850–1961', 1961],
  ['Second Vatican Council era', '1962–1965', 1965],
  ['Postconciliar Church', '1966 onward', Infinity],
  ['Undated sources', '', null],
];
const LIBRARY_PAGE_SIZE = 25;
const sourceOf = e => SOURCES.get(e.documentId);
const sourceHref = r => '#source-' + r.id;
function sourceLinks(r) {
  return r.sourceLinks.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a> <span class="count">(${esc(l.language)}${l.scope !== 'full-document' ? ', source page' : ''})</span>`).join(' · ');
}
function sourceContext(e) {
  const r = sourceOf(e);
  if (!r) return '';
  return `<div class="discussed source-context"><a href="${sourceHref(r)}">${esc(r.title)} · source and context</a><br><span>${COVERAGE_LABEL[r.coverage]}</span>${r.sourceLinks.length ? ' · ' + sourceLinks(r) : ''}</div>`;
}
function libraryMatches(r, q) {
  const hay = norm([r.title, r.issuer || '', r.genre || '', r.year || '', r.collection, ...r.collectionHeadings, ...r.entryIds, ...(r.topics || []), r.summary || '', ...r.sourceLines].join(' '));
  return norm(q).trim().split(/\s+/).filter(Boolean).every(t => hay.includes(t));
}
function libraryCard(r, heading = 'h2') {
  return `<article class="source-card"><${heading}><a href="${sourceHref(r)}">${esc(r.title)}</a></${heading}>
    <p class="source-meta">${esc(r.issuer || r.collectionHeadings.join('; '))}${r.year ? ' · ' + r.year + (r.yearExact ? '' : ' (approx.)') : ''}${r.genre ? ' · ' + esc(r.genre) : ''}</p>
    <p><span class="tag">${COVERAGE_LABEL[r.coverage]}</span> · ${r.entryIds.length} local entries${r.grouping === 'inferred' ? ' · inferred source group' : ''}</p>
    ${r.sourceLinks.length ? `<p>${sourceLinks(r)}</p>` : ''}</article>`;
}
function renderLibrary(fixedRecords) {
  view.className = 'col wide';
  const collections = [...new Set(LIBRARY.records.map(r => r.collection))].sort();
  const catalogued = LIBRARY.records.filter(r => r.grouping === 'catalogued');
  const linked = LIBRARY.records.filter(r => r.sourceLinks.some(l => l.scope === 'full-document'));
  view.innerHTML = `<div class="eyebrow">Source inventory</div><h1 class="page-h">Sources and coverage</h1>
    <p class="lede">${fmt(ENTRIES.length)} entries mapped to ${fmt(catalogued.length)} catalogued records and ${fmt(LIBRARY.records.length - catalogued.length)} inferred source groups. ${linked.length} records link to complete external texts. This is a coverage inventory, not a claim to contain every teaching document.</p>
    <p>An entry may omit text within a numbered section. “Selected excerpts” never means a complete document. Inherited groups need review before their identity, translation or extent can be certified. Approximate years can come from the collection heading. <a href="#weights">How authority labels work</a>.</p>
    <div class="library-controls"><label>Title, author, year, citation or source heading<input id="libraryQ" type="search" value="${esc(LIB_FILTER.q)}" placeholder="e.g. Mediator Dei, Pius XII, LG25"></label>
    <label>Collection<select id="libraryCollection"><option value="">All collections</option>${collections.map(c => `<option ${LIB_FILTER.collection === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
    <label>Local coverage<select id="libraryCoverage"><option value="">All coverage</option>${Object.entries(COVERAGE_LABEL).map(([k,v]) => `<option value="${k}" ${LIB_FILTER.coverage === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
    ${PAGES ? '<p class="count">Download the <a href="data/documents.json">complete source inventory (JSON)</a> or <a href="data/coverage.csv">coverage spreadsheet (CSV)</a>.</p>' : ''}
    <p>${PAGES ? '<a href="sources/">Read the documents whole in the Source Library</a> · <a href="editions/">Browse source editions and transcriptions</a> · ' : ''}<a href="#coverage">See coverage priorities or propose a missing source</a>.</p>
    <div id="libraryList"></div>`;
  function update() {
    const { q, collection, coverage } = LIB_FILTER;
    const rows = (fixedRecords || LIBRARY.records).filter(r => libraryMatches(r, q) && (!collection || r.collection === collection) && (!coverage || r.coverage === coverage));
    rows.sort((a, b) => (a.year || Infinity) - (b.year || Infinity) ||
      (a.date || '').localeCompare(b.date || '') || a.title.localeCompare(b.title));
    const groups = LIBRARY_ERAS.map(([name, dates, through]) => ({ name, dates, through, records: [] }));
    for (const r of rows) {
      const group = r.year ? groups.find(g => r.year <= g.through) : groups[groups.length - 1];
      group.records.push(r);
    }
    const visible = groups.filter(g => g.records.length);
    const list = $('libraryList');
    list.innerHTML = `<p class="count" role="status">${fmt(rows.length)} matching ${rows.length === 1 ? 'record' : 'records'}</p>` +
      (!rows.length ? '<p class="empty">No source record matches. Absence from this catalogue is not evidence that the Church has not taught on a subject.</p>' : '') +
      visible.map(({ name, dates, records }, i) => `<details class="library-era"${i === 0 || q.trim() || collection || coverage ? ' open' : ''}>
        <summary><h2>${name}${dates ? ` <span class="library-era-dates">${dates}</span>` : ''} <span class="count">${fmt(records.length)} ${records.length === 1 ? 'record' : 'records'}</span></h2></summary>
        ${records.slice(0, LIBRARY_PAGE_SIZE).map(r => libraryCard(r, 'h3')).join('')}
        ${records.length > LIBRARY_PAGE_SIZE ? '<button class="btn small" type="button" data-library-more>Show more sources</button>' : ''}
      </details>`).join('');
    list.querySelectorAll('.library-era').forEach((section, i) => {
      const more = section.querySelector('[data-library-more]');
      if (!more) return;
      const { records } = visible[i];
      let shown = LIBRARY_PAGE_SIZE;
      more.onclick = () => {
        const next = records.slice(shown, shown + LIBRARY_PAGE_SIZE);
        const previous = more.previousElementSibling;
        more.insertAdjacentHTML('beforebegin', next.map(r => libraryCard(r, 'h3')).join(''));
        shown += next.length;
        previous.nextElementSibling.querySelector('a').focus();
        if (shown === records.length) more.remove();
      };
    });
  }
  $('libraryQ').oninput = ev => { LIB_FILTER.q = ev.target.value; update(); };
  $('libraryCollection').onchange = ev => { LIB_FILTER.collection = ev.target.value; update(); };
  $('libraryCoverage').onchange = ev => { LIB_FILTER.coverage = ev.target.value; update(); };
  update(); window.scrollTo(0, 0);
}
function renderSource(id) {
  const r = SOURCES.get(id);
  if (!r) return;
  const entries = r.entryIds.map(id => byId.get(id));
  view.className = Latin.mode === 'side' ? 'col side' : 'col';
  view.innerHTML = `<header class="era-head"><div class="eyebrow"><a href="#library">Sources and coverage</a> · ${esc(r.collection)}</div>
    <h1>${esc(r.title)}</h1><p>${esc(r.issuer || 'Issuing body not yet established for this source group')}${r.date ? ' · ' + esc(r.date) : r.year ? ' · ' + r.year + (r.yearExact ? '' : ' (approximate)') : ''}${r.genre ? ' · ' + esc(r.genre) : ''}</p>
    <p><b>${COVERAGE_LABEL[r.coverage]}.</b> ${entries.length} local entries.${r.totalSections ? ` ${new Set(entries.map(e => e.id.replace(/^[A-Z]+/, '').replace(/-\d+$/, '')).filter(n => /^\d+$/.test(n))).size} of ${r.totalSections} numbered sections represented${r.coverage === 'full-text' ? '' : '; text within those sections may also be abridged'}.` : ''}</p>
    ${r.coverage !== 'full-text' && entries.length ? '<p>This view presents the material included in this collection. Read the complete source for its surrounding argument, notes and omitted passages.</p>' : ''}
    ${PAGES && r.grouping === 'catalogued' && entries.length ? `<p><a href="sources/#/doc/${encodeURIComponent(r.id)}">Read it as one text in the Source Library</a></p>` : ''}
    ${r.sourceLinks.length ? `<p class="source-links">${sourceLinks(r)}</p>` : '<p>No document-level full-text link has been verified for this group yet.</p>'}
    ${entries.length ? `<div class="era-tools">${latinSeg()}</div>` : ''}
    <details class="source-details"><summary>Provenance and editorial status</summary><dl>
    <dt>Translation</dt><dd>${esc(r.translation)}</dd><dt>Text verification</dt><dd>${esc(r.textVerification)}</dd><dt>Reuse status</dt><dd>${esc(r.rights)}</dd>
    <dt>Catalogue review</dt><dd>${esc(r.review.status)}${r.review.date ? ' · ' + esc(r.review.date) : ''}. ${esc(r.review.note)}</dd>
    <dt>Collection headings</dt><dd>${esc(r.collectionHeadings.join('; ') || 'No local entries')}</dd></dl>
    ${r.sourceLines.map(t => `<p class="src">${esc(t)}</p>`).join('')}</details>
    ${r.papalDefinition ? `<p><a href="#weight-papal-def">Papal definition collection</a> · <b>${esc(r.papalDefinition.label)}.</b> ${esc(r.papalDefinition.note)}</p>` : ''}
    ${r.summary ? `<p>${esc(r.summary)} <span class="count">Editorial overview.</span></p>` : ''}
    <p class="curnote">${esc(r.authorityNote)} <a href="#weights">Read the criteria</a>.</p>
    ${entries.length ? `<details><summary>Passages in this collection (${entries.length})</summary><p>${entries.map(e => `<a href="#n${esc(e.id)}">${esc(nlab(e.id))}</a>`).join(' · ')}</p></details>` : '<p>The complete document is available through the external source above. Its text has not been added to local passage search.</p>'}
    </header>${entries.map(e => `${e.topic ? `<h2 class="topic">${esc(e.topic)}</h2>` : ''}${entryHtml(e, null, true)}`).join('')}`;
  window.scrollTo(0, 0);
}

/* ---------- evidence-backed connections and explicit reader feedback ---------- */
function relationHtml(r) {
  return `<details class="source-relation"><summary><a href="#n${esc(r.from)}">${esc(nlab(r.from))}</a> ${esc(r.kind.replace(/-/g, ' '))} <a href="#n${esc(r.to)}">${esc(nlab(r.to))}</a></summary>
    <p>${esc(r.note)} <span class="count">Editorial relationship.</span></p>
    ${r.evidence.map(e => `<blockquote>${esc(e.quote)}</blockquote><p class="count"><a href="#n${esc(e.entry)}">${esc(nlab(e.entry))}</a> · <a href="${sourceHref(sourceOf(byId.get(e.entry)))}">Source and context</a></p>`).join('')}</details>`;
}
function relationsHtml(e) {
  const rows = (LIBRARY.relations || []).filter(r => r.from === e.id || r.to === e.id);
  return rows.length ? `<div class="source-relations"><p class="count">Connections supported by the texts</p>${rows.map(relationHtml).join('')}</div>` : '';
}
const Gaps = {
  load() { try { const rows = JSON.parse(store.get('dz-research-gaps') || '[]'); return Array.isArray(rows) ? rows.filter(r => r && typeof r.query === 'string' && typeof r.date === 'string').slice(0, 40) : []; } catch (_) { return []; } },
  save(rows) {
    try { localStorage.setItem('dz-research-gaps', JSON.stringify(rows)); return true; }
    catch (_) { return false; }
  },
  add(query) {
    const q = query.trim().slice(0, 500); if (!q) return false;
    return this.save([{ query: q, date: new Date().toISOString().slice(0, 10) }, ...this.load().filter(r => r.query !== q)].slice(0, 40));
  }
};
function proposalUrl(query) {
  const params = new URLSearchParams({ template: 'new-document.yml', title: 'Source request: ' + query, research: query });
  return `https://github.com/${SITE.repo}/issues/new?${params}`;
}
function renderCoverage() {
  const roadmap = LIBRARY.roadmap, saved = Gaps.load();
  view.className = 'col';
  const vatican = LIBRARY.records.filter(r => r.collection === 'Vatican II');
  view.innerHTML = `<div class="eyebrow">Coverage and reader feedback</div><h1 class="page-h">What is here, and what comes next</h1>
    <p class="lede">${esc(roadmap.scope)}</p><p>Vatican II: ${vatican.length} of 16 documents catalogued; ${vatican.filter(r => r.entryIds.length).length} have local selections. Every local entry has a source record, but inferred groups still need review. <a href="#library">Inspect the inventory</a>.</p>
    <h2 class="sect-h">Editorial priorities</h2>${roadmap.priorities.map(p => `<article class="source-card"><h2>${esc(p.title)}</h2><p class="count">${esc(p.status)}</p><p>${esc(p.note)}</p></article>`).join('')}
    <h2 class="sect-h">Your saved research gaps</h2><p>${esc(roadmap.feedbackPolicy)}</p>
    ${saved.length ? saved.map((r, i) => `<article class="source-card"><h2>${esc(r.query)}</h2><p class="count">Saved ${esc(r.date)}</p><div class="row"><button class="btn small" data-gap-search="${i}">Search again</button><button class="btn small" data-gap-remove="${i}">Remove</button>${PAGES && SITE.repo ? `<a class="btn small" href="${esc(proposalUrl(r.query))}" target="_blank" rel="noopener">Open a proposal on GitHub ↗</a>` : ''}</div></article>`).join('') : '<p>No saved gaps. When a search returns no local passages, choose “Save this research gap” to keep it here.</p>'}
    <h2 class="sect-h">Corrections and source maintenance</h2><p>Use each entry’s report link for a text or authority-label correction. A link check tests availability, not the correctness of the text or its attribution.</p>
    ${PAGES && SITE.repo ? `<p><a href="https://github.com/${esc(SITE.repo)}/issues/new?template=new-document.yml" target="_blank" rel="noopener">Propose a document ↗</a> · <a href="https://github.com/${esc(SITE.repo)}/issues" target="_blank" rel="noopener">See reported issues ↗</a> · <a href="https://github.com/${esc(SITE.repo)}/actions/workflows/links.yml" target="_blank" rel="noopener">Monthly source-link reports ↗</a></p>` : ''}`;
  view.querySelectorAll('[data-gap-remove]').forEach(button => button.onclick = () => {
    const rows = Gaps.load(); rows.splice(+button.dataset.gapRemove, 1);
    if (Gaps.save(rows)) renderCoverage(); else toast('Browser storage is unavailable; no change was saved.');
  });
  view.querySelectorAll('[data-gap-search]').forEach(button => button.onclick = () => {
    const row = Gaps.load()[+button.dataset.gapSearch]; if (!row) return;
    state.query = row.query; state.topic = null; state.weight = ''; state.kind = ''; state.period = 0; state.limit = 60; qInput.value = row.query; go('#results');
  });
  window.scrollTo(0, 0);
}

/* ---------- one document after 1958, cited by article (LG 25) ---------- */
const DOC_RE = /^([A-Z]{2,})(\d+)(?:-\d+)?$/, DATED_DOCS = new Set(['AD', 'IV']);
const docOf = id => { const m = id.match(DOC_RE); return m && !DATED_DOCS.has(m[1]) ? m[1] : null; };
const DOCS = new Map();
for (const e of ENTRIES) { const d = docOf(e.id); if (d) { if (!DOCS.has(d)) DOCS.set(d, []); DOCS.get(d).push(e); } }
function docTitle(ents) {
  const src = ents[0].src || '';
  let m = src.match(/["“]([^"”]+?),?["”]/);
  if (m) return m[1].trim();
  m = src.match(/\[From (?:the )?(.+?)(?:,\s*(?:[A-Z][a-z]{2,8}\.? \d{1,2},|\d{4}|[A-Z][a-z]+, [A-Z])|\])/);
  return m ? m[1].trim() : ents[0].id.replace(/\d.*/, '');
}
function renderDoc(code) {
  const matches = LIBRARY.records.filter(r => r.entryIds.some(id => docOf(id) === code));
  if (matches.length === 1) return renderSource(matches[0].id);
  if (matches.length > 1) { LIB_FILTER.q = code; LIB_FILTER.collection = ''; LIB_FILTER.coverage = ''; return renderLibrary(matches); }
  const ents = DOCS.get(code), re = termRegex(highlightTerms), er = ents[0].era;
  view.className = Latin.mode === 'side' ? 'col side' : 'col';
  let html = `<header class="era-head">
    <div class="eyebrow">Document · <a href="#e${er.i}" style="text-decoration:none">${esc(er.name)}</a></div>
    <h1>${esc(docTitle(ents))}</h1>
    <div class="meta">${ents[0].year ? `<span>${ents[0].year}</span>` : ''}<span>${esc(dispId(ents[0].id))}${ents.length > 1 ? '–' + esc(dispId(ents[ents.length - 1].id).replace(/^\S+\s/, '')) : ''}</span><span>${ents.length} ${ents.length === 1 ? 'article' : 'articles'} in this collection</span></div>
    ${ents[0].src ? `<p class="src">${renderText(ents[0].src, re)}</p>` : ''}
    <div class="era-tools">${latinSeg()}<button class="btn small" data-go="#n${esc(ents[0].id)}">Read in its place</button></div>
  </header>`;
  let topic;
  for (const e of ents) {
    if (e.topic && e.topic !== topic) { html += `<h2 class="topic">${renderText(e.topic, re)}</h2>`; topic = e.topic; }
    html += entryHtml(e, re);
  }
  view.innerHTML = html;
  window.scrollTo(0, 0);
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function citeFormats(e) {
  const d = new Date(), acc = `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  const url = pageUrl(e);
  const dsp = e.ds.length ? ` (${dsText(e)})` : '';
  const short = e.sup ? `Suppl. ${e.id}` : `D ${dispId(e.id)}${e.ds.length ? '; ' + dsText(e) : ''}`;
  const where = `${e.era.name}${e.ses ? ', ' + e.ses.replace(/\s*\(.*\)$/, '') : ''}`;
  const site = `“${e.sup ? 'Supplement ' + e.id : nlab(e.id)}${e.topic ? ': ' + e.topic.replace(/\s+/g, ' ') : ''},” <i>Eodem Sensu: Sources of Catholic Dogma</i> (online reader), ${where}, accessed ${acc}, ${url}.`;
  const f = [];
  f.push({ label: 'Short reference', html: esc(short) });
  if (!e.sup) {
    f.push({ label: 'Chicago note', html: `Henry Denzinger, <i>The Sources of Catholic Dogma</i>, trans. Roy J. Deferrari (St. Louis: B. Herder, 1957), no. ${esc(dispId(e.id))}${esc(dsp)}.` });
    f.push({ label: 'Chicago bibliography', html: `Denzinger, Henry. <i>The Sources of Catholic Dogma</i>. Translated by Roy J. Deferrari from the thirtieth edition of <i>Enchiridion Symbolorum</i>. St. Louis: B. Herder, 1957.` });
    f.push({ label: 'Turabian author-date', html: `(Denzinger 1957, no. ${esc(dispId(e.id))})<br>Denzinger, Henry. 1957. <i>The Sources of Catholic Dogma</i>. Translated by Roy J. Deferrari. St. Louis: B. Herder.` });
  }
  f.push({ label: 'This site', html: site.replace(/&(?!amp;|lt;|gt;|quot;)/g, '&amp;') });
  return f;
}
function citePanel(e) {
  const f = citeFormats(e);
  return `<div class="citep"><div class="cph">Cite ${esc(nlab(e.id))}${e.sup ? '' : ' · the print citations assume the 1957 Herder printing of this translation; check the number there before citing'}</div>
    ${f.map((x, i) => `<div class="cpr"><b>${x.label}</b><span class="cpt" id="cpt-${i}">${x.html}</span><button class="tool" data-copycite="${i}" data-for="${esc(e.id)}">Copy</button></div>`).join('')}</div>`;
}
async function copyRich(htmlStr, okMsg, el) {
  const tmp = document.createElement('div'); tmp.innerHTML = htmlStr.replace(/<br>/g, '\n');
  const plain = tmp.textContent;
  try {
    if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
      await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([htmlStr], { type: 'text/html' }), 'text/plain': new Blob([plain], { type: 'text/plain' }) })]);
      toast(okMsg); return;
    }
  } catch (_) { /* fall back to plain text */ }
  copy(plain, okMsg, el);
}
function citation(e) {
  if (e.sup) return `${e.topic} (${e.era.name.replace(/:.*$/, '')}, ${e.ses}); Eodem Sensu reader, supplement ${e.id}.`;
  const where = [e.era.name, e.ses ? e.ses.replace(/\s*\(.*\)$/, '') : null].filter(Boolean).join(', ');
  return `Denzinger, Sources of Catholic Dogma, ${nlab(e.id)}${e.ds.length ? ` [${dsText(e)}]` : ''} (${where}${e.era.dates ? ', ' + e.era.dates : ''}).`;
}

/* ---------- old and new numbers ---------- */
let LATIN = null;
/* the Latin is inline on the Claude page; the Pages build fetches it the first time it is needed */
let latinLoading = null;
function loadLatin() {
  if (LATIN) return Promise.resolve(LATIN);
  if (document.getElementById('latin-data') || !SITE.latin) { try { LATIN = DATA('latin-data'); } catch (_) { LATIN = {}; } return Promise.resolve(LATIN); }
  if (!latinLoading) {
    latinLoading = fetch(SITE.latin).then(r => r.ok ? r.json() : Promise.reject(new Error(r.status)))
      .then(j => { LATIN = j; LAT_HAY = null; latinArrived(); return j; })
      .catch(() => { latinLoading = null; toast('The Latin text could not be loaded. Check the connection and try again.'); return null; });
  }
  return latinLoading;
}
const latKeys = e => e.ds.length ? e.ds : e.lx ? [e.id] : [];  // DS numbers, or the article for official Latin after 1958
const latinText = n => { if (!LATIN) { loadLatin(); if (!LATIN) return undefined; } return LATIN[n]; };
function latinArrived() {
  if (state.view === 'read' || state.view === 'source') { document.querySelectorAll('.entry').forEach(x => refreshEntry(x.id.slice(1))); return; }
  if (state.view === 'ask') { if (typeof fillPreview === 'function') fillPreview(); return; }
  if (state.view === 'search' || state.view === 'compare') { const y = window.scrollY; route(); window.scrollTo(0, y); }
}
const DS_HOW = {
  series: ['inferred', 'Inferred from the numbering of the neighboring entries; the Latin page does not print the old number here.'],
  checked: ['matched by hand', 'The Latin page prints this pair confusingly; matched by reading both texts.'],
};
function dsRange(list) {
  const out = []; let i = 0;
  while (i < list.length) {
    let j = i;
    while (j + 1 < list.length && +list[j + 1] === +list[j] + 1) j++;
    out.push(j > i ? `${list[i]}–${list[j]}` : list[i]); i = j + 1;
  }
  return out.join(', ');
}
const dsText = e => e.ds.length ? (e.dsHow === 'series' ? 'cf. DS ' : 'DS ') + dsRange(e.ds) : '';
function dsTag(e) {
  if (!e.ds.length) return '';
  const h = DS_HOW[e.dsHow];
  return `<a class="dsno${h ? ' inf' : ''}" href="#concordance" title="${h ? esc(h[1]) : 'Number in Denzinger-Schönmetzer (1963), kept unchanged by Denzinger-Hünermann'}">DS/DH ${esc(dsRange(e.ds))}${h ? ` · ${h[0]}` : ''}</a>`;
}
function dsNeighbors(e) {
  let before = null, after = null;
  for (let k = e.k - 1; k >= 0 && !before; k--) if (ENTRIES[k].ds.length && !ENTRIES[k].sup) before = ENTRIES[k];
  for (let k = e.k + 1; k < ENTRIES.length && !after; k++) if (ENTRIES[k].ds.length && !ENTRIES[k].sup) after = ENTRIES[k];
  return [before, after].filter(Boolean);
}
const nbLink = x => `<a class="xref" href="#n${esc(x.id)}">${esc(nlab(x.id))}</a> = DS ${esc(dsRange(x.ds))}`;
function latinHtml(e) {
  if (!e.ds.length && e.lx) {
    const t = latinText(e.id);
    return `<div class="latin"><div class="lh">Latin · official text</div><div lang="la"><p>${t ? esc(t) : '<i>Loading the Latin…</i>'}</p></div><div class="lstat">The Holy See’s Latin text, from its page on vatican.va; footnote numbers left out; not proofread.</div></div>`;
  }
  if (!e.ds.length) {
    const nb = dsNeighbors(e);
    return `<div class="latin none">This entry has no number on the Latin page${e.weight === 'note' ? ' (it is an editorial note)' : ''}.${nb.length ? ` Nearest numbered entries: ${nb.map(nbLink).join('; ')}.` : ''}</div>`;
  }
  const h = DS_HOW[e.dsHow], lc = RAW.latinChecked || {}, ok = e.ds.every(n => lc[n]);
  const c0 = ok ? lc[e.ds[0]] : null, machine = ok && e.ds.some(n => lc[n].method === 'machine');
  const status = !ok ? 'Not yet proofread: as the source page gives it.' : machine ? `Agrees word for word with ${esc(c0.against)}, compared by machine (${esc(c0.date)}); not yet proofread by an editor.` : `Proofread against ${esc(c0.against)} (${esc(c0.date)}).`;
  const report = PAGES && SITE.repo ? ` <a href="${esc(issueUrl('Latin: ' + nlab(e.id) + ' (' + dsText(e) + ')', nlab(e.id) + ', ' + dsText(e), pageUrl(e)))}" target="_blank" rel="noopener">Report an error in the Latin ↗</a>` : '';
  return `<div class="latin"><div class="lh">Latin · ${esc(dsText(e))}${h ? ` · ${h[0]}` : ''}</div><div lang="la">${e.ds.map(n => { const t = latinText(n); return `<p><span class="dsn">${esc(n)}</span>${t ? esc(t) : LATIN ? '<i>The Latin page gives no text under this number.</i>' : '<i>Loading the Latin…</i>'}</p>`; }).join('')}</div><div class="lstat">${status}${report}</div></div>`;
}
const Latin = { mode: 'off', flip: new Set(), get all() { return this.mode !== 'off'; } };
try { const v = localStorage.getItem('dz-latin'); Latin.mode = v === '2' ? 'side' : v === '1' ? 'under' : 'off'; } catch (_) {}
const latinShown = id => Latin.mode === 'side' || ((Latin.mode === 'under') !== Latin.flip.has(id));
function setLatinMode(m) { Latin.mode = m; Latin.flip.clear(); try { localStorage.setItem('dz-latin', m === 'side' ? '2' : m === 'under' ? '1' : '0'); } catch (_) {} }
function setLatinAll(on) { setLatinMode(on ? 'under' : 'off'); }
function dsQuery(q) { const m = q.trim().match(/^(?:ds|dh|dz?s|denz\.?-?sch\.?)\s*\.?\s*(\d{1,4})$/i); return m ? +m[1] : null; }
function dsNearest(n) {
  let lo = null, hi = null;
  for (const e of ENTRIES) for (const d of e.ds) { const v = +d; if (v < n && (!lo || v > lo[0])) lo = [v, e]; if (v > n && (!hi || v < hi[0])) hi = [v, e]; }
  return [lo, hi].filter(Boolean).map(x => x[1]);
}

/* ---------- Scripture lookup ---------- */
const ALIAS = [];
for (const b of BOOKS) for (const a of [b.name, ...b.aliases]) ALIAS.push([norm(a).trim(), b]);
ALIAS.sort((a, b) => b[0].length - a[0].length);
function scriptureQuery(q) {
  const n = norm(q).trim();
  for (const [a, b] of ALIAS) {
    if (n === a || n.startsWith(a + ' ')) {
      const rest = n.slice(a.length).trim().split(' ').filter(Boolean);
      if (!rest.length || rest.length > 2 || rest.some(x => !/^\d{1,3}$/.test(x))) continue;
      return { book: b, ch: +rest[0], v: rest[1] ? +rest[1] : null };
    }
  }
  return null;
}

/* ---------- search ---------- */
/* Trent's later sessions are printed under Julius III and Pius IV; count them as Trent */
const assembly = e => kind(e.era) === 'Council' ? e.era.name : (e.ses && /^Session [IVXLC]+/i.test(e.ses) && e.year >= 1545 && e.year <= 1563 ? 'Council of Trent' : null);
const FILTER_KEYS = new Set(['pope', 'council', 'era', 'weight', 'grade', 'level', 'kind', 'year', 'before', 'after', 'latin', 'topic', 'ds', 'dh', 'document', 'doc', 'issuer', 'coverage']);
function splitQuery(q) {
  const terms = [], neg = [], filters = [];
  q.replace(/(-?)(?:([A-Za-z]+):)?(?:"([^"]*)"?|(\S+))/g, (m, minus, key, ph, w) => {
    const val = ph !== undefined ? ph : (w || '');
    if (key && FILTER_KEYS.has(key.toLowerCase()) && val.trim()) { filters.push({ key: key.toLowerCase(), val: val.trim() }); return ''; }
    const t = norm((key ? key + ' ' : '') + val).trim();
    if (!t) return '';
    if (minus && !key) neg.push(t); else terms.push(t);
    return '';
  });
  return { terms, neg, filters };
}
function parseQuery(q) { return splitQuery(q).terms; }
const startsWord = (hay, needle) => (' ' + norm(hay) + ' ').includes(' ' + norm(needle).trim());
function yearRange(v) {
  const m = v.match(/^(\d{1,4})\s*(?:-|–|to|\.\.)\s*(\d{1,4})$/); if (m) return [+m[1], +m[2]];
  const c = v.match(/^(\d{1,2})(?:(?:st|nd|rd|th)?\s*c(?:ent(?:ury)?)?\.?|st|nd|rd|th)$/i); if (c) return [(+c[1] - 1) * 100, +c[1] * 100 - 1];
  const s = v.match(/^(\d{3,4})s$/); if (s) { const y = +s[1]; return [y, y + (y % 100 === 0 ? 99 : 9)]; }
  const y = v.match(/^\d{1,4}$/); if (y) return [+v, +v];
  return null;
}
let LAT_HAY = null;
function latinHay(e) {
  if (!LAT_HAY) LAT_HAY = new Map();
  if (!LAT_HAY.has(e.id)) LAT_HAY.set(e.id, ' ' + norm(latKeys(e).map(n => latinText(n) || '').join(' ')) + ' ');
  return LAT_HAY.get(e.id);
}
/* one test per filter; returns null if the value means nothing, with a message */
function filterTest(f) {
  const v = f.val, nv = norm(v).trim();
  switch (f.key) {
    case 'document': case 'doc': return e => { const r = sourceOf(e); return !!r && libraryMatches(r, v); };
    case 'issuer': return e => { const r = sourceOf(e); return !!r && r.issuer && startsWord(r.issuer, v); };
    case 'coverage': {
      const keys = Object.keys(COVERAGE_LABEL).filter(k => k === v || startsWord(COVERAGE_LABEL[k], v));
      if (!keys.length) return { error: 'Unknown coverage. Try excerpts, none, summary, unreviewed or full-text.' };
      return e => keys.includes(sourceOf(e)?.coverage);
    }
    case 'pope': return e => kind(e.era) === 'Pontificate' && startsWord(e.era.name, v);
    case 'council': return e => { const a = assembly(e); return !!a && startsWord(a, v); };
    case 'era': return e => startsWord(e.era.name, v) || (assembly(e) && startsWord(assembly(e), v));
    case 'topic': return e => e.topic && startsWord(e.topic, v);
    case 'weight': case 'grade': case 'level': {
      const wk = Object.entries(WEIGHTS).filter(([k, x]) => norm(k).startsWith(nv) || startsWord(x[0], v)).map(([k]) => k);
      const gk = Object.entries(GRADES).filter(([k, x]) => norm(k).startsWith(nv) || startsWord(x[0], v)).map(([k]) => k);
      const lk = Object.entries(LEVELS).filter(([k, x]) => norm(k).startsWith(nv) || startsWord(x[0], v)).map(([k]) => k);
      if (!wk.length && !gk.length && !lk.length) return { error: `No weight called “${v}”. Try dogma, definitive, authentic, discipline, prudential, condemned or creed.` };
      return e => lk.includes(levelOf(e)) || (wk.includes('papal-def') && hasWeight(e, 'papal-def')) || (e.cur !== null && CURATED[e.cur] ? gk.includes(CURATED[e.cur].g) : wk.includes(wKey(e.weight)));
    }
    case 'kind': {
      const ks = KINDS.filter(([k, label]) => k && (k.startsWith(nv) || startsWord(label, v))).map(([k]) => k);
      const weights = Object.entries(WEIGHTS).filter(([k,x]) => norm(k).startsWith(nv) || startsWord(x[0], v)).map(([k]) => k);
      const genres = LIBRARY.records.filter(r => r.genre && startsWord(r.genre, v)).map(r => r.id);
      if (!ks.length && !weights.length && !genres.length) return { error: `No kind of text called “${v}”. Try encyclical, papal-address, cdf, creed or anathema.` };
      return e => ks.some(k => e.kinds.includes(k)) || weights.some(w => hasWeight(e, w)) || genres.includes(e.documentId);
    }
    case 'year': { const r = yearRange(v); if (!r) return { error: `Give a year or a span, like year:1854 or year:1850-1900.` }; return e => e.year >= r[0] && e.year <= r[1]; }
    case 'before': { const r = yearRange(v); if (!r) return { error: 'Give a year, like before:800.' }; return e => e.year < r[0]; }
    case 'after': { const r = yearRange(v); if (!r) return { error: 'Give a year, like after:1800.' }; return e => e.year > r[1]; }
    case 'ds': case 'dh': { const r = yearRange(v); if (!r) return { error: `Give a ${f.key.toUpperCase()} number or span, like ${f.key}:3000-3075.` }; return e => e.ds.some(n => +n >= r[0] && +n <= r[1]); }
    case 'latin': {
      const words = nv.split(' ').filter(Boolean);
      const phrase = /\s/.test(v.trim()) ? ' ' + nv : null;
      return e => { if (!latKeys(e).length) return false; const h = latinHay(e); return phrase ? h.includes(phrase) : words.every(w => h.includes(' ' + w)); };
    }
  }
  return null;
}
const FILTER_LABEL = { pope: 'Pope', council: 'Council', era: 'Pope or council', weight: 'Weight', grade: 'Weight', level: 'Weight', kind: 'Kind', year: 'Year', before: 'Before', after: 'After', latin: 'Latin', topic: 'Heading', ds: 'DS', dh: 'DH (= DS)', document: 'Document', doc: 'Document', issuer: 'Issuing body', coverage: 'Local coverage' };
function numberQuery(q) {
  const d = dsQuery(q);
  if (d !== null) return (byDS.get(d) || [])[0] || null;
  const doc = q.trim().match(/^([a-z]{2,3})\s*(\d{1,3})$/i);
  if (doc && byId.has(doc[1].toUpperCase() + doc[2])) return byId.get(doc[1].toUpperCase() + doc[2]);
  const m = q.trim().match(/^(?:d\.?|dz\.?|n\.?|no\.?|#)?\s*(\d{1,4}[a-z]?)$/i);
  if (!m) return null;
  return byId.get(m[1].toLowerCase()) || byBase.get(parseInt(m[1], 10)) || null;
}
function runSearch() {
  if (state.topic) {
    const t = state.topic.toLowerCase();
    return { hits: ENTRIES.filter(e => e.topic && e.topic.toLowerCase() === t).map(e => ({ e, score: 0 })), terms: [], filters: [], errors: [] };
  }
  const { terms, neg, filters } = splitQuery(state.query);
  const tests = [], errors = [];
  for (const f of filters) { const t = filterTest(f); if (t && t.error) errors.push(t.error); else if (t) tests.push(t); }
  const pass = e => (!state.weight || hasWeight(e, state.weight)) && tests.every(t => t(e)) && !neg.some(n => e.hay.includes(' ' + n) || e.meta.includes(' ' + n));
  if (!terms.length) {
    if (tests.length || neg.length || state.weight) return { hits: ENTRIES.filter(pass).map(e => ({ e, score: 0 })), terms, filters, errors };
    return { hits: state.kind ? ENTRIES.filter(e => e.kinds.includes(state.kind)).map(e => ({ e, score: 0 })) : [], terms, filters, errors };
  }
  const hits = [];
  for (const e of ENTRIES) {
    if (!pass(e)) continue;
    let score = 0, ok = true;
    for (const t of terms) {
      const needle = ' ' + t;
      let c = 0, i = e.hay.indexOf(needle);
      while (i !== -1 && c < 50) { c++; i = e.hay.indexOf(needle, i + needle.length); }
      const inMeta = e.meta.indexOf(needle) !== -1;
      if (!c && !inMeta) { ok = false; break; }
      score += c + (inMeta ? 6 : 0) + (e.hay.indexOf(needle + ' ') !== -1 ? 1 : 0);
    }
    if (ok) hits.push({ e, score: score / Math.sqrt(30 + e.hay.length / 60) });
  }
  hits.sort((a, b) => b.score - a.score || a.e.k - b.e.k);
  return { hits, terms, filters, errors };
}
function snippet(e, re) {
  const text = e.paras.join(' ');
  let start = 0;
  if (re) { re.lastIndex = 0; const m = re.exec(text); if (m) start = Math.max(0, m.index - 90); }
  let s = text.slice(start, start + 300);
  if (start > 0) s = '…' + s.replace(/^\S*\s/, '');
  if (start + 300 < text.length) s = s.replace(/\s\S*$/, '') + '…';
  let h = esc(s);
  if (re) h = h.replace(re, '<mark>$1</mark>');
  return h;
}
function hitHtml(e, re) {
  const m = Marks.get(e.id), source = sourceOf(e);
  return `<a class="hit" href="#n${esc(e.id)}">
    <span class="n">${esc(dispId(e.id))}</span>
    <span><span class="ctx">${W(e.weight)[0]}${source?.papalDefinition ? ' · ' + esc(source.papalDefinition.label) : ''} · ${esc(e.era.name)}${e.era.dates ? ' · ' + esc(e.era.dates) : ''}${e.ses ? ' · ' + esc(e.ses.replace(/\s*\(.*\)$/, '')) : ''}</span>
    ${e.topic ? `<div class="ht">${re ? esc(e.topic).replace(re, '<mark>$1</mark>') : esc(e.topic)}</div>` : ''}
    <div class="snip">${snippet(e, re)}</div>${m && m.note ? `<div class="nt">${esc(m.note)}</div>` : ''}</span></a>`;
}
function sourceSearchMatches(terms, filters) {
  if (!terms.length && !filters.some(f => ['document', 'doc', 'issuer'].includes(f.key))) return [];
  return LIBRARY.records.filter(r => terms.every(t => libraryMatches(r, t)) && filters.every(f => {
    if (['document', 'doc'].includes(f.key)) return libraryMatches(r, f.val);
    if (f.key === 'issuer') return r.issuer && startsWord(r.issuer, f.val);
    if (f.key === 'coverage') return r.coverage === f.val || startsWord(COVERAGE_LABEL[r.coverage], f.val);
    if (r.papalDefinition && ['weight', 'grade', 'level', 'kind'].includes(f.key) &&
        (norm('papal-def').startsWith(norm(f.val)) || startsWord(WEIGHTS['papal-def'][0], f.val))) return true;
    const test = filterTest(f);
    return typeof test === 'function' && r.entryIds.some(id => test(byId.get(id)));
  }));
}
function renderResults() {
  const { hits, terms, filters, errors } = runSearch();
  highlightTerms = terms;
  const re = termRegex(terms);
  view.className = 'col';
  const inKind = state.kind ? hits.filter(h => h.e.kinds.includes(state.kind)) : hits;
  const periodCounts = PERIODS.map(([, lo, hi]) => inKind.filter(h => h.e.era.year >= lo && h.e.era.year <= hi).length);
  const [, lo, hi] = PERIODS[state.period];
  const inPeriod = hits.filter(h => h.e.era.year >= lo && h.e.era.year <= hi);
  const kindCounts = KINDS.map(([k]) => k ? inPeriod.filter(h => h.e.kinds.includes(k)).length : inPeriod.length);
  const shown = state.kind ? inPeriod.filter(h => h.e.kinds.includes(state.kind)) : inPeriod;
  let title;
  if (state.topic) title = `<em>${esc(state.topic)}</em>`;
  else if (!terms.length && state.weight) title = `<em>${W(state.weight)[0]}</em>`;
  else if (!terms.length && state.kind) title = `<em>${KIND_LABEL[state.kind]}</em>`;
  else if (!terms.length && filters.length) title = `${fmt(shown.length)} ${shown.length === 1 ? 'entry' : 'entries'}`;
  else title = `${fmt(shown.length)} ${shown.length === 1 ? 'entry' : 'entries'} for <em>${esc(terms.join(' '))}</em>`;
  let html = `<div class="res-head"><h1>${title}</h1>${state.topic || (!terms.length && !filters.length) ? `<span class="count">${fmt(shown.length)} ${shown.length === 1 ? 'entry' : 'entries'}</span>` : ''}</div>`;
  if (filters.length) html += `<div class="chips fl"><span class="lbl">Filters</span>${filters.map(f => `<span class="chip on">${FILTER_LABEL[f.key]}: ${esc(f.val)}</span>`).join('')}</div>`;
  if (errors.length) html += `<div class="jump">${errors.map(esc).join('<br>')}</div>`;
  const matchingSources = !state.topic && !state.kind && !state.weight && !state.period && !splitQuery(state.query).neg.length ? sourceSearchMatches(terms, filters) : [];
  if (matchingSources.length) html += `<details class="search-sources" open><summary>Matching sources (${matchingSources.length})</summary>${matchingSources.slice(0, 6).map(r => libraryCard(r)).join('')}${matchingSources.length > 6 ? '<p><a href="#library">Browse all sources and coverage</a></p>' : ''}</details>`;
  const plain = !filters.length;
  const num = !state.topic && plain ? numberQuery(state.query) : null;
  const dq = !state.topic && plain ? dsQuery(state.query) : null;
  if (dq !== null && num) html += `<div class="jump">DS ${dq} is <a class="xref" href="#n${esc(num.id)}"><b>${esc(nlab(num.id))}</b></a> in the older numbering${(byDS.get(dq) || []).length > 1 ? ` (also ${byDS.get(dq).slice(1).map(x => `<a class="xref" href="#n${esc(x.id)}">${esc(nlab(x.id))}</a>`).join(', ')})` : ''} · ${esc(num.era.name)}${num.dsHow ? ` · ${DS_HOW[num.dsHow][0]}` : ''}</div>`;
  else if (dq !== null) { const nb = dsNearest(dq); html += `<div class="jump">DS ${dq} has no counterpart in this collection${nb.length ? `. Nearest: ${nb.map(nbLink).join('; ')}` : ''}. <a class="xref" href="#concordance">Old and new numbers</a></div>`; }
  const dhq = !state.topic && plain && state.query.trim().match(/^dh\.?\s*(\d{1,2})$/i);
  if (dq !== null && dhq && byId.has('DH' + dhq[1])) html += `<div class="jump">Or did you mean Dignitatis Humanae ${dhq[1]}? <a class="xref" href="#nDH${dhq[1]}"><b>DH ${dhq[1]}</b></a> · Vatican II</div>`;
  if (dq === null && num) html += `<div class="jump">Go to <a class="xref" href="#n${esc(num.id)}"><b>${esc(nlab(num.id))}</b></a>${num.ds.length ? ' (' + esc(dsText(num)) + ')' : ''} · ${esc(num.era.name)}${num.topic ? ' · ' + esc(num.topic) : ''}</div>`;
  const sq = !state.topic && plain && scriptureQuery(state.query);
  if (sq) {
    const ch = sq.book.refs.get(sq.ch);
    let list = [];
    if (ch) for (const [v, es] of ch) if (!sq.v || v === sq.v) list.push(...es.map(e => [v, e]));
    list.sort((a, b) => a[0] - b[0] || a[1].k - b[1].k);
    html += `<div class="jump">${esc(sq.book.name)} ${sq.ch}${sq.v ? ':' + sq.v : ''} is cited in ${list.length ? list.map(([v, e]) => `<a class="xref" href="#n${esc(e.id)}">${esc(nlab(e.id))}</a>${sq.v ? '' : ` <span class="count">(${sq.ch}:${v})</span>`}`).join(', ') : 'no entries'} · <a class="xref" href="#book-${sq.book.i}">all of ${esc(sq.book.name)}</a></div>`;
  }
  if (!state.topic) {
    html += `<div class="chips" role="group" aria-label="Filter by period"><span class="lbl">Period</span>${PERIODS.map(([name], i) =>
      `<button class="chip" data-period="${i}" aria-pressed="${state.period === i}" ${periodCounts[i] || i === 0 ? '' : 'disabled'}>${name}<span>${fmt(periodCounts[i])}</span></button>`).join('')}</div>`;
    html += `<div class="chips" role="group" aria-label="Filter by kind of text"><span class="lbl">Kind</span>${KINDS.map(([k, name], i) =>
      `<button class="chip" data-kind="${k}" aria-pressed="${state.kind === k}" ${kindCounts[i] || !k ? '' : 'disabled'}>${name}<span>${fmt(kindCounts[i])}</span></button>`).join('')}</div>`;
    html += `<div class="chips"><span class="lbl">Weight</span><select class="wsel" id="wsel" aria-label="Filter by weight"><option value="">All weights</option>${Object.entries(WEIGHTS).map(([k, x]) => `<option value="${k}" ${state.weight === k ? 'selected' : ''}>${x[0]}</option>`).join('')}</select></div>`;
  }
  if (state.weight === 'papal-def' && !terms.length && !filters.length) {
    const sources = new Set(shown.map(h => h.e.documentId));
    const works = LIBRARY.records.filter(r => r.papalDefinition && (sources.has(r.id) ||
      (!state.kind && !state.period && !r.entryIds.length)));
    html += '<p class="lede">Includes standalone papal definitions, papal letters received by councils, papal synodal acts and texts promulgated with a council. Each passage still carries its own source label and editorial grade where available.</p>';
    if (works.length) html += `<details class="search-sources"><summary>Documents with council context (${works.length})</summary>
      <ul>${works.map(r => `<li><a href="${sourceHref(r)}">${esc(r.title)}</a>${r.entryIds.length ? '' : ' · external text'}</li>`).join('')}</ul></details>`;
  }
  if (!shown.length) {
    if (!terms.length && filters.length) html += `<div class="empty">No entries match these filters. Check the spelling of a name (this collection writes <b>Pius IX</b>, <b>Trent</b>, <b>Vatican Council</b>), or widen the years.</div>`;
    if (terms.length) html += `<div class="empty">No local passages match ${terms.length > 1 ? 'all of these words' : 'this word'}${state.period || state.kind ? ' with these filters' : ''}. A document may be available only through an external source above. Try fewer words, a shorter stem such as <b>justif</b>, or another spelling (this translation uses older forms like <b>Machabees</b> and <b>Isaias</b>). No result is not evidence of no Church teaching.</div>`;
  } else {
    html += shown.slice(0, state.topic ? shown.length : state.limit).map(({ e }) => hitHtml(e, re)).join('');
    if (!state.topic && shown.length > state.limit) html += `<button class="btn more" id="more">Show more (${fmt(shown.length - state.limit)} left)</button>`;
  }
  if (!shown.length && state.query.trim()) html += '<p><button class="btn small" id="saveResearchGap">Save this research gap</button> · <a href="#coverage">Coverage and saved requests</a></p>';
  view.innerHTML = html;
  const gapButton = $('saveResearchGap');
  if (gapButton) gapButton.onclick = () => { const saved = Gaps.add(state.query); toast(saved ? 'Research gap saved on this browser.' : 'Browser storage is unavailable; nothing was saved.'); };
  const more = $('more');
  if (more) more.onclick = () => { state.limit += 100; renderResults(); };
}

/* ---------- Since 1950 ---------- */
function levelPill(l) { return `<span class="pill lv-${l}">${LEVELS[l][0]}</span>`; }
function renderSince(focus) {
  view.className = 'col wide';
  const counts = {}; for (const s of SINCE) counts[s.level] = (counts[s.level] || 0) + 1;
  const shown = SINCE.filter(s => !state.sinceLevel || s.level === state.sinceLevel);
  let html = `<div class="eyebrow">Guide</div><h1 class="page-h">Since 1950</h1>
    <p class="lede">No dogma has been defined since the Assumption in 1950 (n. 2333). This guide lists the main documents from Vatican II to Leo XIV, says how much weight each carries, and links each to the older texts in this collection that it continues. Summaries and groupings are editorial: a guide category does not assign one doctrinal weight to every passage in a document. Follow the title to the complete source.</p>
    <div class="legend">${Object.entries(LEVELS).map(([k, [, d]]) => `<div>${levelPill(k)}<span>${d}</span></div>`).join('')}</div>
    <div class="chips" role="group" aria-label="Filter by weight"><button class="chip" data-level="" aria-pressed="${!state.sinceLevel}">All<span>${SINCE.length}</span></button>${Object.keys(LEVELS).filter(k => counts[k]).map(k => `<button class="chip" data-level="${k}" aria-pressed="${state.sinceLevel === k}">${LEVELS[k][0]}<span>${counts[k]}</span></button>`).join('')}</div>`;
  for (const s of shown) {
    const disp = (s.disputed || []).map(id => DISP_BY_ID.get(id)).filter(Boolean);
    html += `<article class="doc" id="since-${s.id}">
      <div class="meta">${levelPill(s.level)}<span>${esc(s.date.length > 7 ? new Date(s.date + 'T12:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : s.date.slice(0, 4))}</span><span>${esc(s.pope)}</span><span>${esc(s.kind)}</span></div>
      <h2><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}<span class="ext">Official text ↗</span></a></h2>
      <p>${esc(s.summary)}</p>
      <div class="blk"><b>Continuity</b><div>${esc(s.continuity)}</div></div>
      <div class="links">
        ${s.refs.length ? `<div>Older texts: ${refLinks(s.refs)}</div>` : ''}
        ${disp.length ? `<div>Debated: ${disp.map(d => `<a href="#q-${d.id}">${esc(d.title)}</a>`).join(' · ')}</div>` : ''}
        ${s.extra ? `<div class="extra"><a href="${esc(s.extra.url)}" target="_blank" rel="noopener">${esc(s.extra.label)} ↗</a></div>` : ''}
      </div>
      <div class="checked">${s.checked === 'text' ? 'Link, date and summary checked against the official text.' : 'Link and date checked against the official page; summary not re-checked line by line.'}</div>
      ${reviewRow('since:' + s.id)}
    </article>`;
  }
  view.innerHTML = html;
  scrollToTarget(focus ? 'since-' + focus : null);
}

/* ---------- Disputed questions ---------- */
function renderDisputed(focus) {
  view.className = 'col wide';
  const counts = {}; for (const d of DISPUTED) counts[d.cat] = (counts[d.cat] || 0) + 1;
  const order = Object.keys(CATS);
  const shown = DISPUTED.filter(d => !state.dispCat || d.cat === state.dispCat).map((d, i) => [d, i]).sort((a, b) => order.indexOf(a[0].cat) - order.indexOf(b[0].cat) || a[1] - b[1]).map(x => x[0]);
  let html = `<div class="eyebrow">Guide</div><h1 class="page-h">Disputed questions</h1>
    <p class="lede">These cases examine open theological questions, the relation of older and newer teaching, and the scope of censures. The wording of each act, its sources, and its reception help establish what was judged and what remains open.</p>
    <div class="chips" role="group" aria-label="Filter by category"><button class="chip" data-cat="" aria-pressed="${!state.dispCat}">All<span>${DISPUTED.length}</span></button>${Object.keys(CATS).filter(k => counts[k]).map(k => `<button class="chip" data-cat="${k}" aria-pressed="${state.dispCat === k}">${CATS[k][0]}<span>${counts[k]}</span></button>`).join('')}</div>`;
  let cat = null;
  for (const d of shown) {
    if (d.cat !== cat) { cat = d.cat; html += `<h2 class="sect-h">${CATS[cat][0]}</h2><p class="lede" style="font-size:.95rem;margin-top:-.3rem">${CATS[cat][1]}</p>`; }
    const rel = (d.related || []).map(id => SINCE_BY_ID.get(id)).filter(Boolean);
    const continuity = CASES.filter(c => c.related_disputed.includes(d.id));
    html += `<article class="doc" id="q-${d.id}">
      <div class="meta"><span class="pill lv-${d.cat === 'continuity' ? 'authentic' : d.cat === 'censure' ? 'definitive' : d.cat === 'formula' ? 'dogma' : d.cat === 'discipline' ? 'discipline' : d.cat === 'open' ? 'prudential' : 'study'}">${esc(d.status)}</span></div>
      <h2>${esc(d.title)}</h2>
      <p class="q">${esc(d.question)}</p>
      <div class="blk"><b>Settled</b><div>${renderText(d.settled, null)}</div></div>
      <div class="blk"><b>Still open</b><div>${renderText(d.open, null)}</div></div>
      <div class="blk"><b>Continuity</b><div>${renderText(d.reading, null)}</div></div>
      <div class="links">
        ${d.refs.length ? `<div>Texts: ${refLinks(d.refs)}</div>` : ''}
        ${rel.length ? `<div>Since 1950: ${rel.map(s => `<a href="#since-${s.id}">${esc(s.title)}</a>`).join(' · ')}</div>` : ''}
        ${continuity.map(c => `<div><a href="#case-${c.id}">${esc(c.id)}. ${esc(c.title)}</a></div>`).join('')}
        ${d.refs.length >= 2 ? `<div><a href="#cmp-${encId(d.refs[0])}~${encId(d.refs[d.refs.length - 1])}">Compare ${esc(nlab(d.refs[0]))} with ${esc(nlab(d.refs[d.refs.length - 1]))}</a></div>` : ''}
      </div>
      ${reviewRow('q:' + d.id)}
    </article>`;
  }
  view.innerHTML = html;
  scrollToTarget(focus ? 'q-' + focus : null);
}
function scrollToTarget(id) {
  if (!id) { window.scrollTo(0, 0); return; }
  const el = document.getElementById(id);
  if (!el) { window.scrollTo(0, 0); return; }
  el.scrollIntoView({ block: 'start' });
  el.classList.add('target');
}

/* ---------- Roman Catechism ---------- */
function refGroups(ids) {
  // group a chapter's entries by council or pope and session, and join runs of consecutive entries
  const es = ids.map(id => byId.get(id)).filter(Boolean).sort((a, b) => a.k - b.k);
  const groups = [];
  for (const e of es) {
    const key = e.era.name + (e.ses ? ' · ' + e.ses.replace(/\s*\(.*\)$/, '') : '');
    let g = groups[groups.length - 1];
    if (!g || g.key !== key) { g = { key, era: e.era, year: e.year, runs: [] }; groups.push(g); }
    const r = g.runs[g.runs.length - 1];
    if (r && r[r.length - 1].k === e.k - 1) r.push(e); else g.runs.push([e]);
  }
  return groups;
}
function groupHtml(g) {
  const runs = g.runs.map(r => r.length === 1 ? `<a class="xref" href="#n${esc(r[0].id)}">${esc(dispId(r[0].id))}</a>`
    : `<a class="xref" href="#n${esc(r[0].id)}">${esc(dispId(r[0].id))}–${esc(dispId(r[r.length - 1].id))}</a>`).join(', ');
  const t = g.runs.length === 1 && g.runs[0].length === 1 && g.runs[0][0].topic ? ` <span class="rct">${esc(g.runs[0][0].topic)}</span>` : '';
  return `<div class="rcg"><span class="rcw">${esc(g.key)}</span><span>n. ${runs}${t}</span></div>`;
}
function renderCatechism(focus) {
  view.className = 'col wide';
  let html = `<div class="eyebrow">Guide</div><h1 class="page-h">${esc(RC.title || 'The Roman Catechism')}</h1>
    <p class="lede">${esc(RC.about || '')}</p>
    <div class="links" style="font-family:var(--sans);font-size:.92rem">${(RC.texts || []).map(t => `<div><a class="xref" href="${esc(t.url)}" target="_blank" rel="noopener">${esc(t.label)} ↗</a></div>`).join('')}</div>
    <div class="chips" style="margin-top:1rem">${RC.parts.map(p => `<a class="chip" style="text-decoration:none" href="#rc-${esc(p.chapters[0].id)}">${esc(p.title)}<span>${p.chapters.length}</span></a>`).join('')}</div>`;
  for (const p of RC.parts) {
    html += `<h2 class="sect-h">${esc(p.title)}</h2>`;
    for (const ch of p.chapters) {
      const before = ch.refs.filter(id => { const e = byId.get(id); return e && e.year <= RC_YEAR; });
      const later = ch.refs.filter(id => { const e = byId.get(id); return e && e.year > RC_YEAR; });
      html += `<article class="doc" id="rc-${esc(ch.id)}">
        <h2>${esc(ch.title)}</h2>
        <p>${esc(ch.summary)}</p>
        ${ch.refs.length ? '' : '<p class="checked">No text in this collection bears directly on this chapter.</p>'}
        ${before.length ? `<div class="blk"><b>Texts it explains</b><div class="rcl">${refGroups(before).map(groupHtml).join('')}</div></div>` : ''}
        ${later.length ? `<div class="blk"><b>Later texts</b><div class="rcl">${refGroups(later).map(groupHtml).join('')}</div></div>` : ''}
        ${reviewRow('rc:' + ch.id)}
      </article>`;
    }
  }
  view.innerHTML = html;
  scrollToTarget(focus ? 'rc-' + focus : null);
}

/* ---------- timeline ---------- */
const TL_ROWS = [
  ['dogma', 'Defined dogma and creeds'], ['definitive', 'Definitive teaching and condemnations'], ['authentic', 'Authoritative teaching'],
  ['discipline', 'Discipline'], ['prudential', 'Prudential decisions'], ['study', 'Particular councils, notes and witnesses'],
];
const TL_BIN = 25, TL_FROM = 75, TL_TO = 2000;
function tlData() {
  const nb = Math.ceil((TL_TO - TL_FROM) / TL_BIN);
  const rows = TL_ROWS.map(([k, label]) => ({ k, label, bins: new Array(nb).fill(0), total: 0 }));
  const sup = { k: 'sup', label: 'Added to this site: the supplement', bins: new Array(nb).fill(0), total: 0 };
  for (const e of ENTRIES) {
    if (e.note) continue;
    const b = Math.min(nb - 1, Math.max(0, Math.floor((e.year - TL_FROM) / TL_BIN)));
    let row = e.sup ? sup : rows.find(r => r.k === levelOf(e)) || rows[rows.length - 1];
    if (levelOf(e) === 'dialogue') row = rows[rows.length - 1];
    row.bins[b]++; row.total++;
  }
  return { rows: [...rows, sup], nb };
}
let tlResize = null;
window.addEventListener('resize', () => { clearTimeout(tlResize); tlResize = setTimeout(() => { if (state.view === 'timeline') { const y = window.scrollY; renderTimeline(); window.scrollTo(0, y); } }, 200); });
function renderTimeline() {
  view.className = 'col wide';
  const { rows, nb } = tlData();
  const max = Math.max(...rows.flatMap(r => r.bins));
  const W = Math.max(320, Math.round(view.clientWidth || 820)), L = 2, R = 2, labH = 26, barMax = W < 600 ? 30 : 38, rowH = labH + barMax + 14, top = labH;
  const slot = (W - L - R) / nb, bw = Math.max(2, Math.min(24, slot - 2));
  const x = i => L + i * slot + (slot - bw) / 2;
  let svg = `<svg class="tl" width="${W}" height="${rows.length * rowH + 22}" viewBox="0 0 ${W} ${rows.length * rowH + 22}" role="img" aria-label="Entries per quarter century, by weight">`;
  rows.forEach((r, ri) => {
    const base = top + ri * rowH + barMax + 4;
    svg += `<line class="tl-base" x1="${L}" x2="${W - R}" y1="${base + .5}" y2="${base + .5}"/>`;
    r.bins.forEach((c, i) => {
      const y0 = TL_FROM + i * TL_BIN, y1 = y0 + TL_BIN - 1;
      if (c) {
        const h = Math.max(2, c / max * barMax);
        const rr = Math.min(4, h / 2, bw / 2);
        svg += `<path class="tl-bar lv-${r.k === 'sup' ? 'sup' : r.k}" d="M${x(i)},${base} v${-(h - rr)} q0,${-rr} ${rr},${-rr} h${bw - 2 * rr} q${rr},0 ${rr},${rr} v${h - rr} z"/>`;
      }
      if (c) svg += `<rect class="tl-hit" x="${L + i * slot}" y="${base - barMax - 4}" width="${slot}" height="${barMax + 8}" tabindex="0" data-tl="${r.k}|${y0}|${y1}|${c}"><title>${y0}–${y1}: ${c} ${c === 1 ? 'entry' : 'entries'}</title></rect>`;
    });
  });
  const axY = rows.length * rowH + 14;
  for (let y = 200; y < TL_TO; y += W < 600 ? 400 : 200) svg += `<text class="tl-ax" x="${L + (y - TL_FROM) / TL_BIN * slot}" y="${axY}" text-anchor="middle">${y}</text>`;
  svg += '</svg>';
  const labels = rows.map((r, ri) => `<div class="tl-lab" style="top:${ri * rowH}px"><span class="pill ${r.k === 'sup' ? 'lv-study' : 'lv-' + r.k}">${esc(r.label)}</span><span class="count">${fmt(r.total)}</span></div>`).join('');
  // the definitions, in order
  const defs = [];
  for (const e of ENTRIES) {
    if (e.note || e.sup || levelOf(e) !== 'dogma') continue;
    const last = defs[defs.length - 1];
    if (last && last.era === e.era && (last.topic || '') === (e.topic || '') && last.ids[last.ids.length - 1].k === e.k - 1) last.ids.push(e);
    else defs.push({ era: e.era, topic: e.topic, year: e.year, ids: [e] });
  }
  const cent = c => Math.floor(c / 100) + 1;
  let list = '', cur = null;
  for (const d of defs) {
    const c = cent(d.year);
    if (c !== cur) { list += `<div class="tl-cent">${ordinal(c)} century</div>`; cur = c; }
    const a = d.ids[0], b = d.ids[d.ids.length - 1];
    list += `<a class="tl-def" href="#n${esc(a.id)}"><span class="y">${d.year}</span><span class="n">${esc(dispId(a.id))}${a !== b ? '–' + esc(dispId(b.id)) : ''}</span><span class="t">${esc(d.topic || d.era.name)}<small>${esc(d.era.name)}</small></span></a>`;
  }
  // table view: counts by century
  const cents = [];
  for (let c = 1; c <= 20; c++) cents.push(c);
  const byC = rows.map(r => cents.map(c => r.bins.reduce((s, n, i) => { const y = TL_FROM + i * TL_BIN; return s + (cent(y) === c ? n : 0); }, 0)));
  const table = `<div class="tablewrap"><table class="wtable tl-table"><thead><tr><th>Century</th>${rows.map(r => `<th>${esc(r.label)}</th>`).join('')}</tr></thead><tbody>${cents.map((c, ci) => rows.some((_, ri) => byC[ri][ci]) ? `<tr><td>${ordinal(c)}</td>${rows.map((_, ri) => `<td>${byC[ri][ci] || ''}</td>`).join('')}</tr>` : '').join('')}</tbody></table></div>`;
  view.innerHTML = `<div class="eyebrow">Guide</div><h1 class="page-h">Timeline</h1>
    <p class="lede">Every entry placed by date and grouped by weight, in quarter centuries. Dates come from the heading of each text where it gives one, and otherwise from the start of the pontificate or council. Select a column to list its entries.</p>
    <div class="tl-wrap"><div class="tl-labs">${labels}</div>${svg}<div class="tl-tip" id="tlTip" hidden></div></div>
    <details class="tl-more"><summary>Show the counts as a table</summary>${table}</details>
    <h2 class="sect-h">Definitions and creeds, in order</h2>
    <p class="lede" style="font-size:.95rem">Texts graded as defined dogma or a creed, joined where several entries carry one text.</p>
    <div class="tl-defs">${list}</div>`;
  const tip = $('tlTip'), wrap = view.querySelector('.tl-wrap');
  const show = el => {
    const [k, y0, y1, c] = el.dataset.tl.split('|');
    const row = rows.find(r => r.k === k);
    tip.innerHTML = ''; const b = document.createElement('b'); b.textContent = `${c} ${+c === 1 ? 'entry' : 'entries'}`;
    const s = document.createElement('span'); s.textContent = `${row.label} · ${y0}–${y1}`;
    tip.append(b, s); tip.hidden = false;
    const r = el.getBoundingClientRect(), w = wrap.getBoundingClientRect();
    tip.style.left = Math.min(w.width - 200, Math.max(0, r.left - w.left + r.width / 2 - 100)) + 'px';
    tip.style.top = (r.top - w.top - 52) + 'px';
  };
  view.querySelectorAll('.tl-hit').forEach(el => {
    el.addEventListener('pointerenter', () => show(el)); el.addEventListener('focus', () => show(el));
    el.addEventListener('pointerleave', () => { tip.hidden = true; }); el.addEventListener('blur', () => { tip.hidden = true; });
    const open = () => { const [k, y0, y1] = el.dataset.tl.split('|'); const q = k === 'sup' ? `year:${y0}-${y1} era:supplement` : `year:${y0}-${y1} weight:${k}`; qInput.value = q; state.query = q; state.topic = null; state.kind = ''; state.weight = ''; state.period = 0; state.limit = 60; go('#results'); };
    el.addEventListener('click', open);
    el.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(); } });
  });
  window.scrollTo(0, 0);
}

/* ---------- Scripture index ---------- */
function renderScripture() {
  view.className = 'col wide';
  const total = BOOKS.reduce((a, b) => a + b.count, 0);
  const part = t => BOOKS.filter(b => b.test === t).map(b => b.count
    ? `<a href="#book-${b.i}"><b>${esc(b.name)}</b><span>${b.count}</span></a>`
    : `<a class="none"><b>${esc(b.name)}</b><span>–</span></a>`).join('');
  view.innerHTML = `<div class="eyebrow">Index</div><h1 class="page-h">Scripture index</h1>
    <p class="lede">${fmt(total)} references to Scripture in square brackets, by book. The translation follows the Vulgate, so most Psalms are numbered one lower than in modern Bibles (Psalm 32 here is Psalm 33).</p>
    <h2 class="sect-h">Old Testament</h2><div class="books">${part('OT')}</div>
    <h2 class="sect-h">New Testament</h2><div class="books">${part('NT')}</div>`;
  window.scrollTo(0, 0);
}
function renderBook(b) {
  view.className = 'col';
  const chs = [...b.refs.keys()].sort((x, y) => x - y);
  let html = `<div class="eyebrow"><a href="#scripture" style="text-decoration:none">Scripture index</a></div><h1 class="page-h">${esc(b.name)}</h1>
    <p class="lede">${b.count} ${b.count === 1 ? 'citation' : 'citations'} across ${chs.length} ${chs.length === 1 ? 'chapter' : 'chapters'}.</p><div class="vlist">`;
  for (const c of chs) {
    html += `<div class="ch">Chapter ${c}</div>`;
    const vs = [...b.refs.get(c).entries()].sort((x, y) => x[0] - y[0]);
    for (const [v, es] of vs) html += `<div class="v"><b>${c}:${v}</b><span>${es.map(e => `<a href="#n${esc(e.id)}">${esc(nlab(e.id))}</a>`).join('')}</span></div>`;
  }
  view.innerHTML = html + '</div>';
  window.scrollTo(0, 0);
}

/* ---------- topics ---------- */
let TOPICS = null;
function topicIndex() {
  if (TOPICS) return TOPICS;
  const m = new Map();
  for (const e of ENTRIES) {
    if (!e.topic || (e.topic.match(/[A-Za-z]/g) || []).length < 3) continue;
    const key = e.topic.toLowerCase();
    if (!m.has(key)) m.set(key, { name: e.topic, count: 0, first: e });
    m.get(key).count++;
  }
  const sortKey = t => {
    let k = t.name, prev;
    do { prev = k; k = k.replace(/^(?:(?:The|An?)\s+|(?:Chap|Can|Sec|Art|Ch)\.?\s*[\dIVXL]+\s*\.?\s*|[A-Z]\.\s+|\d+\s*\.\s*|["'(\[\s]+)/i, ''); } while (k !== prev);
    return k;
  };
  TOPICS = [...m.values()].map(t => ({ ...t, sort: sortKey(t) })).sort((a, b) => a.sort.localeCompare(b.sort));
  return TOPICS;
}
function renderTopics(filter = '') {
  view.className = 'col';
  const list = topicIndex();
  const f = norm(filter).trim();
  const shown = f ? list.filter(t => (' ' + norm(t.name)).includes(' ' + f)) : list;
  let html = `<div class="res-head"><h1>Topics</h1><span class="count">${fmt(shown.length)} of ${fmt(list.length)} headings</span></div>
    <input class="tfilter" id="tfilter" type="search" placeholder="Filter headings, e.g. primacy, baptism, errors" value="${esc(filter)}" aria-label="Filter topics">
    <div class="tlist">`;
  let letter = null;
  for (const t of shown) {
    const L = (t.sort[0] || '#').toUpperCase();
    if (L !== letter && !f) { html += `<div class="tletter">${esc(L)}</div>`; letter = L; }
    html += `<button data-topic="${esc(t.name)}"><span class="tn">${esc(t.name)}</span><span class="tc">${t.count > 1 ? t.count + ' entries' : esc(nlab(t.first.id))}</span></button>`;
  }
  view.innerHTML = html + '</div>';
  const inp = $('tfilter');
  inp.oninput = () => { const pos = inp.selectionStart; renderTopics(inp.value); const n = $('tfilter'); n.focus(); n.setSelectionRange(pos, pos); };
}

/* ---------- saved ---------- */
function renderSaved() {
  view.className = 'col';
  const list = Marks.list();
  const where = Marks.mode === 'cloud' ? 'Kept with your account, visible only to you, on any device where you open this page.' : 'Kept in this browser only.';
  let html = `<div class="res-head"><h1>Saved and notes</h1><span class="count">${fmt(list.length)} ${list.length === 1 ? 'entry' : 'entries'}</span></div><p class="lede">${where}</p>`;
  if (list.length) html += `<div class="actions" style="margin-bottom:1rem"><button class="btn small primary" data-dl-saved="1">Download study packet</button><span class="count" style="align-self:center">Full texts, your notes and citations, in the order of the collection.</span></div>`;
  if (!list.length) html += `<div class="empty">Nothing saved yet. Open any entry and use <b>Save</b> or <b>Add note</b> under its text.</div>`;
  else html += list.map(x => hitHtml(x.e, null)).join('');
  view.innerHTML = html;
}


/* ---------- weight and censures ---------- */
const NOTES = [
  ['De fide divina et catholica', 'Revealed and proposed as such by a solemn definition or by the ordinary universal magisterium. Denial is heresy.'],
  ['De fide ecclesiastica / definitive', 'Not formally revealed but proposed definitively, such as dogmatic facts or truths closely connected with revelation. To be held firmly.'],
  ['Sententia fidei proxima', 'Generally held to be revealed but not yet finally proposed as such.'],
  ['Theologice certa', 'A conclusion that follows certainly from revealed truth. Denial is called erroneous.'],
  ['Sententia communis', 'The common teaching of theologians in a field left open by the Church.'],
  ['Sententia probabilis', 'A well-founded opinion that can be held, among others.'],
];
const CENSURE_GRADES = [
  ['Heretical', 'Contradicts a truth of divine and Catholic faith.'],
  ['Proximate to heresy', 'Contradicts a truth close to faith (sententia fidei proxima).'],
  ['Erroneous', 'Contradicts a theologically certain conclusion.'],
  ['Suspect of heresy', 'Gives good reason to think heresy lies behind it.'],
  ['False', 'Contrary to fact or to sound teaching, without a stronger note specified.'],
  ['Rash', 'Departs from the common teaching without sufficient grounds.'],
  ['Evil-sounding / ill-sounding', 'Expressed in a way that suggests a wrong sense, though it may be explained correctly.'],
  ['Offensive to pious ears', 'Wounds the sense of the faithful in how it is put.'],
  ['Scandalous', 'Likely to lead others into sin or error.'],
  ['Captious', 'Ambiguous in a way that ensnares.'],
  ['Schismatic, seditious', 'Undermines the unity or order of the Church.'],
];
function renderWeights() {
  view.className = 'col wide';
  const counts = {}; for (const e of ENTRIES) { const k = wKey(e.weight); counts[k] = (counts[k] || 0) + 1; }
  counts['papal-def'] = ENTRIES.filter(e => hasWeight(e, 'papal-def')).length;
  view.innerHTML = `<div class="eyebrow">Guide</div><h1 class="page-h">Weight and censures</h1>
    <p class="lede">Not every text in Denzinger binds in the same way. Document genre, issuing authority and the doctrinal status of a particular passage are separate questions. Genre labels do not settle the authority of every sentence. These editorial reading aids are assigned by rules (the kind of council, the presence of a defining formula, an anathema or a censure) and a short list of papal definitions chosen by hand; treat them as a guide, and weigh each text by what it actually proposes.</p>
    <h2 class="sect-h">How to assess authority</h2>
    <p>Read the issuing body, the audience, the content proposed, the intention to teach, and any approval or subsequent clarification. An encyclical or a dogmatic constitution can contain passages of different kinds. The colour of a genre label is a navigation aid, not a separate doctrinal judgment.</p>
    <p>For the Church’s criteria, read <a href="#nLG25">Lumen Gentium 25</a>, <a href="#nDVER17">Donum Veritatis 17</a> and the <a href="#nDCPF11">Doctrinal Commentary on the Professio fidei</a>. The commentary passage here is an excerpt, not the complete explanation. A pope’s official teaching and his private writings must be distinguished; an address is not automatically nonbinding or necessarily of lower authority than every encyclical.</p>
    <h2 class="sect-h">Labels used on each entry</h2>
    <div class="tablewrap"><table class="wtable"><thead><tr><th>Label</th><th>What it means</th><th>Entries</th></tr></thead><tbody>
    ${Object.entries(WEIGHTS).map(([k, x]) => `<tr><td><span class="pill lv-${x[1]}">${x[0]}</span></td><td>${esc(x[2])}</td><td><a class="xref" href="#weight-${k}">${fmt(counts[k] || 0)}</a></td></tr>`).join('')}
    </tbody></table></div>
    <p>The <a href="#weight-papal-def">Papal definition collection</a> also indexes received papal letters, papal synodal acts and texts promulgated with a council. Their entry counts overlap with their original categories.</p>
    <p>Many entries also carry a grade checked by hand, with the reason for it. <a href="#checked">See every hand-checked range</a>.</p>
    <h2 class="sect-h">Four cautions</h2>
    <div class="tips" style="font-size:.95rem">
      <div>In a definition, only what is proposed to be held is defined; arguments, historical remarks and reasons are not.</div>
      <div>A canon with an anathema usually concerns faith, but Trent also attached anathemas to disciplinary matters, so each canon is weighed by its content.</div>
      <div>Condemning a proposition does not define its contradictory. When propositions are condemned "respectively," each carries at least one of the listed censures, not all of them.</div>
      <div>Ordinary papal and curial teaching is authoritative and owed assent, but can be refined; Donum Veritatis §24 says some prudential interventions may have deficiencies.</div>
    </div>
    <h2 class="sect-h">Theological notes</h2>
    <p class="lede" style="font-size:.95rem">The classical grades by which theologians rate a proposition's certainty, highest first.</p>
    <div class="tablewrap"><table class="wtable"><tbody>${NOTES.map(([a, b]) => `<tr><td><b>${a}</b></td><td>${b}</td></tr>`).join('')}</tbody></table></div>
    <h2 class="sect-h">Censures</h2>
    <p class="lede" style="font-size:.95rem">The grades the Church used when condemning propositions, roughly from gravest to lightest.</p>
    <div class="tablewrap"><table class="wtable"><tbody>${CENSURE_GRADES.map(([a, b]) => `<tr><td><b>${a}</b></td><td>${b}</td></tr>`).join('')}</tbody></table></div>`;
  window.scrollTo(0, 0);
}

/* ---------- every hand-checked range, for audit ---------- */
const CHK = { g: '', q: '' };
const CUR_COUNT = (() => { const c = new Array(CURATED.length).fill(0); for (const e of ENTRIES) if (e.cur !== null) c[e.cur]++; return c; })();
function checkedRows() {
  const nq = norm(CHK.q).trim();
  return CURATED.map((c, i) => ({ c, i, e: byId.get(c.from) })).filter(x => x.e && (!CHK.g || x.c.g === CHK.g) &&
    (!nq || (' ' + norm(x.c.n + ' ' + x.e.era.name + ' ' + nlab(x.c.from) + ' ' + (x.e.topic || '')) + ' ').includes(' ' + nq)));
}
function checkedList() {
  const rows = checkedRows();
  let html = `<p class="count" aria-live="polite">${fmt(rows.length)} of ${fmt(CURATED.length)} ranges</p>`, er = null;
  for (const { c, i, e } of rows) {
    if (e.era !== er) { er = e.era; html += `<h2 class="topic">${esc(er.name)}${er.dates ? ` <span style="color:var(--faint);font-weight:400">· ${esc(er.dates)}</span>` : ''}</h2>`; }
    const g = GRADES[c.g];
    html += `<div class="chk" id="chk-${i}"><div class="chk-h"><a class="xref" href="#n${esc(c.from)}">${esc(nlab(c.from))}${c.to !== c.from ? '–' + esc(dispId(c.to)) : ''}</a>
      <span class="pill lv-${g[1]}">${g[0]}</span><span class="count">${CUR_COUNT[i]} ${CUR_COUNT[i] === 1 ? 'entry' : 'entries'}${CUR_COUNT[i] === 0 ? ' (covered by an earlier range)' : ''}</span></div>
      <div class="chk-n">${renderText(c.n, null)}</div>${reviewRow('w:' + c.from)}</div>`;
  }
  return html || '<div class="empty">No range matches.</div>';
}
function renderChecked() {
  view.className = 'col';
  const counts = {}; for (const c of CURATED) counts[c.g] = (counts[c.g] || 0) + 1;
  const covered = CUR_COUNT.reduce((a, b) => a + b, 0);
  view.innerHTML = `<div class="eyebrow">Guide</div><h1 class="page-h">Hand-checked weights</h1>
    <p class="lede">Every grade checked by hand on this site, with the reason given for it, so that each judgment can be examined and corrected. ${fmt(CURATED.length)} ranges cover ${fmt(covered)} of ${fmt(ENTRIES.length)} entries; where two ranges overlap, the first one listed applies. The other entries carry only the label that follows from the kind of document (<a href="#weights">how labels work</a>).</p>
    <div class="chips" role="group" aria-label="Filter by grade"><button class="chip" data-chk="" aria-pressed="${!CHK.g}">All<span>${CURATED.length}</span></button>${Object.keys(GRADES).filter(k => counts[k]).map(k => `<button class="chip" data-chk="${k}" aria-pressed="${CHK.g === k}">${GRADES[k][0]}<span>${counts[k]}</span></button>`).join('')}</div>
    <div class="cmpbar"><input id="chkQ" type="search" placeholder="Filter by words in the reason, a pope or a number" aria-label="Filter the ranges" value="${esc(CHK.q)}"></div>
    ${PAGES && SITE.url ? `<p style="font-size:.9rem;color:var(--muted)">Also as a spreadsheet: <a href="${esc(SITE.url)}data/weights.csv">weights.csv</a>. To dispute a grade, use <b>Review</b> or open an issue from the entry.</p>` : ''}
    <div id="chkList">${checkedList()}</div>`;
  let t = null;
  $('chkQ').oninput = ev => { clearTimeout(t); t = setTimeout(() => { CHK.q = ev.target.value; $('chkList').innerHTML = checkedList(); }, 150); };
  window.scrollTo(0, 0);
}

/* ---------- reading a condemnation ---------- */
const refl = ids => refLinks(ids.map(String));
// [case, the principle it shows, the reading, entries, disputed question]
const READING_CASES = [
  ['Baius (1567)', 'punctuation affects the scope of a clause', 'Pius V condemns the propositions with censures applied respectively. The disputed punctuation called the Comma Pianum affects whether the strict and proper sense qualifies the condemnation or the concession that some propositions could be maintained. See <a href="#case-A5">the comparison with Trent</a>.', [792, 1074, 1075, 1080], 'baius'],
  ['Jansen\'s five propositions (1653–1705)', 'the sense can itself be judged', 'Innocent X condemned the propositions; Alexander VII declared them taken from the Augustinus and "condemned in the sense understood by" Jansen; Clement XI ruled that respectful silence about that fact does not satisfy obedience. Here the Church judged which sense the author held, rather than leaving it open.', [1092, 1098, 1350], 'jansen-fact'],
  ['Eckhart (1329)', 'graded censures', 'John XXII condemned seventeen articles as "heretical" and eleven others only as "evil-sounding, rash, and suspected of heresy". To quote one of the eleven as a condemned heresy is to misread the bull.', [529], 'eckhart'],
  ['Fénelon (1699)', 'the obvious sense, or the sense of the connected opinions', 'Innocent XII condemned the twenty-three propositions "in the obvious sense of these words, or in the extended meaning of the thoughts": what is condemned is giving up the hope of salvation as a motive in the "pure love" of the perfect, not the primacy of charity.', [1349], 'fenelon'],
  ['Rosmini (1887)', 'the condemned sense may not be the author\'s', 'The Holy Office condemned forty propositions drawn from his works. In 2001 the Congregation for the Doctrine of the Faith declared that the sense in which they were condemned does not belong to Rosmini\'s own position, though the decree keeps its force against that sense; he was beatified in 2007.', [1891, 1930], 'rosmini'],
  ['Honorius (634; 681)', 'wording, judgment and authority', 'Honorius confessed "one will" in Christ. John IV explained this as the absence of a contrary will of sinful flesh. Constantinople III said Honorius confirmed Sergius’s impious doctrines. Leo II confirmed the anathema and described negligence in his letter to Spain. The official replies give no evidence of a definition for the whole Church. <a href="#case-D2">Read the acts and their comparison</a>.', [251, 252, 253, 291, 1839], 'honorius'],
  ['Luther, proposition 33 (1520)', 'rejecting a sense does not affirm its opposite', '"That heretics be burned is against the will of the Spirit" was condemned among forty-one propositions with censures given respectively, none assigned to it. Rejecting Luther\'s denial of the Church\'s right to punish does not define that burning is God\'s will.', [773, 781], 'luther-33'],
  ['Unam Sanctam (1302)', 'a definition is not its reasoning', 'Only the closing declaration, that subjection to the Roman Pontiff is necessary for salvation, is defined. The argument about the two swords and the subjection of temporal power is the reasoning of the bull.', [468, 469], 'unam-sanctam'],
  ['The Syllabus, proposition 80 (1864)', 'read each proposition in its source', 'Every proposition of the Syllabus refers to the act it was drawn from. "The Roman Pontiff can and should reconcile himself with progress, liberalism and modern civilization" comes from the allocution Iamdudum cernimus (1861), where these words name the anticlerical programme of the time.', [1700, 1780], 'syllabus-80'],
  ['Mirari Vos and Quanta Cura beside Dignitatis Humanae', 'the reason given names the sense, and tension can remain', 'Gregory XVI condemned the "liberty of conscience" that flows from indifferentism, the view that any profession of faith can save; Pius IX the claim that it is every man\'s right without restraint. Dignitatis Humanae teaches civil immunity from coercion and says it leaves the moral duty toward the true religion untouched. Whether that fully reconciles them is still argued, and the site lists it as disputed.', [1613, 1690, 'DH1', 'DH2'], 'religious-liberty'],
];
function renderReading() {
  view.className = 'col';
  const qs = DISPUTED.filter(d => d.cat === 'censure');
  view.innerHTML = `<div class="eyebrow">Guide</div><h1 class="page-h">Reading a condemnation</h1>
    <p class="lede">Condemned propositions and controversial bulls are the texts most easily misread. A common shortcut runs: read the bare words of a condemned proposition; notice that, taken as written, they seem to clash with Scripture, a Father or earlier teaching; conclude that Catholic teaching contradicts itself. Each step skips the question the condemnation itself raises: in what sense was this proposition condemned?</p>
    <p>Magisterial texts are written against something: an error in view, an adversary's terms, the argument they answer. Reading them without that setting is reading them wrongly. But the setting has to be shown from evidence, not supplied by assumption.</p>
    <h2 class="sect-h">What a condemnation targets</h2>
    <div class="tips" style="font-size:.95rem">
      <div><b>Scope and wording matter.</b> The closing clause on Baius shows how punctuation can affect an interpretation (${refl([1080])}). Pius VI uses explicit qualifications. He censures a proposition on the power given to the Church as heretical "if thus understood" that the power comes from the community (${refl([1502])}). He specifies a sense of "one mystical body" in which only the perfect belong to the Church (${refl([1515])}).</div>
      <div><b>The condemned sense is established, not assumed.</b> The evidence is the source the proposition was taken from and the argument it served there; the wording of the condemnation, with its clauses, conditions and censures; and authoritative explanations or later acts. An intention that none of these shows is not evidence, whether it is used to accuse or to excuse.</div>
      <div><b>Condemned is not the same as declared heretical.</b> When propositions are condemned "respectively" or in globo, a list of censures covers the whole set, and each proposition deserves at least one of them, not necessarily the gravest. Exsurge Domine (${refl([781])}) and Unigenitus (${refl([1451])}) assign none individually.</div>
      <div><b>Rejecting a sense does not affirm its unrestricted opposite.</b> The contradictory of a condemned proposition is not thereby defined.</div>
      <div><b>The same words can carry different doctrines.</b> Agreement in vocabulary, above all Augustinian vocabulary on grace, freedom and necessity, can hide real disagreement. A sentence that repeats a Father almost word for word can be condemned for the sense it has in its new setting, and that sense has to be found in the argument around it.</div>
      <div><b>A definition is not its reasoning.</b> What is defined is what is proposed to be held; the arguments, illustrations and history around it are not (see the disputed question on Unam Sanctam).</div>
    </div>
    <h2 class="sect-h">A hard case: Unigenitus</h2>
    <p>Clement XI's bull Unigenitus (1713) condemned 101 propositions taken from Quesnel's Réflexions morales (${refl([1351, 1451])}). Jacques M. Gres-Gayer's study of its Roman preparation, drawing on Lucien Ceyssens's edition of the documents, shows why reading it well takes work:</p>
    <div class="tips" style="font-size:.95rem">
      <div>The examiners judged the 155 propositions first submitted as excerpts from a book presumed suspect, "in the sense of Jansenius", and at times reasoned: "Even though he did not say it, I understood what he meant" (p. 267).</div>
      <div>Some propositions are near-quotations of the Fathers. Proposition 13 (${refl([1363])}) is almost Augustine's De correptione et gratia: Clement suspended judgment because "it could be interpreted in a Catholic sense," yet it remained in the bull. He hesitated over proposition 23 (${refl([1373])}), a patristic reference, and noted "posse omitti" on proposition 33 (${refl([1383])}) before it was kept. On proposition 12 (${refl([1362])}) he qualified his own verdict: "unless these are the very words of St. Prosper, which remains to be seen" (pp. 268–69).</div>
      <div>Proposition 90 (${refl([1440])}), on excommunication with the consent of the whole body, was kept despite the Pope's fear that it would provoke a Gallican rejection (p. 269).</div>
      <div>Against Fénelon's advice, the censures were given in globo, so the bull never says which note fits which proposition; the book as a whole was condemned (pp. 269–70).</div>
    </div>
    <p>The Latin names every proposition and applies the censures respectively. Its express sense clause concerns the renewals of Jansenius’s propositions in the sense already condemned. Quesnel’s later defense of the language in proposition 13 distinguishes the immediate effect God absolutely wills from a further effect that may be resisted. The particular censure and its rationale remain unstated in the promulgated bull. For proposition 80 (${refl([1430])}), both Quesnel’s gloss on Acts and Vatican II pair wide access to Scripture with help from the Church’s teachers. <a href="#case-A3">Read the comparisons and sources</a>.</p>
    <p style="font-size:.9rem;color:var(--muted)">Jacques M. Gres-Gayer, “The Unigenitus of Clement XI: A Fresh Look at the Issues,” Theological Studies 49 (1988), pp. 267–270. <a href="https://theologicalstudies.net/wp-content/uploads/2022/08/49.2.2.pdf">Read the study</a>.</p>
    <h2 class="sect-h">More cases</h2>
    <div class="tips" style="font-size:.95rem">
      ${READING_CASES.map(c => `<div><b>${c[0]}</b> <span style="color:var(--muted)">· ${c[1]}</span><br>${c[2]} ${refl(c[3])}${c[4] ? ` · <a class="xref" href="#q-${c[4]}">disputed question</a>` : ''}</div>`).join('')}
    </div>
    <h2 class="sect-h">Before concluding that a text contradicts earlier teaching</h2>
    <ol style="font-size:.95rem">
      <li>Read the condemnation's own wording. Is a sense named ("if thus understood", "in the sense of", "as they lie")? Are the censures one per proposition, respective, or in globo?</li>
      <li>Find the source: the book, sermon, synod or system the proposition came from, and the argument it served there.</li>
      <li>Establish what the words meant in that argument, from the source, not by guessing at hidden intentions.</li>
      <li>Look for authoritative explanations: the bull's preamble, its documents of preparation, later papal acts.</li>
      <li>Ask what is actually affirmed by rejecting the proposition, and what is not.</li>
      <li>Weigh it: a definition, a censure of heresy, a lighter note, or a disciplinary measure.</li>
      <li>If a tension remains after all this, name it as an open question rather than a conclusion.</li>
    </ol>
    <h2 class="sect-h">Condemned propositions discussed on this site</h2>
    <div class="tips" style="font-size:.95rem">${qs.map(d => `<div><a class="xref" href="#q-${esc(d.id)}">${esc(d.title)}</a> · ${esc(d.status)}</div>`).join('')}</div>`;
  window.scrollTo(0, 0);
}

/* ---------- hermeneutics ---------- */
function renderHermeneutics(focus) {
  view.className = 'col';
  const sinceL = ids => (ids || []).map(id => SINCE_BY_ID.get(id)).filter(Boolean).map(s => `<a href="#since-${esc(s.id)}">${esc(s.title)}</a>`).join(' · ');
  const dispL = ids => (ids || []).map(id => DISP_BY_ID.get(id)).filter(Boolean).map(d => `<a href="#q-${esc(d.id)}">${esc(d.title)}</a>`).join(' · ');
  const tests = DISPUTED.filter(d => d.cat === 'continuity');
  view.innerHTML = `<div class="eyebrow">Guide</div><h1 class="page-h">Hermeneutics</h1>
    <p class="lede">${esc(HERM.intro)}</p>
    <nav class="toc" aria-label="Principles"><ol>${HERM.principles.map(p => `<li><a href="#herm-${p.id}">${esc(p.title)}</a></li>`).join('')}<li><a href="#herm-two">${esc(HERM.two.title)}</a></li><li><a href="#herm-method">A method</a></li></ol></nav>
    ${HERM.principles.map((p, i) => `<article class="doc herm" id="herm-${p.id}">
      <div class="meta"><span>Principle ${i + 1}</span></div>
      <h2>${esc(p.title)}</h2>
      <p class="rule">${esc(p.rule)}</p>
      <p>${esc(p.body)}</p>
      <div class="blk"><b>Guards against</b><div>${esc(p.misuse)}</div></div>
      <div class="links">
        <div>Texts: ${refLinks(p.refs)}</div>
        ${p.since && p.since.length ? `<div>Since 1950: ${sinceL(p.since)}</div>` : ''}
        ${p.disputed && p.disputed.length ? `<div>Test cases: ${dispL(p.disputed)}</div>` : ''}
        ${p.see ? `<div>See also: <a href="${esc(p.see)}">${esc((GUIDES.find(g => g[0] === p.see) || [, 'guide'])[1])}</a></div>` : ''}
      </div>
      ${reviewRow('herm:' + p.id)}
    </article>`).join('')}
    <h2 class="sect-h" id="herm-two">${esc(HERM.two.title)}</h2>
    <p>${esc(HERM.two.body)}</p>
    <p style="font-size:.95rem">Questions where the two readings meet: ${tests.map(d => `<a class="xref" href="#q-${esc(d.id)}">${esc(d.title)}</a> <span style="color:var(--muted)">(${esc(d.status)})</span>`).join(' · ')}</p>
    <h2 class="sect-h" id="herm-method">A method</h2>
    <ol style="font-size:.95rem">${HERM.method.map(m => `<li>${esc(m)}</li>`).join('')}</ol>
    <h2 class="sect-h" id="herm-research">Testing hard cases</h2>
    <p style="font-size:.95rem">The <a href="#continuity">continuity research</a> layer applies these principles to twenty-four cases where texts seem to conflict, with eight further principles for testing a conflict (P1–P8) and four levels at which continuity can hold or fail. Where each principle above is used: ${CONT ? HERM.principles.map(p => { const ps = CONT.principles.filter(x => x.old.includes(p.id)); return ps.length ? `<a href="#herm-${esc(p.id)}">${esc(p.title)}</a> → ${ps.map(x => `<a href="#cont-${x.id}">${x.id}</a>`).join(', ')}` : ''; }).filter(Boolean).join(' · ') : ''}</p>
    <p style="font-size:.9rem;color:var(--muted)">These principles were drawn together for this site from the texts they cite. They are a reading aid, not an official statement; read the texts themselves.</p>`;
  scrollToTarget(focus ? 'herm-' + focus : null);
}

/* ---------- hermeneutic of ecclesial continuity (a research layer, kept apart from the texts) ---------- */
const CV = CONT ? CONT.vocab : {};
const VERDICT_LV = { demonstrated_concord: 'discipline', plausible_concord: 'authentic', unresolved_tension: 'prudential', textual_conflict_requires_revision: 'definitive', not_comparable: 'study' };
const vLabel = v => ((CV.verdict || {})[v] || v).split(':')[0];
const verdictPill = v => `<span class="pill lv-${VERDICT_LV[v] || 'study'}" title="${esc((CV.verdict || {})[v] || '')}">${esc(vLabel(v))}</span>`;
const evTag = l => `<span class="ev ev-${esc(l)}" title="${esc((CV.evidence || {})[l] || '')}">${esc(l)}</span>`;
const vocabLabel = (kind, k) => k === 'disputed' && !(CV[kind] || {})[k] ? 'Disputed' : ((CV[kind] || {})[k] || k).split(':')[0].replace(/\.$/, '');
const CF = { g: '', v: '', c: '', src: '', st: '', theme: '', per: '', q: '' };
const CASE_PERIODS = [['', 'All periods'], ['m', 'Begins before 1500'], ['e', '1500–1799'], ['l', '1800 and after']];
function caseRefLink(id) {
  const e = byId.get(id);
  if (!e) return '';
  return `<a class="xref" href="#n${esc(id)}">${esc(nlab(id))}</a>${e.ds.length ? ` <span class="cite">DS ${esc(dsRange(e.ds))}</span>` : ''}`;
}
function caseFiltered() {
  const q = norm(CF.q).trim();
  return CASES.filter(c => (!CF.g || c.group === CF.g) && (!CF.v || c.verdict === CF.v) && (!CF.c || c.confidence === CF.c)
    && (!CF.src || (CF.src === 'yes') === !!c.source_verified)
    && (!CF.st || (CF.st === 'early' ? c.stage <= 4 : CF.st === 'mid' ? c.stage > 4 && c.stage < 9 : c.stage >= 9))
    && (!CF.theme || c.themes.includes(CF.theme))
    && (!CF.per || (CF.per === 'm' ? c.period[0] < 1500 : CF.per === 'e' ? c.period[0] >= 1500 && c.period[0] < 1800 : c.period[0] >= 1800))
    && (!q || norm([c.id, c.title, c.question, (c.issuers || []).join(' '), c.themes.join(' ')].join(' ')).includes(q)));
}
function caseList() {
  const shown = caseFiltered();
  if (!shown.length) return '<p class="empty">No case matches these filters.</p>';
  return `<div class="tablewrap"><table class="wtable ctable"><thead><tr><th>Case</th><th>Question</th><th>Verdict</th><th>Research</th></tr></thead><tbody>${shown.map(c => `<tr>
    <td><a class="xref" href="#case-${c.id}"><b>${c.id}</b></a></td>
    <td><a href="#case-${c.id}">${esc(c.title)}</a><div class="cite">${c.period[0]}–${c.period[1]} · ${esc((c.issuers || []).slice(0, 4).join(', '))}</div></td>
    <td>${verdictPill(c.verdict)}<div class="cite">confidence ${esc(c.confidence)}</div></td>
    <td><span class="cite">stage ${c.stage} of 11</span>${stageBar(c.stage)}<div class="cite">${c.source_verified ? 'sources verified' : 'source review incomplete'}</div></td></tr>`).join('')}</tbody></table></div>`;
}
function stageBar(n) { return `<span class="sbar" role="img" aria-label="Stage ${n} of 11"><span style="width:${Math.round(n / 11 * 100)}%"></span></span>`; }
function cfChips(key, opts, label) {
  return `<div class="chips" role="group" aria-label="${esc(label)}"><span class="lbl">${esc(label)}</span>${opts.map(([k, name]) => `<button class="chip" data-cf="${key}" data-cfv="${esc(k)}" aria-pressed="${CF[key] === k}">${esc(name)}${k ? `<span>${CASES.filter(c => cfMatch(key, k, c)).length}</span>` : ''}</button>`).join('')}</div>`;
}
function cfMatch(key, k, c) {
  return key === 'g' ? c.group === k : key === 'v' ? c.verdict === k : key === 'c' ? c.confidence === k : key === 'src' ? (k === 'yes') === !!c.source_verified
    : key === 'st' ? (k === 'early' ? c.stage <= 4 : k === 'mid' ? c.stage > 4 && c.stage < 9 : c.stage >= 9) : true;
}
function renderContinuity(focus) {
  view.className = 'col wide';
  if (!CONT) { view.innerHTML = '<p class="empty">The research layer is not in this build.</p>'; return; }
  const M = CONT.meta, B = CONT.benedict;
  const themes = [...new Set(CASES.flatMap(c => c.themes))].sort();
  const herm = id => { const p = HERM.principles.find(x => x.id === id); return p ? `<a href="#herm-${esc(id)}">${esc(p.title)}</a>` : esc(id); };
  const dataLinks = PAGES ? `<div class="links"><div>Open data: <a href="data/continuity.json">continuity.json</a> · <a href="data/continuity-audio.md">listening scripts</a> · <a href="llms.txt">llms.txt</a></div></div>` : '';
  view.innerHTML = `<div class="eyebrow">Research layer</div><h1 class="page-h">${esc(M.title)}</h1>
    <div class="cnotice" role="note"><b>Not Church teaching.</b> ${esc(M.notice)} <span class="cite">Protocol version ${esc(M.version)}, ${esc(M.protocol_date)}.</span></div>
    <nav class="toc" aria-label="On this page"><ol>
      <li><a href="#cont-plain">In plain words</a></li><li><a href="#cont-benedict">The guiding light: Benedict XVI, 2005</a></li>
      <li><a href="#cont-principles">Eight principles</a></li><li><a href="#cont-levels">Four levels of continuity</a></li>
      <li><a href="#cont-cases">The 24 cases</a></li>${CASE_BY_ID.has('D1') ? '<li><a href="#case-D1">The hard gate: Constance, Basel and Vatican I</a></li>' : ''}${SEALED ? '<li><a href="#sealed">Sealed research' + (UNSEALED ? ' (open in this tab)' : ' (password)') + '</a></li>' : ''}
      <li><a href="#cont-graph">Cross-reference graph</a></li><li><a href="#cont-backlog">Verification backlog</a></li>
      <li><a href="#cont-method">Method, labels and tests</a></li></ol></nav>
    <h2 class="sect-h" id="cont-plain">In plain words</h2>
    ${M.plain.map(p => `<p>${esc(p)}</p>`).join('')}
    <h2 class="sect-h" id="cont-benedict">The guiding light: Benedict XVI, 22 December 2005</h2>
    <p>${esc(B.summary)}</p>
    <p class="cite">${esc(B.status)} <a class="xref" href="${esc(B.url)}" target="_blank" rel="noopener">Read the address ↗</a> · <a class="xref" href="#since-${esc(B.since)}">in Since 1950</a></p>
    <h3 class="sub-h">Five operational rules drawn from the address</h3>
    <ol class="rules">${B.rules.map(r => `<li id="cont-rule-${esc(r.id)}"><b>${esc(r.title)}.</b> ${esc(r.text)}</li>`).join('')}</ol>
    <div class="blk-note"><b>${esc(B.inference_label)}.</b> ${esc(B.inference_note)}</div>
    <h2 class="sect-h" id="cont-principles">Eight principles</h2>
    <p class="lede" style="font-size:.95rem">These eight principles govern the research cases. They do not replace the site's <a href="#hermeneutics">ten principles of hermeneutics</a>, which say how to read a magisterial text; these say how to test whether two texts conflict. Each lists the earlier principles it draws on.</p>
    ${CONT.principles.map(p => `<article class="doc herm" id="cont-${esc(p.id)}">
      <div class="meta"><span>${esc(p.id)}</span></div><h2>${esc(p.title)}</h2>
      <p class="rule">${esc(p.rule)}</p>
      <div class="blk"><b>Guards against</b><div>${esc(p.guards)}</div></div>
      <div class="links"><div>Earlier principles: ${p.old.map(herm).join(' · ')}</div>${p.refs.length ? `<div>Texts: ${refLinks(p.refs)}</div>` : ''}</div>
    </article>`).join('')}
    <h2 class="sect-h" id="cont-levels">Four levels of continuity</h2>
    <p>A change can be real at one level and absent at another. Each comparison in a case is made at one of these levels.</p>
    <div class="tablewrap"><table class="wtable"><thead><tr><th>Level</th><th>Test</th><th>What may change</th></tr></thead><tbody>${CONT.levels.map(l => `<tr><td><b>${esc(l.title)}</b></td><td>${esc(l.test)}</td><td>${esc(l.change)}</td></tr>`).join('')}</tbody></table></div>
    <h2 class="sect-h" id="cont-cases">The 24 cases</h2>
    <p>Each case is a test, not a predetermined answer. Most are drafts: the primary texts have not yet been checked against critical editions, and the verdict is provisional. A case that fails or cannot yet be decided says so.</p>
    ${cfChips('g', [['', 'All'], ...Object.entries(CONT.groups).map(([k, v]) => [k, k + '. ' + v.split(',')[0]])], 'Group')}
    ${cfChips('v', [['', 'All'], ...Object.keys(CV.verdict).filter(v => CASES.some(c => c.verdict === v)).map(v => [v, vLabel(v)])], 'Verdict')}
    ${cfChips('c', [['', 'All'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']], 'Confidence')}
    ${cfChips('st', [['', 'All'], ['early', 'Stages 1–4'], ['mid', 'Stages 5–8'], ['late', 'Stages 9–11']], 'Research')}
    ${cfChips('src', [['', 'All'], ['yes', 'Sources verified'], ['no', 'Not yet verified']], 'Sources')}
    <div class="chips cfrow"><span class="lbl">Theme</span><select class="wsel" id="cfTheme" aria-label="Filter by theme"><option value="">All themes</option>${themes.map(t => `<option value="${esc(t)}" ${CF.theme === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
      <span class="lbl">Period</span><select class="wsel" id="cfPer" aria-label="Filter by period">${CASE_PERIODS.map(([k, n]) => `<option value="${k}" ${CF.per === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <input class="tfilter cfq" id="cfQ" type="search" placeholder="Pope, council, document or word" aria-label="Filter cases by words" value="${esc(CF.q)}"></div>
    <div id="cfList" aria-live="polite">${caseList()}</div>
    <h3 class="sub-h">The earlier test cases, kept as a regression subset</h3>
    <p class="cite">Cases from the guide appear here alongside further studies. <a href="#reading">Reading a condemnation</a></p>
    <div class="tablewrap"><table class="wtable"><tbody>${CONT.regression.map(r => `<tr><td>${esc(r.id)}</td><td><a href="#q-${esc(r.disputed)}">${esc(r.label)}</a></td><td>${r.cases.length ? r.cases.map(id => `<a class="xref" href="#case-${id}">${id}</a>`).join(' ') : '<span class="cite">no new case yet</span>'}</td></tr>`).join('')}</tbody></table></div>
    <h2 class="sect-h" id="cont-graph">Cross-reference graph</h2>
    ${contGraph()}
    <h2 class="sect-h" id="cont-backlog">Verification backlog</h2>
    ${contBacklog()}
    <h2 class="sect-h" id="cont-method">Method, labels and tests</h2>
    ${M.evidence_review?.length ? `<h3 class="sub-h">How new evidence changes the analysis</h3>
      <ol class="rules">${M.evidence_review.map(step => `<li>${esc(step)}</li>`).join('')}</ol>` : ''}

    <h3 class="sub-h">Eleven research stages</h3>
    <ol class="rules">${CV.stages.map(([, n, d]) => `<li><b>${esc(n)}.</b> ${esc(d)}</li>`).join('')}</ol>
    <h3 class="sub-h">Evidence labels</h3>
    <div class="legend">${Object.entries(CV.evidence).map(([k, d]) => `<div>${evTag(k)} <span>${esc(d)}</span></div>`).join('')}</div>
    <h3 class="sub-h">Doctrinal grade and legal force are kept apart</h3>
    <p class="cite">Each proposition carries a formal object and a grade of assent (its doctrinal weight), and separately a binding status (its force as law). A text can be binding law and not doctrine, or doctrine and not law.</p>
    <details class="cdetails"><summary>Formal objects</summary><div class="tips">${Object.values(CV.formal_object).map(d => `<div>${esc(d)}</div>`).join('')}</div></details>
    <details class="cdetails"><summary>Grades of assent</summary><div class="tips">${Object.values(CV.assent).map(d => `<div>${esc(d)}</div>`).join('')}</div></details>
    <details class="cdetails"><summary>Binding status</summary><div class="tips">${Object.values(CV.binding_status).map(d => `<div>${esc(d)}</div>`).join('')}</div></details>
    <details class="cdetails"><summary>Verdicts</summary><div class="tips">${Object.entries(CV.verdict).map(([k, d]) => `<div>${verdictPill(k)} ${esc(d.split(': ').slice(1).join(': '))}</div>`).join('')}</div></details>
    <h3 class="sub-h">Protocol versions</h3>
    <div class="tips">${(M.changes || []).map(ch => `<div><b>v${esc(ch.version)}</b> (${esc(ch.date)}). ${esc(ch.change)}</div>`).join('')}</div>
    <h3 class="sub-h">Adversarial tests applied to every case</h3>
    <ol class="rules">${CONT.adversarial.map(t => `<li>${esc(t)}</li>`).join('')}</ol>
    <h3 class="sub-h">For condemnations</h3>
    <p class="cite">Cases on Cum occasione, Ad sacram, Unigenitus, Auctorem fidei, Baius and Trent record: ${esc(CONT.condemnation_fields.join('; '))}. "Heretical", "erroneous", "rash" and "scandalous" are not flattened into one severity.</p>
    ${dataLinks}
    ${reviewRow('cont:guide')}`;
  bindCaseFilters();
  scrollToTarget(focus ? focus : null);
}
function bindCaseFilters() {
  const upd = () => { const el = $('cfList'); if (el) el.innerHTML = caseList(); };
  const t = $('cfTheme'), p = $('cfPer'), q = $('cfQ');
  if (t) t.onchange = () => { CF.theme = t.value; upd(); };
  if (p) p.onchange = () => { CF.per = p.value; upd(); };
  if (q) q.oninput = () => { CF.q = q.value; upd(); };
}
/* the proposition graph of one case, or the case graph of all */
const EDGE_COLOR = { reaffirms: 'var(--lv-disc)', specifies: 'var(--lv-auth)', qualifies: 'var(--lv-other)', supersedes_discipline: 'var(--lv-prud)', contrasts_prudentially: 'var(--lv-prud)', potential_contradiction: 'var(--rubric)', disputed_reception: 'var(--lv-dogma)' };
const EDGE_DASH = { supersedes_discipline: '5 3', contrasts_prudentially: '2 3', disputed_reception: '6 3 2 3' };
function edgeLegend(types) {
  return `<div class="glegend">${types.map(t => `<span><svg width="26" height="8" aria-hidden="true"><line x1="1" y1="4" x2="25" y2="4" stroke="${EDGE_COLOR[t]}" stroke-width="2" ${EDGE_DASH[t] ? `stroke-dasharray="${EDGE_DASH[t]}"` : ''}/></svg>${esc(CV.edge[t])}</span>`).join('')}</div>`;
}
function caseGraph(c) {
  const props = c.propositions;
  if (props.length < 2) return '';
  const local = new Set(props.map(p => p.id));
  const edges = c.edges.filter(e => local.has(e[0]) && local.has(e[1]));
  const W = 640, rowH = 24, top = 16, X = 250, sorted = [...props].sort((a, b) => a.year - b.year);
  const pos = new Map(sorted.map((p, i) => [p.id, { x: X, y: top + i * rowH }]));
  const H = top + sorted.length * rowH;
  const lines = edges.map(([a, b, t]) => { const A = pos.get(a), Bp = pos.get(b); const mx = X + 18 + Math.min(W - X - 30, Math.abs(A.y - Bp.y) * .55);
    return `<path d="M${X + 6},${A.y} C${mx},${A.y} ${mx},${Bp.y} ${X + 6},${Bp.y}" fill="none" stroke="${EDGE_COLOR[t]}" stroke-width="1.8" ${EDGE_DASH[t] ? `stroke-dasharray="${EDGE_DASH[t]}"` : ''} opacity=".9"><title>${esc(a)} ${esc(CV.edge[t])} ${esc(b)}</title></path>`; }).join('');
  const nodes = sorted.map(p => { const P = pos.get(p.id); const label = `${p.year} · ${p.ref ? nlab(p.ref) : (p.ext || '').split(',')[0]}`;
    return `<g><circle cx="${P.x}" cy="${P.y}" r="5" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.5"/><text x="${P.x - 12}" y="${P.y + 4}" text-anchor="end" font-size="13" fill="var(--muted)">${esc(label.length > 30 ? label.slice(0, 29) + '…' : label)}</text></g>`; }).join('');
  const types = [...new Set(edges.map(e => e[2]))];
  return `<figure class="cgraph"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Graph of how the propositions of case ${esc(c.id)} relate; the same relations are listed below">${lines}${nodes}</svg>${edgeLegend(types)}
    <figcaption class="cite">Propositions in date order, top to bottom; each arc joins two of them. ${edges.length} relations:</figcaption>
    <ul class="elist">${edges.map(([a, b, t]) => `<li><a href="#cp-${esc(a)}">${esc(a)}</a> ${esc(CV.edge[t])} <a href="#cp-${esc(b)}">${esc(b)}</a></li>`).join('')}</ul></figure>`;
}
function contGraph() {
  const types = Object.keys(CV.edge);
  const shared = [];
  for (let i = 0; i < CASES.length; i++) for (let j = i + 1; j < CASES.length; j++) {
    const a = new Set(CASES[i].refs), n = CASES[j].refs.filter(r => a.has(r));
    const rel = CASES[i].related_disputed.filter(x => CASES[j].related_disputed.includes(x));
    if (n.length || rel.length) shared.push([CASES[i], CASES[j], n, rel]);
  }
  const W = 760, H = 330, cx = W / 2, cy = H / 2, R = 135;
  const pos = new Map(CASES.map((c, i) => { const ang = -Math.PI / 2 + i / CASES.length * 2 * Math.PI; return [c.id, [cx + R * 1.75 * Math.cos(ang), cy + R * Math.sin(ang)]]; }));
  const lines = shared.map(([a, b, n, rel]) => { const [x1, y1] = pos.get(a.id), [x2, y2] = pos.get(b.id);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--rule)" stroke-width="${Math.min(4, 1 + n.length / 2)}"><title>${a.id}–${b.id}: ${n.length} shared texts${rel.length ? ', ' + rel.length + ' shared disputed questions' : ''}</title></line>`; }).join('');
  const nodes = CASES.map(c => { const [x, y] = pos.get(c.id);
    return `<a href="#case-${c.id}"><circle cx="${x}" cy="${y}" r="15" fill="var(--surface)" stroke="var(--lv-${VERDICT_LV[c.verdict] === 'authentic' ? 'auth' : VERDICT_LV[c.verdict] === 'prudential' ? 'prud' : VERDICT_LV[c.verdict] === 'definitive' ? 'def' : VERDICT_LV[c.verdict] === 'discipline' ? 'disc' : 'other'})" stroke-width="3"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">${c.id}</text><title>${esc(c.id + '. ' + c.title + ' — ' + vLabel(c.verdict))}</title></a>`; }).join('');
  const counts = {}; for (const c of CASES) for (const e of c.edges) counts[e[2]] = (counts[e[2]] || 0) + 1;
  return `<p>Each case links its propositions to one another by seven kinds of relation; each case page draws its own graph. Here the cases are joined where they rest on the same texts or the same disputed questions. A ring's colour gives the verdict: blue plausible concord, amber unresolved.</p>
    <figure class="cgraph"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Cases joined by shared texts; the pairs are listed below">${lines}${nodes}</svg></figure>
    <div class="tablewrap"><table class="wtable"><thead><tr><th>Relation</th><th>Count</th></tr></thead><tbody>${types.map(t => `<tr><td>${edgeLegend([t])}</td><td>${counts[t] || 0}</td></tr>`).join('')}</tbody></table></div>
    <details class="cdetails"><summary>Cases that share texts (${shared.length} pairs)</summary><div class="tips">${shared.map(([a, b, n, rel]) => `<div><a href="#case-${a.id}">${a.id}</a> and <a href="#case-${b.id}">${b.id}</a>: ${n.length ? n.map(r => esc(nlab(r))).join(', ') : ''}${rel.length ? `${n.length ? '; ' : ''}disputed: ${rel.map(x => esc((DISP_BY_ID.get(x) || {}).title || x)).join(', ')}` : ''}</div>`).join('')}</div></details>`;
}
const REVIEW_LABEL = { agrees: 'agrees with the verdict', disagrees: 'disagrees with the verdict', mixed: 'agrees in part', comments: 'comments' };
function reviewIssue(caseId) {
  if (!PAGES || !SITE.repo) return '';
  const q = new URLSearchParams({ template: 'scholarly-review.yml', title: `Review of case ${caseId}`, case: caseId });
  return `<p><a class="xref" href="https://github.com/${SITE.repo}/issues/new?${q.toString()}" target="_blank" rel="noopener">Offer a scholarly review of this case ↗</a></p>`;
}
function sourceIssue(caseId, what) {
  if (!PAGES || !SITE.repo) return '';
  const q = new URLSearchParams({ template: 'research-source.yml', title: `Source for ${caseId || 'protocol'}: ${what}`.slice(0, 120), case: caseId || '', item: what });
  return ` <a class="xref" href="https://github.com/${SITE.repo}/issues/new?${q.toString()}" target="_blank" rel="noopener">Send a source ↗</a>`;
}
function contBacklog() {
  const rows = [];
  for (const b of CONT.backlog) rows.push([b.cases.join(', ') || 'all', b.what, b.need, b.refs, b.cases[0] || '']);
  for (const c of CASES) for (const g of c.gaps) rows.push([c.id, g.what, `${g.source}. Settles: ${g.settles}`, [], c.id]);
  const ext = CASES.flatMap(c => c.texts.filter(t => t.local === 'none').map(t => [c.id, t.label]));
  const unres = CASES.flatMap(c => c.propositions.filter(p => p.evidence === 'U').map(p => [c.id, p]));
  return `<p>Every claim the research still rests on without a checked source. A verdict cannot become <i>demonstrated concord</i> while any of its items is open. Corrections and sources are welcome.</p>
    <div class="tablewrap"><table class="wtable"><thead><tr><th>Case</th><th>To verify</th><th>What would settle it</th></tr></thead><tbody>${rows.map(([cs, what, need, refs, cid]) => `<tr><td>${esc(cs)}</td><td>${esc(what)}${refs.length ? `<div class="cite">${refs.map(caseRefLink).join(' · ')}</div>` : ''}</td><td>${esc(need)}${sourceIssue(cid, what)}</td></tr>`).join('')}</tbody></table></div>
    <h3 class="sub-h">Primary texts not yet in the collection (${ext.length})</h3>
    <div class="tips">${ext.map(([id, l]) => `<div><a class="xref" href="#case-${id}">${id}</a> ${esc(l)}</div>`).join('')}</div>
    <h3 class="sub-h">Propositions labelled unresolved (${unres.length})</h3>
    <div class="tips">${unres.map(([id, p]) => `<div><a class="xref" href="#case-${id}">${id}</a> ${esc(p.ext || p.id)}: ${esc(p.says)}</div>`).join('')}</div>`;
}
let speaking = null;
function stopSpeech() { if (window.speechSynthesis && speaking) { speechSynthesis.cancel(); speaking = null; } }
function caseAudioText(c) { const a = c.audio; return `${c.id}. ${c.title}. What was taught. ${a.taught} By what authority. ${a.authority} What is permanent, and what was determined for its time. ${a.permanence} The site's provisional verdict is ${vLabel(c.verdict).toLowerCase()}, with ${c.confidence} confidence. This is a research judgment of the site, not a judgment of the Church.`; }
/* The password form for the sealed research, and the way to lock it again. */
function renderSealed(h) {
  view.className = 'col';
  const items = [...SEALED.cases.map(c => ['#case-' + c.id, 'Case ' + c.id + ': ' + c.title]), ...SEALED.disputed.map(q => ['#q-' + q.id, 'Disputed question: ' + q.title])];
  const list = `<ul class="seal-list">${items.map(([href, l]) => UNSEALED ? `<li><a href="${href}">${esc(l)}</a></li>` : `<li>${esc(l)}</li>`).join('')}</ul>`;
  if (UNSEALED) {
    view.innerHTML = `<div class="eyebrow"><a href="#continuity">Hermeneutic of ecclesial continuity</a></div><h1 class="page-h">Sealed research</h1>
      <div class="cnotice" role="note"><b>Open in this tab only.</b> This research is untested and not Church teaching. It was decrypted in this browser; closing the tab locks it again.</div>
      ${list}${sealedDocList()}<p><button class="btn" id="sealLock" type="button">Lock it again now</button></p>`;
    $('sealLock').onclick = () => { sessionStorage.removeItem(SEAL_KEY); location.hash = 'sealed'; location.reload(); };
    return;
  }
  const want = h && h !== 'sealed' ? h : 'sealed';
  view.innerHTML = `<div class="eyebrow"><a href="#continuity">Hermeneutic of ecclesial continuity</a></div><h1 class="page-h">Sealed research</h1>
    <div class="cnotice" role="note"><b>Untested research, kept encrypted.</b> ${esc(SEALED.note)}</div>
    ${list}
    ${PAGES ? `<form id="sealForm" class="sealform" autocomplete="off"><label for="sealPw">Password</label>
      <input id="sealPw" type="password" autocomplete="off" spellcheck="false" required><button class="btn primary" type="submit">Open</button></form>
      <p id="sealMsg" class="cite" role="status" aria-live="polite"></p>
      <p class="cite">The password never leaves this browser. The file is decrypted here (AES-256-GCM, with the key derived from the password by PBKDF2-SHA-256), and nothing is kept once the tab is closed.</p>`
      : '<p class="cite">Open the online reader to unlock it.</p>'}`;
  if (!PAGES) return;
  $('sealPw').focus();
  $('sealForm').onsubmit = async ev => {
    ev.preventDefault();
    const msg = $('sealMsg'), btn = ev.target.querySelector('button');
    btn.disabled = true; msg.textContent = 'Opening…';
    try {
      sessionStorage.setItem(SEAL_KEY, await unseal($('sealPw').value));
      location.hash = want; location.reload();
    } catch (e) {
      msg.textContent = e.message === 'wrong' ? 'That password does not open it.' : 'It could not be opened: ' + e.message + '.';
      btn.disabled = false; $('sealPw').select();
    }
  };
}
/* The documents sealed with the research (private/docs/*.md): listed and read only once the file is open in this tab. */
const SEALED_DOCS = UNSEALED && UNSEALED.docs && typeof UNSEALED.docs === 'object' ? UNSEALED.docs : {};
const sealDocTitle = (f, text) => { const m = /^#\s+(.+)$/m.exec(text || ''); return m ? m[1].trim() : f.replace(/\.md$/, '').replace(/[-_]+/g, ' '); };
function sealedDocList() {
  const names = Object.keys(SEALED_DOCS).sort();
  if (!names.length) return '';
  return `<h2 class="sect-h">Sealed documents (${names.length})</h2><ul class="seal-list">${names.map(f =>
    `<li><a href="#sealdoc/${esc(encodeURIComponent(f))}">${esc(sealDocTitle(f, SEALED_DOCS[f]))}</a> <span class="cite">${esc(f)}</span></li>`).join('')}</ul>`;
}
function renderSealedDoc(f) {
  view.className = 'col';
  const text = SEALED_DOCS[f];
  if (typeof text !== 'string') {
    view.innerHTML = `<div class="eyebrow"><a href="#sealed">Sealed research</a></div><h1 class="page-h">Not found</h1><p>No sealed document is called ${esc(f)}.</p>`;
    return;
  }
  view.innerHTML = `<div class="eyebrow"><a href="#continuity">Hermeneutic of ecclesial continuity</a> · <a href="#sealed">Sealed research</a></div>
    <div class="cnotice" role="note"><b>Sealed document, open in this tab only.</b> Untested and not for citation. <a href="#sealed">Back to the list</a>.</div>
    <article class="sealdoc">${mdDoc(text)}</article>
    <p><button class="btn" id="sealDocDl" type="button">Download ${esc(f)}</button></p>`;
  $('sealDocDl').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
    a.download = f; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
}
/* Markdown for the sealed documents: headings, paragraphs, block quotes, lists, rules, bold, italics, code and https links.
   Everything is escaped first, so a document can carry no markup or script of its own. */
function mdInline(s) {
  return s.replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, (m, t, u) => `<a href="${u}" rel="noopener noreferrer" target="_blank">${t}</a>`)
    .replace(/(^|[\s(])(https:\/\/[^\s<)]+[^\s<).,;:])/g, (m, pre, u) => `${pre}<a href="${u}" rel="noopener noreferrer" target="_blank">${u}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?![*\w])/g, '$1<i>$2</i>');
}
function mdDoc(text) {
  const out = [], lines = esc(text.replace(/\r\n?/g, '\n')).split('\n');
  let para = [], list = null, quote = [];
  const flushPara = () => { if (para.length) { out.push(`<p>${mdInline(para.join(' '))}</p>`); para = []; } };
  const flushList = () => { if (list) { out.push(`<${list.tag}>${list.items.map(i => `<li>${mdInline(i)}</li>`).join('')}</${list.tag}>`); list = null; } };
  const flushQuote = () => { if (quote.length) { out.push(`<blockquote>${mdDoc(unesc(quote.join('\n')))}</blockquote>`); quote = []; } };
  const flush = () => { flushPara(); flushList(); flushQuote(); };
  for (const line of lines) {
    let m;
    if (/^&gt;\s?/.test(line)) { flushPara(); flushList(); quote.push(line.replace(/^&gt;\s?/, '')); continue; }
    flushQuote();
    if (!line.trim()) { flushPara(); flushList(); }
    else if ((m = /^(#{1,4})\s+(.+)$/.exec(line))) { flush(); const n = Math.min(m[1].length + 1, 5); out.push(`<h${n}>${mdInline(m[2])}</h${n}>`); }
    else if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) { flush(); out.push('<hr>'); }
    else if ((m = /^\s*([-*]|\d+\.)\s+(.+)$/.exec(line))) {
      flushPara(); const tag = /\d/.test(m[1]) ? 'ol' : 'ul';
      if (!list || list.tag !== tag) { flushList(); list = { tag, items: [] }; }
      list.items.push(m[2]);
    }
    else if (list && /^\s{2,}\S/.test(line)) list.items[list.items.length - 1] += ' ' + line.trim();
    else { flushList(); para.push(line.trim()); }
  }
  flush();
  return out.join('\n');
}
function unesc(s) { return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'); }
async function unseal(pw) {
  if (!window.crypto || !crypto.subtle || !window.DecompressionStream) throw new Error('this browser cannot decrypt it here (a secure https page and a current browser are needed)');
  const res = await fetch(new URL(SEALED.file, document.baseURI), { cache: 'no-store' });
  if (!res.ok) throw new Error('the sealed file is not available');
  const f = await res.json();
  if (f.format !== 'eodem-sealed' || f.version !== 1) throw new Error('the sealed file has an unknown format');
  const b64 = s => Uint8Array.from(atob(s), ch => ch.charCodeAt(0));
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(f.kdf.salt), iterations: f.kdf.iterations },
    base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  let plain;
  try { plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(f.cipher.iv), tagLength: 128 }, key, b64(f.data)); } catch (_) { throw new Error('wrong'); }
  return await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}
function renderCase(id) {
  const c = CASE_BY_ID.get(id);
  view.className = 'col wide';
  const G = CONT.groups[c.group];
  const pById = new Map(c.propositions.map(p => [p.id, p]));
  const pLabel = pid => { const p = pById.get(pid) || (PROP_INDEX.get(pid) || [])[1]; return p ? (p.ref ? nlab(p.ref) : (p.ext || pid).split(',')[0]) : pid; };
  const yn = v => v === true ? 'yes' : v === false ? 'no' : v === 'disputed' ? 'disputed' : '–';
  const rel = c.related_disputed.map(x => DISP_BY_ID.get(x)).filter(Boolean), since = c.related_since.map(x => SINCE_BY_ID.get(x)).filter(Boolean);
  const idx = CASES.indexOf(c), prev = CASES[idx - 1], next = CASES[idx + 1];
  const blk = (label, text, cls = '') => text ? `<div class="blk ${cls}"><b>${label}</b><div>${renderText(text, null)}</div></div>` : '';
  view.innerHTML = `<div class="eyebrow"><a href="#continuity">Hermeneutic of ecclesial continuity</a> · ${esc(c.group)}. ${esc(G)}</div>
    <h1 class="page-h">${esc(c.id)}. ${esc(c.title)}</h1>
    ${SEALED_TARGETS.has('case-' + c.id) ? '<div class="cnotice" role="note"><b>Sealed research, open in this tab only.</b> Untested and not for citation. <a href="#sealed">Lock it again</a>.</div>' : ''}
    <div class="cnotice" role="note"><b>${c.provisional ? 'Provisional research verdict' : 'Research verdict'} of this site, not Church teaching.</b> ${c.hard_gate ? 'The synthesis tested here is a novel and disputed theological hypothesis (label N), not an official interpretation.' : 'Verdicts and confidence describe the state of the research, not the authority of any text.'}</div>
    <div class="doc cdoc" style="border:0;padding-top:.2rem"><div class="meta">${verdictPill(c.verdict)}<span>confidence ${esc(c.confidence)}</span><span>stage ${c.stage} of 11 ${stageBar(c.stage)}</span><span>${c.source_verified ? 'primary sources verified' : 'primary source review incomplete'}</span><span>last reviewed ${esc(c.last_reviewed)}</span><span>${c.reviews?.length ? `<a href="#case-${esc(c.id)}">outside reviews: ${c.reviews.length}</a>` : 'no outside review yet'}</span></div>
    <p class="q">${esc(c.question)}</p></div>
    <h2 class="sect-h">In brief</h2>
    <p>${renderText(c.summary, null)}</p>
    ${c.hard_gate || c.evidence_reviews?.length ? `<p>${[
      c.hard_gate && `<a href="#case-${esc(c.id)}-gate">Read the seven conditions</a>`,
      c.evidence_reviews?.length && `<a href="#case-${esc(c.id)}-sources">Read the evidence review and sources</a>`,
    ].filter(Boolean).join(' · ')}</p>` : ''}
    <div class="chips"><button class="chip" data-case-listen="${esc(c.id)}" ${window.speechSynthesis ? '' : 'disabled'} aria-pressed="false">Listen</button><button class="chip" data-case-copy="${esc(c.id)}">Copy the listening script</button></div>
    <ol class="stages" aria-label="Research stages">${CV.stages.map(([k, n], i) => `<li class="${i < c.stage ? 'done' : ''}${k === 'constitutional' && !c.hard_gate ? ' na' : ''}" title="${esc(CV.stages[i][2])}"><span>${i + 1}</span>${esc(n)}</li>`).join('')}</ol>
    <h2 class="sect-h">Primary texts</h2>
    <div class="tips">${c.texts.map(t => `<div><b>${esc(t.label)}</b> <span class="tag">${esc({ full: 'full text here', excerpt: 'excerpts here', summary: 'summary only', none: 'not in this collection' }[t.local])}</span>${t.verified ? '<span class="tag">checked</span>' : '<span class="tag">not yet verified</span>'}
      ${t.refs.length ? `<div>${t.refs.map(caseRefLink).join(' · ')}</div>` : ''}${t.edition ? `<div class="cite">${esc(t.edition)}</div>` : ''}${t.checked ? `<div class="cite"><b>Checked</b> ${esc(t.checked)}</div>` : ''}${t.note ? `<div class="cite">${esc(t.note)}</div>` : ''}${t.url ? `<div><a class="xref" href="${esc(t.url)}" target="_blank" rel="noopener">Read source ↗</a></div>` : ''}</div>`).join('')}</div>
    ${c.inventory ? `<h3 class="sub-h">${esc(c.inventory.title)}</h3><p class="cite">${esc(c.inventory.note)}</p>
      <div class="tablewrap"><table class="wtable"><thead><tr><th>Act</th><th>Kind</th><th>Status</th></tr></thead><tbody>${c.inventory.rows.map(r => `<tr><td>${esc(r.act)} ${caseRefLink(r.ref)}</td><td>${esc(vocabLabel('formal_object', r.formal_object))}<div class="cite">${esc(r.claim)}</div></td><td>${esc(r.status)}</td></tr>`).join('')}</tbody></table></div>
      <p class="cite"><b>Outside sessions 1–25:</b></p><div class="tips">${c.inventory.outside.map(r => `<div>${esc(r.act)} ${caseRefLink(r.ref)}. ${esc(r.status)}</div>`).join('')}</div>` : ''}
    <h2 class="sect-h">Propositions</h2>
    <p class="cite">Each claim in the site's words, with the exact words where the collection holds them. Doctrinal grade and legal force are given separately.</p>
    <div class="tablewrap"><table class="wtable ptable"><thead><tr><th>Claim</th><th>Doctrinal grade</th><th>Legal force</th><th>Evidence</th></tr></thead><tbody>${c.propositions.map(p => `<tr id="cp-${esc(p.id)}">
      <td><div class="cite">${esc(p.id)} · ${p.year} · ${p.ref ? caseRefLink(p.ref) : esc(p.ext || '')}</div>${esc(p.says)}${p.quote ? `<div class="q">"${esc(p.quote)}"</div>` : ''}${p.note ? `<div class="cite">${esc(p.note)}</div>` : ''}</td>
      <td>${esc(vocabLabel('formal_object', p.formal_object))}<div class="cite">${esc(vocabLabel('assent', p.assent))}</div></td>
      <td>${esc(vocabLabel('binding_status', p.binding_status))}</td><td>${evTag(p.evidence)}</td></tr>`).join('')}</tbody></table></div>
    <h2 class="sect-h">Contradiction matrix</h2>
    <p class="cite">Two propositions conflict only if they are asserted of the same subject, in the same sense and at the same time (P1).</p>
    <div class="tablewrap"><table class="wtable mtable"><thead><tr><th>Compared</th><th>Level</th><th>Same subject · sense · time</th><th>Result</th></tr></thead><tbody>${c.matrix.map(m => `<tr>
      <td><a href="#cp-${esc(m.a)}">${esc(pLabel(m.a))}</a> / <a href="#cp-${esc(m.b)}">${esc(pLabel(m.b))}</a></td><td>${esc((CONT.levels.find(l => l.id === m.level) || {}).title || m.level)}</td>
      <td class="cite">${yn(m.same_subject)} · ${yn(m.same_sense)} · ${yn(m.same_time)}</td>
      <td><b>${esc(vocabLabel('matrix_result', m.result))}</b><div>${esc(m.why)}</div></td></tr>`).join('')}</tbody></table></div>
    <h2 class="sect-h">How the propositions relate</h2>
    ${caseGraph(c)}
    <h2 class="sect-h">Tests</h2>
    <div class="doc cdoc" style="border:0">${blk('Qualifications', c.qualifications)}${blk('Reception', c.reception)}${blk('Contingency', c.contingency)}${blk('Development', c.development)}
    ${c.hard_gate ? '' : blk('Constitutional', 'Not applicable: this case does not turn on the relation of pope and council.')}</div>
    ${c.hard_gate ? `<h3 class="sub-h" id="case-gate">The seven pass conditions</h3><p class="cite">${esc(CONT.gate.rule)}</p>
      <div class="tablewrap"><table class="wtable gtable"><thead><tr><th>#</th><th>Condition</th><th>Status</th></tr></thead><tbody>${c.gate.map(g => `<tr><td>${g.n}</td><td><b>${esc(CONT.gate.conditions[g.n - 1])}</b><div>${renderText(g.note, null)}</div></td><td><span class="gs gs-${esc(g.status)}">${esc(CV.gate_status[g.status])}</span></td></tr>`).join('')}</tbody></table></div>
      ${(CONT.gate.history || []).map(h => `<div class="blk-note"><b>Condition ${h.n}, earlier wording (protocol v${esc(h.version)}).</b> "${esc(h.text)}" <div class="cite" style="margin-top:.3rem">${esc(h.reason)}</div></div>`).join('')}
      <div class="blk-note"><b>The theory under test.</b> ${esc(CONT.gate.theory)}</div><div class="blk-note"><b>Methodological warning.</b> ${esc(CONT.gate.warning)}</div>` : ''}
    ${c.counterfactuals ? `<h3 class="sub-h" id="case-cf">${esc(c.counterfactuals.title)}</h3><p class="cite">${esc(c.counterfactuals.note)}</p>
      <div class="tablewrap"><table class="wtable ctable cftable"><thead><tr><th>Scenario</th><th>Convocation</th><th>Haec Sancta</th><th>Depositions</th><th>Extraordinary competence needed?</th></tr></thead><tbody>${c.counterfactuals.rows.map(r => `<tr>
        <td><b>${esc(r.id)}. ${esc(r.label)}</b><div class="cite">${esc(r.support)}</div></td><td>${esc(r.convocation)}</td><td>${esc(r.haec_sancta)}</td><td>${esc(r.depositions)}</td>
        <td>${esc(r.needs_extraordinary)}<div class="cite"><b>Conditions:</b> ${esc(r.conditions)}</div></td></tr>`).join('')}</tbody></table></div>
      <div class="blk-note"><b>Common to every scenario.</b> ${esc(c.counterfactuals.common)}</div><div class="blk-note"><b>Result.</b> ${esc(c.counterfactuals.result)}</div>` : ''}
    <h2 class="sect-h">Proposed reading, and the case against it</h2>
    <div class="doc cdoc" style="border:0">${blk('Proposed reading', c.hypothesis)}${blk('Strongest objection', c.objection, 'obj')}${blk('Rebuttal', c.rebuttal)}
    ${c.benedict ? blk('Benedict\'s method', c.benedict) : ''}</div>
    ${c.evidence_reviews?.length ? `<h2 class="sect-h" id="case-sources">Evidence review</h2>
      <div class="tips">${c.evidence_reviews.map(r => `<div><b>${esc(r.question)}</b><div>${renderText(r.finding, null)}</div>
        <div class="cite"><b>What would change the assessment.</b> ${renderText(r.test, null)}</div></div>`).join('')}</div>` : ''}
    ${c.research_sources?.length ? `<details class="cdetails"><summary>Sources for the synthesis (${c.research_sources.length})</summary>
      <div class="tips">${c.research_sources.map(r => `<div><b>${esc(r.title)}</b> <span class="tag">${esc(r.role)}</span>
        <div class="cite">${renderText(r.citation, null)}</div><div>${renderText(r.note, null)}</div>
        <a class="xref" href="${esc(r.url)}" target="_blank" rel="noopener">Read source ↗</a></div>`).join('')}</div>
      </details>` : ''}
    <h2 class="sect-h" id="case-review">Outside review</h2>
    ${c.reviews?.length ? `<div class="tips">${c.reviews.map(r => `<div><b>${esc(r.reviewer)}</b>${r.standing ? `, ${esc(r.standing)}` : ''} <span class="tag">${esc(REVIEW_LABEL[r.assessment] || r.assessment)}</span> <span class="cite">${esc(r.date)} · ${esc(r.scope)}</span>
        <div>${renderText(r.summary, null)}</div>${r.url ? `<a class="xref" href="${esc(r.url)}" target="_blank" rel="noopener">Read the review ↗</a>` : ''}</div>`).join('')}</div>`
      : `<p class="cite">No outside scholar has reviewed this case yet. Its verdict is this site's research, checked only against the sources listed.</p>`}
    ${reviewIssue(c.id)}
    <h2 class="sect-h">Verdict</h2>
    <p>${verdictPill(c.verdict)} ${esc((CV.verdict[c.verdict] || '').split(': ').slice(1).join(': '))} Confidence: ${esc(c.confidence)}.</p>
    ${(c.verdict_history || []).length > 1 ? `<div class="tablewrap"><table class="wtable"><thead><tr><th>Protocol</th><th>Verdict</th><th>Why</th></tr></thead><tbody>${c.verdict_history.map(h => `<tr><td>v${esc(h.protocol)}</td><td>${verdictPill(h.verdict)}<div class="cite">confidence ${esc(h.confidence || '')}</div></td><td>${esc(h.why)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <h3 class="sub-h">Evidence still required</h3>
    <div class="tips">${c.gaps.map(g => `<div><b>${esc(g.what)}</b>. ${esc(g.source)}. <span class="cite">Settles: ${esc(g.settles)}</span>${sourceIssue(c.id, g.what)}</div>`).join('')}</div>
    <p><b>Next most probative source:</b> ${esc(c.next_source)}</p>
    <div class="links">
      ${rel.length ? `<div>Disputed questions: ${rel.map(d => `<a href="#q-${d.id}">${esc(d.title)}</a>`).join(' · ')}</div>` : ''}
      ${since.length ? `<div>Since 1950: ${since.map(s => `<a href="#since-${s.id}">${esc(s.title)}</a>`).join(' · ')}</div>` : ''}
      ${(c.regression || []).length ? `<div>Earlier test case: ${c.regression.map(r => esc((CONT.regression.find(x => x.id === r) || {}).label || r)).join(' · ')}</div>` : ''}
      ${c.refs.length >= 2 ? `<div><a href="#cmp-${encId(c.refs[0])}~${encId(c.refs[c.refs.length - 1])}">Compare ${esc(nlab(c.refs[0]))} with ${esc(nlab(c.refs[c.refs.length - 1]))}</a></div>` : ''}
    </div>
    <details class="cdetails"><summary>Record of changes</summary><div class="tips">${c.log.map(l => `<div>${esc(l.date)}: ${esc(l.change)}</div>`).join('')}</div></details>
    ${reviewRow('case:' + c.id)}
    <nav class="cnav">${prev ? `<a href="#case-${prev.id}">← ${prev.id}. ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a href="#case-${next.id}">${next.id}. ${esc(next.title)} →</a>` : ''}</nav>`;
  window.scrollTo(0, 0);
}

/* ---------- threads ---------- */
function stepWhen(st) {
  if (st.since) { const s = SINCE_BY_ID.get(st.since); return s ? s.date.slice(0, 4) : ''; }
  const e = byId.get(st.ref); if (!e) return '';
  const m = ((e.sup ? e.ses : '') || e.era.dates || '').match(/\d{4}/) || (e.era.dates || '').match(/\d{2,4}/); return m ? m[0] : '';
}
function renderThreads() {
  view.className = 'col wide';
  view.innerHTML = `<div class="eyebrow">Guide</div><h1 class="page-h">Doctrinal threads</h1>
    <p class="lede">Each thread follows one doctrine in order through the collection and on into the documents since 1950, with a note on what each step adds. Read together they show development in the same sense and meaning, which is the claim of the hermeneutic of continuity.</p>
    <div class="threads">${THREADS.map(t => `<a class="guide" href="#thread-${t.id}"><b>${esc(t.title)}</b><span>${esc(t.summary)}</span><span>${t.steps.length} steps</span></a>`).join('')}</div>`;
  window.scrollTo(0, 0);
}
/* the steps of a thread on one chart: year across, weight down; each row is labelled, so colour only repeats it */
const TL_LV = [['dogma', 'Dogma', '--lv-dogma'], ['definitive', 'Definitive', '--lv-def'], ['authentic', 'Authentic teaching', '--lv-auth'], ['discipline', 'Discipline', '--lv-disc'], ['prudential', 'Prudential', '--lv-prud'], ['dialogue', 'Ecumenical', '--lv-other'], ['study', 'Study or witness', '--lv-other'], ['private', 'Private opinion', '--lv-other']];
function threadPoints(t) {
  return t.steps.map((st, i) => {
    if (st.since) { const s = SINCE_BY_ID.get(st.since); return s && { i, year: +s.date.slice(0, 4), lv: s.level, label: s.title, note: st.note }; }
    const e = byId.get(st.ref); if (!e) return null;
    const w = +stepWhen(st);
    return { i, year: e.yearExact ? e.year : (w || e.year), approx: !e.yearExact, lv: levelOf(e), label: nlab(e.id) + (e.topic ? ': ' + e.topic : ''), note: st.note };
  }).filter(p => p && p.year);
}
function threadChart(t) {
  const pts = threadPoints(t);
  if (pts.length < 2) return '';
  const rows = TL_LV.filter(([k]) => pts.some(p => p.lv === k));
  const W = Math.max(300, Math.min(view.clientWidth || 700, 760)), narrow = W < 520;
  const L = narrow ? 92 : 136, R = 14, RH = 36, T = 8, H = T + rows.length * RH + 26;
  const y0 = Math.floor(Math.min(...pts.map(p => p.year)) / 100) * 100, y1 = Math.max(2030, Math.ceil(Math.max(...pts.map(p => p.year)) / 10) * 10);
  const x = y => L + (y - y0) / (y1 - y0) * (W - L - R);
  const span = y1 - y0, stepY = span > 1200 ? 400 : span > 600 ? 200 : span > 250 ? 100 : 50;
  let g = '';
  for (let y = Math.ceil(y0 / stepY) * stepY; y <= y1; y += stepY) g += `<line x1="${x(y)}" x2="${x(y)}" y1="${T}" y2="${H - 22}" class="tc-grid"/><text x="${x(y)}" y="${H - 6}" class="tc-tick" text-anchor="middle">${y}</text>`;
  rows.forEach(([k, lab], r) => { const cy = T + r * RH + RH / 2; g += `<line x1="${L}" x2="${W - R}" y1="${cy}" y2="${cy}" class="tc-row"/><text x="${L - 8}" y="${cy + 4}" class="tc-lab" text-anchor="end">${narrow ? lab.split(' ')[0] : lab}</text>`; });
  const placed = [];
  for (const p of pts) {
    const r = rows.findIndex(([k]) => k === p.lv), cx = x(p.year);
    let cy = T + r * RH + RH / 2;
    const near = placed.filter(q => q.r === r && Math.abs(q.cx - cx) < 12).length;
    cy += near % 3 === 1 ? -11 : near % 3 === 2 ? 11 : 0;
    const cxs = cx + Math.floor(near / 3) * 12;
    placed.push({ r, cx });
    g += `<g class="tc-pt" tabindex="0" role="button" data-step="${p.i}" aria-label="${esc(p.year + ', ' + rows[r][1] + ': ' + p.label)}" data-tip="${esc((p.approx ? 'about ' : '') + p.year + ' · ' + rows[r][1] + '\n' + p.label + '\n' + p.note)}">
      <circle cx="${cxs}" cy="${cy}" r="12" class="tc-hit"/><circle cx="${cxs}" cy="${cy}" r="5.5" style="${p.approx ? `fill:var(--bg);stroke:var(${rows[r][2]})` : `fill:var(${rows[r][2]})`}" class="tc-dot${p.approx ? ' approx' : ''}"/></g>`;
  }
  return `<figure class="tchart"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="group" aria-label="Steps of the thread by year and weight">${g}</svg>
    <figcaption>Each step by its date and its weight; a hollow point has only an approximate date. Hover or focus a point for the step; choose it to go to the step below, where the same steps are listed in full.</figcaption><div class="tc-tip" hidden></div></figure>`;
}
function threadChartEvents() {
  const fig = view.querySelector('.tchart'); if (!fig) return;
  const tip = fig.querySelector('.tc-tip');
  const show = el => { const r = el.getBoundingClientRect(), f = fig.getBoundingClientRect(); const [a, b, c] = el.dataset.tip.split('\n');
    tip.innerHTML = `<b>${esc(a)}</b><span>${esc(b)}</span><span class="n">${esc(c.length > 160 ? c.slice(0, 160).replace(/\s\S*$/, '') + '…' : c)}</span>`; tip.hidden = false;
    const left = Math.min(Math.max(0, r.left - f.left + r.width / 2 - 140), f.width - 280); tip.style.left = Math.max(0, left) + 'px';
    const below = r.bottom - f.top + 6, above = r.top - f.top - tip.offsetHeight - 6;
    tip.style.top = (r.top - f.top > f.height / 2 && above > -f.top + 60 ? above : below) + 'px'; };
  const go = el => { const s = document.getElementById('step-' + el.dataset.step); if (s) { s.scrollIntoView({ block: 'center' }); s.classList.add('flash'); } };
  fig.querySelectorAll('.tc-pt').forEach(el => {
    el.addEventListener('mouseenter', () => show(el)); el.addEventListener('focus', () => show(el));
    el.addEventListener('mouseleave', () => { tip.hidden = true; }); el.addEventListener('blur', () => { tip.hidden = true; });
    el.addEventListener('click', () => go(el)); el.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go(el); } });
  });
}
function renderThread(t) {
  view.className = 'col';
  let html = `<div class="eyebrow"><a href="#threads" style="text-decoration:none">Doctrinal threads</a></div><h1 class="page-h">${esc(t.title)}</h1>
    <p class="lede">${esc(t.summary)}</p>
    <div class="actions"><button class="btn small" data-dl-thread="${t.id}">Download this thread</button></div>
    ${reviewRow('thread:' + t.id)}
    ${threadChart(t)}
    <div class="timeline">`;
  for (const [si, st] of t.steps.entries()) {
    if (st.since) {
      const s = SINCE_BY_ID.get(st.since); if (!s) continue;
      html += `<div class="step since" id="step-${si}"><span class="when">${stepWhen(st)}</span><span class="dot"></span><div class="what">
        <div class="hd"><a href="#since-${s.id}">${esc(s.title)}</a>${levelPill(s.level)}<span>${esc(s.pope)}</span></div>
        <p>${esc(st.note)}</p></div></div>`;
    } else {
      const e = byId.get(st.ref); if (!e) continue;
      const text = e.paras.join(' ');
      html += `<div class="step" id="step-${si}"><span class="when">${stepWhen(st)}</span><span class="dot"></span><div class="what">
        <div class="hd"><a href="#n${esc(e.id)}">${esc(nlab(e.id))}</a>${e.cur !== null && CURATED[e.cur] ? curPill(e) : weightPill(e.weight)}<span>${esc(e.era.name)}</span></div>
        <p>${esc(st.note)}</p>
        ${relationsHtml(e)}
        <details><summary>Show the text</summary><p>${renderText(text.length > 900 ? text.slice(0, 900).replace(/\s\S*$/, '') + '…' : text, null)}</p></details></div></div>`;
    }
  }
  view.innerHTML = html + '</div>';
  threadChartEvents();
  window.scrollTo(0, 0);
}

/* ---------- study packets ---------- */
let Downloads = null;
function entryMd(e, note) {
  const lines = [`## ${nlab(e.id)}${e.ds.length ? ' (' + dsText(e) + ')' : ''} · ${e.era.name}${e.era.dates ? ' (' + e.era.dates + ')' : ''}`, ''];
  lines.push(`*${W(e.weight)[0]}${e.ses ? ' · ' + e.ses : ''}${e.topic ? ' · ' + e.topic : ''}*`, '');
  if (e.src) lines.push(`${e.src}`, '');
  for (const p of e.paras) lines.push(p, '');
  if (note) lines.push(`> **My note:** ${note.replace(/\n/g, '\n> ')}`, '');
  lines.push(`— ${citation(e)}`, '', '---', '');
  return lines.join('\n');
}
function savedPacket() {
  const list = Marks.list();
  const head = `# Study packet: Eodem Sensu\n\nSaved entries in the order of the collection, ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}. Text: Denzinger, English translation, older numbering.\n\n---\n\n`;
  return head + list.map(x => entryMd(x.e, x.note)).join('\n');
}
function threadPacket(t) {
  let md = `# ${t.title}\n\n${t.summary}\n\nA doctrinal thread from the Eodem Sensu reader. Notes are summaries; the texts are Denzinger's English translation, older numbering.\n\n---\n\n`;
  for (const st of t.steps) {
    if (st.since) { const s = SINCE_BY_ID.get(st.since); if (s) md += `## ${s.title} (${s.date.slice(0, 4)}, ${s.pope})\n\n*${LEVELS[s.level][0]} · ${s.kind}*\n\n**Step:** ${st.note}\n\n${s.summary}\n\nOfficial text: ${s.url}\n\n---\n\n`; }
    else { const e = byId.get(st.ref); if (e) md += `**Step:** ${st.note}\n\n` + entryMd(e, (Marks.get(e.id) || {}).note) + '\n'; }
  }
  return md;
}
async function offerFile(filename, text) {
  if (PAGES) {
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
      a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Downloaded'); return;
    } catch (_) { /* fall through to copy */ }
  }
  if (Downloads) {
    try { await Downloads.save({ filename, data: text }); toast('Saved'); return; }
    catch (err) { if (err && err.code === 'declined') return; }
  }
  // fallback: show the text to copy
  const wrap = document.createElement('div');
  wrap.innerHTML = `<h2 class="sect-h">Your packet</h2><p class="lede" style="font-size:.95rem">Downloads aren't available in this view. Copy the text below into a file named ${esc(filename)}.</p><textarea class="packet" readonly aria-label="Packet text"></textarea><div class="actions" style="margin-top:.5rem"><button class="btn small" id="copyPacket">Copy</button></div>`;
  wrap.querySelector('textarea').value = text;
  view.appendChild(wrap);
  wrap.scrollIntoView({ block: 'start' });
  $('copyPacket').onclick = () => copy(text, 'Copied', wrap.querySelector('textarea'));
}

/* ---------- compare ---------- */
const encId = id => id.replace(/\*/g, '_s');
const decId = s => s.replace(/_s/g, '*');
function cmpCol(e) {
  if (!e) return `<div><p class="empty">Enter an entry number above.</p></div>`;
  return `<div><div class="hd"><a href="#n${esc(e.id)}">${esc(nlab(e.id))}</a> · ${esc(e.era.name)}${e.era.dates ? ' · ' + esc(e.era.dates) : ''}</div>
    <div class="wline">${dsTag(e)}${curPill(e) || weightPill(e.weight)}${censHtml(e)}</div>
    ${e.cur !== null && CURATED[e.cur] ? `<p class="checked">${esc(CURATED[e.cur].n)}</p>` : ''}
    ${e.topic ? `<h3>${esc(e.topic)}</h3>` : ''}${e.src ? `<p class="src">${renderText(e.src, null)}</p>` : ''}
    ${e.paras.map(p => `<p>${renderText(p, null)}</p>`).join('')}${Latin.all && !e.sup ? latinHtml(e) : ''}</div>`;
}
function renderCompare(a, b) {
  view.className = 'col wide';
  const A = a && byId.get(a), B = b && byId.get(b);
  let between = '';
  if (A && B) {
    const ds = DISPUTED.filter(d => d.refs.includes(A.id) && d.refs.includes(B.id));
    const ts = THREADS.filter(t => t.steps.some(s => s.ref === A.id) && t.steps.some(s => s.ref === B.id));
    if (ds.length || ts.length) between = `<div class="between">${ds.map(d => `Discussed together in <a href="#q-${d.id}">${esc(d.title)}</a>: ${esc(d.reading)}`).join('<br>')}${ts.length ? `${ds.length ? '<br>' : ''}Both appear in the thread ${ts.map(t => `<a href="#thread-${t.id}">${esc(t.title)}</a>`).join(', ')}.` : ''}</div>`;
  }
  const presets = DISPUTED.filter(d => d.refs.length >= 2).slice(0, 10).map(d => `<a class="chip" style="text-decoration:none" href="#cmp-${encId(d.refs[0])}~${encId(d.refs[d.refs.length - 1])}">${esc(d.title)}</a>`).join('');
  view.innerHTML = `<div class="eyebrow">Tool</div><h1 class="page-h">Compare two texts</h1>
    <p class="lede">Read two entries side by side. Use Compare under any entry to pick one, then Compare under a second, or type numbers here.</p>
    <form class="cmpbar" id="cmpForm"><input id="cmpA" value="${esc(A ? dispId(A.id) : (a || ''))}" aria-label="First entry number" placeholder="e.g. 714 or DS 1351"><span>with</span><input id="cmpB" value="${esc(B ? dispId(B.id) : (b || ''))}" aria-label="Second entry number" placeholder="e.g. 1677"><button class="btn small primary" type="submit">Compare</button><button class="btn small" type="button" data-latin-all="1" aria-pressed="${Latin.all}">${Latin.all ? 'Hide Latin' : 'Show Latin'}</button>${A && B ? `<button class="btn small" type="button" data-go="#cmp-${encId(B.id)}~${encId(A.id)}">Swap</button>` : ''}</form>
    ${between}
    <div class="cmp">${cmpCol(A)}${cmpCol(B)}</div>
    <h2 class="sect-h">Pairs from the disputed questions</h2><div class="chips">${presets}</div>`;
  $('cmpForm').onsubmit = ev => {
    ev.preventDefault();
    const x = numberQuery($('cmpA').value), y = numberQuery($('cmpB').value);
    if (!x || !y) { toast('Enter two entry numbers from the collection (old numbers, or DS before a new one)'); return; }
    go(`#cmp-${encId(x.id)}~${encId(y.id)}`);
  };
  window.scrollTo(0, 0);
}

/* ---------- ask ---------- */
let Sample = null, askCtl = null, askLast = null;
const CONCEPTS = (() => { try { return DATA('concepts-data'); } catch (_) { return []; } })();
const STOP = new Set('a an the of and or to in on for by with is are was were be been what which who whom whose how why when where did does do can could should would may might about from as at that this these those it its into than then there their they them we our you your i me my not no yes all any each more most some such only also over under after before between church catholic teach teaching taught say said says has have had if but so just must shall being because really actually very mean means meaning relate relates related tell explain doctrine'.split(' '));

/* A light stemmer, the same for the texts and the question, so that "baptized", "baptism" and "baptismal" meet. */
const STEMS = new Map();
const DERIV = [['ification', 'ify'], ['ibility', 'ibl'], ['ability', 'abl'], ['ization', 'iz'], ['ation', ''], ['ious', ''], ['ance', ''], ['ence', ''], ['ion', ''], ['ity', ''], ['ism', 'iz'], ['ist', 'iz'], ['ness', ''], ['ful', ''], ['al', '']];
function stem(w) {
  let s = STEMS.get(w);
  if (s !== undefined) return s;
  s = w;
  if (s.length > 3 && !/\d/.test(s)) {
    if (s.endsWith('sses')) s = s.slice(0, -2);
    else if (s.endsWith('ies') && s.length > 4) s = s.slice(0, -3) + 'y';
    else if (s.endsWith('s') && !/(ss|us|is)$/.test(s)) s = s.slice(0, -1);
    if (s.length > 5 && /[aeiouy].*(ed|ing)$/.test(s)) s = s.replace(/(ed|ing)$/, '');
    else if (s.length > 5 && s.endsWith('ly')) s = s.slice(0, -2);
    for (let pass = 0; pass < 2; pass++) {
      const d = DERIV.find(([a]) => s.endsWith(a) && s.length - a.length >= 4);
      if (!d) break;
      s = s.slice(0, -d[0].length) + d[1];
    }
    if (/([b-df-hj-np-tv-z])\1$/.test(s) && !/(ll|ss|zz)$/.test(s)) s = s.slice(0, -1);
    if (s.length > 4 && s.endsWith('e')) s = s.slice(0, -1);
    if (s.length > 4 && s.endsWith('y')) s = s.slice(0, -1) + 'i';
  }
  STEMS.set(w, s);
  return s;
}
const stemSeq = s => norm(s).trim().split(' ').filter(Boolean).map(stem).join(' ');
const contentSeq = s => norm(s).trim().split(' ').filter(w => w.length > 1 && !STOP.has(w)).map(stem).join(' ');

/* an index of stems, built the first time Ask is used */
let IX = null;
function askIndex() {
  if (IX) return IX;
  const post = new Map(), len = new Array(ENTRIES.length);
  for (const e of ENTRIES) {
    const st = e.hay.trim().split(' ').filter(Boolean).map(stem);
    e.stems = ' ' + st.join(' ') + ' ';
    e.mstems = ' ' + e.meta.trim().split(' ').filter(Boolean).map(stem).join(' ') + ' ';
    len[e.k] = st.length || 1;
    const tf = new Map();
    for (const s of st) tf.set(s, (tf.get(s) || 0) + 1);
    for (const [s, n] of tf) { let l = post.get(s); if (!l) post.set(s, l = []); l.push(e.k, n); }
  }
  const avg = len.reduce((a, b) => a + b, 0) / len.length;
  for (const g of [...DISPUTED, ...SINCE, ...THREADS]) {
    g._title = ' ' + stemSeq(g.title) + ' ';
    g._body = ' ' + stemSeq([g.question, g.summary, g.settled, g.open].filter(Boolean).join(' ')) + ' ';
  }
  for (const c of CONCEPTS) {
    c._terms = c.terms.map(t => ({ t, st: stemSeq(t), cs: contentSeq(t), words: contentSeq(t).split(' ').filter(Boolean).length }));
    c._find = [...c.terms, ...(c.also || [])].map(t => ({ t, st: stemSeq(t) }));
  }
  return IX = { post, len, avg, N: ENTRIES.length };
}

/* numbers named in the question: n. 1839, D 1839, DS 3074, LG 25, CCC 2267; and Scripture such as Matt 16:18 */
function namedRefs(q) {
  const named = [], verses = [];
  const add = e => { if (e && !named.includes(e)) named.push(e); };
  q.replace(/\b(?:DS|DH|DzS)\.?\s?(\d{1,4})\b/gi, (m, n) => { add((byDS.get(+n) || [])[0]); return m; });
  q.replace(/(?:^|[^A-Za-z])(?:nn?\.|no\.|D\.?|Dz\.?|Denz\.?|Denzinger)\s?(\d{1,4}[a-z]?)\b/g, (m, n) => { add(byId.get(n.toLowerCase()) || byBase.get(parseInt(n, 10))); return m; });
  q.replace(/\b([A-Z]{2,5})\s?(\d{1,8})\b/g, (m, a, n) => { add(byId.get(a + n)); return m; });
  q.replace(/((?:[1-3]\s?)?[A-Za-z]+)\.?\s+(\d{1,3}):(\d{1,3})/g, (m, b, c, v) => {
    const sq = scriptureQuery(`${b} ${c} ${v}`);
    if (sq) { const list = ((sq.book.refs.get(sq.ch) || new Map()).get(sq.v)) || []; verses.push({ label: `${sq.book.name} ${sq.ch}:${sq.v}`, list }); }
    return m;
  });
  return { named, verses };
}

/* how the question is read: its words, its phrases, the doctrines it names */
function readQuestion(q) {
  askIndex();
  const words = norm(q).trim().split(' ').filter(Boolean);
  const content = words.filter(w => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w));
  const terms = new Map();
  for (const w of content) { const s = stem(w); if (!terms.has(s)) terms.set(s, { wt: 1, word: w, direct: true }); }
  const phrases = [];
  const cs = content.map(stem);
  for (let i = 0; i + 1 < cs.length; i++) phrases.push({ st: ' ' + cs[i] + ' ' + cs[i + 1] + ' ', wt: 1.2, loose: true });
  const cq = ' ' + contentSeq(q) + ' ', sq = ' ' + stemSeq(q) + ' ';
  const concepts = [];
  for (const c of CONCEPTS) {
    // the whole phrase, or its content words in order when there are at least two of them
    const m = c._terms.filter(x => x.st && (sq.includes(' ' + x.st + ' ') || (x.words > 1 && cq.includes(' ' + x.cs + ' '))));
    if (!m.length) continue;
    concepts.push({ c, strong: m.some(x => x.words > 1 || x.cs.length >= 8), via: m[0].t });
    for (const f of c._find) {
      if (!f.st) continue;
      if (!f.st.includes(' ')) { if (!terms.has(f.st) && !STOP.has(f.st)) terms.set(f.st, { wt: .55, word: f.t, direct: false }); }
      else phrases.push({ st: ' ' + f.st + ' ', wt: 1.6, label: f.t });
    }
  }
  return { q, terms, phrases, concepts, ...namedRefs(q) };
}

const LEVEL_PRIOR = { dogma: 1.3, definitive: 1.2, authentic: 1.1, discipline: 1, prudential: .95, dialogue: .9, study: .85, private: .7 };
function guideMatches(qa) {
  const direct = [...qa.terms].filter(([, t]) => t.direct && t.idf);
  const total = direct.reduce((a, [, t]) => a + t.idf, 0) || 1;
  const conceptRefs = new Set(qa.concepts.flatMap(x => x.c.refs));
  const rate = g => {
    let s = 0, n = 0;
    for (const [st, t] of direct) {
      const inT = g._title.includes(' ' + st + ' '), inB = g._body.includes(' ' + st + ' ');
      if (inT || inB) { n++; s += t.idf * (inT ? 1.4 : 1); }
    }
    const refs = g.refs || (g.steps || []).map(x => x.ref).filter(Boolean);
    const shared = refs.filter(r => conceptRefs.has(r)).length;
    const r = Math.min(1, s / total + (shared ? .25 : 0));
    return (n >= Math.min(2, direct.length) && r >= .45) || shared >= 2 ? r : 0;
  };
  const top = (list, k) => list.map(g => [rate(g), g]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, k);
  return { ds: top(DISPUTED, 3), ss: top(SINCE, 3), ts: top(THREADS, 1) };
}

/* score every entry for a question; returns the ranked list with the reasons for each */
function askRank(qa, k = 22) {
  const { post, len, avg, N } = askIndex();
  const sc = new Float64Array(N), cov = new Float64Array(N);
  const k1 = 1.2, b = .75;
  let covTotal = 0;
  for (const [s, t] of qa.terms) {
    const l = post.get(s);
    if (!l) continue;
    const df = l.length / 2;
    t.idf = Math.log(1 + (N - df + .5) / (df + .5));
    if (t.direct) covTotal += t.idf;
    for (let i = 0; i < l.length; i += 2) {
      const e = l[i], tf = l[i + 1];
      sc[e] += t.wt * t.idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * len[e] / avg));
      if (t.direct) cov[e] += t.idf;
    }
  }
  for (const e of ENTRIES) {
    if (!sc[e.k]) continue;
    for (const [s, t] of qa.terms) if (t.idf && e.mstems.includes(' ' + s + ' ')) sc[e.k] += t.wt * t.idf * .8;
    for (const p of qa.phrases) if (e.stems.includes(p.st) || e.mstems.includes(p.st)) sc[e.k] += p.wt * 2.2;
    const lv = levelOf(e);
    sc[e.k] *= (covTotal ? .35 + .65 * Math.min(1, cov[e.k] / covTotal) : 1) * (LEVEL_PRIOR[lv] || 1) * (e.note || e.weight === 'note' ? .45 : 1) * (e.sup ? .6 : 1);
  }
  let top = 0;
  for (let i = 0; i < N; i++) if (sc[i] > top) top = sc[i];
  top = top || 1;
  const why = new Map();
  const note = (e, w) => { if (!why.has(e.id)) why.set(e.id, []); const l = why.get(e.id); if (!l.includes(w)) l.push(w); };
  for (const { c, strong } of qa.concepts) {
    c.refs.slice(0, 8).forEach((r, i) => { const e = byId.get(r); if (!e) return; sc[e.k] += top * (strong ? .9 : .4) * (1 - i * .04); note(e, `key text on ${c.label}`); });
  }
  const ctx = guideMatches(qa);
  for (const [r, g] of [...ctx.ds, ...ctx.ss, ...ctx.ts]) {
    const refs = g.refs || (g.steps || []).map(x => x.ref).filter(Boolean);
    for (const id of refs) { const e = byId.get(id); if (!e) continue; sc[e.k] += top * .45 * r * (cov[e.k] ? 1 : .3); note(e, `discussed in “${g.title}”`); }
  }
  for (const v of qa.verses) for (const e of v.list) { sc[e.k] += top * .6; note(e, `cites ${v.label}`); }
  // around a text named in the question: its neighbours in the same document, and the texts that cite it
  for (const n of qa.named) {
    for (const d of [-2, -1, 1, 2]) {
      const e = ENTRIES[n.k + d];
      if (e && e.era === n.era && (e.topic || '') === (n.topic || '') && !qa.named.includes(e)) { sc[e.k] += top * (Math.abs(d) === 1 ? .55 : .4); note(e, `next to ${nlab(n.id)}`); }
    }
    for (const id of n.citedBy) { const e = byId.get(id); if (e && !qa.named.includes(e)) { sc[e.k] += top * .4; note(e, `cites ${nlab(n.id)}`); } }
  }
  const ranked = [];
  for (const e of ENTRIES) if (sc[e.k] > top * .04) ranked.push(e);
  ranked.sort((a, b) => sc[b.k] - sc[a.k]);
  for (const e of qa.named) note(e, 'named in your question');
  // the texts named first, then the best, but not more than three from one heading or six from one pope or council
  const picked = [...qa.named], perHead = new Map(), perEra = new Map(), skipped = [];
  for (const e of ranked) {
    if (picked.length >= k + qa.named.length) { skipped.push(e); continue; }
    if (picked.includes(e)) continue;
    const h = e.era.i + '|' + (e.topic || e.ses || ''), nh = perHead.get(h) || 0, ne = perEra.get(e.era.i) || 0;
    if (nh >= 3 || ne >= 6) { skipped.push(e); continue; }
    perHead.set(h, nh + 1); perEra.set(e.era.i, ne + 1);
    picked.push(e);
  }
  const more = skipped.filter(e => !picked.includes(e)).slice(0, 16);
  return { picked, more, why, ctx: { ds: ctx.ds.map(x => x[1]), ss: ctx.ss.map(x => x[1]), ts: ctx.ts.map(x => x[1]) }, score: e => sc[e.k] / top };
}

/* the words of the question each text matches, and the sentence that best shows why it was chosen */
function matchInfo(e, qa) {
  askIndex();
  const hits = [];
  for (const [s, t] of qa.terms) if (t.direct && (e.stems.includes(' ' + s + ' ') || e.mstems.includes(' ' + s + ' '))) hits.push(t.word);
  const sents = [];
  for (const x of e.paras.join(' ').replace(/([.;:?!])\s+/g, '$1\u0001').split('\u0001')) {
    // keep a numbering such as "5." or "Can. 3." with the sentence it begins
    if (sents.length && sents[sents.length - 1].length < 25) sents[sents.length - 1] += ' ' + x; else sents.push(x);
  }
  let best = sents[0] || '', bs = -1;
  for (const s of sents) {
    const st = ' ' + stemSeq(s) + ' ';
    let n = 0;
    for (const [x, t] of qa.terms) if (st.includes(' ' + x + ' ')) n += t.direct ? 1 : .5;
    for (const p of qa.phrases) if (st.includes(p.st)) n += 1;
    if (n > bs) { bs = n; best = s; }
  }
  return { hits, snip: best.length > 260 ? best.slice(0, 250).replace(/\s+\S*$/, '') + ' …' : best };
}

/* ----- what the asker has chosen ----- */
const Pick = { q: '', mode: '', qa: null, picked: [], more: [], why: new Map(), ctx: { ds: [], ss: [], ts: [] }, on: new Set(), off: new Set(), extra: [], guideOff: new Set(), latin: store.get('denz:askLatin') === '1', sug: [] };
function pickRefresh(force) {
  const box = $('askQ');
  const q = box ? box.value.trim() : Pick.q;
  if (!force && q === Pick.q && askMode === Pick.mode) return;
  Pick.q = q; Pick.mode = askMode;
  const qa = readQuestion(q);
  const enough = qa.named.length || qa.verses.length || [...qa.terms.values()].some(t => t.direct);
  if (!enough) { Pick.qa = null; Pick.picked = []; Pick.more = []; Pick.why = new Map(); Pick.ctx = { ds: [], ss: [], ts: [] }; }
  else {
    const r = askRank(qa, askMode === 'check' ? 24 : 22);
    Object.assign(Pick, { qa, picked: r.picked, more: r.more, why: r.why, ctx: r.ctx });
  }
  renderPick();
}
function pickChosen() {
  const out = [];
  for (const id of Pick.extra) { const e = byId.get(id); if (e && !Pick.off.has(id) && !out.includes(e)) out.push(e); }
  for (const e of Pick.picked) if (!Pick.off.has(e.id) && !out.includes(e)) out.push(e);
  for (const e of Pick.more) if (Pick.on.has(e.id) && !out.includes(e)) out.push(e);
  return out;
}
function pickCtx() {
  const keep = (g, kind) => !Pick.guideOff.has(kind + g.id);
  return { ds: Pick.ctx.ds.filter(g => keep(g, 'q-')), ss: Pick.ctx.ss.filter(g => keep(g, 'since-')), ts: Pick.ctx.ts.filter(g => keep(g, 'thread-')) };
}
function pickRow(e, checked, extraWhy) {
  const qa = Pick.qa || readQuestion('');
  const { hits, snip } = matchInfo(e, qa);
  const raw = [...(extraWhy ? [extraWhy] : []), ...(Pick.why.get(e.id) || [])];
  const guides = raw.filter(w => w.startsWith('discussed in ')).map(w => w.slice(13));
  const why = raw.filter(w => !w.startsWith('discussed in '));
  if (guides.length) why.push('discussed in ' + guides.slice(0, 2).join(', ') + (guides.length > 2 ? ` and ${guides.length - 2} more guide${guides.length > 3 ? 's' : ''}` : ''));
  if (hits.length) why.push('matches ' + hits.slice(0, 4).map(w => `“${w}”`).join(', '));
  const x = W(e.weight), g = e.cur !== null && CURATED[e.cur] ? GRADES[CURATED[e.cur].g] : null;
  const pill = g ? `<span class="pill lv-${g[1]}">${esc(g[0])}</span>` : `<span class="pill lv-${x[1]}">${esc(x[0])}</span>`;
  return `<li class="pick-row${checked ? '' : ' off'}"><input type="checkbox" id="pk-${esc(encId(e.id))}" data-pick="${esc(e.id)}"${checked ? ' checked' : ''} aria-label="Give ${esc(nlab(e.id))} to the AI">
    <div class="pick-main"><div class="pick-top"><a class="xref" href="#n${esc(e.id)}">${esc(nlab(e.id))}</a>${pill}<span class="pick-src">${esc(e.era.name)}${e.year ? ', ' + e.year : ''}${e.topic ? ' · ' + esc(e.topic) : ''}</span></div>
    <label class="pick-snip" for="pk-${esc(encId(e.id))}">${esc(snip)}</label>${why.length ? `<div class="pick-why">${esc(why.join(' · '))}</div>` : ''}</div></li>`;
}
function pickWords(ents) { return ents.reduce((a, e) => a + e.paras.join(' ').split(/\s+/).length, 0); }
function renderPick() {
  const el = $('askPick');
  if (!el) return;
  if (!Pick.qa && !Pick.extra.length) {
    el.innerHTML = `<p class="pick-empty">Write a question or a statement, and the texts chosen for the AI appear here, so you can check them before you ask.</p>`;
    return;
  }
  const chosen = pickChosen();
  const extraRows = Pick.extra.filter(id => byId.has(id) && !Pick.picked.some(e => e.id === id)).map(id => pickRow(byId.get(id), !Pick.off.has(id), 'added by you'));
  const rows = Pick.picked.map(e => pickRow(e, !Pick.off.has(e.id)));
  const more = Pick.more.filter(e => !Pick.extra.includes(e.id));
  const guides = [...Pick.ctx.ds.map(g => ['q-' + g.id, 'Disputed question', g.title]), ...Pick.ctx.ss.map(g => ['since-' + g.id, 'Since 1950', g.title]), ...Pick.ctx.ts.map(g => ['thread-' + g.id, 'Thread', g.title])];
  const saved = Marks.list().filter(x => x.b && !chosen.includes(x.e));
  el.innerHTML = `<div class="pick-head"><h2 class="sect-h">Texts the AI will read</h2><span class="count">${fmt(chosen.length)} texts · about ${fmt(pickWords(chosen))} words</span>${Pick.on.size || Pick.off.size || Pick.extra.length || Pick.guideOff.size ? '<button class="tool" data-pick-reset>Undo my changes</button>' : ''}</div>
    <p class="pick-help">Chosen from the words of your question, the doctrines it names and the guides that discuss them, with defined and binding texts first. Untick any that do not bear on it, and add any that are missing.</p>
    <ol class="pick-list">${extraRows.join('')}${rows.join('') || (extraRows.length ? '' : '<li class="pick-empty">No text matched. Try other words, or add a text by number.</li>')}</ol>
    ${more.length ? `<details class="pick-more"><summary>${fmt(more.length)} more that matched</summary><ol class="pick-list">${more.map(e => pickRow(e, Pick.on.has(e.id))).join('')}</ol></details>` : ''}
    ${guides.length ? `<div class="pick-guides"><span>Guide summaries given too:</span>${guides.map(([k, kind, title]) => `<label class="chip"><input type="checkbox" data-pick-guide="${esc(k)}"${Pick.guideOff.has(k) ? '' : ' checked'}> ${esc(kind)}: ${esc(title)}</label>`).join('')}</div>` : ''}
    <div class="pick-add"><input id="pickAdd" type="text" placeholder="Add a text: 1839, DS 3074, LG 25, or a few words" aria-label="Add a text by number or words"><button class="btn small" data-pick-add-go>Add</button>${saved.length ? `<button class="btn small" data-pick-saved>Add my ${fmt(saved.length)} saved</button>` : ''}</div>
    <div id="pickSug" class="numgrid">${Pick.sug.map(e => `<button class="chip" data-pick-add="${esc(e.id)}" title="${esc(e.topic || '')}">+ ${esc(nlab(e.id))}</button>`).join('')}</div>`;
}
function pickAdd(ids) {
  for (const id of ids) { if (!Pick.extra.includes(id)) Pick.extra.unshift(id); Pick.off.delete(id); Pick.on.add(id); }
  Pick.sug = Pick.sug.filter(e => !ids.includes(e.id));
  renderPick();
}
function pickAddFrom(text) {
  const v = text.trim();
  if (!v) return;
  const { named } = namedRefs(v);
  const one = numberQuery(v);
  if (one && !named.includes(one)) named.push(one);
  if (named.length) { Pick.sug = []; pickAdd(named.map(e => e.id)); return; }
  const qa = readQuestion(v);
  const have = new Set(pickChosen().map(e => e.id));
  Pick.sug = askRank(qa, 12).picked.filter(e => !have.has(e.id)).slice(0, 8);
  renderPick();
  const inp = $('pickAdd'); if (inp) { inp.value = v; inp.focus(); }
  if (!Pick.sug.length) toast('No text matched those words');
}
function pickEvents(el) {
  el.addEventListener('change', ev => {
    const t = ev.target;
    if (t.dataset.pick) {
      const id = t.dataset.pick;
      if (t.checked) { Pick.off.delete(id); Pick.on.add(id); } else { Pick.on.delete(id); Pick.off.add(id); }
      t.closest('.pick-row').classList.toggle('off', !t.checked);
      const chosen = pickChosen(), c = el.querySelector('.pick-head .count');
      if (c) c.textContent = `${fmt(chosen.length)} texts · about ${fmt(pickWords(chosen))} words`;
      if (!el.querySelector('[data-pick-reset]')) el.querySelector('.pick-head').insertAdjacentHTML('beforeend', '<button class="tool" data-pick-reset>Undo my changes</button>');
    } else if (t.dataset.pickGuide) {
      if (t.checked) Pick.guideOff.delete(t.dataset.pickGuide); else Pick.guideOff.add(t.dataset.pickGuide);
    }
  });
  el.addEventListener('click', ev => {
    const t = ev.target.closest('button');
    if (!t) return;
    if (t.hasAttribute('data-pick-reset')) { Pick.on.clear(); Pick.off.clear(); Pick.extra = []; Pick.guideOff.clear(); Pick.sug = []; renderPick(); }
    else if (t.hasAttribute('data-pick-add-go')) pickAddFrom(($('pickAdd') || {}).value || '');
    else if (t.dataset.pickAdd) pickAdd([t.dataset.pickAdd]);
    else if (t.hasAttribute('data-pick-saved')) pickAdd(Marks.list().filter(x => x.b).map(x => x.e.id));
  });
  el.addEventListener('keydown', ev => { if (ev.target.id === 'pickAdd' && ev.key === 'Enter') { ev.preventDefault(); pickAddFrom(ev.target.value); } });
}

/* ----- the prompt ----- */
const CONT_RULES = CONT ? 'How to test an apparent conflict (this site\'s research protocol, P1-P8):\n' + CONT.principles.map(p => '- ' + p.id + ' ' + p.title + ': ' + p.rule).join('\n') + '\n- ' + CONT.meta.notice + '\n\n' : '';
function casesFor(ents, ctx) {
  const ids = new Set(ents.map(e => e.id)), ds = new Set((ctx.ds || []).map(d => d.id));
  const score = c => c.refs.filter(r => ids.has(r)).length + 3 * c.related_disputed.filter(x => ds.has(x)).length;
  return CASES.map(c => [c, score(c)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]);
}
const HERM_RULES = HERM.principles.length ? 'How to read magisterial texts (hermeneutics):\n' + HERM.principles.map(p => '- ' + p.rule).join('\n') + '\n\n' : '';
const READING_RULES = `How to read condemned propositions and controversial bulls:
- A condemnation targets a proposition in a determinate doctrinal sense, not every meaning its words could bear. Establish that sense from the source the proposition was taken from, the wording of the condemnation (named senses such as "if thus understood"; censures), and authoritative explanations. Never supply an intention the evidence does not show, whether to accuse or to excuse.
- "Condemned" is not "declared heretical": with censures given respectively or in globo, each proposition deserves at least one of the listed censures, not necessarily the gravest.
- Rejecting a proposition in a sense does not affirm its unrestricted opposite.
- The same words can express different doctrines; agreement in vocabulary (for example Augustinian language on grace) can hide disagreement, and the reverse.
- A definition is what is proposed to be held, not the reasoning around it.
- If a text seems to contradict earlier teaching, treat it as a question to examine with these distinctions, not as a refutation; where a tension remains, say so plainly.`;
/* what each hand-checked grade means, for the key at the head of a prompt; the note on each text gives the reason for its grade */
const GRADE_NOTE = {
  dogma: 'proposed as revealed and defined, to be believed with divine and Catholic faith.',
  definitive: 'proposed to be held definitively, though not as formally revealed.',
  authentic: 'authoritative teaching, owed religious submission of mind and will (Lumen Gentium 25), not infallible in itself.',
  discipline: 'law, liturgy or practice; binds in obedience and can be changed by competent authority.',
  condemned: 'condemned with graded censures: each proposition deserves at least one of the censures listed, not necessarily the gravest, and is rejected in the sense condemned.',
  'condemned-heresy': 'condemned as heretical: in the sense condemned, the proposition contradicts doctrine of faith.',
  profession: 'a creed or profession of faith; what it professes as revealed is to be believed.',
  disputed: 'theologians disagree about how binding this text is; the note gives the question.',
  act: 'a juridical act (a sentence, deposition or decree of government), not a teaching.',
  void: 'an act without authority, for example of an assembly the Church did not recognise; given for history.',
  prudential: 'a prudential decision for its time; owed respect, but reasoned disagreement is possible.',
  witness: 'a witness to what was believed at the time, not itself an act of the Magisterium.',
  editorial: 'a note by the editors, not a text of the Magisterium.',
};
function askHeader(e, full) {
  const lines = [`### ${nlab(e.id)}${e.ds.length ? ' (' + dsText(e) + ')' : ''}`];
  lines.push([`${e.era.name}${e.era.dates ? ' (' + e.era.dates + ')' : ''}`, e.ses, e.year ? (e.yearExact ? String(e.year) : 'about ' + e.year) : '', e.topic].filter(Boolean).join(' · '));
  const lab = [`Kind: ${W(e.weight)[0]}`];
  if (e.cur !== null && CURATED[e.cur]) lab.push(`checked by hand: ${GRADES[CURATED[e.cur].g][0]} (${CURATED[e.cur].n})`);
  if (e.cens !== null && CENS[e.cens]) lab.push(`censured as ${CENS[e.cens].w.join(', ')}${CENS[e.cens].r ? ', respectively' : ''}${CENS[e.cens].at && CENS[e.cens].at !== e.id ? ` (verdict at ${nlab(CENS[e.cens].at)})` : ''}`);
  lines.push(lab.join(' · '));
  if (e.src) lines.push(`Source: ${e.src}`);
  if (full) lines.push(`Link: ${pageUrl(e)}`);
  return lines.join('\n');
}
function askText(e, cap) {
  const t = e.paras.join('\n\n');
  return t.length > cap ? t.slice(0, cap).replace(/\s+\S*$/, '') + ` … [shortened here; the full text is at ${pageUrl(e)}]` : t;
}
function buildPrompt(question, ents, ctx, mode, o = {}) {
  const full = !!o.full;
  const budget = full ? 200000 : 46000;
  const cap = Math.max(full ? 1500 : 650, Math.min(full ? 9000 : 2600, Math.floor(budget / Math.max(1, ents.length))));
  const texts = ents.map(e => {
    let s = askHeader(e, full) + '\n\n' + askText(e, cap);
    if (o.latin && latKeys(e).length) {
      const lat = latKeys(e).map(n => latinText(n)).filter(Boolean).join(' ');
      if (lat) s += `\n\nLatin (DS ${dsRange(e.ds)}): ${lat.length > cap ? lat.slice(0, cap).replace(/\s+\S*$/, '') + ' …' : lat}`;
    }
    return s;
  }).join('\n\n---\n\n');
  const kinds = [...new Set(ents.map(e => wKey(e.weight)))].filter(k => WEIGHTS[k]).map(k => `- ${WEIGHTS[k][0]}: ${WEIGHTS[k][2]}`);
  const grades = [...new Set(ents.filter(e => e.cur !== null && CURATED[e.cur]).map(e => CURATED[e.cur].g))].filter(g => GRADES[g]).map(g => `- Checked by hand, ${GRADES[g][0]}: ${GRADE_NOTE[g] || LEVELS[GRADES[g][1]][1]}`);
  const guides = [
    ...ctx.ss.map(s => `[Since 1950: ${s.title}, ${s.date.slice(0, 4)}] ${LEVELS[s.level][0]}. ${s.summary} Continuity: ${s.continuity}`),
    ...ctx.ds.map(d => `[Disputed question: ${d.title}] Settled: ${d.settled} Open: ${d.open} Continuity reading: ${d.reading}`),
    ...(ctx.ts || []).map(t => `[Thread: ${t.title}] ${t.summary}`),
    ...casesFor(ents, ctx).map(c => `[Research case ${c.id}, a provisional hypothesis of this site, not Church teaching: ${c.title}] Question: ${c.question} Verdict: ${vLabel(c.verdict)}, confidence ${c.confidence}, research stage ${c.stage} of 11${c.source_verified ? '' : ', primary source review incomplete'}. Proposed reading: ${c.hypothesis} Strongest objection: ${c.objection}`),
  ].join('\n\n');
  const task = mode === 'check'
    ? `## Your task: check a statement
The reader is studying how a statement stands with the Church's teaching, for formation. Assess the statement, never a person: do not judge anyone's faith, standing or intention, and say that your assessment is not an act of the Church's authority.
1. Restate what the statement claims. Note any ambiguity and the different senses it could bear.
2. For each sense, say which texts bear on it, and whether that sense agrees with them, goes beyond them, or contradicts them. Quote the decisive words briefly. Give the weight of the teaching involved: contradicting a defined dogma is not the same as disagreeing with a prudential judgment.
3. If a relevant text is a condemned proposition, apply the reading rules: show the sense that was condemned before comparing.
4. End with one line: consonant with the texts; consonant in one sense and not in another; contrary to the teaching cited (name its weight); or not settled by these texts.
Write plain prose, at most about ${full ? 600 : 450} words.

Statement: ${question}`
    : `## Your task: answer a question
Answer in plain prose in short paragraphs, at most about ${full ? 500 : 350} words, without headings. Quote the decisive words briefly where they settle the point, and say how binding each text you rely on is.

Question: ${question}`;
  return `You are helping a reader study the teaching of the Catholic Church from its documents. The texts below come from an online edition of Denzinger's Sources of Catholic Dogma (older numbering, cited "n. 1234", with the Denzinger–Schönmetzer number as "DS") and of the documents after 1958 (cited by document and article, such as "LG 25" or "EV 62"). Each text is labelled with the kind of document it comes from, and some with a grade checked by hand and the censure it received.

## Rules
- Use ONLY the texts below. If they do not settle the matter, say so plainly and say what is missing.
- The texts were chosen by a search and by the reader, so some may not bear on the question: ignore those. If a text you would expect seems missing, say so and name it if you can, but do not use it as a source.
- Cite every claim by the number given at the head of each text, such as (n. 1839) or (LG 25).
- Distinguish defined dogma, definitive teaching, authoritative teaching, discipline, prudential judgment, and texts that are not magisterial (addresses, commission studies, interviews), using the labels given.
- Read later teaching in continuity with earlier binding texts. Where others see a break, say so briefly and fairly.
- Answer in the language of the question.

${HERM_RULES}${CONT_RULES}${READING_RULES}

## What the labels mean
${[...kinds, ...grades].join('\n') || '- (no texts given)'}
These labels are a reading aid made for this edition, not an official classification.

## The texts (${ents.length})

${texts || '(none found)'}
${guides ? `\n## Guide summaries\nWritten for this edition, not magisterial texts.\n\n${guides}\n` : ''}
${task}`;
}
function mdLite(text) {
  const blocks = esc(text).split(/\n{2,}/);
  return blocks.map(b => {
    if (/^\s*[-*] /m.test(b)) return '<ul>' + b.split(/\n/).filter(l => l.trim()).map(l => `<li>${l.replace(/^\s*[-*]\s+/, '')}</li>`).join('') + '</ul>';
    return `<p>${b.replace(/\n/g, '<br>')}</p>`;
  }).join('').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\(n\.\s?(\d{1,4}[a-z]?)\)|\bn\.\s?(\d{1,4}[a-z]?)\b/g, (m, a, b) => {
    const num = a || b; const e = byId.get(num) || byBase.get(parseInt(num, 10));
    return e ? m.replace(num, `<a class="xref" href="#n${esc(e.id)}">${num}</a>`) : m;
  });
}
const EXAMPLES = ['What did the Church teach about baptism of desire before 1950?', 'How is the primacy of the Pope taught from the early centuries to Vatican I?', 'What does the Church teach about purgatory?', 'Did Unigenitus condemn Augustine on grace?'];
const CHECKS = ['Anyone who dies outside the visible Church is damned.', 'Grace is irresistible: when God moves the will, it cannot refuse.', 'Every pope who changed a discipline contradicted his predecessors.', 'Women could be ordained priests if the Church chose.'];
let askMode = 'ask', pickTimer = null;
function askSources(q) {
  if (q !== Pick.q || askMode !== Pick.mode) { const box = $('askQ'); if (box && box.value.trim() !== q) box.value = q; Pick.q = null; pickRefresh(true); }
  return { ctx: pickCtx(), ents: pickChosen() };
}
function sourcesHtml(ents, ctx, who) {
  return `<h2 class="sect-h">Texts given to ${who}</h2><div class="numgrid">${ents.map(e => `<a href="#n${esc(e.id)}">${esc(nlab(e.id))}</a>`).join('')}${ctx.ss.map(s => `<a href="#since-${s.id}">${esc(s.title)}</a>`).join('')}${ctx.ds.map(d => `<a href="#q-${d.id}">${esc(d.title)}</a>`).join('')}${(ctx.ts || []).map(t => `<a href="#thread-${t.id}">${esc(t.title)}</a>`).join('')}</div>`;
}
function renderAsk() {
  view.className = 'col';
  const check = askMode === 'check';
  const box = $('askQ');
  const prev = box ? box.value : Pick.q || (askLast && askLast.mode === askMode ? askLast.q : '');
  view.innerHTML = `<div class="eyebrow">Tool</div><h1 class="page-h">${check ? 'Check a statement' : 'Ask the collection'}</h1>
    <div class="chips" role="group" aria-label="Mode"><button class="chip" data-askmode="ask" aria-pressed="${!check}">Ask a question</button><button class="chip" data-askmode="check" aria-pressed="${check}">Check a statement</button></div>
    <p class="lede">${check
      ? 'For formation: write a statement, and an AI tests it against the most relevant texts in this collection. It distinguishes the senses the statement could bear, weighs the teaching each sense meets, and reads condemned propositions in the sense they were condemned (<a href="#reading">how</a>). It assesses statements, never persons, and is not a judgment of the Church.'
      : 'Ask a question, and an AI answers from the most relevant entries in this collection, citing each by number, and reading later teaching in continuity with earlier binding texts.'} Answers are written by AI; check every claim against the entries it cites.</p>
    <div class="askbox"><textarea id="askQ" aria-label="${check ? 'Statement to check' : 'Your question'}" placeholder="${check ? 'Write a statement to test, for example a claim about grace, the Church or a condemned proposition…' : 'Ask about a doctrine, a council, a condemned proposition… You can name texts too: n. 1839, DS 3074, LG 25, Matt 16:18'}">${esc(prev || '')}</textarea>
      <div class="row">${Sample ? `<button class="btn primary" id="askGo">${check ? 'Check' : 'Ask'}</button><button class="btn" id="askStop" hidden>Stop</button>` : ''}<button class="btn${Sample ? '' : ' primary'}" id="askCopy">Copy prompt for any AI</button><button class="btn" id="askDl">Download prompt</button><label class="askopt"><input type="checkbox" id="askLatin"${Pick.latin ? ' checked' : ''}> Include the Latin</label><span class="count" id="askNote" aria-live="polite"></span></div></div>
    <div class="examples" style="margin-top:.8rem">${(check ? CHECKS : EXAMPLES).map(x => `<button class="chip" data-example="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    ${Sample ? '' : `<p style="font-size:.9rem;color:var(--muted)">Opened in Claude, this page answers here. Anywhere else, "Copy prompt for any AI" copies the instructions, the reading rules and the texts listed below in full, with a link to each, so you can paste them into Claude, ChatGPT, Gemini or another AI client. The data is also published for programs: <a class="xref" href="${esc((SITE.url || '') + 'llms.txt')}">llms.txt</a>.</p>`}
    <div id="askOut">${askLast && askLast.mode === askMode && askLast.html ? askLast.html : ''}</div>
    <details class="askprev" id="askPrev"><summary>See the prompt</summary><textarea class="packet" readonly aria-label="The prompt"></textarea></details>
    <section class="pick" id="askPick" aria-label="Texts the AI will read"></section>`;
  view.querySelectorAll('[data-askmode]').forEach(b => b.onclick = () => { askMode = b.dataset.askmode; renderAsk(); });
  if (Sample) { $('askGo').onclick = runAsk; $('askStop').onclick = () => { if (askCtl) askCtl.abort(); }; }
  $('askCopy').onclick = copyAskPrompt;
  $('askDl').onclick = () => { const p = askPromptNow(); if (p) offerFile('denzinger-prompt.md', p); };
  $('askLatin').onchange = ev => { Pick.latin = ev.target.checked; store.set('denz:askLatin', Pick.latin ? '1' : '0'); if (Pick.latin) loadLatin(); fillPreview(); };
  if (Pick.latin) loadLatin();
  $('askPrev').addEventListener('toggle', fillPreview);
  $('askQ').addEventListener('input', () => { clearTimeout(pickTimer); pickTimer = setTimeout(() => pickRefresh(), 450); });
  pickEvents($('askPick'));
  if (Pick.mode !== askMode || Pick.q !== ($('askQ').value.trim())) { Pick.q = null; pickRefresh(true); } else renderPick();
  window.scrollTo(0, 0);
}
function askPromptNow() {
  const q = $('askQ').value.trim();
  if (!q) { $('askQ').focus(); return null; }
  const { ctx, ents } = askSources(q);
  return buildPrompt(q, ents, ctx, askMode, { full: true, latin: Pick.latin });
}
function fillPreview() {
  const d = $('askPrev');
  if (!d || !d.open) return;
  const q = $('askQ').value.trim();
  d.querySelector('textarea').value = q ? askPromptNow() : 'Write a question first.';
}
async function copyAskPrompt() {
  const p = askPromptNow();
  if (!p) return;
  const n = pickChosen().length, words = p.split(/\s+/).length;
  try { await navigator.clipboard.writeText(p); $('askNote').textContent = `Copied: ${fmt(n)} texts, about ${fmt(words)} words. Paste it into your AI client.`; }
  catch (err) {
    const d = $('askPrev'); d.open = true; fillPreview();
    const ta = d.querySelector('textarea'); ta.focus(); ta.select();
    $('askNote').textContent = 'Copying was blocked by the browser. The prompt is selected below: copy it from there.';
  }
  fillPreview();
}
async function runAsk() {
  const q = $('askQ').value.trim();
  if (!q) { $('askQ').focus(); return; }
  if (!Sample) { $('askNote').textContent = 'Answering here needs this page opened in Claude; copy the prompt instead.'; return; }
  const { ctx, ents } = askSources(q);
  const mode = askMode;
  const srcHtml = sourcesHtml(ents, ctx, 'Claude');
  const out = $('askOut');
  out.innerHTML = `<div class="answer"><div class="aiflag">Answer written by Claude from the texts listed below</div><div id="askText"><p class="status">Thinking…</p></div></div>${srcHtml}`;
  $('askGo').disabled = true; $('askStop').hidden = false; $('askNote').textContent = '';
  askCtl = new AbortController();
  const setText = t => { const el = $('askText'); if (el) el.innerHTML = mdLite(t); };
  try {
    const { text, truncated } = await Sample(buildPrompt(q, ents, ctx, mode, { latin: Pick.latin }), { signal: askCtl.signal, onText: ({ text }) => setText(text) });
    setText(text);
    if (truncated) $('askNote').textContent = 'The answer was cut short. Try a narrower question.';
  } catch (err) {
    const code = err && err.code;
    if (err && err.text) setText(err.text); else if (code !== 'cancelled') { const el = $('askText'); if (el) el.innerHTML = ''; }
    const msg = { not_granted: 'Asking was not allowed for this page.', sampling_disabled: 'Claude isn\'t available for this account.', rate_limited: 'Too many questions at once. Try again in a little while.', session_expired: 'Sign in to Claude again, then retry.', refused: 'Claude declined this question. Try rephrasing it.', prompt_too_large: 'Too much text for one question. Untick some texts below, or turn off the Latin.' }[code];
    if (code !== 'cancelled') $('askNote').textContent = msg || 'Something went wrong. Try again.';
  } finally {
    $('askGo').disabled = false; $('askStop').hidden = true;
    askLast = { q, mode, html: $('askOut') ? $('askOut').innerHTML : '' };
  }
}

/* ---------- feature check ---------- */
const sysResult = {};
function sysRows() {
  const has = !!(window.claude && typeof window.claude.use === 'function');
  const row = (name, ok, text, btn) => `<div><b>${name}</b><span><span class="${ok ? 'ok' : 'no'}">${ok ? 'Working' : 'Not available'}</span> · ${text}${sysResult[name] ? ` <br><small>${esc(sysResult[name])}</small>` : ''}</span>${btn || '<span></span>'}</div>`;
  return [
    row('Notes and saved', Marks.mode === 'cloud', Marks.mode === 'cloud' ? 'kept with your account and synced across devices' : (has ? 'kept in this browser only' : 'kept in this browser only; open the page in Claude to sync'), Marks.mode === 'cloud' ? '<button class="btn small" data-sys="notes">Test sync</button>' : ''),
    row('Ask', !!Sample, Sample ? 'answers use your Claude usage and ask permission the first time' : 'needs this page opened in Claude', ''),
    row('Downloads', !!Downloads, Downloads ? 'study packets download as files after you confirm' : 'packets are shown as text to copy instead', Downloads ? '<button class="btn small" data-sys="dl">Test download</button>' : ''),
    row('Reviews', Reviews.ready && Reviews.canWrite !== false, Reviews.ready ? (Reviews.canWrite === false ? 'you can read reviews but not add them' : 'you can mark items reviewed and comment') : (Reviews.failed || !has ? 'need this page opened in Claude' : 'loading'), ''),
  ].join('');
}
async function runSysCheck(which) {
  if (which === 'notes') {
    sysResult['Notes and saved'] = 'Testing…'; $('sysPanel').innerHTML = sysRows();
    try {
      const ref = Marks.col.doc('_sync-test');
      const stamp = Date.now();
      await ref.set({ b: false, note: 'sync test', t: stamp });
      const back = await ref.get();
      const val = back.exists ? back.data() : null;
      await ref.delete();
      sysResult['Notes and saved'] = val && val.t === stamp ? `Wrote, read back and removed a test note at ${new Date().toLocaleTimeString()}. Open this page on another device to see your notes there.` : 'The test note did not read back. Notes are kept in this browser.';
    } catch (err) { sysResult['Notes and saved'] = 'Your account refused the test write, so notes are kept in this browser only.'; Marks.mode = 'local'; }
  }
  if (which === 'dl') {
    try { await Downloads.save({ filename: 'denzinger-download-test.txt', data: 'This file confirms that downloads work from the Eodem Sensu reader.\n' }); sysResult['Downloads'] = 'Download accepted.'; }
    catch (err) { sysResult['Downloads'] = err && err.code === 'declined' ? 'You declined the test download.' : 'The download did not go through (' + (err && err.code || 'unknown') + ').'; }
  }
  const p = $('sysPanel'); if (p) p.innerHTML = sysRows();
}

/* ---------- about this edition ---------- */
function renderEdition() {
  view.className = 'col';
  const q = QUALITY;
  const nlink = n => { const e = byBase.get(n); return e ? `<a href="#n${esc(e.id)}">${n}</a>` : `<span>${n}</span>`; };
  const nb = n => { const prev = [...Array(5)].map((_, i) => byBase.get(n - 1 - i)).find(Boolean); return prev ? `<a href="#n${esc(prev.id)}" title="Nearest entry before">${n}</a>` : `<span>${n}</span>`; };
  view.innerHTML = `<div class="eyebrow">Notes</div><h1 class="page-h">About this edition</h1>
    <p class="lede">What this text is, how it was prepared, and what has and has not been checked.</p>
    ${PAGES ? `<h2 class="sect-h">This site</h2>
    <p>A static site with no accounts: nothing you save or write here leaves your browser. Saved entries and notes are kept in this browser only; use Saved and notes to download them as a study packet.${SITE.repo ? ` The source, the data files and the build scripts are on <a class="xref" href="https://github.com/${esc(SITE.repo)}" target="_blank" rel="noopener">GitHub</a>.` : ''}</p>
    <h2 class="sect-h">Corrections</h2>
    <p>Every Since 1950 item, disputed question, thread and hand-checked weight has a "Suggest a correction" link that opens an issue on GitHub with the item filled in.${SITE.repo ? ` You can also <a class="xref" href="https://github.com/${esc(SITE.repo)}/issues" target="_blank" rel="noopener">see the open issues</a>.` : ''}</p>` : `<h2 class="sect-h">Account features on this page</h2>
    <p style="font-size:.95rem;color:var(--muted)">These features use your Claude account. This panel shows whether each one is working for you right now.</p>
    <div class="sys" id="sysPanel">${sysRows()}</div>
    <h2 class="sect-h">Review progress</h2>
    <p style="font-size:.95rem;color:var(--muted)">Every Since 1950 item, disputed question, thread and hand-checked weight can be marked reviewed or flagged for correction, with comments. Reviews are shared with everyone who can open this page.</p>
    <div id="rvProgress">${reviewProgress()}</div>`}
    ${SITE.url ? `<h2 class="sect-h">Open data</h2>
    <p>Everything on this site can be downloaded as data, rebuilt with each change${SITE.built ? ` (last built ${esc(SITE.built)})` : ''}:</p>
    <div class="tips" style="font-size:.95rem">
      <div><a class="xref" href="${esc(SITE.url)}data/entries.json">entries.json</a> · every entry with its text, DS numbers, year, weight, grade, censure, cross-references and Roman Catechism chapters</div>
      <div><a class="xref" href="${esc(SITE.url)}data/crosswalk.csv">crosswalk.csv</a> · old and DS numbers, with how each pair was matched</div>
      <div><a class="xref" href="${esc(SITE.url)}data/weights.csv">weights.csv</a> · the hand-checked weight ranges and their notes</div>
      <div><a class="xref" href="${esc(SITE.url)}data/latin.json">latin.json</a> · the Latin text by DS number; passages that agree word for word with the 1911 printed edition say so</div>
      <div><a class="xref" href="${esc(SITE.url)}data/roman-catechism.json">roman-catechism.json</a> and <a class="xref" href="${esc(SITE.url)}data/guides.json">guides.json</a> · the Roman Catechism map and the guides</div>
    </div>
    <p style="font-size:.95rem;color:var(--muted)">The English translation's copyright status is uncertain; the data files carry the same text as the site.</p>` : ''}
    <h2 class="sect-h">The text</h2>
    <p>The English translation of Denzinger's Enchiridion with the older numbering (before the 32nd edition of 1963), as published on patristica.net and archived from catecheticsonline.com. It covers ${fmt(ENTRIES.length)} entries from the creeds to Pius XII, with an appendix numbered from 5000.</p>
    <h2 class="sect-h">Supplement</h2>
    <p>${ENTRIES.filter(e => e.sup).length} entries were added for decrees of Constance and Basel that the collection leaves out, for papal acts of Florence and Trent that its older numbering omits, and for the contemporary witnesses to the Synod of Sutri (1046). Haec Sancta, Moyses vir Dei and the bulls of union with the Syrians and with the Chaldeans and Maronites are translated for this site from the Latin; Pius IV's bull confirming Trent is Waterworth's translation (1848); several letters are translations contributed to the site; the rest are summaries written for this site, with links to full texts. Each carries a hand-checked grade explaining its standing.</p>
    <h2 class="sect-h">Numbers not found</h2>
    <p>${(q.missing || []).length} numbers in the main sequence have no entry of their own. Some are gaps in the printed edition, where one entry covers several numbers; others may have been merged with a neighbor when the text was scanned. Each link opens the nearest entry before it.</p>
    <div class="numgrid">${(q.missing || []).map(nb).join('')}</div>
    <h2 class="sect-h">Numbers printed twice</h2>
    <p>These numbers appear twice, usually because the edition gives two versions of the same text (for example a Latin and a Greek version of a canon). Both are kept; the second is linked as the same number.</p>
    <div class="numgrid">${(q.dups || []).map(n => nlink(parseInt(n, 10))).join('')}</div>
    <h2 class="sect-h">Greek passages left out</h2>
    <p>The source marks ${(q.greek || []).length} places where Greek text was deleted. The Latin page of the same site leaves the Greek out as well, so these gaps remain; the Latin version is shown where the edition prints one.</p>
    <div class="numgrid">${(q.greek || []).map(id => `<a href="#n${esc(id)}">${esc(dispId(id))}</a>`).join('')}</div>
    <h2 class="sect-h">Corrections</h2>
    <p>${fmt(q.fixes || 0)} scanning errors were corrected automatically and conservatively (words split or run together, broken hyphenation). Examples: ${(q.fixSamples || []).slice(0, 6).map(esc).join('; ')}. Spelling, archaic forms and the translator's bracketed insertions are left as printed.</p>
    <p>Two errors in the source's headings were corrected by hand: entries 899–929 (Trent on penance and extreme unction) were labeled Session XIII and belong to Session XIV of 25 November 1551; and the heading for Julius III, printed twice, is shown once.</p>
    <h2 class="sect-h">Labels and indexes</h2>
    <p>Kinds of text, censure grades and Scripture references are detected by rules from the wording and structure of each entry. Weights were first assigned the same way, then checked by hand: ${(() => { const n = ENTRIES.filter(e => !e.sup && e.cur !== null).length, t = ENTRIES.filter(e => !e.sup).length; return `${fmt(n)} of ${fmt(t)} entries (${Math.round(100 * n / t)}%) now carry a grade set by hand, range by range (${fmt(CURATED.length)} ranges, each with a short note on why)${n < t ? '; the rule-based label remains elsewhere' : ''}`; })()}. A grade covers a whole range, so a single entry inside it can deserve a finer note; flag one in the review panel if so. They are a reading aid, not an official classification.</p>
    <h2 class="sect-h">Cross-references and dates</h2>
    <p>"Cited by" lists the entries whose text points to an entry by number (${fmt(ENTRIES.filter(e => e.citedBy.length).length)} entries are cited this way). Dates on the timeline and in <code>year:</code> searches come from the heading of each text where it prints a year (${fmt(ENTRIES.filter(e => e.yearExact).length)} entries), and otherwise from the first year of the pontificate or council. The Roman Catechism chapters are matched to entries by topic for this site.</p>
    <h2 class="sect-h">What was checked in the guides</h2>
    <div class="tips" style="font-size:.95rem">
      <div>Every Denzinger number cited in the doctrinal threads, Since 1950 and the disputed questions was checked against the text of this collection, and several notes were corrected against it.</div>
      <div>Every official-text link in Since 1950 was opened and its title and date confirmed on 13 October 2026. For five items (Donum Veritatis, the Rosmini note, the 1998 commentary, the 1974 declaration and the 2025 diaconate report) the summary was also checked against the text. The other summaries are condensed readings that have not been re-checked line by line.</div>
      <div>The guides follow the hermeneutic of continuity, and say where others see a break. Use the official texts before citing.</div>
    </div>
    <h2 class="sect-h">Old and new numbering</h2>
    <p>Every entry shows its Denzinger-Schönmetzer (DS) number where one could be found, read from the Latin page of the same site, which prints both numbers. ${(() => { const st = cwStats(); return `${fmt(st.exact)} pairs are printed there; ${st.series} are inferred from the neighboring entries and marked as inferred; ${st.checked} were matched by hand; ${fmt(st.none)} entries have no number on that page.`; })()} The Latin text shown under entries is that page's text, unchecked. <a class="xref" href="#concordance">Open the table</a>.</p>
    <h2 class="sect-h">Migne references</h2>
    <p>Citations of Migne's Patrologia (MG and ML) link to the volume on patristica.net's Greek and Latin indexes. The Greek index's volume addresses were confirmed; the Latin ones follow the same pattern but were not checked.</p>`;
  window.scrollTo(0, 0);
}


/* ---------- concordance ---------- */
const CW = { f: '', sort: 'old' };
function cwStats() {
  const main = ENTRIES.filter(e => !e.sup);
  return { total: main.length, exact: main.filter(e => e.ds.length && !e.dsHow).length, series: main.filter(e => e.dsHow === 'series').length, checked: main.filter(e => e.dsHow === 'checked').length, none: main.filter(e => !e.ds.length).length, notes: main.filter(e => !e.ds.length && e.weight === 'note').length };
}
function cwRow(e, d) {
  const h = DS_HOW[e.dsHow];
  return `<a class="cwr${e.ds.length ? '' : ' no'}" href="#n${esc(e.id)}"><span class="o">${esc(dispId(e.id))}</span><span class="d">${e.ds.length ? esc(d !== undefined ? d : dsRange(e.ds)) : '—'}</span><span class="t">${h ? `<em>${h[0]}</em> · ` : ''}${esc((e.topic || e.src || e.paras[0] || '').replace(/\s+/g, ' ').slice(0, 90))}</span></a>`;
}
function cwLookup(q) {
  q = q.trim(); if (!q) return '';
  const d = dsQuery(q) ?? (/^\d{1,4}$/.test(q) && +q > 2400 && +q < 5000 ? +q : null);
  if (d !== null) {
    const hits = byDS.get(d) || [];
    if (hits.length) return `DS ${d} = ${hits.map(e => `<a class="xref" href="#n${esc(e.id)}"><b>${esc(nlab(e.id))}</b></a>${e.dsHow ? ` (${DS_HOW[e.dsHow][0]})` : ''}`).join(', ')} in the older numbering.`;
    const nb = dsNearest(d);
    return `DS ${d} has no counterpart in this collection; it is a text the 1963 edition added, or one this translation leaves out.${nb.length ? ` Nearest: ${nb.map(nbLink).join('; ')}.` : ''}`;
  }
  const e = numberQuery(q);
  if (!e) return 'Not a number in this collection. Type an old number (1839) or a new one after DS (DS 3074).';
  if (e.sup) return `<a class="xref" href="#n${esc(e.id)}">${esc(nlab(e.id))}</a> is a supplement entry and has no Denzinger number.`;
  if (!e.ds.length) { const nb = dsNeighbors(e); return `<a class="xref" href="#n${esc(e.id)}"><b>${esc(nlab(e.id))}</b></a> has no number on the Latin page.${nb.length ? ` Nearest: ${nb.map(nbLink).join('; ')}.` : ''}`; }
  return `<a class="xref" href="#n${esc(e.id)}"><b>${esc(nlab(e.id))}</b></a> = <b>${esc(dsText(e))}</b>${e.dsHow ? ` (${DS_HOW[e.dsHow][0]})` : ''}.`;
}
function cwTable() {
  const keep = e => !e.sup && (!CW.f || (CW.f === 'none' ? !e.ds.length : e.dsHow === CW.f));
  let html = '';
  if (CW.sort === 'ds') {
    const rows = [];
    for (const e of ENTRIES) if (keep(e)) for (const d of e.ds) rows.push([+d, e, d]);
    rows.sort((a, b) => a[0] - b[0] || a[1].k - b[1].k);
    let band = -1;
    for (const [v, e, d] of rows) {
      const b = Math.floor(v / 500);
      if (b !== band) { html += `<div class="cwh">DS ${b * 500 || 1}–${b * 500 + 499}</div>`; band = b; }
      html += cwRow(e, d);
    }
  } else {
    let er = null;
    for (const e of ENTRIES) {
      if (!keep(e)) continue;
      if (e.era !== er) { er = e.era; html += `<div class="cwh">${esc(er.name)}${er.dates ? ` <span>${esc(er.dates)}</span>` : ''}</div>`; }
      html += cwRow(e);
    }
  }
  return html || '<p class="empty">Nothing to show.</p>';
}
function renderConcordance() {
  view.className = 'col';
  const st = cwStats();
  const chip = (f, label, n) => `<button class="chip" data-cwf="${f}" aria-pressed="${CW.f === f}">${label}<span>${fmt(n)}</span></button>`;
  view.innerHTML = `<div class="eyebrow">Index</div><h1 class="page-h">Old and new numbers</h1>
    <p class="lede">This site uses the older Denzinger numbers, from before the 32nd edition of 1963. Most books now cite the numbers of Denzinger-Schönmetzer (DS), which Denzinger-Hünermann (DH) keeps unchanged for the same texts, so a DS number is also its DH number. DH numbers its texts after 1963 from 4000 on; this site does not give those, since it cites later documents by their own articles (<code>LG 25</code>). Each entry below is paired with its DS number, and the Latin text can be shown under any entry.</p>
    <form class="cmpbar" id="cwForm"><input id="cwQ" aria-label="Look up a number" placeholder="1839, or DS 3074"><button class="btn small primary" type="submit">Look up</button></form>
    <div class="jump" id="cwOut" hidden></div>
    <div class="tips" style="font-size:.92rem">
      <div><b>${fmt(st.exact)}</b> of ${fmt(st.total)} entries are paired exactly as the Latin page of patristica.net prints them.</div>
      <div><b>${fmt(st.series)}</b> are inferred: the Latin page gives the text without the old number, so the pair follows from the entries on either side. <b>${st.checked}</b> were matched by hand where the page is confusing.</div>
      <div><b>${fmt(st.none)}</b> have no number on the Latin page${st.notes ? `, ${st.notes} of them editorial notes` : ''}. The page leaves some texts out, and gives no Greek. Each such entry shows its nearest numbered neighbors.</div>
      <div>Numbers DS added in 1963, mostly texts this translation does not contain, have no counterpart here.</div>
    </div>
    <h2 class="sect-h">The table</h2>
    <div class="chips" style="margin-bottom:.6rem">${chip('', 'All', st.total)}${chip('series', 'Inferred', st.series)}${chip('checked', 'Matched by hand', st.checked)}${chip('none', 'No DS number', st.none)}</div>
    <div class="chips" style="margin-bottom:1rem"><button class="chip" data-cws="old" aria-pressed="${CW.sort === 'old'}">In the order of this collection</button><button class="chip" data-cws="ds" aria-pressed="${CW.sort === 'ds'}">In DS order</button></div>
    <div class="cwt"><div class="cwr hd"><span class="o">Old</span><span class="d">DS</span><span class="t">Topic</span></div><div id="cwBody">${cwTable()}</div></div>`;
  $('cwForm').onsubmit = ev => { ev.preventDefault(); const o = $('cwOut'); o.innerHTML = cwLookup($('cwQ').value); o.hidden = !o.innerHTML; };
  window.scrollTo(0, 0);
}

/* ---------- routing ---------- */
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
function setView(v) {
  state.view = v;
  $('savedBtn').setAttribute('aria-pressed', v === 'saved');
}
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  let m;
  Marks.editing = null; Cite.open = null; stopSpeech();
  if (SEALED && (h === 'sealed' || (!UNSEALED && (h.startsWith('sealdoc/') || SEALED_TARGETS.has(h.replace(/-(gate|sources)$/, '')))))) {
    setView('sealed'); highlightTerms = []; renderSealed(h); window.scrollTo(0, 0);
  } else if (SEALED && UNSEALED && h.startsWith('sealdoc/')) {
    setView('sealed'); highlightTerms = []; renderSealedDoc(h.slice(8)); window.scrollTo(0, 0);
  } else if ((m = h.match(/^n(.+)$/)) && byId.has(m[1])) {
    const e = byId.get(m[1]); state.era = e.era; setView('read'); renderEra(e.era, e.id);
  } else if ((m = h.match(/^e(\d+)$/)) && ERAS[+m[1]]) {
    state.era = ERAS[+m[1]]; setView('read'); renderEra(state.era, null);
  } else if (h === 'coverage') {
    setView('coverage'); highlightTerms = []; renderCoverage();
  } else if (h === 'library') {
    setView('library'); highlightTerms = []; renderLibrary();
  } else if (h.startsWith('source-') && SOURCES.has(h.slice(7))) {
    setView('source'); highlightTerms = []; renderSource(h.slice(7));
  } else if (h === 'since' || h.startsWith('since-')) {
    setView('since'); highlightTerms = []; renderSince(h.startsWith('since-') ? h.slice(6) : null);
  } else if (h === 'disputed' || h.startsWith('q-')) {
    setView('disputed'); highlightTerms = []; if (h.startsWith('q-')) state.dispCat = ''; renderDisputed(h.startsWith('q-') ? h.slice(2) : null);
  } else if (h === 'threads') {
    setView('threads'); highlightTerms = []; renderThreads();
  } else if ((m = h.match(/^thread-([a-z-]+)$/)) && THREADS.find(t => t.id === m[1])) {
    setView('thread'); highlightTerms = []; renderThread(THREADS.find(t => t.id === m[1]));
  } else if (h === 'weights') {
    setView('weights'); renderWeights();
  } else if ((m = h.match(/^weight-([a-z-]+)$/)) && WEIGHTS[m[1]]) {
    state.weight = m[1]; state.kind = ''; state.query = ''; state.topic = null; state.period = 0; state.limit = 60; qInput.value = '';
    setView('search'); renderResults(); window.scrollTo(0, 0);
  } else if ((m = h.match(/^doc-([A-Z]+)$/)) && DOCS.has(m[1])) {
    state.era = DOCS.get(m[1])[0].era; setView('read'); renderDoc(m[1]);
  } else if (h === 'hermeneutics' || h.startsWith('herm-')) {
    setView('hermeneutics'); highlightTerms = []; renderHermeneutics(h.startsWith('herm-') ? h.slice(5) : null);
  } else if (h === 'continuity' || /^cont-[A-Za-z0-9-]+$/.test(h)) {
    setView('continuity'); highlightTerms = []; renderContinuity(h === 'continuity' ? null : h);
  } else if ((m = h.match(/^case-([A-D]\d)(?:-(gate|sources))?$/)) && CASE_BY_ID.has(m[1])) {
    const c = CASE_BY_ID.get(m[1]);
    setView('case'); highlightTerms = []; renderCase(c.id);
    if ((m[2] === 'gate' && c.hard_gate) || (m[2] === 'sources' && c.evidence_reviews?.length)) scrollToTarget('case-' + m[2]);
  } else if ((m = h.match(/^cp-(.+)$/)) && PROP_INDEX.has(m[1])) {
    setView('case'); highlightTerms = []; renderCase(PROP_INDEX.get(m[1])[0].id); scrollToTarget('cp-' + m[1]);
  } else if (h === 'checked') {
    setView('checked'); highlightTerms = []; renderChecked();
  } else if (h === 'reading') {
    setView('reading'); highlightTerms = []; renderReading();
  } else if (h === 'ask') {
    setView('ask'); highlightTerms = []; renderAsk();
  } else if (h === 'compare' || h.startsWith('cmp-')) {
    setView('compare'); highlightTerms = [];
    const parts = h.startsWith('cmp-') ? h.slice(4).split('~').map(decId) : [state.cmpA, null];
    renderCompare(parts[0] || null, parts[1] || null);
  } else if (h === 'edition') {
    setView('edition'); renderEdition();
  } else if (h === 'concordance') {
    setView('concordance'); highlightTerms = []; renderConcordance();
  } else if (h === 'scripture') {
    setView('scripture'); renderScripture();
  } else if ((m = h.match(/^book-(\d+)$/)) && BOOKS[+m[1]]) {
    setView('book'); renderBook(BOOKS[+m[1]]);
  } else if (h === 'topics') {
    state.topic = null; setView('topics'); highlightTerms = []; renderTopics(''); window.scrollTo(0, 0);
  } else if (h === 'saved') {
    setView('saved'); highlightTerms = []; renderSaved(); window.scrollTo(0, 0);
  } else if ((m = h.match(/^kind-([a-z]+)$/)) && KIND_LABEL[m[1]]) {
    state.weight = '';
    state.kind = m[1]; state.query = ''; state.topic = null; state.limit = 60; qInput.value = '';
    setView('search'); renderResults(); window.scrollTo(0, 0);
  } else if (h === 'catechism' || h.startsWith('rc-')) {
    setView('catechism'); highlightTerms = []; renderCatechism(h.startsWith('rc-') ? h.slice(3) : null);
  } else if (h === 'timeline') {
    setView('timeline'); highlightTerms = []; renderTimeline();
  } else if (h === 'results' && (state.query.trim() || state.topic || state.kind || state.weight)) {
    setView('search'); renderResults(); window.scrollTo(0, 0);
  } else {
    setView('home'); state.era = null; highlightTerms = []; renderHome(); window.scrollTo(0, 0);
  }
  markRail();
  announceView(h);
}
/* after each change of view: name the page in the title, and move focus to it so a screen reader follows */
let routedOnce = false;
function announceView(h) {
  const h1 = view.querySelector('h1');
  const name = h1 ? h1.textContent.trim().replace(/\s+/g, ' ') : '';
  const ent = h.startsWith('n') ? document.getElementById(h) : null;
  document.title = (ent ? nlab(h.slice(1)) + ' · ' : '') + (name && state.view !== 'home' ? name + ' · ' : '') + 'Eodem Sensu';
  const first = !routedOnce; routedOnce = true;
  if (first || document.activeElement === qInput || (document.activeElement && view.contains(document.activeElement) && state.view === 'search')) return;
  const target = ent || h1;
  if (target) { target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); }
}

let tmr = null;
qInput.addEventListener('input', () => {
  clearTimeout(tmr);
  tmr = setTimeout(() => {
    state.query = qInput.value; state.topic = null; state.limit = 60;
    if (!state.query.trim()) { highlightTerms = []; if (state.view === 'search' && !state.kind && !state.weight) go('#home'); else if (state.view === 'search') route(); return; }
    if (location.hash !== '#results') location.hash = '#results'; else route();
  }, 140);
});
qInput.addEventListener('keydown', ev => {
  if (ev.key === 'Enter') {
    const e = numberQuery(qInput.value);
    if (e) { ev.preventDefault(); clearTimeout(tmr); qInput.blur(); go('#n' + e.id); }
  } else if (ev.key === 'Escape') {
    qInput.value = ''; state.query = ''; state.kind = ''; state.weight = ''; highlightTerms = []; qInput.blur();
    if (state.view === 'search') go('#home');
  }
});
document.addEventListener('keydown', ev => {
  if (ev.key === '/' && document.activeElement !== qInput && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
    ev.preventDefault(); qInput.focus(); qInput.select();
  }
});

async function copy(text, okMsg, fallbackEl) {
  try { await navigator.clipboard.writeText(text); toast(okMsg); }
  catch (_) {
    if (fallbackEl) {
      const sel = window.getSelection(), r = document.createRange();
      r.selectNodeContents(fallbackEl); sel.removeAllRanges(); sel.addRange(r);
      toast('Selected. Press Ctrl+C to copy');
    } else toast(text);
  }
}
view.addEventListener('click', async ev => {
  const t = ev.target;
  let el;
  if ((el = t.closest('[data-period]'))) { state.period = +el.dataset.period; state.limit = 60; renderResults(); return; }
  if ((el = t.closest('[data-kind]'))) { state.kind = el.dataset.kind; state.limit = 60; if (!state.query.trim() && !state.kind) { go('#home'); return; } renderResults(); return; }
  if ((el = t.closest('[data-rv-open]'))) { const k = el.dataset.rvOpen; const prev = Reviews.editing; Reviews.editing = k; if (prev && prev !== k) { const pe = document.querySelector(`[data-review-key="${CSS.escape(prev)}"]`); if (pe) pe.innerHTML = reviewInner(prev); } const box = el.closest('[data-review-key]'); box.innerHTML = reviewInner(k); const ta = $('rvText'); if (ta) ta.focus(); return; }
  if ((el = t.closest('[data-rv-cancel]'))) { const k = Reviews.editing; Reviews.editing = null; const box = el.closest('[data-review-key]'); if (box && k) box.innerHTML = reviewInner(k); return; }
  if ((el = t.closest('[data-rv-more]'))) { Reviews.open.add(el.dataset.rvMore); el.closest('[data-review-key]').innerHTML = reviewInner(el.dataset.rvMore); return; }
  if ((el = t.closest('[data-rv-save]'))) {
    const k = el.dataset.rvSave, box = el.closest('[data-review-key]');
    const st = (box.querySelector('input[name="rvst"]:checked') || {}).value || 'reviewed';
    const txt = ($('rvText') || {}).value || '';
    el.disabled = true;
    try { await Reviews.save(k, st, txt.trim()); Reviews.editing = null; toast(st === 'correction' ? 'Flagged for correction' : 'Marked as reviewed'); }
    catch (err) { el.disabled = false; Reviews.canWrite = false; toast('You can read reviews here but not add them.'); }
    box.innerHTML = reviewInner(k);
    return;
  }
  if ((el = t.closest('[data-sys]'))) { runSysCheck(el.dataset.sys); return; }
  if ((el = t.closest('[data-example]'))) { $('askQ').value = el.dataset.example; pickRefresh(); if (Sample) runAsk(); else $('askQ').focus(); return; }
  if ((el = t.closest('[data-dl-thread]'))) { const th = THREADS.find(x => x.id === el.dataset.dlThread); offerFile(`${th.title.replace(/[^A-Za-z0-9]+/g, '-').replace(/-+$/, '')}-thread.md`, threadPacket(th)); return; }
  if ((el = t.closest('[data-dl-saved]'))) { offerFile('denzinger-study-packet.md', savedPacket()); return; }
  if ((el = t.closest('[data-latin]'))) {
    const id = el.dataset.latin;
    if (Latin.flip.has(id)) Latin.flip.delete(id); else Latin.flip.add(id);
    refreshEntry(id); return;
  }
  if ((el = t.closest('[data-cwf],[data-cws]'))) {
    if (el.dataset.cwf !== undefined) CW.f = el.dataset.cwf; else CW.sort = el.dataset.cws;
    const y = window.scrollY; renderConcordance(); window.scrollTo(0, y); return;
  }
  if ((el = t.closest('[data-latin-mode]'))) {
    const anchor = [...document.querySelectorAll('.entry')].find(x => x.getBoundingClientRect().bottom > 80);
    setLatinMode(el.dataset.latinMode);
    if (state.view === 'read' || state.view === 'source') {
      route();
      if (anchor) { const n = document.getElementById(anchor.id); if (n) { n.scrollIntoView({ block: 'start' }); window.scrollBy(0, -(document.querySelector('.top').offsetHeight + 12)); } }
    }
    markRail();
    toast({ off: 'Latin hidden', under: 'Latin shown below each entry', side: 'Latin shown side by side' }[Latin.mode]); return;
  }
  if ((el = t.closest('[data-print]'))) { window.print(); return; }
  if ((el = t.closest('[data-citep]'))) { const id = el.dataset.citep; const prev = Cite.open; Cite.open = prev === id ? null : id; if (prev && prev !== id) refreshEntry(prev); refreshEntry(id); return; }
  if ((el = t.closest('[data-copycite]'))) { const span = el.parentElement.querySelector('.cpt'); copyRich(span.innerHTML, 'Citation copied', span); return; }
  if ((el = t.closest('[data-latin-all]'))) {
    setLatinAll(!Latin.all);
    if (state.view === 'compare') route();
    else if (state.view === 'read' || state.view === 'source') { document.querySelectorAll('.entry').forEach(x => refreshEntry(x.id.slice(1))); el.setAttribute('aria-pressed', Latin.all); el.textContent = Latin.all ? 'Hide Latin' : 'Show Latin'; }
    toast(Latin.all ? 'Latin shown under each entry' : 'Latin hidden'); return;
  }
  if ((el = t.closest('[data-cmp]'))) {
    const id = el.dataset.cmp;
    if (!state.cmpA || state.cmpA === id) { state.cmpA = state.cmpA === id ? null : id; refreshEntry(id); toast(state.cmpA ? `Picked ${nlab(id)}. Choose Compare on a second entry.` : 'Compare cleared'); return; }
    const a = state.cmpA; state.cmpA = null; go(`#cmp-${encId(a)}~${encId(id)}`); return;
  }
  if ((el = t.closest('[data-chk]'))) { CHK.g = el.dataset.chk; const y = window.scrollY; renderChecked(); window.scrollTo(0, y); return; }
  if ((el = t.closest('[data-level]'))) { state.sinceLevel = el.dataset.level; renderSince(null); return; }
  if ((el = t.closest('[data-cat]'))) { state.dispCat = el.dataset.cat; renderDisputed(null); return; }
  if ((el = t.closest('[data-cf]'))) { CF[el.dataset.cf] = el.dataset.cfv; el.parentNode.querySelectorAll('[data-cf]').forEach(b => b.setAttribute('aria-pressed', b === el)); $('cfList').innerHTML = caseList(); return; }
  if ((el = t.closest('[data-case-listen]'))) {
    if (speaking) { stopSpeech(); el.textContent = 'Listen'; el.setAttribute('aria-pressed', 'false'); return; }
    const u = new SpeechSynthesisUtterance(caseAudioText(CASE_BY_ID.get(el.dataset.caseListen))); u.lang = 'en';
    u.onend = () => { speaking = null; el.textContent = 'Listen'; el.setAttribute('aria-pressed', 'false'); };
    speaking = u; speechSynthesis.speak(u); el.textContent = 'Stop'; el.setAttribute('aria-pressed', 'true'); return;
  }
  if ((el = t.closest('[data-case-copy]'))) { try { await navigator.clipboard.writeText(caseAudioText(CASE_BY_ID.get(el.dataset.caseCopy))); toast('Listening script copied'); } catch (_) { toast('Copying is not allowed here'); } return; }
  if ((el = t.closest('[data-topic]'))) { state.topic = el.dataset.topic; state.query = ''; state.kind = ''; qInput.value = ''; highlightTerms = []; go('#results'); return; }
  if ((el = t.closest('[data-go]'))) { go(el.dataset.go); return; }
  if ((el = t.closest('[data-save]'))) { const id = el.dataset.save; const m = Marks.get(id); await Marks.set(id, { b: !(m && m.b) }); refreshEntry(id); toast(m && m.b ? 'Removed from saved' : 'Saved'); return; }
  if ((el = t.closest('[data-note]'))) { const id = el.dataset.note; Marks.editing = id; refreshEntry(id); return; }
  if ((el = t.closest('[data-note-cancel]'))) { const id = Marks.editing; Marks.editing = null; if (id) refreshEntry(id); return; }
  if ((el = t.closest('[data-note-save]'))) { const id = el.dataset.noteSave; const txt = ($('noteText') || {}).value || ''; Marks.editing = null; await Marks.set(id, { note: txt.trim() }); refreshEntry(id); toast(txt.trim() ? 'Note saved' : 'Note removed'); return; }
  if ((el = t.closest('[data-note-del]'))) { const id = el.dataset.noteDel; Marks.editing = null; await Marks.set(id, { note: '' }); refreshEntry(id); toast('Note deleted'); return; }
  if ((el = t.closest('[data-link]'))) { const e = byId.get(el.dataset.link); copy(pageUrl(e), 'Link copied'); return; }
  if ((el = t.closest('[data-cite],[data-copy]'))) {
    const e = byId.get(el.dataset.cite || el.dataset.copy);
    const text = el.dataset.cite ? citation(e) : `${e.paras.join('\n\n')}\n\n— ${citation(e)}`;
    copy(text, el.dataset.cite ? 'Citation copied' : 'Text copied', el.closest('.entry').querySelector('.body'));
  }
});
view.addEventListener('change', ev => {
  if (ev.target.id === 'wsel') { state.weight = ev.target.value; state.limit = 60; if (!state.query.trim() && !state.weight && !state.kind) { go('#home'); return; } renderResults(); }
});
$('savedBtn').onclick = () => { closeNav(); go('#saved'); };
$('brand').onclick = ev => { ev.preventDefault(); qInput.value = ''; state.query = ''; state.kind = ''; closeNav(); go('#home'); };

function openNav() { document.body.classList.add('nav-open'); $('menuBtn').setAttribute('aria-expanded', 'true'); }
function closeNav() { document.body.classList.remove('nav-open'); $('menuBtn').setAttribute('aria-expanded', 'false'); }
$('menuBtn').onclick = () => document.body.classList.contains('nav-open') ? closeNav() : openNav();
$('scrim').onclick = closeNav;

let toastT = null;
function toast(msg) { const el = $('toast'); el.textContent = msg; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 2000); }

window.addEventListener('hashchange', route);
buildRail();
Marks.loadLocal();
updateSavedCount();
try {
  const sp = new URLSearchParams(location.search);
  const q0 = sp.get('q');
  if (q0 && q0.trim()) {
    history.replaceState(null, '', location.pathname + '#results');
    qInput.value = q0; state.query = q0;
    const e0 = numberQuery(q0); if (e0) history.replaceState(null, '', location.pathname + '#n' + e0.id);
  }
} catch (_) {}
route();
if (PAGES && 'serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
(async () => {
  try {
    if (!window.claude || typeof window.claude.use !== 'function') return;
    const [db, user, smp, dl] = await Promise.all(['db', 'user', 'sample', 'downloads'].map(n => window.claude.use(n).catch(() => null)));
    Sample = smp; Downloads = dl;
    if (db) { Marks.init(db, user); Reviews.init(db, user); } else { Reviews.failed = true; refreshReviews(); }
    if (state.view === 'edition') renderEdition();
    if (state.view === 'ask' && $('askNote')) $('askNote').textContent = Sample ? '' : 'Asking isn\'t available in this view.';
  } catch (_) {}
})();
})();
