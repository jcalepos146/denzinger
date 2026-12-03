"""Complete texts for the Source Library, by what their rights allow.

    python3 tools/sources/fulltext.py public            # public-domain texts -> src/data/fulltexts/<id>.json
    python3 tools/sources/fulltext.py index             # modern official texts -> src/data/fulltext-index/<id>.json
    python3 tools/sources/fulltext.py index --only lg gs --refresh
    python3 tools/sources/fulltext.py shelf             # public-domain scans on the Internet Archive -> src/data/shelf.json
    python3 tools/sources/fulltext.py status

Two tiers, kept apart on purpose:

- **public**: texts published before 1931 (in the public domain in the United States), listed in
  `tools/sources/fulltexts.json` with the edition, its year and where the text begins and ends. The whole
  text is written to `src/data/fulltexts/`, committed, and shown in full in the library.
- **index**: the English pages on vatican.va, whose reuse is not established. Only a word
  index is kept: which words occur in which article, without their order, and the first words of each
  article as a pointer. The library uses it to say which articles of which documents match a search and
  links to the official page; it never shows the text.

Downloads go through the same polite fetcher as sources.py (robots.txt, two seconds between requests to a
host, a local cache in .sources/fulltext/). Nothing is fetched at build time.
"""
import argparse
import datetime
import hashlib
import json
import os
import re
import sys
import unicodedata
import urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import paras as P  # noqa: E402
from sources import Fetcher, HOSTS, ROOT, read_json, write_json, safe  # noqa: E402

DATA = os.path.join(ROOT, 'src', 'data')
PUBLIC = os.path.join(DATA, 'fulltexts')
INDEX = os.path.join(DATA, 'fulltext-index')
CACHE = os.path.join(ROOT, '.sources', 'fulltext')
MANIFEST = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fulltexts.json')
PD_BEFORE = 1931          # published before this year: public domain in the United States
PREVIEW_WORDS = 12


def fold(s):
    """The same folding as the library's search (src/sources/app.js)."""
    s = ''.join(c for c in unicodedata.normalize('NFD', str(s)) if not unicodedata.category(c).startswith('M'))
    return s.lower().replace('æ', 'ae').replace('œ', 'oe').replace('j', 'i').replace('v', 'u')


def words(s):
    return re.findall(r'[a-z0-9]{2,}', fold(s))


def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')


def cached(f, url, refresh=False):
    name = os.path.join(CACHE, hashlib.sha256(url.encode()).hexdigest()[:20] + '.html')
    if refresh or not os.path.exists(name):
        body = f.get(url)
        os.makedirs(CACHE, exist_ok=True)
        with open(name, 'wb') as out:
            out.write(body)
    with open(name, 'rb') as fh:
        body = fh.read()
    return body, hashlib.sha256(body).hexdigest()


def decode(body):
    m = re.search(rb'charset=["\']?([\w-]+)', body[:3000])
    enc = (m.group(1).decode() if m else 'utf-8').lower()
    try:
        return body.decode('utf-8' if enc in ('utf8', 'utf-8') else enc)
    except (LookupError, UnicodeDecodeError):
        return body.decode('utf-8', 'replace')


def between(blocks, start, end=None, through=None):
    """The blocks from the one containing `start` to the one before `end`, or the one containing `through`."""
    fs = fold(start)
    out, on = [], False
    for b in blocks:
        fb = fold(b)
        if not on and fs in fb:
            on = True
        if not on:
            continue
        if end and out and fold(end) in fb:
            break
        out.append(b)
        if through and fold(through) in fb:
            break
    return out


def tidy(s):
    """Undo the spaces a web transcription leaves around links: 'God , the' -> 'God, the', '( x )' -> '(x)'."""
    s = re.sub(r'\s+([,.;:!?)\]])', r'\1', s)
    return re.sub(r'([(\[])\s+', r'\1', s).strip()


