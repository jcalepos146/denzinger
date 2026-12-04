"""Source-linked editorial drafts; no automatic doctrinal grades or source verification."""
import json
from pathlib import Path
from urllib.parse import quote
from html import escape

SRC = Path(__file__).resolve().parents[1] / "src"

def load_dogmatica():
    return json.loads((SRC / "data" / "dogmatica.json").read_text(encoding="utf-8"))

def make_dogmatica(d, shelf, spec, shelfmap):
    if spec["schemaVersion"] != 1:
        raise ValueError("Unknown Dogmatica schema")
    entries = {e["id"]: e for e in d["entries"]}
    sealed = {x["id"] for x in d["continuity"].get("sealed", {}).get("cases", [])}
    cases = {c["id"]: c for c in d["continuity"]["cases"] if not c.get("sealed") and c["id"] not in sealed}
    props = {p["id"]: (c["id"], p) for c in cases.values() for p in c["propositions"]}
    books = {b["ia"]: b for s in shelf["series"] for b in s["books"]}
    articles = {a["id"]: a for a in spec["articles"]}
    schools = {s["id"]: s for s in spec["schools"]}
    if len(articles) != len(spec["articles"]) or len(schools) != len(spec["schools"]):
        raise ValueError("Duplicate article or school")
    def check_refs(refs, table, context):
        for ref in refs:
            if ref not in table:
                raise ValueError("Unknown public reference " + str(ref) + " in " + context)
    def places(ref):
        return [{k: x[k] for k in ("ia", "leaf", "cite", "how") if k in x}
                for x in shelfmap.get("entries", {}).get(ref, []) if x.get("ia") in books]
    drafts = []
    seen = set(props)
    for p in spec["drafts"]:
        if p["id"] in seen or p["review"] != "draft" or p["form"] != "editorial paraphrase" or not p["statement"].strip():
            raise ValueError("Invalid draft " + p["id"])
        seen.add(p["id"])
        check_refs([p["ref"]], entries, p["id"])
        check_refs([p["topic"]], articles, p["id"])
        review = p.get("localReview")
        if review:
            from datetime import date
            date.fromisoformat(review["date"])
            if review["status"] != "local_text_checked" or not all(review.get(k) for k in ("locator","note","method","anchor")):
                raise ValueError("Invalid local text review " + p["id"])
            text = " ".join(entries[p["ref"]]["text"])
            if review["anchor"] not in text:
                raise ValueError("Local source anchor changed; recheck " + p["id"])
        matches = [pid for pid, (_, prior) in props.items() if prior.get("ref") == p["ref"]]
        drafts.append(dict(p, source_href="../#n" + quote(p["ref"], safe=""), places=places(p["ref"]),
                           existing_same_passage=matches, formal_object=None, assent=None, binding_status=None))
    for a in articles.values():
        check_refs(a["cases"], cases, a["id"])
        check_refs(a["props"], props, a["id"])
        check_refs(a["profiles"], schools, a["id"])
        check_refs(a["books"], books, a["id"])
        for _, _, refs in a["sections"]:
            check_refs(refs, entries, a["id"])
    for s in schools.values():
        for author in s["authors"]:
            check_refs(author["props"], props, s["id"])
            check_refs(author["books"], books, s["id"])
    for acq in spec["acquisitions"]:
        check_refs(acq["books"], books, acq["title"])
        for link in acq.get("external", []):
            if not link["url"].startswith("https://") or not link["label"]:
                raise ValueError("Invalid acquisition lead")
    return dict(spec, drafts=drafts, existing_count=len(props), existing_review_status="Case-level verification is not individual proposition review",
                individually_reviewed=0, local_text_checked=sum(bool(p.get("localReview")) for p in drafts), indexed_count=len(props)+len(drafts),
                linked_scan_drafts=sum(bool(p["places"]) for p in drafts),
                cited_books={b: {"title": books[b]["title"], "year": books[b]["year"]} for b in {b for a in articles.values() for b in a["books"]}})

def build_dogmatica(d, out, url, built, head):
    root = Path(out) / "dogmatica"
    root.mkdir(parents=True, exist_ok=True)
    shelf = json.loads((SRC / "data" / "shelf.json").read_text(encoding="utf-8"))
    smap = json.loads((SRC / "data" / "shelf-map.json").read_text(encoding="utf-8"))
    data = make_dogmatica(d, shelf, load_dogmatica(), smap)
    data["built"] = built
    (root / "data.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    for name in ("app.js", "style.css"):
        (root / name).write_text((SRC / "dogmatica" / name).read_text(encoding="utf-8"), encoding="utf-8")
    body = (SRC / "dogmatica" / "shell.html").read_text(encoding="utf-8")
    page = head("Dogmatica · Eodem Sensu", "A source-linked systematic theology research collection.", url+"dogmatica/" if url else "", "../", '<link rel="stylesheet" href="style.css">', url)
    (root / "index.html").write_text(page+body+"</body></html>\n", encoding="utf-8")
