import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'build'))
from build import load_all, check, compact, head
from source_editions import load_editions
from sources_app import build_sources, catalog, check_sources, section_texts


class SourceLibraryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = load_all()
        cls.order, problems = check(cls.data)
        assert not problems, problems
        compact(cls.data, cls.order)
        cls.cat = catalog(cls.data, cls.order)
        cls.texts = section_texts(cls.data)

    def test_every_entry_is_readable_once(self):
        self.assertEqual(check_sources(self.cat, self.texts, self.order), [])

    def test_only_catalogued_documents_are_listed_as_documents(self):
        catalogued = {r['id'] for r in self.data['library']['records'] if r['grouping'] == 'catalogued'}
        self.assertEqual({d['id'] for d in self.cat['docs']}, catalogued)

    def test_documents_read_in_collection_order(self):
        pos = {eid: k for k, eid in enumerate(self.order)}
        for doc in self.cat['docs']:
            ids = [eid for eid, _ in doc['entries']]
            self.assertEqual(ids, sorted(ids, key=pos.__getitem__), doc['id'])

    def test_document_entries_point_at_their_section(self):
        held = {n: {r['id'] for r in rows} for n, rows in self.texts.items()}
        for doc in self.cat['docs']:
            for eid, n in doc['entries']:
                self.assertIn(eid, held[n], doc['id'])

    def test_latin_is_the_latin_file_text(self):
        latin = self.data['latin']
        rows = [r for rows in self.texts.values() for r in rows if 'la' in r]
        self.assertTrue(rows)
        for r in rows[:200]:
            self.assertTrue(any(latin.get(n) and latin[n] in r['la'] for n in r['ds']), r['id'])

    def test_sealed_research_is_not_published(self):
        # the library publishes entries and catalogue records only, never the continuity layer
        self.assertEqual(set(self.cat), {'docs', 'sections'})
        with tempfile.TemporaryDirectory() as out:
            build_sources(self.data, self.order, out, '', '2026-01-01', load_editions(), head)
            files = [p.name for p in Path(out, 'sources').rglob('*')]
            self.assertNotIn('sealed.json', files)
            self.assertNotIn('continuity.json', files)
            page = Path(out, 'sources', 'index.html').read_text(encoding='utf-8')
            self.assertIn('aria-label="Search the source library"', page)
            self.assertIn('href="../"', page)
            cat = json.loads(Path(out, 'sources', 'data', 'catalog.json').read_text(encoding='utf-8'))
            self.assertEqual(len(cat['editions']), len(load_editions()))
            for s in cat['sections']:
                self.assertTrue(Path(out, 'sources', 'data', 'text', f'{s["n"]}.json').exists())


class CompleteTextRightsTests(unittest.TestCase):
    """Only public-domain texts are shown whole; modern official texts are a word index only."""

    @classmethod
    def setUpClass(cls):
        from sources_app import load_fulltexts, load_index, load_shelf, check_complete, PD_BEFORE, PREVIEW_WORDS
        cls.data = load_all()
        cls.full, cls.index, cls.shelf = load_fulltexts(), load_index(), load_shelf()
        cls.check = staticmethod(check_complete)
        cls.PD, cls.PREVIEW = PD_BEFORE, PREVIEW_WORDS

    def test_committed_texts_pass(self):
        self.assertEqual(self.check(self.data, self.full, self.index, self.shelf), [])

    def test_a_modern_text_cannot_be_shown_whole(self):
        name, t = next(iter(self.full.items()))
        bad = dict(t, published=self.PD)
        self.assertTrue(self.check(self.data, {name: bad}, {}, {'series': []}))
        bad = dict(t, basis='permission')
        self.assertTrue(self.check(self.data, {name: bad}, {}, {'series': []}))

    def test_the_index_holds_no_text(self):
        for name, t in self.index.items():
            self.assertEqual(t['basis'], 'index-only', name)
            self.assertTrue(all(len(a[1].split()) <= self.PREVIEW for a in t['articles']), name)
            self.assertTrue(all(isinstance(k, int) for v in t['words'].values() for k in v), name)
            self.assertNotIn('text', t)
            self.assertNotIn('paragraphs', t)
        name, t = next(iter(self.index.items()))
        long_preview = dict(t, articles=[[a[0], ' '.join(['word'] * (self.PREVIEW + 1))] for a in t['articles']])
        self.assertTrue(self.check(self.data, {}, {name: long_preview}, {'series': []}))

    def test_shelf_books_are_public_domain(self):
        for s in self.shelf['series']:
            for b in s['books']:
                self.assertLess(b['year'], self.PD, b['ia'])
        bad = {'series': [{'id': 'x', 'books': [{'ia': 'somebook', 'year': self.PD}]}]}
        self.assertTrue(self.check(self.data, {}, {}, bad))


