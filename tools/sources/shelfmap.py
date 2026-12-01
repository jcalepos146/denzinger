"""Find where each entry stands in the scanned books on the Source Library's shelf.

    python3 tools/sources/shelfmap.py            # writes src/data/shelf-map.json
    python3 tools/sources/shelfmap.py --report   # also .sources/shelf-map.md: what was and was not found

How it works:

1. The 1911 Denzinger (Denzinger-Bannwart, 11th ed., on the shelf as enchiridionsymbo00denz) prints, in a
   footnote to each document, where it stands in the great collections: "Msi VII 977 D", "ML 58, 41 B",
   "BR(T) 5, 41 a", "ASS 3, 225". Its OCR is read page by page; each marginal number is placed on its page,
   and takes the references of that page and of the last page before it that has any (a document's footnote
   is printed only where the document begins).
2. Each reference names a series and a volume. If that volume is on the shelf, its OCR is searched for the
   entry's Latin (latin.json, by DS number): the page sharing the most three-word sequences with it, if it
   shares enough, is the entry's place, marked "text".
3. Where there is no Latin, or it is not found, the entry is not placed. The cited column alone is not
   trusted: the footnotes on a page also cite the texts a document quotes, not only the document.

The 1911 numbering is the old Denzinger numbering used here up to 2147. Everything is read from the
Internet Archive once and cached in .sources/ia/. Nothing is fetched at build time.
"""
import argparse
import gzip
import json
import os
import re
import sys
import urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fulltext import fold  # noqa: E402
from sources import Fetcher, ROOT, read_json, write_json  # noqa: E402

DATA = os.path.join(ROOT, 'src', 'data')
CACHE = os.path.join(ROOT, '.sources', 'ia')
OUT = os.path.join(DATA, 'shelf-map.json')
DENZ = 'enchiridionsymbo00denz'
LAST_1911 = 2147

ROM = r'[IVXLl1]{1,7}'
PATTERNS = {
    'mansi': (re.compile(r'\bMsi\s+(' + ROM + r')\s*,?\s*(\d{1,4})\s*([A-E])?'), 'Mansi {v}, col. {c}'),
    'migne-pl': (re.compile(r'\bML\s+(\d{1,3})\s*,\s*(\d{1,4})\s*([A-D])?'), 'PL {v}, col. {c}'),
    'migne-pg': (re.compile(r'\bMG\s+(\d{1,3})\s*,\s*(\d{1,4})\s*([A-D])?'), 'PG {v}, col. {c}'),
    'bullarium': (re.compile(r'\bBR\s*\(T\)\s*(\d{1,2})\s*,\s*(\d{1,4})\s*([ab])?'), 'Bullarium Romanum (Turin) {v}, p. {c}'),
    'ass': (re.compile(r'\bASS\s+(\d{1,2})\s*,?\s*(?:\(\d{4}\)\s*)?(\d{1,4})()'), 'Acta Sanctae Sedis {v}, p. {c}'),
    'councils-modern': (re.compile(r'\bCL\s+(\d{1,2})\s*,\s*(\d{1,4})()'), 'Collectio Lacensis {v}, col. {c}'),
}


def roman(s):
    v = {'I': 1, 'V': 5, 'X': 10, 'L': 50}
    n = [v[c] for c in s.replace('l', 'I').replace('1', 'I') if c in v]
    return sum(-x if i + 1 < len(n) and x < n[i + 1] else x for i, x in enumerate(n))


# ---------------------------------------------------------------- Internet Archive volumes, cached

def ia_file(f, ia, suffix, required=True):
    name = os.path.join(CACHE, ia + suffix)
    if not os.path.exists(name):
        url = f'https://archive.org/download/{urllib.parse.quote(ia)}/{urllib.parse.quote(ia + suffix)}'
        try:
            body = f.get(url, check=False)
        except Exception:  # noqa: BLE001 - a missing optional file is normal
            if required:
                raise
            return None
        os.makedirs(CACHE, exist_ok=True)
        with open(name, 'wb') as out:
            out.write(body)
    with open(name, 'rb') as fh:
        return fh.read()


