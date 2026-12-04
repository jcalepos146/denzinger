"""Static, evidence-led development observatory. No private research is read."""
import json
from datetime import date
from html import escape
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "src" / "data" / "development-progress.json"
STATES = {"complete", "in_progress", "planned", "blocked"}
WORKSTREAMS = {"graph", "library", "encyclopedia", "propositions", "continuity", "ecumenical", "ai", "reader", "history", "credibility", "identity"}

def counts(data):
    return {w["id"]: {"complete": sum(m["status"] == "complete" for m in w["milestones"]),
                     "total": len(w["milestones"])} for w in data["workstreams"]}

def validate(data, root=ROOT):
    if data.get("schemaVersion") != 1:
        raise ValueError("Unknown progress schema")
    date.fromisoformat(data["asOf"])
    streams = data["workstreams"]
    ids = [w["id"] for w in streams]
    if len(ids) != len(set(ids)) or set(ids) != WORKSTREAMS:
        raise ValueError("Expected exactly the eleven unique workstreams")
    seen = set()
    for w in streams:
        if not all(w.get(k) for k in ("title", "wave", "goal", "next", "milestones")):
            raise ValueError("Incomplete workstream " + w["id"])
        for m in w["milestones"]:
            if m["id"] in seen or m["status"] not in STATES or not m.get("label") or not m.get("note"):
                raise ValueError("Invalid milestone " + m["id"])
            seen.add(m["id"])
            if m["status"] == "complete" and not m["evidence"]:
                raise ValueError("Complete milestone requires evidence: " + m["id"])
            for p in m["evidence"]:
                path = Path(p)
                if path.is_absolute() or ".." in path.parts or "private" in path.parts or path.name == "sealed.json" or not (root / path).is_file():
                    raise ValueError("Evidence must be an existing public repository file: " + p)
    last = ""
    labels_seen = set()
    for snapshot in data["history"]:
        stamp = snapshot["date"]
        date.fromisoformat(stamp)
        if stamp < last or stamp > data["asOf"] or set(snapshot["counts"]) != WORKSTREAMS or not snapshot.get("label"):
            raise ValueError("Invalid history snapshot " + stamp)
        key = (stamp, snapshot["label"])
        if key in labels_seen:
            raise ValueError("Duplicate release snapshot")
        labels_seen.add(key)
        last = stamp
        for c in snapshot["counts"].values():
            if type(c["complete"]) is not int or type(c["total"]) is not int or not 0 <= c["complete"] <= c["total"] or c["total"] == 0:
                raise ValueError("Invalid snapshot counts")
    if not data["history"]:
        raise ValueError("Record an initial snapshot")
    if data["history"][-1]["date"] == data["asOf"] and data["history"][-1]["counts"] != counts(data):
        raise ValueError("Current-date snapshot differs from current milestones")

def metric(complete, total):
    return round(complete * 100 / total) if total else 0

