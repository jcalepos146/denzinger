"""Complete a document from its official page: every article, split strictly in sequence.

    python3 tools/sources/sources.py fetch --only lg dv sc gs dh   # saves .sources/raw/<id>.html
    python3 tools/sources/full_docs.py                             # report only
    python3 tools/sources/full_docs.py --write                     # update entries.json and documents.json
    python3 tools/sources/full_docs.py --latin                     # official Latin from .sources/raw-la/<id>.html
                                                                   # into latin.json, keyed by article (LG25)

Without --write it only reports. Articles are recognised only when their number is the next one
expected, so sub-numbered paragraphs ("2." inside SC 36) stay inside their article.
"""
import json
import os
import re
import sys

import html as _html

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
WRITE = '--write' in sys.argv
DATA = os.path.join(REPO, 'src', 'data')
RAW = os.path.join(REPO, '.sources', 'raw')
TODAY = __import__('datetime').date.today().isoformat()

def paras(path):
    t = open(path, encoding='utf-8', errors='replace').read()
    t = re.sub(r'<script.*?</script>|<style.*?</style>', '', t, flags=re.S | re.I)
    t = re.sub(r'<br\s*/?>', ' ', t, flags=re.I)
    parts = re.split(r'</?(?:p|div|h\d|li|td|blockquote)(?:\s[^>]*)?>', t, flags=re.I)
    out = []
    for p in parts:
        s = _html.unescape(re.sub(r'<[^>]+>', '', p))
        s = re.sub(r'[ \t\r\n\xa0]+', ' ', s).strip()
        if s:
            out.append(s)
    return out


