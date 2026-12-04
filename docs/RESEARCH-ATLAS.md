# Flagship research upgrades — first release

- Research atlas at `research/`, linked from the reader home and Source Library.
- Graph uses only explicit concept references, thread steps, existing editorial relationships and public continuity case relationships. A topic or thread association is not an assertion of doctrinal identity.
- Proposition register preserves stable existing proposition identifiers, explicit formal object, assent, binding status, evidence and case verdict. No whole-document grades are propagated to propositions. Case source verification is case-level only. Excludes sealed case IDs and placeholders, and never reads private material.
- Preconciliar catalogue adds four scan records in three series. Publication metadata: Pohle (https://openlibrary.org/books/OL7021588M/Grace_actual_and_habitual), Billot (https://commons.ptsem.edu/id/tractatusdeeccle01bill), Tanquerey (https://openlibrary.org/books/OL24622842M/Synopsis_theologiae_dogmaticae and https://openlibrary.org/books/OL24625429M/Synopsis_theologiae_dogmaticae). Links to external scans; no local OCR or human proofreading is claimed. The shelf generator manifest is updated as well.
- Other priority acquisitions: Franzelin's 1882 Tractatus de divina traditione et Scriptura (https://veteranovis.org/works/franzelin-de-divina-traditione); Aquinas' Summa (https://www.newadvent.org/summa/). Review exact editions and redistribution before importing.

Run `python -m unittest discover -s tests` and `python build/build.py --out dist`. Check the graph filters and neighbor navigation, proposition filters and scan links on mobile and desktop. The first release does not atomize the full corpus or infer doctrinal connections from lexical similarity. All exported data is public editorial data; no sealed material is decrypted. New scans require live Internet Archive access.

## Validation and next work (2026-12-04)

Original PR Actions run 85: 99 tests passed, strict build succeeded (3691 entry pages). All four original Internet Archive item identifiers, dates, languages and volumes checked against item catalogue pages. Added missing Tanquerey volume II (https://archive.org/details/synopsistheologi02tanq). All five have external catalogue records; scan quality, page OCR and edition-to-text comparisons remain unreviewed. Billot's institutional catalogue marks copyright not evaluated; external linking is not a redistribution clearance.

Schema v2 restores external citations and quotations from public propositions, adds explicit inventory membership, binding-status filter, permanent graph links and a passage review queue. The queue excludes exact entry references already represented in the register; it does not establish that existing entries have been exhaustively atomized. Candidate notes are inherited editorial thread notes, not newly classified claims. CI now checks the real public data, JavaScript syntax and the published atlas endpoints. Browser and live OCR checks are still required.

### Editorial expansion sequence

1. Grace, original sin, justification and perseverance: start with Orange and Trent, then Jansenist censures. Segment each canon into separately scoped assertions, preserve qualifications and negations, and distinguish condemned propositions from the act condemning them.
2. Trinity, Christology and Filioque: start with Nicaea, Chalcedon, Constantinople III and Florence. Add the original-language witness and exact passage reference for each claim.
3. Papal primacy, infallibility and ecclesiology: start with publicly available defined texts; exclude sealed work. Separate historical assertions, canonical norms and formal definitions.
4. Expand sources in order: complete Tanquerey, Pohle-Preuss, Billot, then source-checked volumes by Franzelin, Estius, Bellarmine and other authors. Attach scan leaf, printed page, language, OCR and rights status before publication of local transcriptions.

Acceptance for a new proposition: unique stable ID, exact source citation and extract or paraphrase flag, source verification, formal object, authority/assent and binding status separately reasoned, explicit review status, and links to related propositions only when supported. Do not promote candidate statements automatically. Target 250 reviewed propositions as a first milestone, then 500 and 1,000; counts are targets, not completion claims.
