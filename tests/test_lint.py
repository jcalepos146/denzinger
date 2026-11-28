"""The build's data-quality notes: cross-references, document dates and the README's counts."""
import copy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'build'))
import build as B  # noqa: E402


class LintTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = B.load_all()
        cls.order, problems = B.check(cls.data)
        assert not problems, problems

    def test_the_data_has_no_notes(self):
        self.assertEqual(B.warnings(self.data, self.order), [])

    def test_modern_entries_cite_articles_not_denzinger(self):
        refs = lambda i, t: list(B.denzinger_refs({'id': i, 'text': [t]}))
        self.assertEqual(refs('AD20051222', 'proclaiming his death (cf. Lumen Gentium, n. 8).'), [])
        self.assertEqual(refs('LDP3', 'practically non-existent" (n. 2267).'), [])
        self.assertEqual(refs('LGNP', 'Cf. n. 22, end of 1 1.'), [])
        self.assertEqual(refs('AD19961022', 'certain fixed points (cf. n. 2327).'), ['2327'])
        self.assertEqual(refs('1525', 'as was said above [see n. 1524].'), ['1524'])

    def test_a_wrong_date_is_noted(self):
        d = copy.deepcopy(self.data)
        by_id = {e['id']: e for e in d['entries']}
        by_id['2299']['source'] = '[From the same Encyclical, "Mediator Dei," November 30, 1947]'
        self.assertTrue(any('2299' in w for w in B.date_notes(d, by_id)))

    def test_readme_counts_are_checked(self):
        d = copy.deepcopy(self.data)
        d['threads'] = d['threads'][:-1]
        self.assertTrue(any('doctrinal threads' in w for w in B.readme_notes(d)))

    def test_full_text_records_hold_every_article(self):
        import re
        for r in self.data['document_metadata']:
            if r.get('coverage') == 'full-text' and r.get('totalSections'):
                nums = sorted(int(m.group(1)) for m in (re.fullmatch(r'[A-Z]+(\d+)', i) for i in r['entryIds']) if m)
                self.assertEqual(nums, list(range(1, r['totalSections'] + 1)), r['id'])

    def test_machine_agreement_is_not_called_proofreading(self):
        machine = {'against': 'Denzinger-Bannwart (1911)', 'date': '2026-11-28', 'method': 'machine'}
        editor = {'against': 'DH 43', 'date': '2026-11-28'}
        self.assertIn('compared by machine', B.latin_status([machine]))
        self.assertNotIn('Proofread', B.latin_status([machine]))
        self.assertTrue(B.latin_status([editor]).startswith('Proofread'))
        self.assertIn('Not yet', B.latin_status([machine, None]))

    def test_an_outside_review_needs_consent_and_a_summary(self):
        d = copy.deepcopy(self.data)
        case = next(c for c in d['continuity']['cases'] if c['id'] == 'C4')
        case['reviews'] = [{'reviewer': 'A. Scholar', 'date': '2026-11-28', 'scope': 'whole case', 'assessment': 'disagrees', 'summary': 'x'}]
        _, problems = B.check(d)
        self.assertTrue(any('consent' in p for p in problems))
        case['reviews'][0]['consent'] = True
        _, problems = B.check(d)
        self.assertFalse(any('outside review' in p for p in problems))


if __name__ == '__main__':
    unittest.main()