def volume(f, ia):
    """(pages, labels) of an Internet Archive item, from its page index and search text."""
    text = gzip.decompress(ia_file(f, ia, '_hocr_searchtext.txt.gz')).decode('utf-8')
    index = json.loads(gzip.decompress(ia_file(f, ia, '_hocr_pageindex.json.gz')))
    pages = [text[a:b] for a, b, *_ in index]
    labels = [''] * len(pages)
    nums = ia_file(f, ia, '_page_numbers.json', required=False)
    if nums:
        for k, p in enumerate(json.loads(nums).get('pages', [])):
            if k < len(labels) and p and p.get('pageNumber'):
                labels[k] = str(p['pageNumber'])
    return pages, labels


# ---------------------------------------------------------------- the 1911 Denzinger

def numbers_1911(pages):
    """Old Denzinger number -> leaf of the 1911 scan where its marginal number stands."""
    found, last = {}, 0
    for k, p in enumerate(pages):
        if last > 2000 and re.search(r'^\s*APPENDIX', p[:200]):
            break
        for m in re.finditer(r'(?<![\d.,;:\-–])(\d{1,4})(?![\d.,;:\-–])', p):
            n, at = int(m.group(1)), m.start()
            line_start = at == 0 or p[at - 1] == '\n'
            if (line_start and last < n <= last + 40) or last < n <= last + 3:
                found[n] = k
                last = n
    return found


def refs_on(page):
    out = []
    for series, (pat, _) in PATTERNS.items():
        for m in pat.finditer(page):
            v = str(roman(m.group(1))) if series == 'mansi' else str(int(m.group(1)))
            out.append({'series': series, 'volume': v, 'at': int(m.group(2)), 'printed': re.sub(r'\s+', ' ', m.group(0)).strip()})
    return out


def candidates(pages, found):
    out = {}
    for n in range(1, LAST_1911 + 1):
        k = found.get(n)
        if k is None:
            k = found.get(max([x for x in found if x < n], default=0))
        if k is None:
            continue
        c = refs_on(pages[k])
        for j in range(k - 1, max(-1, k - 9), -1):
            r = refs_on(pages[j])
            if r:
                c += r
                break
        seen, uniq = set(), []
        for r in c:
            key = (r['series'], r['volume'], r['at'])
            if key not in seen:
                seen.add(key)
                uniq.append(r)
        if uniq:
            out[str(n)] = {'leaf1911': k, 'refs': uniq}
    return out


# ---------------------------------------------------------------- matching

def spelling(word):
    """One spelling for the variants of old prints and their OCR: the long s read as f (poteftatem),
    ae and oe written e (predecessoribus), y for i, ci for ti before a vowel (gracia), doubled letters."""
    w = word.replace('ae', 'e').replace('oe', 'e').replace('f', 's').replace('y', 'i')
    w = re.sub(r'ci(?=[aeiou])', 'ti', w)
    return re.sub(r'(.)\1+', r'\1', w)


def shingles(text, n=3):
    w = [spelling(x) for x in re.findall(r'[a-z]+', fold(text)) if len(x) > 2]
    return {' '.join(w[i:i + n]) for i in range(len(w) - n + 1)}


