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
