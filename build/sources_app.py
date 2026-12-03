"""The source library: a second site, published at sources/, for reading the collection's texts whole.

The Denzinger reader at the site root is for finding, weighing and comparing passages. The source library
is for reading: each catalogued document from beginning to end, each section of the Enchiridion in order,
the Latin beside the English where the collection has it, and the list of printed source editions.
It is built from the same data files in the same run, so the two sites never disagree.

Output (all under <out>/sources/):
  index.html, app.js, app.css, sw.js, manifest.webmanifest
  data/catalog.json      documents, Enchiridion sections and source editions, without their texts
  data/text/<n>.json     the entries of Enchiridion section n, in order, with any Latin; loaded when read
"""
import json
import os
import re
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(os.path.dirname(HERE), 'src', 'data')
SRC = os.path.join(os.path.dirname(HERE), 'src', 'sources')

DOC_FIELDS = ('id', 'title', 'issuer', 'genre', 'date', 'year', 'yearExact', 'collection', 'coverage',
              'translation', 'textVerification', 'rights', 'summary', 'totalSections')


def _write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)


def _read(name):
    with open(os.path.join(SRC, name), encoding='utf-8') as f:
        return f.read()


def _dump(o):
    return json.dumps(o, ensure_ascii=False, separators=(',', ':'))


def _latin_for(entry, latin):
    """The Latin of an entry, by its DS numbers, as the Latin data file gives it."""
    parts = [latin[n] for n in entry.get('ds', []) if isinstance(latin.get(n), str) and latin[n].strip()]
    return '\n\n'.join(dict.fromkeys(parts)) or None


def catalog(d, order):
    """Everything the library lists, without the texts themselves."""
    by_id = {e['id']: e for e in d['entries']}
    pos = {eid: k for k, eid in enumerate(order)}
    eras = d['eras']
    docs = []
    for r in d['library']['records']:
        if r['grouping'] != 'catalogued':
            continue  # inferred groups are read as sections of the Enchiridion, not as documents
        ids = sorted(r['entryIds'], key=pos.__getitem__)
        doc = {k: r[k] for k in DOC_FIELDS if r.get(k) not in (None, '', [])}
        doc['review'] = r['review'].get('status')
        doc['links'] = [{'url': l['url'], 'label': l.get('label') or 'Source', 'language': l.get('language', '')}
                        for l in r.get('sourceLinks', [])]
        doc['entries'] = [[eid, by_id[eid]['era']] for eid in ids]
        docs.append(doc)
    docs.sort(key=lambda x: (x.get('year') or 0, x['title']))
    sections = []
    for k, er in enumerate(eras):
        ids = [e['id'] for e in d['entries'] if e['era'] == k]
        if ids:
            sections.append({'n': k, 'name': er['name'], 'dates': er.get('dates', ''), 'year': er.get('year'),
                             'count': len(ids), 'first': ids[0], 'last': ids[-1]})
    return {'docs': docs, 'sections': sections}


def section_texts(d):
    latin = d['latin']
    out = {}
    for e in d['entries']:
        row = {'id': e['id'], 'text': e['text']}
        for k in ('topic', 'source'):
            if e.get(k):
                row[k] = e[k]
        if e.get('ds'):
            row['ds'] = e['ds']
        la = _latin_for(e, latin)
        if la:
            row['la'] = la
        row['doc'] = d['library']['entryMap'][e['id']]
        out.setdefault(e['era'], []).append(row)
    return out


