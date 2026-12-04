"""Record a reviewed roadmap snapshot. Never silently rewrite history."""
import argparse
import json
import sys
from pathlib import Path
from datetime import date

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "build"))
from progress import MANIFEST, counts, validate

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--date", required=True, help="ISO date of reviewed release")
    p.add_argument("--label", required=True, help="Release/version or PR reference")
    a = p.parse_args()
    date.fromisoformat(a.date)
    data = json.loads(MANIFEST.read_text(encoding="utf-8"))
    if a.date <= data["history"][-1]["date"]:
        p.error("Snapshot date must be after the most recent snapshot; do not rewrite history")
    if not a.label.strip():
        p.error("A nonempty release label is required")
    data["asOf"] = a.date
    data["history"].append({"date": a.date, "label": a.label, "counts": counts(data)})
    validate(data)
    MANIFEST.write_text(json.dumps(data, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")

if __name__ == "__main__":
    main()