def render(data, corpus, repo):
    e = lambda x: escape(str(x), quote=True)
    c = counts(data)
    total = sum(x["total"] for x in c.values())
    done = sum(x["complete"] for x in c.values())
    labels = {"complete": "Implemented", "in_progress": "In progress", "planned": "Planned", "blocked": "Blocked"}
    status_counts = {s: sum(m["status"] == s for w in data["workstreams"] for m in w["milestones"]) for s in STATES}
    html = ['<header class="mast"><a href="../">Eodem Sensu · Denzinger</a><a href="../sources/">Source Library</a><a href="../research/">Research Atlas</a><a href="../dogmatica/">Dogmatica</a></header><main>',
            '<p class="eyebrow">EODEM SENSU / DEVELOPMENT OBSERVATORY</p><h1>Development &amp; roadmap</h1>',
            '<p class="lede">Eleven workstreams, one evidence-led roadmap. Follow implemented milestones, review gaps and the next concrete release objectives.</p>',
            f'<p class="muted">Roadmap baseline: {e(data["asOf"])} · roadmap v{data["schemaVersion"]}. {e(data["scope"])}</p>',
            f'<section class="hero"><div><p class="eyebrow">SCOPED MILESTONES IMPLEMENTED</p><strong class="big">{metric(done,total)}%</strong><p>{done} of {total} milestones</p><progress aria-label="Overall milestone completion" max="{total}" value="{done}">{done}/{total}</progress></div>',
            '<div class="status-grid">' + ''.join(f'<div><strong>{status_counts[s]}</strong><span>{labels[s]}</span></div>' for s in ("complete","in_progress","planned","blocked")) + '</div></section>',
            '<section><h2>Progress by workstream</h2><p class="muted">Every milestone counts once; partial work does not receive fractional credit. “Implemented” is a scoped deliverable, not a guarantee of deployment, external review, or comprehensive scholarly coverage.</p><div class="chart">']
    for w in data["workstreams"]:
        n,t = c[w["id"]]["complete"],c[w["id"]]["total"]
        html.append(f'<div class="bar-row"><a href="#{e(w["id"])}">{e(w["title"])}</a><progress aria-label="{e(w["title"])} milestones implemented" max="{t}" value="{n}">{n}/{t}</progress><span>{n}/{t} · {metric(n,t)}%</span></div>')
    html += ['</div></section><section><h2>Corpus indicators</h2><p class="muted">Computed from this build; these are volume indicators, not review or completion scores.</p><div class="metrics">']
    for name,value in corpus.items():
        html.append(f'<div><strong>{value:,}</strong><span>{e(name)}</span></div>')
    html += ['</div></section><section><h2>Workstream register</h2>']
    for w in data["workstreams"]:
        n,t = c[w["id"]]["complete"],c[w["id"]]["total"]
        html.append(f'<article id="{e(w["id"])}"><details><summary><span>{e(w["title"])}</span><span class="muted">{n}/{t} · {e(w["wave"])}</span></summary><p>{e(w["goal"])}</p><p><b>Next action:</b> {e(w["next"])}</p><ul class="milestones">')
        for m in w["milestones"]:
            evidence = []
            for p in m["evidence"]:
                label = e(p)
                evidence.append(f'<a href="https://github.com/{e(repo)}/blob/main/{quote(p, safe="/")}">{label}</a>' if repo else label)
            html.append(f'<li><div class="milestone-head"><b>{e(m["label"])}</b><span class="status {e(m["status"])}">{labels[m["status"]]}</span></div><p>{e(m["note"])}</p>' + ('<p class="evidence">Evidence: ' + ' · '.join(evidence) + '</p>' if evidence else '') + '</li>')
        html.append('</ul></details></article>')
    html += ['</section><section><h2>Progress over time</h2><p class="muted">Recorded snapshots only. Historical milestones retain their original denominators; no prior progress is estimated. Add a dated snapshot at each reviewed release.</p>']
    if len(data["history"]) < 2:
        html.append('<p>The first baseline is recorded. A trend is not yet measurable.</p>')
    else:
        history = data["history"]
        pts = []
        for i,s in enumerate(history):
            n = sum(x["complete"] for x in s["counts"].values()); t = sum(x["total"] for x in s["counts"].values())
            pts.append((35 + 570*i/(len(history)-1), 170-140*n/t))
        html.append('<svg viewBox="0 0 640 200" role="img" aria-label="Overall milestone completion over recorded releases"><path d="M35 30V170H605" fill="none" stroke="currentColor" opacity=".4"/><text x="0" y="32" font-size="11" fill="currentColor">100%</text><text x="9" y="174" font-size="11" fill="currentColor">0%</text><polyline points="' + ' '.join(f"{x:.1f},{y:.1f}" for x,y in pts) + '" fill="none" stroke="var(--accent)" stroke-width="3"/>' + ''.join(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="4" fill="var(--accent)"/>' for x,y in pts) + '</svg>')
    html.append('<div class="table-scroll"><table><thead><tr><th scope="col">Release</th><th scope="col">Overall</th>' + ''.join(f'<th scope="col">{e(w["title"])}</th>' for w in data["workstreams"]) + '</tr></thead><tbody>')
    for s in data["history"]:
        n=sum(x["complete"] for x in s["counts"].values());t=sum(x["total"] for x in s["counts"].values())
        html.append(f'<tr><th scope="row">{e(s["date"])}<br>{e(s["label"])}</th><td>{n}/{t}</td>' + ''.join(f'<td>{s["counts"][w["id"]]["complete"]}/{s["counts"][w["id"]]["total"]}</td>' for w in data["workstreams"]) + '</tr>')
    html += ['</tbody></table></div></section><section><h2>How progress is maintained</h2><p>Every completed milestone requires a public repository evidence reference. Record unresolved verification and rights issues explicitly. Scope changes require documented new denominators; past snapshots must not be rewritten. This is project management metadata, not Church teaching.</p><p><a href="data.json" download>Download roadmap and metrics (JSON)</a> · <a href="../#coverage">Source coverage roadmap</a></p></section></main>']
    return "\n".join(html)

def build_progress(d, out, url, built, head, repo):
    data = json.loads(MANIFEST.read_text(encoding="utf-8"))
    validate(data)
    root = Path(out) / "progress"
    root.mkdir(parents=True, exist_ok=True)
    atlas = json.loads((Path(out) / "research" / "data.json").read_text(encoding="utf-8"))
    dogmatica = json.loads((Path(out) / "dogmatica" / "data.json").read_text(encoding="utf-8"))
    corpus = {"Dogmatica pilot article drafts": len(dogmatica["articles"]), "New draft proposition records": len(dogmatica["drafts"]), "Combined indexed proposition records": dogmatica["indexed_count"], "Individually reviewed in new ledger": dogmatica["individually_reviewed"], "Drafts checked against local text": dogmatica.get("local_text_checked", 0), "Magisterial entries": len(d["entries"]), "Explicit source records": len(d["document_metadata"]),
              "Historical scan editions": len(atlas["books"]), "Public proposition records": len(atlas["propositions"]),
              "Graph nodes": len(atlas["nodes"]), "Graph relationships": len(atlas["edges"]),
              "Passages awaiting proposition review": len(atlas.get("candidates", []))}
    export = dict(data, built=built, corpus=corpus, counts=counts(data))
    (root / "data.json").write_text(json.dumps(export, ensure_ascii=False, indent=2), encoding="utf-8")
    (root / "style.css").write_text((ROOT / "src" / "progress" / "style.css").read_text(encoding="utf-8"), encoding="utf-8")
    page = head("Development Observatory · Eodem Sensu", "Evidence-led roadmap across eleven research workstreams.", url+"progress/" if url else "", "../", '<link rel="stylesheet" href="style.css">', url)
    (root / "index.html").write_text(page+render(data, corpus, repo)+"</body></html>\n", encoding="utf-8")
