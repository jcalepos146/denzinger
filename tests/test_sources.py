"""Offline checks of the source fetcher's parsing and comparison (tools/sources)."""
import json
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'tools', 'sources'))
import paras as P  # noqa: E402
import sources as S  # noqa: E402

PAGE = """<html><head><title>x</title><script>var a=1;</script></head><body>
<p align="center">DECREE ON THE PASTORAL OFFICE</p>
<p>PREFACE</p>
<p>1. Christ the Lord, Son of the living God, came that He might save His people from their sins.(1)</p>
<p>2. In this Church of Christ the Roman pontiff, as the successor of Peter, enjoys supreme power.(2*) He is the pastor of all.</p>
<p>CHAPTER I</p>
<p>The bishops also have been designated by the Holy Spirit [3] to take the place of the apostles.</p>
<p>3. Bishops, sharing in the solicitude for all the churches, exercise this office in communion.</p>
<p>NOTES</p>
<p>1. Cf. Matt. 1:21.</p>
</body></html>"""


class Paras(unittest.TestCase):
    def setUp(self):
        self.ps = P.paras(PAGE)
        self.arts = P.articles(self.ps)

    def test_numbers_and_continuations(self):
        self.assertEqual(sorted(self.arts), [1, 2, 3])
        self.assertEqual(len(self.arts[2]), 2)  # an unnumbered paragraph belongs to the article before it

    def test_footnote_markers_removed(self):
        text = ' '.join(t for v in self.arts.values() for t in v)
        for mark in ('(1)', '(2*)', '[3]'):
            self.assertNotIn(mark, text)

    def test_stops_at_notes_and_keeps_headings(self):
        self.assertNotIn('Matt', ' '.join(self.arts[1]))
        self.assertEqual(self.ps[0]['head'], 'PREFACE')

    def test_roman(self):
        self.assertEqual([P.roman(x) for x in ('IV', 'IX', 'XL', 'XIV')], [4, 9, 40, 14])


class Compare(unittest.TestCase):
    SOURCE = S.norm('Bishops, sharing in the solicitude for all the churches, exercise this office (12) in communion with the pope.')

    def test_matching_entry_with_omissions(self):
        e = {'text': ['... Bishops, sharing in the solicitude for all the churches, exercise this office ...']}
        self.assertEqual(S.check_entry(e, self.SOURCE), [])

    def test_changed_word_is_reported(self):
        e = {'text': ['Bishops, sharing in the solicitude for all the dioceses, exercise this office in communion with the pope.']}
        bad = S.check_entry(e, self.SOURCE)
        self.assertEqual(len(bad), 1)
        self.assertGreater(bad[0]['similarity'], 0.8)

    def test_short_fragments_ignored(self):
        self.assertEqual(S.check_entry({'text': ['Amen ... so be it.']}, self.SOURCE), [])


class Helpers(unittest.TestCase):
    def test_local_articles(self):
        self.assertEqual(S.local_articles(['LG1', 'LG25', 'LGNP']), ('LG', {1, 25}))
        self.assertEqual(S.local_articles(['VC1', 'X2'])[0], None)

    def test_initials_avoid_taken_prefixes(self):
        self.assertEqual(S.initials('Christus Dominus', {'LG'}), ('CD', False))
        self.assertEqual(S.initials('Vita Consecrata', {'VC'}), ('VICO', True))

    def test_ranges(self):
        self.assertEqual(S.ranges([1, 2, 3, 5, 7, 8]), '1-3, 5, 7-8')
        self.assertEqual(S.ranges([]), '-')

    def test_source_line(self):
        t = {'title': 'Christus Dominus', 'genre': 'Decree', 'date': '1965-10-28'}
        self.assertEqual(S.source_line(t), '[From the Decree, "Christus Dominus," Oct. 28, 1965]')

    def test_archive_item(self):
        self.assertEqual(S.archive_item('https://archive.org/details/patrologiaecursu0087mign/page/n586/mode/2up'),
                         'patrologiaecursu0087mign')
        self.assertIsNone(S.archive_item('https://www.vatican.va/x.html'))