def build_sources(d, order, out, url, built, editions, head):
    """Write the source library into <out>/sources/. Returns the number of files written."""
    root = os.path.join(out, 'sources')
    cat = catalog(d, order)
    cat['editions'] = editions
    cat['built'] = built
    cat['reader'] = '../'
    texts = section_texts(d)
    full, index, shelf = load_fulltexts(), load_index(), load_shelf()
    smap = load_shelf_map()
    problems = check_complete(d, full, index, shelf) + check_shelf_map(smap, shelf, {e['id'] for e in d['entries']})
    attach_places(texts, smap, cat)
    scans = load_scans()
    problems += check_scans(scans, shelf, {e['id'] for e in d['entries']})
    if problems:
        raise SystemExit('The source library has problems; nothing was built:\n  ' + '\n  '.join(problems))
    nfull = publish_complete(root, cat, full, index, shelf)
    nfull += publish_scans(root, cat, texts, scans)
    for n, rows in texts.items():
        _write(os.path.join(root, 'data', 'text', f'{n}.json'), _dump(rows))
    _write(os.path.join(root, 'data', 'catalog.json'), _dump(cat))
    app_js = _read('app.js')
    app_css = _read('app.css')
    shell = _read('shell.html')
    lib_url = url + 'sources/' if url else ''
    title = 'Source Library · Eodem Sensu'
    desc = ('Read the documents of the Eodem Sensu collection whole: councils, popes and the Enchiridion in order, '
            'with the Latin beside the English and the printed source editions.')
    page = (head(title, desc, lib_url, '', '<link rel="stylesheet" href="app.css">\n', url)
            + shell + '<script src="app.js" defer></script>\n</body>\n</html>\n')
    # the shared head points the touch icon at the reader's icons; the library has none of its own
    page = page.replace('href="icons/icon-180.png"', 'href="../icons/icon-180.png"')
    _write(os.path.join(root, 'index.html'), page)
    _write(os.path.join(root, 'app.js'), app_js)
    _write(os.path.join(root, 'app.css'), app_css)
    _write(os.path.join(root, 'manifest.webmanifest'), json.dumps({
        'name': 'Eodem Sensu Source Library', 'short_name': 'Sources', 'description': desc,
        'start_url': './', 'scope': './', 'display': 'standalone',
        'background_color': '#f6f3ee', 'theme_color': '#a11f1d',
        'icons': [{'src': '../icons/icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
                  {'src': '../icons/icon-512.png', 'sizes': '512x512', 'type': 'image/png'}]}, indent=1))
    version = f'{built}-{zlib.crc32((page + app_js + app_css).encode()) & 0xffffffff:08x}'
    sw = _read('sw.js').replace('__VERSION__', version)
    _write(os.path.join(root, 'sw.js'), sw)
    return len(texts) + nfull + 6


def check_sources(cat, texts, order):
    """Problems with what the library would publish (used by the tests)."""
    problems = []
    listed = {eid for doc in cat['docs'] for eid, _ in doc['entries']}
    held = {row['id'] for rows in texts.values() for row in rows}
    if held != set(order):
        problems.append('the section texts do not hold every entry exactly once')
    if not listed <= held:
        problems.append('a document lists an entry that has no text')
    for doc in cat['docs']:
        for link in doc['links']:
            if not re.match(r'https://[^/\s]+', link['url']):
                problems.append(f'{doc["id"]}: source link is not HTTPS')
    return problems


# ------------------------------------------------------------------ complete texts, by what their rights allow
# public domain: published before 1931, shown whole (src/data/fulltexts/, from tools/sources/fulltext.py public)
# index only:    modern official pages, a word index without word order (src/data/fulltext-index/)
# shelf:         public-domain scans on the Internet Archive, read live from there (src/data/shelf.json)
PD_BEFORE = 1931
PREVIEW_WORDS = 12
IA_ID = re.compile(r'[A-Za-z0-9][A-Za-z0-9._-]{2,99}')


def _load_dir(name):
    path = os.path.join(DATA, name)
    out = {}
    if os.path.isdir(path):
        for f in sorted(os.listdir(path)):
            if f.endswith('.json'):
                with open(os.path.join(path, f), encoding='utf-8') as fh:
                    out[f[:-5]] = json.load(fh)
    return out


def load_fulltexts():
    return _load_dir('fulltexts')


def load_index():
    return _load_dir('fulltext-index')


def load_shelf():
    path = os.path.join(DATA, 'shelf.json')
    if not os.path.exists(path):
        return {'series': []}
    with open(path, encoding='utf-8') as fh:
        return json.load(fh)


# site translation: a translation made for this site of a public-domain original that is itself shown whole.
# It is published beside that original, paragraph for paragraph, and says who made it and whether it has been reviewed.
SITE = 'site-translation'
SITE_REVIEW = ('unreviewed', 'reviewed')


def check_site_translation(where, t, full):
    P = []
    src = full.get(str(t.get('from')))
    if not src or src.get('basis') != 'public-domain' or src.get('doc') != t.get('doc') or src.get('language') == t.get('language'):
        P.append(f'{where}: a site translation must name, in "from", a public-domain text of the same document in another language')
    elif len(src.get('paragraphs', [])) != len(t.get('paragraphs', [])):
        P.append(f'{where}: a site translation must have one paragraph for each paragraph of {t["from"]}')
    review = t.get('review') or {}
    if not t.get('translator') or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', str(t.get('translated', ''))):
        P.append(f'{where}: a site translation must say who made it and when (translator, translated)')
    if review.get('status') not in SITE_REVIEW or (review['status'] == 'reviewed' and not (review.get('reviewer') and review.get('date'))):
        P.append(f'{where}: a site translation must be marked unreviewed, or reviewed with a reviewer and a date')
    return P


def check_complete(d, full, index, shelf):
    docs = {r['id'] for r in d['document_metadata']}
    P = []
    for name, t in full.items():
        where = f'fulltexts/{name}.json'
        if t.get('basis') == SITE:
            P += check_site_translation(where, t, full)
        elif t.get('basis') != 'public-domain' or not isinstance(t.get('published'), int) or t['published'] >= PD_BEFORE:
            P.append(f'{where}: only texts published before {PD_BEFORE} may be shown whole')
        if t.get('doc') not in docs:
            P.append(f'{where}: unknown document {t.get("doc")}')
        if not str(t.get('url', '')).startswith('https://') or not t.get('edition') or not t.get('language'):
            P.append(f'{where}: needs an edition, a language and an HTTPS source')
        if not t.get('paragraphs') or not all(isinstance(x, str) and x.strip() for x in t['paragraphs']):
            P.append(f'{where}: paragraphs must be non-empty text')
    for name, t in index.items():
        where = f'fulltext-index/{name}.json'
        if t.get('basis') != 'index-only':
            P.append(f'{where}: an index file must be marked index-only')
        if t.get('doc') not in docs:
            P.append(f'{where}: unknown document {t.get("doc")}')
        arts = t.get('articles', [])
        if any(len(str(a[1]).split()) > PREVIEW_WORDS for a in arts):
            P.append(f'{where}: an article preview is longer than {PREVIEW_WORDS} words')
        if any(not isinstance(v, list) or any(not isinstance(k, int) or not 0 <= k < len(arts) for k in v) for v in t.get('words', {}).values()):
            P.append(f'{where}: word postings must be article numbers')
    for s in shelf.get('series', []):
        books = {b.get('ia') for b in s.get('books', [])}
        for link in s.get('links', []):
            leaf = link.get('leaf')
            if link.get('ia') not in books or type(leaf) is not int or leaf < 0 or not link.get('label'):
                P.append(f'shelf.json, {s.get("id")}: a reading link needs a book in the series, a scan number and a label')
            if 'translationUrl' in link and not str(link['translationUrl']).startswith('https://'):
                P.append(f'shelf.json, {s.get("id")}: a translation link must use HTTPS')
        for b in s.get('books', []):
            if not IA_ID.fullmatch(str(b.get('ia', ''))) or not isinstance(b.get('year'), int) or b['year'] >= PD_BEFORE:
                P.append(f'shelf.json, {s.get("id")}: {b.get("ia")} must be an Internet Archive item published before {PD_BEFORE}')
    return P


def load_shelf_map():
    path = os.path.join(DATA, 'shelf-map.json')
    if not os.path.exists(path):
        return {'entries': {}}
    with open(path, encoding='utf-8') as fh:
        return json.load(fh)


def check_shelf_map(smap, shelf, entry_ids):
    books = {b['ia'] for s in shelf.get('series', []) for b in s.get('books', [])}
    P = []
    for eid, places in smap.get('entries', {}).items():
        if eid not in entry_ids:
            P.append(f'shelf-map.json: unknown entry {eid}')
        for p in places:
            if p.get('ia') not in books:
                P.append(f'shelf-map.json, {eid}: {p.get("ia")} is not on the shelf')
            if not isinstance(p.get('leaf'), int) or p['leaf'] < 0 or p.get('how') not in ('text', 'page-number') or not p.get('cite'):
                P.append(f'shelf-map.json, {eid}: a place needs a scan number, a citation and how it was found')
    return P


def attach_places(texts, smap, cat):
    """Each entry's places in the scanned books, and for each scan the entries found on it."""
    places = smap.get('entries', {})
    on = {}
    for n, rows in texts.items():
        for row in rows:
            ps = places.get(row['id'])
            if ps:
                row['at'] = [[p['ia'], p['leaf'], p['cite'], p['how']] for p in ps]
                for p in ps:
                    if p['how'] == 'text':
                        on.setdefault(p['ia'], {}).setdefault(str(p['leaf']), []).append([row['id'], n, row['doc']])
    cat['onScan'] = on


SCAN_MAX_PAGES = 40


def load_scans():
    """Whole documents cut from the scans (src/data/ocr/, from tools/sources/extract.py)."""
    return _load_dir('ocr')


def check_scans(scans, shelf, entry_ids):
    years = {b['ia']: b['year'] for s in shelf.get('series', []) for b in s.get('books', [])}
    P, seen = [], set()
    for name, t in scans.items():
        where = f'ocr/{name}.json'
        if t.get('basis') != 'public-domain' or not isinstance(years.get(t.get('ia')), int) or years[t['ia']] >= PD_BEFORE:
            P.append(f'{where}: must come from a shelf volume printed before {PD_BEFORE}')
        a, b, pages = t.get('from'), t.get('to'), t.get('pages', [])
        if not (isinstance(a, int) and isinstance(b, int) and 0 <= a <= b) or len(pages) != b - a + 1 or len(pages) > SCAN_MAX_PAGES:
            P.append(f'{where}: scans {a}-{b} must match its {len(pages)} pages, at most {SCAN_MAX_PAGES}')
        for eid in t.get('entries', []):
            if eid not in entry_ids:
                P.append(f'{where}: unknown entry {eid}')
            if eid in seen:
                P.append(f'{where}: entry {eid} is in two documents')
            seen.add(eid)
        if not t.get('entries') or not t.get('bounds') or not t.get('title'):
            P.append(f'{where}: needs its entries, a title and how its bounds were found')
    return P


def publish_scans(root, cat, texts, scans):
    rows = {row['id']: row for rs in texts.values() for row in rs}
    by_doc = {doc['id']: doc for doc in cat['docs']}
    listed = []
    for name, t in sorted(scans.items(), key=lambda kv: (kv[1]['series'], kv[1]['ia'], kv[1]['from'])):
        _write(os.path.join(root, 'data', 'ocr', f'{name}.json'), _dump(t))
        listed.append({'id': name, 'title': t['title'], 'series': t['seriesTitle'], 'ia': t['ia'], 'volume': t['volume'],
                       'year': t['year'], 'from': t['from'], 'to': t['to'], 'entries': len(t['entries'])})
        for eid in t['entries']:
            row = rows[eid]
            row['scan'] = name
            if row['doc'] in by_doc:
                docs = by_doc[row['doc']].setdefault('scans', [])
                if name not in docs:
                    docs.append(name)
    cat['scans'] = listed
    return len(listed)


def publish_complete(root, cat, full, index, shelf):
    by_doc = {doc['id']: doc for doc in cat['docs']}
    for name, t in full.items():
        _write(os.path.join(root, 'data', 'full', f'{name}.json'), _dump(
            {k: t[k] for k in ('doc', 'language', 'edition', 'published', 'url', 'transcription', 'basis', 'basisNote', 'scan',
                            'supplements', 'corrections', 'from', 'translator', 'translated', 'review', 'paragraphs') if k in t}))
        row = {'file': name, 'language': t['language'], 'edition': t['edition'], 'published': t.get('published') or t.get('translated', '')[:4]}
        if t.get('basis') == SITE:
            row.update(site=True, reviewed=t['review']['status'] == 'reviewed')
        by_doc[t['doc']].setdefault('full', []).append(row)
    # the word index, in shards by the first two letters, so a search loads only what its words need
    ids = sorted(index)
    shards, previews = {}, []
    for k, name in enumerate(ids):
        t = index[name]
        previews.append({'doc': t['doc'], 'url': t['url'], 'articles': t['articles']})
        by_doc[t['doc']]['indexed'] = {'url': t['url'], 'articles': len(t['articles'])}
        for w, arts in t['words'].items():
            shards.setdefault(w[:2], {}).setdefault(w, []).append([k] + arts)
    for prefix, words in shards.items():
        _write(os.path.join(root, 'data', 'ix', f'{prefix}.json'), _dump(words))
    _write(os.path.join(root, 'data', 'ix', '_articles.json'), _dump(previews))
    cat['shelf'] = shelf.get('series', [])
    cat['complete'] = {'full': len(full), 'indexed': len(index), 'books': sum(len(s['books']) for s in cat['shelf']),
                       'publishedBefore': PD_BEFORE}
    return len(full) + len(shards) + 1