class SiteTranslationTests(unittest.TestCase):
    """A translation made for this site is shown only beside its public-domain original, paragraph for paragraph."""

    @classmethod
    def setUpClass(cls):
        from sources_app import load_fulltexts, check_complete
        cls.data = load_all()
        cls.full = load_fulltexts()
        cls.check = staticmethod(check_complete)
        cls.src = 'athanasian-creed.la'
        o = cls.full[cls.src]
        cls.good = {'doc': o['doc'], 'language': 'en', 'basis': 'site-translation', 'from': cls.src,
                    'edition': 'Translated for this site', 'url': o['url'], 'translator': 'Claude (AI assistant)',
                    'translated': '2026-12-03', 'review': {'status': 'unreviewed'},
                    'paragraphs': ['x'] * len(o['paragraphs'])}

    def problems(self, t):
        return self.check(self.data, {self.src: self.full[self.src], 'test.en': t}, {}, {'series': []})

    def test_a_translation_beside_its_original_passes(self):
        self.assertEqual(self.problems(self.good), [])
        reviewed = dict(self.good, review={'status': 'reviewed', 'reviewer': 'An editor', 'date': '2026-12-04'})
        self.assertEqual(self.problems(reviewed), [])

    def test_it_needs_a_public_domain_original_of_the_same_document(self):
        self.assertTrue(self.problems(dict(self.good, **{'from': 'no-such-text.la'})))
        self.assertTrue(self.problems(dict(self.good, doc='nicaea-i-325')))
        self.assertTrue(self.problems(dict(self.good, language='la')))

    def test_it_follows_the_original_paragraph_for_paragraph(self):
        self.assertTrue(self.problems(dict(self.good, paragraphs=self.good['paragraphs'][:-1])))

    def test_it_says_who_made_it_and_whether_it_was_reviewed(self):
        self.assertTrue(self.problems(dict(self.good, translator='')))
        self.assertTrue(self.problems(dict(self.good, translated='December')))
        self.assertTrue(self.problems(dict(self.good, review={'status': 'approved'})))
        self.assertTrue(self.problems(dict(self.good, review={'status': 'reviewed'})))