def assemble(blocks, item):
    """The text a manifest item names: one range (start/end/through) or several (parts, each with an
    optional heading the printed edition gives where the web page's own heading is ambiguous to search for), then
    - drop: blocks beginning with these words are an editor's apparatus, not the text (epitomes, sources);
    - dropNotes: a block that is exactly one of these labels is dropped with the note that follows it;
    - fix: [was, now] whole-block or unique-substring corrections, each of which must apply exactly once;
    - insert: {after, paragraphs, from} text the transcription lacks, supplied from the printed scan.
    Raises ValueError when any of these does not apply, so a changed page cannot pass silently."""
    out = []
    for part in item.get('parts') or [item]:
        seg = between(blocks, part['start'], part.get('end'), part.get('through'))
        if not seg:
            raise ValueError(f'the start words {part["start"]!r} were not found')
        head = part.get('heading', [])
        out += ([head] if isinstance(head, str) else head) + seg
    drop = [fold(d) for d in item.get('drop', [])]
    labels = {fold(x) for x in item.get('dropNotes', [])}
    kept, skip = [], False
    for b in out:
        fb = fold(b)
        if skip:
            skip = False
            continue
        if fb.strip(' .') in {l.strip(' .') for l in labels}:
            skip = True
            continue
        if any(fb.startswith(d) for d in drop):
            continue
        kept.append(tidy(b))
    for was, now_ in item.get('fix', []):
        hits = [k for k, b in enumerate(kept) if b == was] or [k for k, b in enumerate(kept) if was in b]
        if len(hits) != 1:
            raise ValueError(f'the correction {was!r} applies {len(hits)} times, not once')
        k = hits[0]
        kept[k] = now_ if kept[k] == was else kept[k].replace(was, now_)
    for ins in item.get('insert', []):
        hits = [k for k, b in enumerate(kept) if fold(ins['after']) in fold(b)]
        if len(hits) != 1:
            raise ValueError(f'the insertion point {ins["after"]!r} occurs {len(hits)} times, not once')
        kept[hits[0] + 1:hits[0] + 1] = ins['paragraphs']
    return kept


# ---------------------------------------------------------------- public domain

def public(args):
    spec = read_json(MANIFEST)
    f = Fetcher()
    done = 0
    for item in spec['texts']:
        if args.only and item['doc'] not in args.only:
            continue
        if int(item['published']) >= PD_BEFORE:
            print(f'{item["doc"]}: published {item["published"]}, not before {PD_BEFORE}; skipped', file=sys.stderr)
            continue
        body, sha = cached(f, item['url'], args.refresh)
        blocks = list(P.blocks(decode(body)))
        try:
            text = assemble(blocks, item)
        except ValueError as err:
            print(f'{item["doc"]}: {err}; check the manifest', file=sys.stderr)
            continue
        out = {k: item[k] for k in ('doc', 'language', 'edition', 'published', 'url', 'transcription', 'scan') if k in item}
        if item.get('insert'):
            out['supplements'] = [{'from': i['from'], 'paragraphs': [text.index(x) + 1 for x in i['paragraphs']]}
                                  for i in item['insert']]
        if item.get('fix'):
            out['corrections'] = [{'was': a, 'now': b} for a, b in item['fix']]
        out.update(basis='public-domain', basisNote=f'Published {item["published"]}; in the public domain in the United States.',
                   fetched=now(), sha256=sha, paragraphs=text)
        path = os.path.join(PUBLIC, f'{safe(item["doc"])}.{item["language"]}.json')
        write_json(path, out)
        done += 1
        print(f'{item["doc"]} ({item["language"]}): {len(text)} paragraphs, {sum(len(t) for t in text)} characters')
    print(f'{done} public-domain texts written to {os.path.relpath(PUBLIC, ROOT)}')


# ---------------------------------------------------------------- modern: index only

def modern_targets():
    """Every document with an English page on vatican.va. Whatever its age, a translation's date is not
    known, so the English is indexed, never published; public-domain texts come from the manifest."""
    for r in read_json(os.path.join(DATA, 'documents.json')):
        link = next((l for l in r.get('sourceLinks', []) if l.get('scope') == 'full-document'
                     and l.get('language') == 'en' and l['url'].startswith('https://www.vatican.va/')), None)
        if link:
            yield r, link['url']


def chunks(page, total):
    """Numbered articles if the page has them, otherwise paragraphs, as (label, text)."""
    ps = P.paras(page, max_article=max(total or 0, 400))
    arts = P.articles(ps)
    if len(arts) >= 3:
        return [(str(n), ' '.join(arts[n])) for n in sorted(arts)]
    return [('¶' + str(k + 1), p['text']) for k, p in enumerate(ps) if len(p['text']) > 40]


