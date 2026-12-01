"""Whole documents from the scanned books, as uncorrected OCR, for the Source Library.

    python3 tools/sources/extract.py            # writes src/data/ocr/<first entry>.json

For every document with entries placed in a scan (src/data/shelf-map.json), the pages holding it are cut
out of the volume's OCR:

- the pages where its entries were found, taken as the densest run (gaps of up to three scans), since a
  collection may print the same text twice (Mansi gives the articles of Hus in more than one session);
- in the Turin Bullarium, widened to the document's own bounds: each document there opens with its number
  in Roman figures on a line of its own ("CXCI." and a summary) and closes with its date ("Datum Romae
  ..."). The OCR misses some numbers, so the text starts at its number or the previous document's date,
  whichever is later, and ends at the next number or its own date, whichever is sooner. Elsewhere it is
  the run with one scan either side.

Each file keeps its volume, scans, printed page numbers and how its bounds were found. The text is the
Internet Archive's OCR, uncorrected; every volume used was printed before 1931. Files are keyed by the
document's first entry, so they survive changes to the catalogue's grouping.
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shelfmap import volume  # noqa: E402
from sources import Fetcher, ROOT, read_json  # noqa: E402

sys.path.insert(0, os.path.join(ROOT, 'build'))
DATA = os.path.join(ROOT, 'src', 'data')
OUT = os.path.join(DATA, 'ocr')
GAP = 3            # scans between entries of one run
MAX_PAGES = 40     # longer than this, the bounds are not trusted
BACK, AHEAD = 30, 40
HEAD = re.compile(r'(?m)^\s*([IVXLC]{1,9})\.\s*$')  # a document number alone on its line


def runs(leaves):
    leaves = sorted(set(leaves))
    out, cur = [], [leaves[0]]
    for x in leaves[1:]:
        if x - cur[-1] <= GAP:
            cur.append(x)
        else:
            out.append(cur)
            cur = [x]
    return out + [cur]


DATUM = re.compile(r'(?i)\bD[ao][tlf][uii]?m\.?\s+(R[oe0][mn]|apud|in\s+arce|ex\s+arce|Avenion|Ferrar|Florent|Bononi|Anagn|Viterb|Perus|Later)')


def bullarium_bounds(pages, first, last):
    """A Bullarium document begins at its number, or after the previous document's closing date, whichever
    comes later (the OCR misses some numbers); it ends at the next number or its own closing date,
    whichever comes first. Both stand on the page where the next document begins, which is kept."""
    back = range(first, max(-1, first - BACK), -1)
    ahead = range(last, min(len(pages), last + AHEAD))
    head = next((k for k in back if HEAD.search(pages[k])), None)
    closed = next((k for k in back if k < first and DATUM.search(pages[k])), None)
    starts = [k for k in (head, closed) if k is not None]
    nxt = next((k for k in ahead if k > last and HEAD.search(pages[k])), None)
    dated = next((k for k in ahead if DATUM.search(pages[k])), None)
    ends = [k for k in (nxt, dated) if k is not None]
    if not starts or not ends:
        return None
    return max(starts), min(ends)


def main():
    from build import load_all, check, compact
    d = load_all()
    order, problems = check(d)
    if problems:
        sys.exit('The data has problems; fix them first.')
    compact(d, order)
    lib = d['library']
    records = {r['id']: r for r in lib['records']}
    smap = read_json(os.path.join(DATA, 'shelf-map.json'))['entries']
    shelf = read_json(os.path.join(DATA, 'shelf.json'))
    books = {b['ia']: (s, b) for s in shelf['series'] for b in s['books']}
    pos = {eid: k for k, eid in enumerate(order)}
    groups = {}
    for eid, places in smap.items():
        groups.setdefault(lib['entryMap'][eid], []).append((eid, places[0]))
    f = Fetcher()
    os.makedirs(OUT, exist_ok=True)
    old = {n for n in os.listdir(OUT) if n.endswith('.json')}
    written, skipped, docs = set(), [], {}
    for rid, items in sorted(groups.items()):
        by_ia = {}
        for eid, p in items:
            by_ia.setdefault(p['ia'], []).append((p['leaf'], eid))
        ia, found = max(by_ia.items(), key=lambda kv: len(kv[1]))
        run = max(runs([leaf for leaf, _ in found]), key=lambda r: sum(1 for leaf, _ in found if r[0] <= leaf <= r[-1]))
        series, book = books[ia]
        pages, labels = volume(f, ia)
        bounds, how = None, 'the scans where its passages were found, with one either side'
        if series['id'] == 'bullarium':
            bounds = bullarium_bounds(pages, run[0], run[-1])
            if bounds:
                how = 'in the Bullarium: from its number or the close of the document before, to the next number or its own closing date'
        if not bounds:
            bounds = (max(0, run[0] - 1), min(len(pages) - 1, run[-1] + 1))
        a, b = bounds
        if b - a + 1 > MAX_PAGES:
            skipped.append(f'{records[rid]["title"]}: {b - a + 1} scans')
            continue
        entries = {eid for leaf, eid in found if run[0] <= leaf <= run[-1]}
        key = (ia, a, b)  # the catalogue may split one printed document into several groups: one file
        if key in docs:
            docs[key]['entries'] |= entries
            if records[rid]['title'] not in docs[key]['titles']:
                docs[key]['titles'].append(records[rid]['title'])
            continue
        docs[key] = {'entries': entries, 'titles': [records[rid]['title']], 'series': series['id'], 'seriesTitle': series['title'],
                     'ia': ia, 'volume': book['volume'], 'year': book['year'], 'from': a, 'to': b,
                     'labels': labels[a:b + 1], 'bounds': how, 'basis': 'public-domain',
                     'note': 'Uncorrected OCR from the Internet Archive; check every quotation against the scan.',
                     'pages': [p.strip() for p in pages[a:b + 1]]}
    for out in docs.values():
        out['entries'] = sorted(out['entries'], key=pos.get)
        titles = out.pop('titles')
        out['title'] = titles[0] if len(titles) == 1 else f'{titles[0]} (with {len(titles) - 1} more)'
        name = re.sub(r'[^A-Za-z0-9_-]', '_', out['entries'][0]) + '.json'
        with open(os.path.join(OUT, name), 'w', encoding='utf-8', newline='\n') as fh:
            json.dump(out, fh, ensure_ascii=False, separators=(',', ':'))
            fh.write('\n')
        written.add(name)
    for stale in old - written:
        os.remove(os.path.join(OUT, stale))
    size = sum(os.path.getsize(os.path.join(OUT, n)) for n in written)
    print(f'{len(written)} documents extracted ({size / 1e6:.1f} MB) into {os.path.relpath(OUT, ROOT)}; {len(skipped)} skipped as too long')
    for s in skipped:
        print('  skipped: ' + s)


if __name__ == '__main__':
    main()
