"""Public research atlas. Only explicit public editorial relationships are exported."""
import json
from pathlib import Path
from urllib.parse import quote

SRC = Path(__file__).resolve().parents[1] / "src"

def make_research(d, shelf):
    entries = {e["id"]: e for e in d["entries"]}
    nodes, edges, props, candidates = {}, [], [], {}
    def node(key, label, kind, href, **meta):
        nodes.setdefault(key, dict(id=key, label=label, kind=kind, href=href, **meta))
        return key
    def entry(ref):
        if ref not in entries:
            return None
        e = entries[ref]
        return node("entry:" + ref, ref + " · " + (e.get("topic") or "Denzinger"), "entry",
                    "../#n" + quote(ref, safe=""))
    def edge(a, b, kind, note="", origin=""):
        if a and b:
            edges.append(dict(source=a, target=b, kind=kind, note=note, origin=origin))
    for c in d["concepts"]:
        a = node("concept:" + c["id"], c["label"], "concept", "../#topics")
        for ref in c.get("refs", []):
            edge(a, entry(ref), "indexed under", origin="Concept index")
    for t in d["threads"]:
        a = node("thread:" + t["id"], t["title"], "thread", "../#thread-" + t["id"], summary=t.get("summary", ""))
        for st in t["steps"]:
            if st.get("ref"):
                ref = st["ref"]
                edge(a, entry(ref), "thread step", st.get("note", ""), "Doctrinal threads")
                if ref in entries:
                    c = candidates.setdefault(ref, {"ref": ref, "href": "../#n" + quote(ref, safe=""), "threads": [], "status": "awaiting segmentation and review"})
                    c["threads"].append({"id": t["id"], "title": t["title"], "note": st.get("note", "")})
    for rel in d["relations"]:
        edge(entry(rel["from"]), entry(rel["to"]), rel["kind"], rel.get("note", ""), "Editorial relationship: " + rel["id"])
    cont = d["continuity"]
    sealed_ids = {x["id"] for x in cont.get("sealed", {}).get("cases", [])}
    for c in cont["cases"]:
        if c.get("sealed") or c["id"] in sealed_ids:
            continue
        a = node("case:" + c["id"], c["title"], "case", "../#case-" + c["id"])
        ids = {}
        for p in c.get("propositions", []):
            # Explicit allowlist; do not export private fields or infer grades from entry metadata.
            item = {k: p[k] for k in ("id", "ref", "year", "formal_object", "assent", "binding_status", "evidence", "says", "note", "ext", "quote") if k in p}
            item.update(case=c["id"], case_title=c["title"], case_verdict=c.get("verdict"), source_verified=c.get("source_verified", False),
                        href="../#cp-" + p["id"], local_source=p.get("ref") in entries)
            if any(x["id"] == p["id"] for x in props):
                raise ValueError("Duplicate proposition: " + p["id"])
            props.append(item)
            b = node("prop:" + p["id"], p["id"] + " · " + p.get("says", ""), "proposition", item["href"])
            ids[p["id"]] = b
            edge(a, b, "examines", origin="Continuity research")
            edge(b, entry(p.get("ref")), "source passage", origin="Continuity research")
            if p.get("ext"):
                # An external citation is a bibliographic pointer, not a newly verified source.
                x = node("citation:" + p["id"], p["ext"], "external citation", item["href"])
                edge(b, x, "external citation", origin="Continuity research")
        for x, y, kind in c.get("edges", []):
            edge(ids.get(x), ids.get(y), kind, origin="Editorial case " + c["id"])
    # Connect already indexed passages to source inventory records; no inferred doctrinal edges.
    for doc in d.get("document_metadata", []):
        refs = [ref for ref in doc.get("entryIds", []) if "entry:" + ref in nodes]
        if refs:
            a = node("document:" + doc["id"], doc["title"], "document", "../#source-" + doc["id"])
            for ref in refs:
                edge(a, "entry:" + ref, "contains passage", origin="Source inventory")
    covered = {p["ref"] for p in props if p.get("ref")}
    queue = [c for ref, c in candidates.items() if ref not in covered]
    # Deduplicate exact edges without conflating distinct editorial notes.
    unique = {json.dumps(e, sort_keys=True): e for e in edges}
    books = []
    for s in shelf.get("series", []):
        for b in s.get("books", []):
            books.append(dict(id=b["ia"], title=b["title"], year=b["year"], volume=b.get("volume", ""),
                              series=s["title"], language=s.get("language", ""), href="../sources/#/book/" + quote(b["ia"], safe="")))
    books.sort(key=lambda b: (b["year"], b["title"], b["id"]))
    return dict(schemaVersion=2, notice="Editorial research, not an act of the Magisterium. Index and thread edges indicate association, not doctrinal equivalence. Proposition grades are inherited from individual research cases.",
                nodes=list(nodes.values()), edges=list(unique.values()), propositions=props, books=books, candidates=queue,
                vocab={k: cont["vocab"][k] for k in ("formal_object", "assent", "binding_status", "evidence", "verdict")})

def build_research(d, out, url, built, head):
    root = Path(out) / "research"
    root.mkdir(parents=True, exist_ok=True)
    shelf = json.loads((SRC / "data" / "shelf.json").read_text(encoding="utf-8"))
    data = make_research(d, shelf)
    data["built"] = built
    (root / "data.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    for name in ("app.js", "style.css"):
        (root / name).write_text((SRC / "research" / name).read_text(encoding="utf-8"), encoding="utf-8")
    body = (SRC / "research" / "shell.html").read_text(encoding="utf-8")
    page = head("Research atlas · Eodem Sensu", "Explore doctrinal relationships, individual propositions and historical source editions.",
                url + "research/" if url else "", "../", '<link rel="stylesheet" href="style.css">', url)
    (root / "index.html").write_text(page + body + "</body></html>\n", encoding="utf-8")