def index(args):
    f = Fetcher()
    done = 0
    for r, url in modern_targets():
        if args.only and r['id'] not in args.only:
            continue
        try:
            body, sha = cached(f, url, args.refresh)
        except Exception as err:  # noqa: BLE001 - report and continue with the rest
            print(f'{r["id"]}: {err}', file=sys.stderr)
            continue
        parts = chunks(decode(body), r.get('totalSections'))
        if not parts:
            print(f'{r["id"]}: no text found on the page', file=sys.stderr)
            continue
        postings = {}
        for k, (_, text) in enumerate(parts):
            for w in set(words(text)):
                postings.setdefault(w, []).append(k)
        out = {'doc': r['id'], 'url': url, 'fetched': now(), 'sha256': sha,
               'basis': 'index-only', 'rights': HOSTS['www.vatican.va']['rights'],
               'note': 'A word index only: which words occur in which article, without their order, and the first words of each article. The text is read at the official page.',
               'articles': [[label, ' '.join(text.split()[:PREVIEW_WORDS])] for label, text in parts],
               'words': {w: postings[w] for w in sorted(postings)}}
        os.makedirs(INDEX, exist_ok=True)
        with open(os.path.join(INDEX, f'{safe(r["id"])}.json'), 'w', encoding='utf-8', newline='\n') as fh:
            json.dump(out, fh, ensure_ascii=False, separators=(',', ':'))
            fh.write('\n')
        done += 1
        print(f'{r["id"]}: {len(parts)} articles, {len(postings)} words')
    print(f'{done} documents indexed in {os.path.relpath(INDEX, ROOT)}')


# ---------------------------------------------------------------- the shelf of scanned books

SERIES = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shelf-series.json')
SHELF = os.path.join(DATA, 'shelf.json')


def ia_search(f, q, rows=1000):
    u = 'https://archive.org/advancedsearch.php?' + urllib.parse.urlencode(
        {'q': q, 'fl[]': ['identifier', 'title', 'date', 'volume', 'year'], 'rows': rows, 'output': 'json', 'sort[]': 'identifier asc'}, doseq=True)
    return json.loads(f.get(u, check=False))['response']['docs']


def year_of(doc):
    m = re.search(r'\d{4}', str(doc.get('year') or doc.get('date') or ''))
    return int(m.group(0)) if m else None


ORD_UNITS = {'primus': 1, 'secundus': 2, 'tertius': 3, 'quartus': 4, 'quintus': 5, 'sextus': 6, 'septimus': 7,
             'octavus': 8, 'nonus': 9}
ORD_TENS = {'decimus': 10, 'vigesimus': 20, 'vicesimus': 20, 'trigesimus': 30, 'tricesimus': 30,
            'quadragesimus': 40, 'quinquagesimus': 50}
ORD_TEENS = {'undecimus': 11, 'duodecimus': 12, 'tertius decimus': 13, 'decimus tertius': 13, 'quartus decimus': 14,
             'decimus quartus': 14, 'quintus decimus': 15, 'decimus quintus': 15, 'sextus decimus': 16,
             'decimus sextus': 16, 'septimus decimus': 17, 'decimus septimus': 17, 'duodevigesimus': 18,
             'decimus octavus': 18, 'undevigesimus': 19, 'decimus nonus': 19}


def latin_ordinal(title):
    """'Tomus vigesimus secundus' -> 22; None if the title names no volume in words."""
    m = re.search(r'\btom(?:us|\.)\s+([a-z ]{4,40})', title.lower())
    if not m:
        return None
    words = m.group(1).split()
    for size in (2, 1):
        key = ' '.join(words[:size])
        if key in ORD_TEENS:
            return ORD_TEENS[key]
    n = ORD_TENS.get(words[0]) if words else None
    if n is not None:
        return n + (ORD_UNITS.get(words[1], 0) if len(words) > 1 else 0)
    return ORD_UNITS.get(words[0]) if words else None


ROMAN_VOL = re.compile(r'\b(?:tomus|tom\.|vol\.?|volume|band)\s+([0-9]+|[IVXLC]+)\b', re.I)


