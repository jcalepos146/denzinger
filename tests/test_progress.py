import copy
import json
import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "build"))
from progress import MANIFEST, validate, counts, render, WORKSTREAMS

class DevelopmentProgressTests(unittest.TestCase):
    def setUp(self):
        self.data=json.loads(MANIFEST.read_text(encoding="utf-8"))
    def test_manifest_and_counts(self):
        validate(self.data)
        c=counts(self.data)
        self.assertEqual(set(c),WORKSTREAMS)
        self.assertTrue(all(0 <= x["complete"] <= x["total"] for x in c.values()))
    def test_no_unsubstantiated_completion(self):
        d=copy.deepcopy(self.data)
        m=next(m for w in d["workstreams"] for m in w["milestones"] if m["status"]=="complete")
        m["evidence"]=[]
        with self.assertRaises(ValueError):
            validate(d)
    def test_private_reference_rejected(self):
        d=copy.deepcopy(self.data)
        d["workstreams"][0]["milestones"][0]["evidence"]=["private/sealed-research.json"]
        with self.assertRaises(ValueError):
            validate(d)
    def test_render(self):
        page=render(self.data,{"Public records":153},"jcalepos146/denzinger")
        self.assertEqual(page.count("<progress "),12)
        self.assertIn("Progress over time",page)
        self.assertIn("Public records",page)
        self.assertIn("Download roadmap",page)
