# Collection roadmap

## Scope delivered in this change

All 16 Vatican II documents have document-level records and official complete-text links. Eleven have inherited local selections; Christus Dominus, Perfectae Caritatis, Optatam Totius, Gravissimum Educationis and Inter Mirifica are external-only. This completes the bounded source catalogue, not a full local transcription of Vatican II.

Four existing preconciliar selections now have explicit full-source records: Rerum Novarum, Quas Primas, Mediator Dei and Humani Generis. Seven previously absent papal documents have external full-source records: Lumen Fidei, Sacramentum Caritatis, Salvifici Doloris, Vita Consecrata, Rosarium Virginis Mariae, Laudate Deum and Dilexit Nos.

## Complete documents and selections

**Held in full.** Lumen Gentium, Dei Verbum, Sacrosanctum Concilium, Gaudium et Spes and Dignitatis Humanae: every article, from the Holy See's English page, one entry per article. Footnotes and the promulgation formula are left out; chapter and section headings become the entries' topics. The splitting (`tools/sources/full_docs.py`) is strict: an article is recognised only when its number is the next expected, and a misprint on the official page (SC 87, printed "81.") is corrected and recorded. Each record's `completenessEvidence` says how the text was compared.

**Selections.** Every other document after 1958 is a selection, as inherited from Neuner–Dupuis, *The Christian Faith*, or chosen because a guide or a continuity case cites it. A selection is not a judgment that the rest of the document matters less.

**What is completed next.** A document is completed when (1) it is cited by a hand-checked weight, a disputed question or a continuity case often enough that readers need the context, (2) an official text exists that can be split article by article, and (3) its reuse has been considered. In that order: the remaining Vatican II documents with selections (Unitatis Redintegratio, Nostra Aetate, Ad Gentes, Apostolicam Actuositatem, Presbyterorum Ordinis, Orientalium Ecclesiarum), then the encyclicals cited most by the continuity cases (Veritatis Splendor, Evangelium Vitae, Humanae Vitae).

## Next bounded collections

1. Review the identity and provenance of inferred source groups used most often by readers; correct ambiguous titles and dates against primary texts.
2. Establish permission and a reviewed transcription method for the five external-only Vatican II documents. Compare full documents before assigning complete local status.
3. Complete the preconciliar papal source catalogue for Leo XIII, Pius XI and Pius XII, one pontificate and document genre at a time. Define the source bibliography before calling a collection exhaustive.
4. Expand earlier papal and conciliar material, followed by selected episcopal and Eastern Catholic teaching, with jurisdiction and reception recorded.

Private papal scholarship, complete diocesan archives and historical liturgical editions remain longer-term collections. They should not displace review of the existing corpus.

## Preconciliar editions in the Source Library

The English scan collection starts with early Church witnesses, local synods and episcopal letters, and then the first seven ecumenical councils (325–787). Where an edition includes commentary or selections from the acts, the shelf description identifies what it contains. Reading links point to the opening leaf of the named text or council section.

The medieval installment covers Constantinople IV (869–870) and Lateran I–IV (1123–1215) in Hefele–Leclercq, with links to Schroeder’s English scan on the Internet Archive. Henderson’s scanned English edition includes the Concordat of Worms and the papal election decree of Lateran III. The French shelf uses the publication years on the title pages when the archive catalog gives the date range of the entire series.

The collection now continues through Lyons I (1245), Lyons II (1274), and Vienne (1311–1312) in the same French edition, with direct links to Schroeder’s English scan where available. The reading links include Lyons II’s decree on the procession of the Holy Spirit and its conclave constitution, Vienne’s decree on Christ and the rational soul, and Henderson’s English translation of Boniface VIII’s Unam sanctam (1302).

Continue with Constance and the later medieval councils, then Trent and its reception, and the modern preconciliar papal documents. Prefer scans with page-level OCR and verify each reading link against the title and opening page of the text.

## How priorities change

Readers can save an unsuccessful search or a missing source locally and choose to open a proposal on GitHub. Correction reports, document proposals, and the monthly broken-link report provide explicit evidence for changing priorities. No background analytics or automatic transmission of search queries is introduced. A saved query is not automatically an editorial commitment.