class Editions(unittest.TestCase):
    OCR = 'Paulus III. Bulla Ueritas ip-\nsa qua Indi ... SUBLIMIS   Deus sic dilexit ... Haec  sancta synodus ... Hec fancta'

    def test_phrase_tolerates_ocr(self):
        found = S.locate(self.OCR, ['Veritas ipsa', 'Sublimis Deus', 'Haec sancta', 'Dum diversas'])
        self.assertEqual(found['Veritas ipsa']['count'], 1)    # u for v, hyphen across a line
        self.assertEqual(found['Sublimis Deus']['count'], 1)   # case and spacing
        self.assertEqual(found['Haec sancta']['count'], 2)     # ae printed as e
        self.assertEqual(found['Dum diversas']['count'], 0)
        self.assertIn('Indi', found['Veritas ipsa']['hits'][0]['snippet'])

    def test_page_lookup_is_optional(self):
        def broken(words):
            raise OSError('offline')
        found = S.locate(self.OCR, ['Sublimis Deus'], pages=broken)
        self.assertEqual(found['Sublimis Deus']['count'], 1)
        self.assertIn('note', found['Sublimis Deus']['hits'][-1])

    def test_editions_list_is_public_domain_or_official(self):
        import json
        with open(os.path.join(S.HERE, 'editions.json'), encoding='utf-8') as fh:
            spec = json.load(fh)
        for t in spec['targets']:
            for s in t['sources']:
                if 'archive' in s:
                    self.assertLess(s['published'], S.PD_BEFORE, s['archive'])
                else:
                    self.assertIn('vatican.va', s['url'])


class Priorities(unittest.TestCase):
    def test_weakest_verdicts_rank_first(self):
        import priorities as PR
        items, cases = PR.build()
        self.assertTrue(items)
        self.assertEqual(items, sorted(items, key=lambda i: -i['score']))
        top = cases[items[0]['cases'][0]]
        self.assertTrue(top['verdict'] == 'unresolved_tension' or top['confidence'] == 'low')


if __name__ == '__main__':
    unittest.main()


class AssembleTests(unittest.TestCase):
    """fulltext.py: parts, apparatus dropped, corrections and insertions that must apply exactly once."""

    @classmethod
    def setUpClass(cls):
        sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'tools', 'sources'))
        from fulltext import assemble, tidy
        cls.assemble, cls.tidy = staticmethod(assemble), staticmethod(tidy)

    BLOCKS = ['Home', 'The Canons', 'Canon 1', 'First text , here .', 'Ancient Epitome: short.', 'Canon 2',
              'Second text ( with a note ) .', 'Hefele .', 'A note.', 'About this page']

    def test_drop_fix_insert(self):
        out = self.assemble(self.BLOCKS, {'start': 'The Canons', 'end': 'About this page', 'drop': ['Ancient Epitome'],
                                          'dropNotes': ['Hefele .'], 'fix': [['Canon 2', 'Canon 3']],
                                          'insert': [{'after': 'First text', 'from': 'p. 1', 'paragraphs': ['Canon 2', 'Supplied.']}]})
        self.assertEqual(out, ['The Canons', 'Canon 1', 'First text, here.', 'Canon 2', 'Supplied.', 'Canon 3',
                               'Second text (with a note).'])

    def test_a_correction_that_does_not_apply_fails(self):
        with self.assertRaises(ValueError):
            self.assemble(self.BLOCKS, {'start': 'The Canons', 'end': 'About', 'fix': [['Canon 9', 'Canon 10']]})
        with self.assertRaises(ValueError):
            self.assemble(self.BLOCKS, {'start': 'The Canons', 'end': 'About', 'insert': [{'after': 'Canon', 'from': 'x', 'paragraphs': ['y']}]})
        with self.assertRaises(ValueError):
            self.assemble(self.BLOCKS, {'parts': [{'start': 'Nowhere'}]})

    def test_scan_texts_record_their_supplements(self):
        full = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'src', 'data', 'fulltexts')
        for f in os.listdir(full):
            with open(os.path.join(full, f), encoding='utf-8') as fh:
                t = json.load(fh)
            for s in t.get('supplements', []):
                self.assertTrue(s['from'] and all(1 <= n <= len(t['paragraphs']) for n in s['paragraphs']), f)
            if 'scan' in t:
                self.assertIsInstance(t['scan'].get('leaf'), int, f)
