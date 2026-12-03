"""Check a transcription against the scan it claims to reproduce.

    python3 tools/sources/scancheck.py <doc>.<lang>          # e.g. nicaea-i-325.en
    python3 tools/sources/scancheck.py --all                 # every fulltext that names a scan
    python3 tools/sources/scancheck.py --find sevenecumenicalc00perc "prerogative of honour"
    python3 tools/sources/scancheck.py --pages patrologiaecursu0084mign 160 162   # the OCR of scan pages

A complete text in src/data/fulltexts/ that names a `scan` ({"ia": ..., "leaf": ...}) is compared,
paragraph by paragraph, with the OCR of that Internet Archive item (its hOCR search text and page index,
downloaded once to .sources/scans/). For each paragraph it reports the scan page it was found on and the
share of its four-word runs that also occur in the OCR there. OCR errors keep the share below 100 even for
a faithful copy, so the figure is a screen, not a proof: a paragraph far below its neighbours is one to read
against the page image. `--report` writes the results to docs/scan-checks/<doc>.<lang>.md for review.

The scan is read only from archive.org, through the polite fetcher in sources.py.
"""
import argparse
import gzip
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sources import Fetcher, ROOT  # noqa: E402
from fulltext import fold  # noqa: E402

CACHE = os.path.join(ROOT, '.sources', 'scans')
FULL = os.path.join(ROOT, 'src', 'data', 'fulltexts')
REPORTS = os.path.join(ROOT, 'docs', 'scan-checks')
N = 4
WORD = re.compile(r'[a-z]+')
# common OCR confusions in nineteenth-century English type: "Avho" for "who", "Ave" for "we"
OCR_FIXES = [(re.compile(r'Av'), 'w')]


def latin(s):
    """Spellings that vary between editions and transcriptions of Latin: ae/oe for the ligatures, u for v, i for j."""
    return s.replace('æ', 'ae').replace('œ', 'oe').replace('Æ', 'Ae').replace('Œ', 'Oe')


def norm(ws):
    return [w.replace('v', 'u').replace('j', 'i') for w in ws]


def ocr_words(s):
    for rx, to in OCR_FIXES:
        s = rx.sub(to, s)
    s = re.sub(r'-\s*\n\s*', '', s)  # words broken at the end of a line
    return norm(WORD.findall(fold(latin(s))))


def words(s):
    return norm(WORD.findall(fold(latin(s))))


