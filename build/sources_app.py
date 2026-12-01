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
            .replace('<link rel="manifest" href="manifest.webmanifest">', '<link rel="manifest" href="manifest.webmanifest">')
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
    return len(texts) + 6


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