def volume_of(doc):
    """(number for sorting, label) from the volume field, the title, or a series identifier."""
    v = doc.get('volume')
    v = ' '.join(v) if isinstance(v, list) else str(v or '').strip()
    title = ' '.join(doc['title']) if isinstance(doc.get('title'), list) else str(doc.get('title') or '')
    if not v:
        m = ROMAN_VOL.search(title)
        v = m.group(1) if m else ''
    if not v:
        n = latin_ordinal(title)
        v = str(n) if n else ''
    if not v:  # bullarumdiplomat05cath, sacrorumconcilio0010vari, patrologiaecursu0087mign
        m = re.match(r'(?:bullarumdiplomat|sacrorumconcilio|patrologiaecur(?:su)?|AAS-)0*([1-9]\d*)', doc['identifier'])
        v = m.group(1) if m else ''
    m = re.match(r'\d+', v)
    if m:
        return int(m.group(0)), v
    if re.fullmatch(r'[IVXLC]+', v):
        return P.roman(v.replace('C', 'L' * 2)) if 'C' in v else P.roman(v), v
    return None, v


def shelf(args):
    spec = read_json(SERIES)
    f = Fetcher()
    out = []
    for s in spec['series']:
        if args.only and s['id'] not in args.only:
            continue
        if 'items' in s:
            docs = []
            for ident in s['items']:
                md = json.loads(f.get(f'https://archive.org/metadata/{ident}', check=False)).get('metadata', {})
                docs.append({'identifier': ident, 'title': md.get('title'), 'date': md.get('date'), 'volume': md.get('volume'), 'year': md.get('year')})
        else:
            docs = [d for d in ia_search(f, s['query']) if re.search(s['match'], d['identifier'])
                    and not re.search(s.get('exclude', '$^'), d['identifier'] + ' ' + str(d.get('title')), re.I)]
        seen, books = set(), []
        edition_years = s.get('editionYears', {})
        for d in docs:
            y = edition_years.get(d['identifier'], year_of(d))
            if not y or y >= PD_BEFORE:
                continue
            n, label = volume_of(d)
            key = (n, re.sub(r'^\d+', '', label)) if n is not None else d['identifier']
            if key in seen and 'items' not in s:
                continue  # one scan per volume
            seen.add(key)
            title = d.get('title')
            title = ' '.join(title) if isinstance(title, list) else str(title or d['identifier'])
            books.append({'ia': d['identifier'], 'title': re.sub(r'\s+', ' ', title).strip()[:200], 'year': y,
                          'volume': label or (str(n) if n is not None else ''), 'n': n if n is not None else 9999})
        books.sort(key=lambda b: (b['n'], b['year'], b['ia']))
        for b in books:
            del b['n']
        out.append({k: s[k] for k in ('id', 'title', 'about', 'language', 'links') if k in s} | {'books': books})
        print(f'{s["id"]}: {len(books)} volumes')
    if args.only:
        old = {x['id']: x for x in (read_json(SHELF) or {'series': []})['series']}
        old.update({x['id']: x for x in out})
        out = [old[s['id']] for s in spec['series'] if s['id'] in old]
    write_json(SHELF, {'about': 'Public-domain books on the Internet Archive, read page by page in the Source Library. Written by tools/sources/fulltext.py shelf from tools/sources/shelf-series.json.',
                       'publishedBefore': PD_BEFORE, 'series': out})
    print(f'{sum(len(x["books"]) for x in out)} books on the shelf, in {os.path.relpath(SHELF, ROOT)}')


def status(args):
    pub = sorted(os.listdir(PUBLIC)) if os.path.isdir(PUBLIC) else []
    idx = sorted(os.listdir(INDEX)) if os.path.isdir(INDEX) else []
    targets = list(modern_targets())
    print(f'public-domain texts: {len(pub)}')
    print(f'modern documents indexed: {len(idx)} of {len(targets)}')
    missing = [r['id'] for r, _ in targets if f'{safe(r["id"])}.json' not in idx]
    if missing:
        print('  not yet indexed: ' + ' '.join(missing))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('command', choices=['public', 'index', 'shelf', 'status'])
    ap.add_argument('--only', nargs='*', default=None, help='document ids')
    ap.add_argument('--refresh', action='store_true', help='download again instead of using the cache')
    args = ap.parse_args(argv)
    {'public': public, 'index': index, 'shelf': shelf, 'status': status}[args.command](args)


if __name__ == '__main__':
    main()