class Scan:
    """One Internet Archive item's OCR, page by page (n = the zero-based scan number the reader links to)."""

    def __init__(self, ia, fetcher=None):
        self.ia = ia
        f = fetcher or Fetcher()
        text = self._get(f, f'{ia}_hocr_searchtext.txt.gz', True).decode('utf-8', 'replace')
        index = json.loads(self._get(f, f'{ia}_hocr_pageindex.json.gz', True))
        try:
            nums = json.loads(self._get(f, f'{ia}_page_numbers.json', False)).get('pages', [])
        except Exception:  # noqa: BLE001 - page labels are a convenience
            nums = []
        self.labels = [p.get('pageNumber') or '' for p in nums]
        self.raw = [text[a:b] for a, b, *_ in index]
        self.pages = [ocr_words(r) for r in self.raw]
        self.where = {}
        for n, ws in enumerate(self.pages):
            for k in range(len(ws) - N + 1):
                self.where.setdefault(tuple(ws[k:k + N]), set()).add(n)

    def _get(self, f, name, gz):
        os.makedirs(CACHE, exist_ok=True)
        path = os.path.join(CACHE, name)
        if not os.path.exists(path):
            body = f.get(f'https://archive.org/download/{self.ia}/{name}')
            with open(path, 'wb') as out:
                out.write(body)
        with open(path, 'rb') as fh:
            body = fh.read()
        return gzip.decompress(body) if gz else body

    def stream(self):
        """All the scan's words in order, the scan page of each, and where each four-word run occurs."""
        if not hasattr(self, '_stream'):
            ws, pg, at = [], [], {}
            for n, page in enumerate(self.pages):
                ws += page
                pg += [n] * len(page)
            for k in range(len(ws) - N + 1):
                at.setdefault(tuple(ws[k:k + N]), []).append(k)
            self._stream = ws, pg, at
        return self._stream

    def gaps(self, paragraphs, leaf=0, least=25):
        """What the scan prints between consecutive paragraphs of the transcription, read from scan page
        `leaf` on: text the transcription may have left out, or (usually) the editor's notes and excursuses.
        Headings and other paragraphs under twelve words are not used to align. Yields (after ¶, words, page, sample)."""
        ws, pg, at = self.stream()
        prev_end = next((i for i, n in enumerate(pg) if n >= leaf), 0)
        prev_k = None
        for k, p in enumerate(paragraphs):
            w = words(p)
            if len(w) < 12:
                continue
            runs = [tuple(w[i:i + N]) for i in range(len(w) - N + 1)]
            starts = [x for r in runs[:8] for x in at.get(r, []) if x >= prev_end]
            if not starts:
                continue
            first = min(starts)
            ends = [x + N for r in runs[-8:] for x in at.get(r, []) if x >= first]
            last = max([e for e in ends if e - first < 4 * len(w) + 50] or [first + len(w)])
            if prev_k is not None and first - prev_end >= least:
                yield prev_k + 1, first - prev_end, pg[prev_end], ' '.join(ws[prev_end:prev_end + 18])
            # within the paragraph: a run of scan words that none of its own runs cover
            mine = set(runs)
            k0, hole = first, 0
            for i in range(first, min(last, len(ws) - N)):
                if tuple(ws[i:i + N]) in mine:
                    if hole >= least:
                        yield k + 0.5, hole, pg[k0], ' '.join(ws[k0:k0 + 18])
                    hole = 0
                else:
                    if hole == 0:
                        k0 = i
                    hole += 1
            prev_end, prev_k = last, k

    def aligned(self, paragraphs, first, last):
        """The share of the transcription's words that line up, in order, with the OCR of scan pages first..last.
        Unlike the four-word runs, one misread letter costs one word, not four runs."""
        import difflib
        mine = [w for p in paragraphs for w in words(p)]
        scan = [w for n in range(first, last + 1) for w in self.pages[n]]
        sm = difflib.SequenceMatcher(None, scan, mine, autojunk=False)
        return sum(b.size for b in sm.get_matching_blocks()) / (len(mine) or 1)

    def label(self, n):
        return self.labels[n] if n < len(self.labels) and self.labels[n] else f'scan {n + 1}'

    def match(self, text):
        """(share of the text's four-word runs found in the scan, the scan pages they were found on)."""
        ws = words(text)
        runs = [tuple(ws[k:k + N]) for k in range(len(ws) - N + 1)]
        if not runs:
            return None, []
        hits, pages = 0, {}
        for r in runs:
            on = self.where.get(r)
            if on:
                hits += 1
                for n in on:
                    pages[n] = pages.get(n, 0) + 1
        best = sorted(pages, key=lambda n: -pages[n])[:3]
        return hits / len(runs), sorted(best)


def check(name, scans, fetcher=None):
    with open(os.path.join(FULL, name + '.json'), encoding='utf-8') as fh:
        t = json.load(fh)
    scan = t.get('scan')
    if not scan:
        return None
    if scan['ia'] not in scans:
        scans[scan['ia']] = Scan(scan['ia'], fetcher)
    s = scans[scan['ia']]
    rows = []
    for k, p in enumerate(t['paragraphs']):
        share, pages = s.match(p)
        rows.append({'n': k + 1, 'share': share, 'pages': pages, 'words': len(words(p)), 'start': p[:70]})
    return t, s, rows


def summary(rows):
    scored = [r for r in rows if r['share'] is not None and r['words'] >= 12]
    tot = sum(r['words'] for r in scored) or 1
    weighted = sum(r['share'] * r['words'] for r in scored) / tot
    low = [r for r in scored if r['share'] < 0.6]
    return weighted, low, scored


