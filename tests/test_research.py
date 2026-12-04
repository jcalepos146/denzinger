import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "build"))
from research import make_research

class ResearchTests(unittest.TestCase):
    def test_public_only_and_valid_edges(self):
        d = dict(entries=[dict(id="1", topic="Creed")],
                 concepts=[dict(id="faith", label="Faith", refs=["1", "missing"])],
                 threads=[], relations=[],
                 continuity=dict(sealed={"cases":[{"id":"S"}]}, vocab={k:{} for k in ("formal_object","assent","binding_status","evidence","verdict")},
                    cases=[dict(id="A",title="Public",propositions=[dict(id="a1",ref="1",says="Public statement",evidence="D")],edges=[]),
                           dict(id="S",title="Secret",propositions=[dict(id="s1",says="Never export this")]),
                           dict(id="X",title="Sealed",sealed=True,propositions=[dict(id="x1",says="Private")])]))
        j=make_research(d,{"series":[]})
        self.assertEqual([p["id"] for p in j["propositions"]],["a1"])
        self.assertNotIn("Secret",str(j))
        self.assertNotIn("Private",str(j))
        nodes={n["id"] for n in j["nodes"]}
        self.assertTrue(all(e["source"] in nodes and e["target"] in nodes for e in j["edges"]))
        self.assertNotIn("entry:missing",nodes)

    def test_real_public_corpus(self):
        import json
        root = Path(__file__).resolve().parents[1] / "src" / "data"
        load = lambda name: json.loads((root / name).read_text(encoding="utf-8"))
        d = {k: load(k + ".json") for k in ("entries", "concepts", "threads", "relations", "continuity")}
        d["document_metadata"] = load("documents.json")
        j = make_research(d, load("shelf.json"))
        sealed = {c["id"] for c in d["continuity"].get("sealed", {}).get("cases", [])}
        public = [c for c in d["continuity"]["cases"] if not c.get("sealed") and c["id"] not in sealed]
        expected = {p["id"]: p for c in public for p in c["propositions"]}
        self.assertEqual(set(expected), {p["id"] for p in j["propositions"]})
        nodes = {n["id"] for n in j["nodes"]}
        self.assertEqual(len(nodes), len(j["nodes"]))
        self.assertTrue(all(e["source"] in nodes and e["target"] in nodes for e in j["edges"]))
        self.assertTrue(any(n["kind"] == "document" for n in j["nodes"]))
        for p in j["propositions"]:
            self.assertEqual(expected[p["id"]].get("ext"), p.get("ext"))
            self.assertEqual(expected[p["id"]].get("quote"), p.get("quote"))
            self.assertNotIn(p["case"], sealed)
        covered = {p.get("ref") for p in j["propositions"]}
        refs = [c["ref"] for c in j["candidates"]]
        self.assertTrue(refs)
        self.assertEqual(len(refs), len(set(refs)))
        self.assertFalse(set(refs) & covered)
        self.assertTrue(all("entry:" + ref in nodes for ref in refs))
        self.assertTrue(all(b["year"] < 1931 for b in j["books"]))
        self.assertEqual(len(j["books"]), len({b["id"] for b in j["books"]}))
        self.assertTrue({"synopsistheologi01tanq", "synopsistheologi02tanq", "synopsistheologi03tanq"} <= {b["id"] for b in j["books"]})