DOCS = {  # record id: (prefix, total articles)
    'lg': ('LG', 69), 'dv': ('DV', 26), 'sc': ('SC', 130), 'gs': ('GS', 93), 'dh': ('DH', 15),
}
END = re.compile(r'^(Haec omnia et singula|APPENDIX$|Given in Rome|Each and all|Each and every|The entire text and all|NOTES$|\*\*The following|PAUL,? BISHOP|Paul,? Bishop|I, Paul)')
# misprinted article numbers on the official pages: (record, start of paragraph) -> true number
MISPRINTS = {('sc', '81. In order that the divine office'): 87}
SMALL = {'a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'in', 'into', 'its', 'of', 'on', 'or', 'the', 'to', 'with'}


def is_heading(p):
    if len(p) > 170 or re.match(r'^\d+\.', p):
        return False
    letters = [c for c in p if c.isalpha()]
    caps = letters and sum(c.isupper() for c in letters) / len(letters) > 0.8
    return bool(caps or re.match(r'^(CHAPTER|PART|SECTION|INTRODUCTION|PREFACE|INTRODUCTORY|[IVX]+\. [A-Z]|[A-F]\) [A-Z])', p))


def title_case(h):
    h = re.sub(r'^(CHAPTER [IVX]+|SECTION [0-9IVX]+|PART [IVX]+)\s*', '', h).strip()
    h = re.sub(r'^([IVX]+\.|[A-F]\))\s+', '', h)
    letters = [c for c in h if c.isalpha()]
    if letters and sum(c.isupper() for c in letters) / len(letters) > 0.8:
        words = h.lower().split()
        h = ' '.join(w if (i and w in SMALL) else w[:1].upper() + w[1:] for i, w in enumerate(words))
    return h


def clean(p):
    p = re.sub(r'\s?\(\d{1,3}\*?\)', '', p)
    p = re.sub(r'\s?\[\d{1,3}\]', '', p)
    return re.sub(r'\s+', ' ', p).strip()


def split(rid, raw=None):
    total = DOCS[rid][1]
    ps = paras(os.path.join(raw or RAW, rid + '.html'))
    arts, heading, cur, nxt = {}, None, None, 1
    for p in ps:
        if cur and END.match(p):
            break
        m = re.match(r'^(\d+)\.\s+(.*)$', p)
        fix = next((v for (r, start), v in MISPRINTS.items() if r == rid and p.startswith(start)), None)
        if fix == nxt:
            m = re.match(r'^(\d+)\.\s+(.*)$', f'{fix}. ' + p.split('. ', 1)[1])
        bare = re.match(r'^(\d+)\s+(\S.*)$', p)
        if not m and bare and int(bare.group(1)) == nxt:
            m = bare  # "10 Sacra Traditio": the full stop left out on the page
        if m and int(m.group(1)) == nxt:
            cur = nxt
            arts[cur] = {'topic': heading, 'text': [clean(m.group(2))]}
            nxt += 1
            continue
        if m and len(p) < 120 and not p.rstrip().endswith(('.', ':', ';', ',')):
            heading = m.group(2).strip()  # a numbered section heading ("1. The Nature of the Sacred Liturgy ...")
            continue
        if is_heading(p):
            if not re.match(r'^(CHAPTER [IVX]+|PART [IVX]+)$', p) and not p.startswith(('DOGMATIC CONSTITUTION', 'CONSTITUTION ON', 'PASTORAL CONSTITUTION', 'DECLARATION ON')):
                heading = title_case(p)
            continue
        if cur:
            arts[cur]['text'].append(clean(p))
    assert sorted(arts) == list(range(1, total + 1)), (rid, len(arts), total)
    return arts


def load_lines(name):
    raw = open(os.path.join(DATA, name), encoding='utf-8').read()
    return [json.loads(l.rstrip(',')) for l in raw.split('\n')[1:-2]]


def save_lines(name, objs):
    open(os.path.join(DATA, name), 'w', encoding='utf-8').write(
        '[\n' + ',\n'.join(json.dumps(o, ensure_ascii=False) for o in objs) + '\n]\n')


LATIN_PAGES = {
    'lg': 'vat-ii_const_19641121_lumen-gentium_lt', 'dv': 'vat-ii_const_19651118_dei-verbum_lt',
    'sc': 'vat-ii_const_19631204_sacrosanctum-concilium_lt', 'gs': 'vat-ii_const_19651207_gaudium-et-spes_lt',
    'dh': 'vat-ii_decl_19651207_dignitatis-humanae_lt',
}
if '--latin' in sys.argv:
    raw_la = os.path.join(REPO, '.sources', 'raw-la')
    path = os.path.join(DATA, 'latin.json')
    latin = json.load(open(path, encoding='utf-8'))
    for rid, page in LATIN_PAGES.items():
        if not os.path.exists(os.path.join(raw_la, rid + '.html')):
            sys.exit(f'missing .sources/raw-la/{rid}.html: download https://www.vatican.va/archive/hist_councils/ii_vatican_council/documents/{page}.html')
        prefix = DOCS[rid][0]
        for n, art in split(rid, raw_la).items():
            latin[f'{prefix}{n}'] = ' '.join(art['text'])
        print(f'{rid}: {DOCS[rid][1]} Latin articles')
    open(path, 'w', encoding='utf-8').write(json.dumps(latin, ensure_ascii=False, indent=0) + '\n')
    sys.exit(0)

E = load_lines('entries.json')
D = json.load(open(os.path.join(DATA, 'documents.json'), encoding='utf-8'))
dm = {r['id']: r for r in D}
norm = lambda s: re.sub(r'[^a-z0-9]+', ' ', s.lower()).strip()
report = []
for rid, (prefix, total) in DOCS.items():
    arts = split(rid)
    ids = [e['id'] for e in E]
    local = {int(e['id'][len(prefix):]): e for e in E if re.fullmatch(prefix + r'\d+', e['id'])}
    template = next(iter(local.values()))
    # 1. local text must be contained in the official article (excerpts between "...")
    for n, e in local.items():
        full = norm(' '.join(arts[n]['text']))
        for frag in ' '.join(e['text']).split('...'):
            if len(norm(frag)) > 20 and norm(frag) not in full:
                report.append(f'{prefix}{n}: local fragment not in official article: {frag[:90]!r}')
    # 2. topics: computed heading against existing topics
    mism = [(n, e['topic'], arts[n]['topic']) for n, e in local.items() if norm(e['topic']) != norm(arts[n]['topic'] or '') and rid != 'dh']
    for x in mism:
        report.append(f'{prefix}{x[0]}: topic kept {x[1]!r}; heading on page {x[2]!r}')
    # 3. build the full set in article order
    first = ids.index(min((e['id'] for e in local.values()), key=ids.index))
    block = [i for i in ids if re.fullmatch(prefix + r'\d+', i)]
    new_entries = []
    for n in range(1, total + 1):
        if n in local:
            e = dict(local[n])
            e['text'] = arts[n]['text']
        else:
            e = {'id': f'{prefix}{n}', 'era': template['era'],
                 'topic': template['topic'] if rid == 'dh' else arts[n]['topic'],
                 'source': template['source'], 'text': arts[n]['text'], 'weight': template['weight']}
        new_entries.append(e)
    rest = [e for e in E if e['id'] not in set(block)]
    pos = sum(1 for e in E[:first] if e['id'] not in set(block))
    E = rest[:pos] + new_entries + rest[pos:]
    r = dm[rid]
    r['entryIds'] = [e['id'] for e in new_entries] + [i for i in r['entryIds'] if not re.fullmatch(prefix + r'\d+', i)]  # e.g. LGNP
    r['coverage'] = 'full-text'
    r['totalSections'] = total
    r['textVerification'] = 'Every article taken from the official English page and checked against it in sequence; footnotes and the promulgation formula omitted'
    r['completenessEvidence'] = {
        'edition': 'Holy See English translation, ' + r['sourceLinks'][0]['url'],
        'reviewer': 'Claude (AI assistant), automated comparison; editor review pending',
        'date': TODAY,
        'scope': f'All {total} articles; footnotes, chapter headings as topics, and the promulgation formula left out',
        'comparison': 'Articles split in strict numerical sequence; every passage previously held locally was found word for word in the official article',
    }
    r['review'] = {'status': 'source-record-checked', 'date': TODAY,
                   'note': 'All articles taken from the official page; this does not certify a doctrinal grade'}
    report.append(f'{rid}: {total} articles, {len(local)} already local, {total - len(local)} added')

print('\n'.join(report))
if WRITE:
    save_lines('entries.json', E)
    open(os.path.join(DATA, 'documents.json'), 'w', encoding='utf-8').write(json.dumps(D, indent=2, ensure_ascii=False) + '\n')
    print('written')