def span(t, rows):
    """The scan pages the text runs over: from its leaf to the last page a paragraph was found on, following
    found pages on from the leaf while each lies within 25 pages of the one before (a stray match in an index
    at the back of the volume does not stretch the span)."""
    first = t['scan'].get('leaf', 0)
    last = first
    for n in sorted({n for r in rows for n in r['pages'] if n >= first}):
        if n - last > 25:
            break
        last = n
    return first, last


def report(name, t, s, rows):
    weighted, low, scored = summary(rows)
    first, last = span(t, rows)
    lines = [f'# Scan check: {name}', '',
             f'- Text: {t["edition"]}', f'- Transcription: {t.get("transcription", "")}',
             f'- Scan: https://archive.org/details/{s.ia}', f'- Paragraphs: {len(rows)}; checked (12 words or more): {len(scored)}',
             f'- Four-word runs found in the scan, weighted by length: {weighted:.1%}',
             f'- Paragraphs below 60%: {len(low)}',
             f'- Words lining up in order with the OCR of scan pages {first}–{last}: {s.aligned(t["paragraphs"], first, last):.1%}', '',
             'OCR errors keep a faithful copy below 100%. A paragraph well below its neighbours, or one found on no page, '
             'is to be read against the page image before the text is called checked.', '',
             '| ¶ | words | found | scan pages | begins |', '|---|---|---|---|---|']
    for r in rows:
        share = '—' if r['share'] is None else f'{r["share"]:.0%}'
        pages = ', '.join(f'[{s.label(n)}](https://archive.org/details/{s.ia}/page/n{n})' for n in r['pages']) or 'not found'
        lines.append(f'| {r["n"]} | {r["words"]} | {share} | {pages} | {r["start"].replace("|", "/")} |')
    os.makedirs(REPORTS, exist_ok=True)
    with open(os.path.join(REPORTS, name + '.md'), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write('\n'.join(lines) + '\n')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('names', nargs='*', help='fulltext file names without .json, e.g. nicaea-i-325.en')
    ap.add_argument('--all', action='store_true')
    ap.add_argument('--report', action='store_true', help='write docs/scan-checks/<name>.md')
    ap.add_argument('--gaps', action='store_true', help='list what the scan prints between paragraphs')
    ap.add_argument('--find', nargs=2, metavar=('IA', 'PHRASE'), help='the scan pages a phrase occurs on')
    ap.add_argument('--pages', nargs=3, metavar=('IA', 'FROM', 'TO'), help='print the OCR of scan pages FROM to TO')
    a = ap.parse_args()
    if a.pages:
        s = Scan(a.pages[0])
        for n in range(int(a.pages[1]), int(a.pages[2]) + 1):
            print(f'===== n{n} (p. {s.label(n)})')
            print(s.raw[n])
        return
    if a.find:
        s = Scan(a.find[0])
        share, pages = s.match(a.find[1])
        if share is None:
            sys.exit('give a phrase of at least four words')
        print(f'{share:.0%} of runs found;', ', '.join(f'n{n} (p. {s.label(n)})' for n in pages) or 'no page')
        return
    names = a.names or ([f[:-5] for f in sorted(os.listdir(FULL)) if f.endswith('.json')] if a.all else [])
    scans, f = {}, Fetcher()
    for name in names:
        out = check(name, scans, f)
        if not out:
            if a.names:
                print(f'{name}: names no scan; nothing to compare', file=sys.stderr)
            continue
        t, s, rows = out
        weighted, low, scored = summary(rows)
        first, last = span(t, rows)
        print(f'{name}: {len(rows)} paragraphs, {weighted:.1%} of four-word runs found in {s.ia}; {len(low)} below 60%; '
              f'{s.aligned(t["paragraphs"], first, last):.1%} of words in order with the OCR')
        for r in low:
            print(f'   ¶{r["n"]} {r["share"]:.0%} ({r["words"]} words) {r["start"]}')
        if a.report:
            report(name, t, s, rows)
        if a.gaps:
            for after, n, page, sample in s.gaps(t['paragraphs'], t['scan'].get('leaf', 0)):
                print(f'   {"inside ¶" + str(int(after + 0.5)) if after % 1 else "gap after ¶" + str(after)}: {n} words on {s.label(page)}: {sample}')


if __name__ == '__main__':
    main()