def best_page(want, page_sets):
    if len(want) < 4:
        return None, 0
    scores = [(len(want & s), k) for k, s in enumerate(page_sets)]
    score, k = max(scores)
    # a page may hold only part of a long entry: ask for a fair share, never fewer than four sequences
    need = max(4, min(25, len(want) // 6))
    return (k, score) if score >= need else (None, score)


SERIES_NAME = {'bullarium': 'Bullarium Romanum (Turin)', 'mansi': 'Mansi', 'ass': 'Acta Sanctae Sedis'}
NEAR = {'mansi': 3, 'ass': 2}   # how many volumes either side of the cited one to search; the Bullarium is searched whole
BULLARIUM_YEARS = (440, 1760)   # the Turin Bullarium runs from Leo I to Clement XII, with its continuation


def convincing(want, top):
    """A place found by searching many volumes must stand out: short entries must match whole, longer ones
    must share a quarter of their sequences, and twice as many as the best page elsewhere."""
    if not top:
        return None
    score, ia, k = top[0]
    other = max((s for s, i, j in top[1:] if i != ia or abs(j - k) > 1), default=0)
    if len(want) <= 8:
        ok = len(want) >= 5 and score == len(want) and other < score
    else:
        ok = score >= max(6, len(want) // 4) and score >= 2 * max(other, 1)
    return top[0] if ok else None


def widen(f, shelf, entries, latin, cands, result):
    """Second pass, for entries the cited volume did not hold: their Latin is looked for across the
    series (the Bullarium whole, Mansi and the Acta within a few volumes of the citation), and for papal
    entries with no reference at all, across the Bullarium. Returns how many were placed."""
    eras = read_json(os.path.join(DATA, 'eras.json'))
    books = {}  # series -> [(number, label, ia)]
    for s in shelf['series']:
        for b in s['books']:
            m = re.match(r'0*(\d+)$', str(b['volume']).strip())
            if m and s['id'] in SERIES_NAME:
                books.setdefault(s['id'], []).append((int(m.group(1)), b['volume'], b['ia']))
    allowed = {}  # entry -> set of ia
    for n in map(str, range(1, LAST_1911 + 1)):
        e = entries.get(n)
        if not e or n in result or not any(latin.get(d) for d in e.get('ds', [])):
            continue
        refs = cands.get(n, {}).get('refs', [])
        ias = set()
        for r in refs:
            if r['series'] == 'bullarium':
                ias |= {ia for _, _, ia in books.get('bullarium', [])}
            elif r['series'] in NEAR:
                v = int(r['volume'])
                ias |= {ia for num, _, ia in books.get(r['series'], []) if abs(num - v) <= NEAR[r['series']]}
        if not refs:
            era = eras[e['era']]
            if BULLARIUM_YEARS[0] <= (era.get('year') or 0) <= BULLARIUM_YEARS[1] and not re.search(r'Council|Conc\.|Synod', era['name']):
                ias |= {ia for _, _, ia in books.get('bullarium', [])}
        if ias:
            allowed[n] = ias
    label = {ia: (s, lab) for s, bs in books.items() for _, lab, ia in bs}
    want = {n: shingles('\n'.join(latin[d] for d in entries[n]['ds'] if latin.get(d))) for n in allowed}
    top = {n: [] for n in allowed}
    for ia in sorted({ia for v in allowed.values() for ia in v}):
        mine = [n for n in allowed if ia in allowed[n] and len(want[n]) >= 5]
        if not mine:
            continue
        try:
            sets = [shingles(p) for p in volume(f, ia)[0]]
        except Exception as err:  # noqa: BLE001
            print(f'{ia}: {err}', file=sys.stderr)
            continue
        for n in mine:
            best = sorted(((len(want[n] & s), k) for k, s in enumerate(sets)), reverse=True)[:3]
            top[n] = sorted(top[n] + [(sc, ia, k) for sc, k in best if sc], reverse=True)[:6]
        print(f'{ia}: searched for {len(mine)} entries')
    placed = 0
    for n, t in top.items():
        hit = convincing(want[n], t)
        if not hit:
            continue
        score, ia, k = hit
        series, lab = label[ia]
        cited = next((r['printed'] for r in cands.get(n, {}).get('refs', []) if r['series'] == series), '')
        result[n] = [{'series': series, 'ia': ia, 'leaf': k, 'cite': f'{SERIES_NAME[series]} {lab}, scan {k + 1}',
                      'printed': cited, 'how': 'text', 'score': score,
                      'found': 'by searching the series' + (f'; the 1911 Denzinger cites {cited}' if cited else '; the 1911 Denzinger gives no reference')}]
        placed += 1
    return placed


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--report', action='store_true')
    args = ap.parse_args(argv)
    f = Fetcher()
    shelf = read_json(os.path.join(DATA, 'shelf.json'))
    have = {}
    for s in shelf['series']:
        for b in s['books']:
            m = re.match(r'0*(\d+)$', str(b['volume']).strip())
            if m:
                have.setdefault((s['id'], m.group(1)), b['ia'])
    entries = {e['id']: e for e in read_json(os.path.join(DATA, 'entries.json'))}
    latin = read_json(os.path.join(DATA, 'latin.json'))

    pages, _ = volume(f, DENZ)
    found = numbers_1911(pages)
    cands = candidates(pages, found)
    print(f'1911 Denzinger: {len(found)} marginal numbers placed, {len(cands)} numbers with references')

    jobs = {}  # ia -> [(entry id, ref)]
    for n, c in cands.items():
        if n not in entries:
            continue
        for r in c['refs']:
            ia = have.get((r['series'], r['volume']))
            if ia:
                jobs.setdefault(ia, []).append((n, r))
    result, tried = {}, set()
    for ia in sorted(jobs):
        try:
            vpages, labels = volume(f, ia)
        except Exception as err:  # noqa: BLE001
            print(f'{ia}: {err}', file=sys.stderr)
            continue
        sets = [shingles(p) for p in vpages]
        for n, r in jobs[ia]:
            tried.add(n)
            la = '\n'.join(latin[d] for d in entries[n].get('ds', []) if latin.get(d))
            k, score = best_page(shingles(la), sets) if la else (None, 0)
            how = 'text'
            if k is None:
                # Not placed by the cited column alone: the 1911 footnotes on a page also cite the texts a
                # document quotes (Pastor aeternus's page cites Bernard in PL 182), so only the text decides.
                continue
            fmt = PATTERNS[r['series']][1]
            place = {'series': r['series'], 'ia': ia, 'leaf': k, 'cite': fmt.format(v=r['volume'], c=r['at']),
                     'printed': r['printed'], 'how': how}
            if how == 'text':
                place['score'] = score
            result.setdefault(n, []).append(place)
        print(f'{ia}: {len(jobs[ia])} references')
    widened = widen(f, shelf, entries, latin, cands, result)
    for n, places in result.items():  # the text-checked places first, the best first
        places.sort(key=lambda p: (p['how'] != 'text', -p.get('score', 0)))
        seen, keep = set(), []
        for p in places:
            if (p['ia'], p['leaf']) not in seen:
                seen.add((p['ia'], p['leaf']))
                keep.append(p)
        result[n] = keep
    text = len(result)
    write_json(OUT, {
        'about': 'Where each entry stands in the scanned books of the shelf (shelf.json). References from the footnotes of the 1911 Denzinger (enchiridionsymbo00denz); how "text": the page of the cited volume that shares the most three-word sequences with the entry\'s Latin. Entries whose Latin is not found there are left out. Written by tools/sources/shelfmap.py.',
        'source': DENZ, 'entries': {n: result[n] for n in sorted(result, key=lambda x: (int(re.match(r'\d+', x).group(0)), x))}})
    print(f'{len(result)} entries placed, all checked against the text ({widened} by searching the series); '
          f'{len(tried - set(result))} with a reference on the shelf but not placed')
    if args.report:
        miss = sorted({(r['series'], r['volume']) for c in cands.values() for r in c['refs'] if (r['series'], r['volume']) not in have})
        lines = ['# Shelf map', '', f'{len(result)} entries placed, {text} checked against the text.', '',
                 '## Cited volumes not on the shelf', ''] + [f'- {s} {v}' for s, v in miss]
        os.makedirs(os.path.join(ROOT, '.sources'), exist_ok=True)
        with open(os.path.join(ROOT, '.sources', 'shelf-map.md'), 'w', encoding='utf-8') as fh:
            fh.write('\n'.join(lines) + '\n')


if __name__ == '__main__':
    main()
