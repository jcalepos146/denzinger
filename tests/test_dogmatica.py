import json
import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "build"))
from dogmatica import make_dogmatica, load_dogmatica
from research import make_research

class DogmaticaTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root=Path(__file__).resolve().parents[1]/"src"/"data"
        load=lambda name: json.loads((root/(name+".json")).read_text(encoding="utf-8"))
        cls.d={k:load(k) for k in ("entries","continuity","concepts","threads","relations")}
        cls.d["document_metadata"]=load("documents")
        cls.shelf=load("shelf")
        cls.result=make_dogmatica(cls.d,cls.shelf,load_dogmatica(),load("shelf-map"))
    def test_drafts_are_not_reviewed_or_graded(self):
        x=self.result
        self.assertEqual(len(x["articles"]),5)
        self.assertEqual(len(x["drafts"]),97)
        self.assertEqual(x["indexed_count"],x["existing_count"]+97)
        self.assertEqual(x["individually_reviewed"],0)
        self.assertTrue(all(p["review"]=="draft" and p["assent"] is None and p["formal_object"] is None and p["binding_status"] is None for p in x["drafts"]))
    def test_links_resolve(self):
        graph=make_research(self.d,self.shelf,self.result)
        ids={n["id"] for n in graph["nodes"]}
        self.assertTrue(all(e["source"] in ids and e["target"] in ids for e in graph["edges"]))
        self.assertEqual(len([n for n in ids if n.startswith("draft:")]),97)
        self.assertTrue(all("article:"+p["topic"] in ids for p in self.result["drafts"]))
    def test_sealed_cases_excluded(self):
        spec=load_dogmatica()
        spec["articles"][0]["cases"].append("D1")
        with self.assertRaises(ValueError):
            make_dogmatica(self.d,self.shelf,spec,{})

    def test_local_review_not_full_verification(self):
        x=self.result
        self.assertEqual(x["local_text_checked"],17)
        self.assertEqual(x["individually_reviewed"],0)
        self.assertEqual(sum(bool(p.get("localReview")) for p in x["drafts"]),17)
        spec=load_dogmatica()
        p=next(p for p in spec["drafts"] if p.get("localReview"))
        p["localReview"]["anchor"]="not in the local source"
        with self.assertRaises(ValueError):
            make_dogmatica(self.d,self.shelf,spec,{})
        self.assertTrue(any(b["ia"]=="concordialiberia00moli" for s in self.shelf["series"] for b in s["books"]))