class ShelfMapTests(unittest.TestCase):
    """Places in the scanned books point at shelf volumes, and say how they were found."""

    @classmethod
    def setUpClass(cls):
        from sources_app import load_shelf, load_shelf_map, check_shelf_map
        cls.data = load_all()
        cls.shelf, cls.smap = load_shelf(), load_shelf_map()
        cls.check = staticmethod(check_shelf_map)
        cls.ids = {e['id'] for e in cls.data['entries']}

    def test_committed_map_passes(self):
        self.assertEqual(self.check(self.smap, self.shelf, self.ids), [])

    def test_text_matches_come_first(self):
        for eid, places in self.smap['entries'].items():
            hows = [p['how'] for p in places]
            self.assertEqual(hows, sorted(hows, key=lambda h: h != 'text'), eid)

    def test_a_place_off_the_shelf_is_refused(self):
        bad = {'entries': {'1': [{'ia': 'not-on-the-shelf', 'leaf': 3, 'cite': 'Mansi 1, col. 1', 'how': 'text'}]}}
        self.assertTrue(self.check(bad, self.shelf, self.ids))
        bad = {'entries': {'1': [{'ia': self.shelf['series'][0]['books'][0]['ia'], 'leaf': 3, 'cite': 'x', 'how': 'guess'}]}}
        self.assertTrue(self.check(bad, self.shelf, self.ids))

    def test_old_spellings_and_long_s_match(self):
        sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools' / 'sources'))
        from shelfmap import shingles
        self.assertEqual(shingles('habeant potestatem sacerdotes spiritualibus'),
                         shingles('habeant poteftatem facerdotes fpiritualibus'))
        self.assertEqual(shingles('praedecessoribus nostris gratia data'), shingles('predecessoribus nostris gracia data'))

    def test_a_search_across_volumes_must_stand_out(self):
        sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools' / 'sources'))
        from shelfmap import convincing
        long = set(map(str, range(40)))
        self.assertIsNotNone(convincing(long, [(20, 'a', 5), (6, 'b', 9)]))
        self.assertIsNone(convincing(long, [(20, 'a', 5), (12, 'b', 9)]))   # a rival page elsewhere
        self.assertIsNotNone(convincing(long, [(20, 'a', 5), (15, 'a', 6)]))  # the next page of the same text
        self.assertIsNone(convincing(long, [(8, 'a', 5)]))                     # too small a share
        short = set('abcdef')
        self.assertIsNotNone(convincing(short, [(6, 'a', 1), (2, 'b', 3)]))
        self.assertIsNone(convincing(short, [(5, 'a', 1)]))                    # a short entry must match whole

    def test_reading_the_1911_references(self):
        sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools' / 'sources'))
        from shelfmap import refs_on
        refs = refs_on('1 Th 182; Jf 573; ML 58, 40 A; Msi VII 975 A; BR(T) 5, 41 a sq.')
        got = {(r['series'], r['volume'], r['at']) for r in refs}
        self.assertEqual(got, {('migne-pl', '58', 40), ('mansi', '7', 975), ('bullarium', '5', 41)})


class ScanDocumentTests(unittest.TestCase):
    """Whole documents cut from the scans: public-domain volumes, bounded, each entry in one document."""

    @classmethod
    def setUpClass(cls):
        from sources_app import load_shelf, load_scans, check_scans
        cls.data = load_all()
        cls.shelf, cls.scans = load_shelf(), load_scans()
        cls.check = staticmethod(check_scans)
        cls.ids = {e['id'] for e in cls.data['entries']}

    def test_committed_documents_pass(self):
        self.assertEqual(self.check(self.scans, self.shelf, self.ids), [])

    def test_bad_documents_are_refused(self):
        name, t = next(iter(self.scans.items()))
        self.assertTrue(self.check({name: dict(t, ia='not-on-the-shelf')}, self.shelf, self.ids))
        self.assertTrue(self.check({name: dict(t, to=t['to'] + 1)}, self.shelf, self.ids))   # pages do not match scans
        self.assertTrue(self.check({name: t, 'copy': dict(t)}, self.shelf, self.ids))         # an entry in two documents

    def test_bullarium_bounds(self):
        sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools' / 'sources'))
        from extract import bullarium_bounds
        pages = ['text', 'CLXXXVI.\nConfirmantur duo decreta', 'Datum Romae, apud S. Mariam Maiorem', 'Clemens episcopus',
                 'propositio', 'propositio', 'nothing', 'CLXXXIX.\nMandatur Ordinariis', 'Datum Romae']
        # the number of the document before stands at 1, its date at 2: the later of the two starts ours;
        # the next number (7) comes before the next date (8)
        self.assertEqual(bullarium_bounds(pages, 4, 5), (2, 7))
        self.assertIsNone(bullarium_bounds(['a', 'b', 'c'], 1, 1))


if __name__ == '__main__':
    unittest.main()
