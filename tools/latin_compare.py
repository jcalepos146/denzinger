"""Compare the site's Latin with a public-domain printed Denzinger, word by word.

    python3 tools/sources/sources.py editions        # downloads the 1911 Denzinger-Bannwart scans
    python3 tools/latin_compare.py                   # -> .sources/latin-report.md and latin-report.json
    python3 tools/latin_compare.py --mark            # also records agreeing passages in latin-checked.json

The printed witness is Denzinger-Bannwart, 11th edition (Freiburg, 1911), in two independent archive.org
scans. A word of the site's Latin counts as attested when either scan's OCR has it at the aligned place.
Spelling is normalised (u/v, i/j, ae/e, oe/e, accents, punctuation, case) before comparing, so only a
changed, added or missing word counts as a difference. Letters the OCR confuses are forgiven only
for words that occur elsewhere in the site's Latin, so a one-off typo in the site's text is still caught. OCR is not a transcription: a difference is a
place to look at on the page, not a correction. --mark records only passages with no difference at all,
because then two independent transcriptions agree word for word.
"""
import json
import os
import re
import sys
import unicodedata
from difflib import SequenceMatcher

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'src', 'data')
OUT = os.path.join(ROOT, '.sources')
SCANS = ['enchiridionsymbo00denz', 'enchiridionsymbo01denz']
AGAINST = 'Denzinger-Bannwart, 11th ed. (1911), two archive.org scans, spelling normalised'
LAST_IN_1911 = 2100  # the 1911 edition ends with Pius X; later old numbers are not in it


def norm_words(s):
    s = unicodedata.normalize('NFKD', s)
    s = ''.join(c for c in s if not unicodedata.combining(c))
    s = s.lower().replace('æ', 'ae').replace('œ', 'oe')
    s = re.sub(r'-\s*\d*\s*\n\s*(?:\d+\s+)?', '', s)   # words split across lines, around margin numbers
    s = s.replace('j', 'i').replace('v', 'u').replace('ae', 'e').replace('oe', 'e')
    words = re.findall(r'[a-z]+', s)
    out = []  # "A. S." is the printed abbreviation of "anathema sit"
    for w in words:
        if w == 's' and out and out[-1] in ('a', 'an'):
            out.pop(); continue
        out.append(w)
    return out


def load_scan(ident):
    path = os.path.join(OUT, 'editions', ident + '.txt')
    if not os.path.exists(path):
        sys.exit(f'missing {path}: run python3 tools/sources/sources.py editions first')
    words = norm_words(open(path, encoding='utf-8', errors='replace').read())
    index = {}
    for i in range(len(words) - 3):
        index.setdefault(tuple(words[i:i + 4]), []).append(i)
    return words, index


def skeleton(w):
    """Collapse the letters OCR confuses in this scan: li/h -> u, l -> i."""
    return w.replace('li', 'u').replace('h', 'u').replace('l', 'i')


def near(a, b):
    """Two words the OCR could have produced from the same print: skeletons within one edit."""
    a, b = skeleton(a), skeleton(b)
    if a == b:
        return True
    if abs(len(a) - len(b)) > 1 or min(len(a), len(b)) < 5:
        return False
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1] <= 1


VOCAB = {}  # word counts across the site's Latin; a one-off word is never matched loosely


def align(passage, scan):
    """Matched passage-word positions in the best place of one scan."""
    words, index = scan
    votes = {}
    for i in range(len(passage) - 3):
        for j in index.get(tuple(passage[i:i + 4]), ())[:50]:
            votes[(j - i) // 25] = votes.get((j - i) // 25, 0) + 1
    if not votes:
        return set(), None
    best = max(votes, key=votes.get) * 25
    lo = max(0, best - 40)
    window = words[lo:best + len(passage) + 40]
    sm = SequenceMatcher(None, [skeleton(w) for w in passage], [skeleton(w) for w in window], autojunk=False)
    matched = set()
    for tag, a1, a2, b1, b2 in sm.get_opcodes():
        if tag == 'equal':
            matched.update(range(a1, a2))
        elif tag == 'replace':
            pa, pb = passage[a1:a2], window[b1:b2]
            if ''.join(pa) == ''.join(pb) or skeleton(''.join(pa)) == skeleton(''.join(pb)):
                matched.update(range(a1, a2))          # a word split or run together
            elif len(pa) == len(pb):
                matched.update(a1 + k for k in range(len(pa)) if VOCAB.get(pa[k], 0) >= 2 and near(pa[k], pb[k]))
    return matched, lo


def main():
    latin = json.load(open(os.path.join(DATA, 'latin.json'), encoding='utf-8'))
    entries = [json.loads(l.rstrip(',')) for l in open(os.path.join(DATA, 'entries.json'), encoding='utf-8').read().split('\n')[1:-2]]
    old_of = {}
    for e in entries:
        m = re.match(r'(\d+)', e['id'])
        for n in e.get('ds', []):
            if m and not e.get('supplement'):
                old_of.setdefault(str(n), int(m.group(1)))
    for t in latin.values():
        for w in norm_words(t):
            VOCAB[w] = VOCAB.get(w, 0) + 1
    scans = [load_scan(s) for s in SCANS]
    rows = []
    for ds, text in latin.items():
        old = old_of.get(ds)
        if old is None or old > LAST_IN_1911 or not text.strip():
            continue
        passage = norm_words(re.sub(r'\(?\[?\s*cf\.?\s*DS\s[\d\s,.;–\-sf]*\]?\)?', ' ', text.replace('...', ' ')))
        if len(passage) < 8:
            continue
        aligned = [align(passage, s) for s in scans]
        found = [a[0] for a in aligned]
        attested = set().union(*found)
        best = max(range(len(scans)), key=lambda k: len(found[k]))
        printed = {}
        if aligned[best][1] is not None:
            lo = aligned[best][1]
            window = scans[best][0][lo:lo + len(passage) + 80]
            for tag, a1, a2, b1, b2 in SequenceMatcher(None, passage, window, autojunk=False).get_opcodes():
                if tag in ('replace', 'delete'):
                    for i in range(a1, a2):
                        printed[i] = ' '.join(window[b1:b2]) if tag == 'replace' else '—'
        missing = [i for i in range(len(passage)) if i not in attested]
        # runs of unattested words, with their context
        runs, cur = [], []
        for i in missing:
            if cur and i != cur[-1] + 1:
                runs.append(cur); cur = []
            cur.append(i)
        if cur:
            runs.append(cur)
        diffs = [' '.join(passage[max(0, r[0] - 3):r[0]]) + ' [' + ' '.join(passage[r[0]:r[-1] + 1]) + '] ' + ' '.join(passage[r[-1] + 1:r[-1] + 4])
                 + f' (print: {printed.get(r[0], "?")})' for r in runs]
        rows.append({'ds': ds, 'old': old, 'words': len(passage), 'attested': round(len(attested) / len(passage), 4), 'differences': diffs})
    rows.sort(key=lambda r: (r['attested'], int(r['ds'])))
    os.makedirs(OUT, exist_ok=True)
    json.dump(rows, open(os.path.join(OUT, 'latin-report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    exact = [r for r in rows if not r['differences']]
    with open(os.path.join(OUT, 'latin-report.md'), 'w', encoding='utf-8') as f:
        f.write(f'# Latin compared with Denzinger-Bannwart (1911)\n\n{len(rows)} passages compared; {len(exact)} agree word for word; '
                f'{len(rows) - len(exact)} have words neither scan attests at that place. Bracketed words are the site\'s, followed by what the OCR of the print has at that place; read the page before changing anything.\n\n')
        for r in rows:
            if r['differences']:
                f.write(f'- **DS {r["ds"]}** (n. {r["old"]}), {r["attested"]:.0%} attested: ' + '; '.join(r['differences'][:6]) + (' …' if len(r['differences']) > 6 else '') + '\n')
    print(f'{len(rows)} passages compared; {len(exact)} agree word for word; report in .sources/latin-report.md')
    if '--mark' in sys.argv:
        path = os.path.join(DATA, 'latin-checked.json')
        checked = json.load(open(path, encoding='utf-8'))
        have = {n for c in checked for n in c['ds']}
        today = __import__('datetime').date.today().isoformat()
        add = [{'ds': [r['ds']], 'against': AGAINST, 'date': today, 'method': 'machine'} for r in sorted(exact, key=lambda r: int(r['ds'])) if r['ds'] not in have]
        checked += add
        open(path, 'w', encoding='utf-8').write('[\n' + ',\n'.join(json.dumps(c, ensure_ascii=False) for c in checked) + '\n]\n' if checked else '[]\n')
        print(f'{len(add)} passages recorded in latin-checked.json')


if __name__ == '__main__':
    main()
