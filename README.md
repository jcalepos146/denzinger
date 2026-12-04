# Eodem Sensu

*Sources of Catholic Dogma · A digital research environment for historical and systematic theology*

[**Open the website**](https://jcalepos146.github.io/denzinger/) · [Development roadmap](https://jcalepos146.github.io/denzinger/progress/) · [Report a correction](https://github.com/jcalepos146/denzinger/issues/new)

Eodem Sensu brings together the *Enchiridion Symbolorum*, selected later magisterial documents, historical editions, doctrinal research and source-linked systematic theology. Its purpose is to make primary texts easier to find, read, compare and cite while keeping the authority of the sources distinct from editorial interpretation.

The name comes from Vincent of Lérins’s rule, received at Vatican I: *in eodem dogmate, eodem sensu eademque sententia* — in the same dogma, the same sense and the same meaning. The site is an independent research project, not an official edition or act of the Catholic Magisterium.

## Contents

- [Explore the platform](#explore-the-platform)
- [Corpus and development status](#corpus-and-development-status)
- [Research workflow](#research-workflow)
- [Editorial standards and limitations](#editorial-standards-and-limitations)
- [Reader features](#what-it-has)
- [Public data and AI](#open-data)
- [Sources and rights](#sources)
- [Build, tests and repository structure](#building)
- [Contributions and corrections](#corrections)
- [Sealed research](#sealed-research)

## Explore the platform

| Module | Purpose |
|---|---|
| [Denzinger reader](https://jcalepos146.github.io/denzinger/) | Search numbered passages, DS concordance, doctrinal grades, guides and continuity cases. |
| [Source Library](https://jcalepos146.github.io/denzinger/sources/) | Read whole documents, parallel Latin and English, historical scans and OCR. |
| [Dogmatica](https://jcalepos146.github.io/denzinger/dogmatica/) | Systematic theology pilot, theological research profiles, proposition ledger and source-verification workbench. |
| [Research Atlas](https://jcalepos146.github.io/denzinger/research/) | Typed knowledge graph, public continuity propositions, historical edition catalogue and passage-review queue. |
| [Development Observatory](https://jcalepos146.github.io/denzinger/progress/) | Eleven development workstreams, evidence-linked milestones, review metrics and historical progress snapshots. |

## Corpus and development status

**Repository snapshot, December 4, 2026 — includes the proposed Wave III.1 changes.** The live deployment may lag the repository. The Observatory computes current counts from each build.

| Indicator | Count |
|---|---:|
| Magisterial entry records | 3,691 |
| Explicit document/source records | 179 |
| Historical scan catalogue records | 500 |
| Public continuity cases | 25 |
| Existing continuity proposition records | 153 |
| Dogmatica draft proposition records | 97 |
| Combined indexed proposition records (overlap possible) | 250 |
| New drafts compared against local English text | 17 |
| Dogmatica pilot article drafts | 5 |
| Theological research profiles | 7 |
| Scoped development milestones implemented | 26/55 (47.3%) |

These are inventory and implementation counts, not evidence that every record is a distinct claim or independently reviewed. No new Dogmatica proposition has completed full independent source, translation and doctrinal classification review.

## Research workflow

1. Start with a numbered source or a doctrine in Dogmatica.
2. Follow the article's source passages, continuity dossiers and research profiles.
3. Open the proposition ledger to examine scope, paraphrases, local-text review notes and related existing records. Wave III.1 adds on-demand source previews and review/scan filters.
4. Use the Source Library for the original printed edition, OCR and scan locators; compare the wording and context before citing.
5. Use the Research Atlas to follow explicit editorial links. A thematic association or historical citation is not a doctrinal entailment.
6. Submit a correction or source lead with an exact reference, edition and supporting evidence.

## Editorial standards and limitations

- Distinguish a primary text, a translation, an OCR transcription, an editorial paraphrase and a theological interpretation.
- Distinguish genre, doctrinal authority, assent, binding status and historical jurisdiction. A condemned proposition is not the act that condemns it.
- A scan catalogue entry or inherited page locator is not a proofread transcription. A local English-text comparison is not independent original-language verification.
- Draft articles and school profiles are provisional. Unsettled theological questions and unresolved continuity cases must remain open to contrary evidence.
- Sealed research is excluded from the public research indexes; see the privacy limits below.
- Public accessibility does not establish redistribution rights. The repository has no license; see [Sources](#sources) and [Using the collection with AI](#using-the-collection-with-ai).

### Development roadmap

The Observatory tracks 55 scoped milestones, five per workstream. Completion requires evidence of implementation; in-progress and blocked items receive no fractional credit. Corpus size and scholarly review are tracked separately. The first three waves established the research foundations, progress dashboard and Dogmatica pilot. Wave III.1 adds local-text review and research UX; the next proposed work includes universal cross-module search, shared design, deeper source verification and independent review.

See [Research Atlas](docs/RESEARCH-ATLAS.md), [Development Observatory](docs/DEVELOPMENT-OBSERVATORY.md) and [Summa Digitalis](docs/SUMMA-DIGITALIS.md) for the detailed methodology and outstanding tasks.

## Quick start

| Start here | Try this |
|---|---|
| Find an entry | [Old no. 1839](https://jcalepos146.github.io/denzinger/n/1839/) or [DS 3074](https://jcalepos146.github.io/denzinger/ds/3074/) |
| Read a document | [Lumen gentium §25](https://jcalepos146.github.io/denzinger/lg/25/) or [all included passages](https://jcalepos146.github.io/denzinger/lg/) |
| Verify a source | [Sources and coverage](https://jcalepos146.github.io/denzinger/#library) and [Source editions](https://jcalepos146.github.io/denzinger/editions/) |
| Browse a teaching | [Doctrinal threads](https://jcalepos146.github.io/denzinger/#threads) and [continuity research](https://jcalepos146.github.io/denzinger/#continuity) |
| Explore systematic theology | [Dogmatica](https://jcalepos146.github.io/denzinger/dogmatica/) — editorial pilot articles, draft ledger and source workbench |
| Track development | [Development & roadmap](https://jcalepos146.github.io/denzinger/progress/) and [editorial progress method](docs/DEVELOPMENT-OBSERVATORY.md) |
| Use the data | [Export index](https://jcalepos146.github.io/denzinger/data/index.json), [AI client guide](https://jcalepos146.github.io/denzinger/llms.txt), and [Atom feed](https://jcalepos146.github.io/denzinger/feed.xml) |

## What it has

- **Historical Denzinger:** entries from the creeds to Pius XII, including an appendix numbered from 5000. Scanning errors are corrected conservatively.
- **After 1958:** selected entries from John XXIII, the Second Vatican Council, Paul VI, John Paul II, Benedict XVI, Francis and Leo XIV to October 2026, one entry per article of each document, numbered by the document and article (`LG 25`, `GS 22`, `EV 62`); addresses are numbered by their date (`AD 19641203`). Each is labelled by kind of document: encyclical, address or homily, document of the Doctrine of the Faith, and so on. Interviews and press conferences are marked as private opinion.
- **A page for every entry** at `/n/<number>/`, so that search engines find them and shared links show the text, with structured data (JSON-LD) and a share image. Each page links back to its place in the reader and, after 1958, to its whole document. Short links lead to them by the numbers people cite: `ds/3074/`, `lg/25/`.
- **Document selections and sources:** each document can be read on its own (`lg/` opens Lumen Gentium). The four constitutions of Vatican II and Dignitatis Humanae are held in full, every article; other documents are selections, which is not a complete-text claim (see the selection policy in the [collection roadmap](docs/COLLECTION-ROADMAP.md)). **Sources and coverage** maps every entry to a source record, separates inferred headings from catalogued documents, and links to complete external texts. All 16 Vatican II documents are catalogued; five are external-only.
- **Old and new numbers:** each entry shows its Denzinger–Schönmetzer number, which Denzinger–Hünermann keeps unchanged, labelled DS/DH. Typing `DH 3074` finds it; `DH 2` also offers Dignitatis Humanae 2. DH's numbers from 4000 on, for texts after 1963, are not given: later documents are cited by their own articles. The Latin text can be shown below each entry or side by side with the English; it is loaded only when first needed, and each Latin block says whether it has been proofread and links to a correction form.
- **Weights:** every entry carries a grade (defined dogma, definitive, authoritative teaching, discipline, condemned, prudential and others), checked by hand in 515 ranges, each with a note on why; a page lists every range with its reason so the grades can be audited. Condemned propositions also show their censures.
- **Supplement:** 49 texts: the decrees of Constance and Basel that Denzinger leaves out, Moyses vir Dei and the last bulls of union of Florence (with the Syrians, and with the Chaldeans and Maronites of Cyprus), Pius IV's bull confirming Trent, and the witnesses to the Synod of Sutri (1046), each with its standing.
- **Guides:**
  - the Roman Catechism (Catechism of the Council of Trent), chapter by chapter, with the texts each chapter explains;
  - a timeline of every entry by date and weight, with the definitions and creeds in order;
  - 18 doctrinal threads that follow a teaching through the collection, each with a chart of its steps by date and weight;
  - *Since 1950*, 47 points read by the hermeneutic of continuity;
  - 45 disputed questions.
- **Hermeneutics:** ten principles for reading magisterial texts (development in the same sense, weighing a text before reading it, what is proposed as against its reasoning, the occasion a text answers, formula and truth, the analogy of faith, Scripture read in the Church, principle and application, condemnations, private words), each stated as a rule, grounded in texts of the collection, with the misreading it guards against and test cases among the disputed questions; then the two hermeneutics and a method. The rules also go into every prompt Ask writes and into `llms.txt`.
- **Source Library** (`sources/`): a companion site for reading rather than finding. Locally held document passages can be read in their own order, and each section of the Enchiridion can be read from its first entry to its last, with the Latin hidden, below or side by side. It searches every text, English and Latin (whole words, exact phrases first, accents and *j/i*, *u/v* ignored), lists the printed source editions, remembers where you stopped on this device and works offline once opened. Every number links to the same passage in the reader. It is built from the same data in the same run (`build/sources_app.py`, `src/sources/`), so both derive from the same source data, and it publishes no sealed research.
  - **Complete texts, by what their rights allow.** Texts published before 1931 (public domain in the United States) are shown whole: at present Pastor aeternus, Rerum novarum and Quas primas in Latin, the four Florence bulls in the Latin of the Turin Bullarium, and Leo's Tome in the 1895 translation (`src/data/fulltexts/`). The English pages of the 123 documents on vatican.va, whose reuse is not established, are kept only as a word index (which words occur in which article, without their order, and each article's first twelve words; `src/data/fulltext-index/`): search lists the matching articles and links to the official page, and never shows the text. The build refuses a whole text published in or after 1931, and an index that holds more than that.
  - **Books.** Public-domain volumes on the Internet Archive (the Turin Bullarium, Mansi, Migne's Latin and Greek Patrologies, the Acta Sanctae Sedis, the Acta Apostolicae Sedis to 1930, early Denzingers, the Collectio Lacensis and old translations; `src/data/shelf.json`), read page by page in the library with the OCR text beside the scan and searchable inside. The pages are loaded from the Internet Archive when they are opened; nothing is copied into the repository. Source editions and document links that point to an Internet Archive page open there as well. Entries placed in these volumes (`src/data/shelf-map.json`) link to their page of the scan, and each scan lists the entries found on it. The early Church English shelves give reading links for 1 Clement, Cyprian and a local council of Carthage, and the seven ecumenical councils from Nicaea I to Nicaea II.
- **Continuity research** (a research layer, not Church teaching): the hermeneutic of ecclesial continuity, taking Benedict XVI's address of 22 December 2005 as its method, with eight principles for testing an apparent conflict (P1–P8) and four levels of continuity (logical, doctrinal, juridical, constitutional). Public cases, from Cum occasione and Unigenitus to Dignitatis Humanae, the death penalty, slavery and Anglican orders, are each broken into propositions with their doctrinal grade and legal force kept apart, a contradiction matrix, a graph of relations, the strongest objection, a provisional verdict and the evidence still required. The case on Constance, Basel and Vatican I is untested research and is kept encrypted: it opens with a password, in the browser only (see [Sealed research](#sealed-research)). A verification backlog lists every claim still resting on an unchecked source. See [the protocol](docs/HERMENEUTIC-PROTOCOL.md).
- **Research Atlas:** explicit public graph relationships, source citations and a searchable continuity proposition register; candidate passages are marked as awaiting review.
- **Dogmatica:** eight treatise headings with five De Gratia drafts, research profiles and a searchable draft ledger. The local-text review workflow distinguishes evidence checking from doctrinal grading.
- **Development Observatory:** a dated, evidence-led roadmap with corpus and review metrics; completed engineering milestones are not a measure of theological certainty.
- **Reading a condemnation:** a guide to reading condemned propositions in the sense they were condemned, with the case of Unigenitus; every condemned proposition links to it.
- **Ask or check a statement:** ask a question, or test a statement against the texts for formation; an AI answers from the entries and cites them. The texts are chosen from the words of the question, the doctrines it names (with their defining texts), the guides that discuss them and any numbers it gives (`n. 1839`, `DS 3074`, `LG 25`, `Matt 16:18`), with binding texts first. The page lists them before you ask, with the reason for each, so you can untick some or add others by number or words. Opened in Claude it answers in the page; anywhere else it copies or downloads a prompt with the texts in full, a link to each, what their labels mean and the reading rules, optionally with the Latin, for any AI client. `llms.txt` describes the data for AI clients and agents.
- **Cross-references:** "cited by" links between entries that refer to each other by number.
- **Search:** words, phrases, numbers (`1839`, `DS 3074`), Scripture (`Matt 16:18`) and filters:

  | Filter | Example |
  |---|---|
  | Document | `document:"Mediator Dei"`, `doc:LG` |
  | Issuing body | `issuer:"Doctrine of the Faith"` |
  | Local coverage | `coverage:excerpts`, `coverage:none` |
  | Pope, council | `pope:"Pius IX"`, `council:trent`, `era:constance` |
  | Date | `year:1850-1900`, `year:16th` (century), `before:800`, `after:1800` |
  | Weight | `weight:dogma`, `weight:condemned`, `weight:discipline` |
  | Kind of text | `kind:anathema`, `kind:creed`, `kind:pbc` |
  | Latin text | `latin:"ex cathedra"` (accents ignored) |
  | DS or DH numbers (the same up to 3997) | `ds:3000-3075`, `dh:3000-3075` |
  | Leave a word out | `-marriage` |

- **Tools:** side-by-side comparison; saved entries and notes, kept in your browser; Markdown study packets; citations in Chicago and Turabian style with both numbers; a print layout; a text for each day; the latest additions on the home page and as an Atom feed.

## Open data

Each build publishes the core data at `/data/`, plus module-specific public datasets. These exports are accessible, not blanket-licensed for reuse.

| File | Contents |
|---|---|
| `entries.json` | Every entry with its text, DS numbers, year, weight, grade, censure, cross-references and Roman Catechism chapters |
| `crosswalk.csv` | Old number, DS number, and how the pair was matched |
| `weights.csv` | The hand-checked weight ranges and their notes |
| `latin.json` | The Latin text by DS number, as the source page gives it |
| `roman-catechism.json` | The Roman Catechism's chapters and the entries matched to each |
| `documents.json` | Source inventory, coverage, provenance, review status and full-text links |
| `coverage.csv` | The source inventory as a spreadsheet |
| `guides.json` | Since 1950, the disputed questions, the threads and the principles of hermeneutics |
| `continuity.json` | The continuity research layer: principles, cases, propositions, comparisons, verdicts and evidence gaps |
| `continuity-audio.md` | Listening scripts for each case: what was taught, by what authority, what is permanent |

Additional module exports: [Research Atlas JSON](https://jcalepos146.github.io/denzinger/research/data.json), [Dogmatica JSON](https://jcalepos146.github.io/denzinger/dogmatica/data.json) and [Development Observatory JSON](https://jcalepos146.github.io/denzinger/progress/data.json). Preserve draft/review labels and relationship types when consuming these files.

## Using the collection with AI

The data was made to be read by machines as well as people: every text carries its source, its kind of document, often a hand-checked grade with the reason for it, censures, cross-references and both numbering systems, and `llms.txt` gives an AI client the reading rules. That makes it suited to two uses.

- **A wrapper around an existing model (recommended).** `tools/mcp/server.py` is one, ready to use: an MCP server that lets Claude Desktop, Claude Code or another MCP client search the entries, quote them with their weight, follow the continuity cases and cite by number (see [its README](tools/mcp/README.md); Claude Code finds it through `.mcp.json`). More generally: The model answers from entries looked up for each question and cites them by number, as **Ask** already does in the reader. The wording stays exact, the weight of each text travels with it, a correction reaches every answer at once, and nothing needs retraining. `entries.json`, `latin.json`, `guides.json` and `llms.txt` are what such a wrapper needs; `tools/sources/` can add the complete official texts as a local reference collection.
- **Training or fine-tuning a model.** The grades, censures, disputed questions and cross-references are labelled examples (what kind of act is this text, what assent does it ask, which text defines this doctrine). A trained model can still misquote or blur a text's weight, so answers should cite and be checked against the entries.

Before training on the texts or publishing a dataset, settle their rights. This repository has no licence. The pre-1958 English appears to be Deferrari's translation (1957), whose copyright status is uncertain; reuse permission for the Holy See's texts has not been established; the guides, grades and continuity research were written for this site. The grades are a reading aid, not an official classification, and the continuity layer is research, not Church teaching: a dataset should keep those labels.

## Sealed research

Research that has not yet been tested is published only encrypted. At present that is the case on Constance, Basel and Vatican I (D1) with its pass conditions and the theory they test, its verification backlog (BL1–BL6), its protocol history and verification log, the disputed questions on conciliarism and on Sutri, and two research documents (the decree-by-decree review of Basel and the sealed parts of the protocol). Everything else stays open.

- **Where it lives.** The readable copy is in `private/` (`sealed-research.json` and `docs/*.md`), which git ignores. `node tools/seal/seal.mjs seal` encrypts it into `src/data/sealed.json`, which is committed and published as `data/sealed.json`. The public files keep only placeholders: a case marked `"sealed": true` with its title, and a list of what is withheld.
- **How it opens.** On the reader, the sealed items show a password form. The file is decrypted in the browser with the Web Crypto API and kept for that tab only; nothing is sent anywhere. It is AES-256-GCM, with the key derived from the password by PBKDF2-SHA-256 (600,000 iterations) and a random salt. The site and the repository hold no password, hash or key, so whoever downloads the file can only guess passwords, one slow guess at a time: its safety is the password's length and randomness.
- **Working on it.** Edit `private/`, then run the build: when `private/` is present it merges the sealed research into a copy of the data and runs every check on it, and it warns if `private/` has changed since the last seal. Then run `node tools/seal/seal.mjs seal` (it asks for the password twice, at a hidden prompt) and commit `src/data/sealed.json`. On a new machine, `node tools/seal/seal.mjs open` restores `private/` from the sealed file; `check` tells you whether a password opens it and whether it matches `private/`.
- **Limits.** Versions published before 25 November 2026 remain in the repository's history and older branches. Sealed research is left out of search, Ask, `llms.txt`, the listening scripts and the open data. Anyone given the password can read it. If the password is lost, the sealed copy cannot be opened, so keep a backup of `private/`.

## Corrections

Every entry and guide item has a link that opens an issue here with the item filled in. See [CONTRIBUTING.md](CONTRIBUTING.md) to fix something directly.

## Sources

- **English text:** the translation of the older-numbered Denzinger as published on [patristica.net](https://patristica.net/denzinger/), archived from catecheticsonline.com. It appears to be Roy J. Deferrari's translation of the 30th edition (*The Sources of Catholic Dogma*, B. Herder, 1957). Its copyright status is uncertain.
- **Texts after 1958:** the English is the Holy See's own translation on [vatican.va](https://www.vatican.va/). To 1999 the passages were chosen by following the selection in J. Neuner and J. Dupuis, *The Christian Faith in the Doctrinal Documents of the Catholic Church* (7th ed., 2001), whose numbers each entry records; its own translation is not used. Lumen Gentium, Dei Verbum, Sacrosanctum Concilium, Gaudium et Spes and Dignitatis Humanae are held complete, every article. From 2000 the passages were chosen for this site, favouring texts that define, declare or settle a point. The DS numbers of John XXIII's encyclicals come from its concordance. A few texts of weight that vatican.va gives only in Latin, French or Italian were translated for this site from that official text, and their source line says so.
- **Latin text and DS numbers:** the Latin page of the same site, which prints both numbers. Accented characters it lost (mostly French *é*) were restored by context. The Latin is otherwise as that page gives it. `tools/latin_compare.py` compares it word by word with the 1911 Denzinger–Bannwart (two public-domain scans): 890 passages agree with the print word for word and say so under the text; 77 words that were plainly mistranscribed (*tantunt*, *ecclesiarurn*, *firmite asero*) were corrected where the print has the right word. No passage has yet been proofread by an editor, and a disagreement with the 1911 print is often a later critical reading, not an error. The five documents held complete after 1958 (Lumen Gentium, Dei Verbum, Sacrosanctum Concilium, Gaudium et Spes, Dignitatis Humanae) also carry the Holy See's official Latin, article by article, below or beside the English.
- **Roman Catechism:** chapter titles follow McHugh and Callan's translation (1923). The cross-references to Denzinger were made by topic for this site.
- **Summaries:** the guides were written for this site. Use the linked official texts before citing.

Weights, kinds of text and indexes are a reading aid, not an official classification.

## Building

The site is built from `src/` by one Python script that needs nothing beyond the standard library:

```sh
python3 build/build.py        # writes the site to dist/
python3 -m http.server -d dist
```

The build writes the reader, standalone entry pages, Source Library, Research Atlas, Dogmatica, Development Observatory and public exports. GitHub Actions builds pull requests and publishes the main branch to Pages. See [deployment instructions](DEPLOYMENT.md) for deployment details.

### Validation

```sh
python3 -m unittest discover -s tests
python3 build/build.py --out dist --strict
node --check dist/research/app.js
node --check dist/dogmatica/app.js
npm install --no-save --package-lock=false playwright@1.65.2
npx playwright install --only-shell chromium
node tests/browser-smoke.cjs
```

The browser smoke test starts its own local server and checks representative desktop/mobile research workflows. CI uses the preinstalled Google Chrome on Ubuntu 24.04 LTS to avoid repeated OS dependency installation and browser downloads. If Chrome is absent, it downloads only the Chromium headless shell; missing system dependencies fail validation rather than silently skipping tests. To use installed Chrome locally, set `PW_BROWSER_CHANNEL=chrome` when invoking the smoke test. See [CI pipeline](docs/CI-PIPELINE.md) for timings and release gates. A passing build is not an academic review or complete accessibility audit. Check deployment separately after merging.

The build stops on problems (a reference to an entry that does not exist, an unknown grade) and prints notes on things worth a look (an "n." reference that points nowhere, a DS number given to two entries, a weight range that can never apply); `--strict` makes the notes stop it too. The reader's page is small: the app, styles and data are separate files named by their content, so browsers keep them until they change. Once a month another Action runs `tools/check_links.py`, which checks the external links.

| Path | What it holds |
|---|---|
| `src/data/entries.json` | The entries, one per line |
| `src/data/eras.json` | Popes, councils and creeds, in order |
| `src/data/weights.json` | Hand-checked weight ranges |
| `src/data/catechism.json` | The Roman Catechism map |
| `src/data/since1950.json`, `disputed.json`, `threads.json`, `hermeneutics.json` | The guides |
| `src/data/continuity.json` | The continuity research layer (see [the protocol](docs/HERMENEUTIC-PROTOCOL.md)); checked by `build/continuity.py` |
| `src/data/relations.json` | Explicit evidence-backed relationships |
| `src/data/dogmatica.json` | Articles, historical profiles, draft propositions, local review notes and acquisition leads |
| `src/data/development-progress.json` | Eleven workstreams, milestone evidence and dated snapshots |
| `src/data/shelf.json`, `shelf-map.json` | Historical scan catalogue and inherited passage locators |
| `build/research.py`, `build/dogmatica.py`, `build/progress.py` | Research and roadmap module generators |
| `tests/browser-smoke.cjs` | Desktop/mobile research smoke test |
| `src/data/changes.json` | What was added and when, for the home page and the feed |
| `src/data/latin-checked.json` | Which Latin texts have been proofread, against what |
| `src/data/concepts.json` | The doctrines Ask recognises in a question, and their defining texts |
| `src/data/latin.json` | Latin text by DS number |
| `src/data/censures.json`, `books.json`, `quality.json` | Censures, Scripture book names, notes on the text |
| `src/app.js`, `src/styles.css`, `src/shell.html` | The reader |
| `src/entry.css` | The single-entry pages |
| `src/og.png` | The share image |
| `src/sw.js` | Offline support |
| `build/build.py` | Checks the data and builds everything |
| `tools/check_links.py` | Checks the external links (not part of the build) |
| `tools/sources/` | Finds what the collection lacks, downloads complete texts and public-domain editions, and ranks the gaps for the continuity research (not part of the build; see [Finding what is missing](#finding-what-is-missing)) |
| `tools/mcp/` | An MCP server so an AI assistant can look up, quote and cite the texts (not part of the build; see its README) |
| `tools/post1958/` | The scripts that imported and aligned the texts after 1958 (see its README) |

## Source inventory

`src/data/documents.json` holds explicit source records. Unassigned entries are conservatively grouped by their inherited source headings; these groups are marked unreviewed, not counted as verified documents. An abbreviation is scoped to its era to prevent collisions such as DCE. Passage grades are editorial assessments, distinct from genre labels. No new document-level grades are inferred from titles.

Run `python3 tools/audit_library.py` for a reproducible coverage report and `python3 -m unittest discover -s tests` for source-integrity regression checks.

Document title searches also show matching source records, including external-only texts. Those texts are not part of local passage search. `kind:encyclical`, `kind:cdf` and `kind:papal-address` complement the existing structural filters. See [the editorial workflow](docs/EDITORIAL-WORKFLOW.md) and [collection roadmap](docs/COLLECTION-ROADMAP.md).

The [Papal definition collection](https://jcalepos146.github.io/denzinger/#weight-papal-def) includes received papal letters, Roman synodal acts and definitions promulgated with a council. The source records give the basis for inclusion, and each entry retains its own genre and editorial grade.

Evidence-backed relationships appear alongside passages and relevant doctrinal threads. `src/data/relations.json` stores direction, kind, editorial explanation and quotations from both endpoints; the build rejects missing references or quotations absent from the text. **Coverage and requests** publishes the backlog and offers explicitly saved, browser-local research gaps. GitHub proposals are opened by the reader; no search history is transmitted automatically. The monthly link checker now includes catalogue sources and saves a downloadable availability report.

## Finding what is missing

Tools in `tools/sources/` keep track of what the collection still lacks. They are not part of the build. Reports and downloaded drafts normally stay in `.sources/`, which git ignores; the fulltext, shelf and extraction tools can write to `src/data`, as noted below, so review their diffs before committing. See [their README](tools/sources/README.md).

| Command | What it does |
|---|---|
| `python3 tools/sources/sources.py all` | Downloads the complete text of every catalogued document the site holds only in part or not at all, compares it article by article with the local entries, and drafts entries for the missing articles (`.sources/report.md`). |
| `python3 tools/sources/sources.py editions` | Fetches the public-domain editions the continuity cases need (Bullarium Romanum, Migne, Davenport, Hernáez, the Acta of Gregory XVI and others, all printed before 1931), finds each text in the scan and links to its page (`.sources/editions.md`). |
| `python3 tools/sources/fulltext.py public` · `index` · `shelf` | Fills the Source Library: public-domain texts listed in `tools/sources/fulltexts.json` into `src/data/fulltexts/`; the word index of the English vatican.va pages into `src/data/fulltext-index/`; the shelf of Internet Archive volumes from `tools/sources/shelf-series.json` into `src/data/shelf.json`. These do write to `src/data`; review the diff before committing. Google Books is not fetched automatically (its terms forbid it); most of its public-domain scans are also on the Internet Archive (`bub_gb_…` items) and can be added to a series there. |
| `python3 tools/sources/shelfmap.py --report` | Places entries in the shelf's scanned books (`src/data/shelf-map.json`): reads the references to Mansi, Migne, the Turin Bullarium, the Acta Sanctae Sedis and the Collectio Lacensis printed in the footnotes of the 1911 Denzinger, opens the cited volume and finds the page whose OCR shares the most three-word sequences with the entry's Latin. An entry whose Latin is not found is left out rather than placed by the cited column alone, since the footnotes on a page also cite the texts a document quotes. `.sources/shelf-map.md` lists cited volumes the shelf lacks. |
| `python3 tools/sources/extract.py` | Cuts whole documents out of the scans (`src/data/ocr/`): for each document with entries placed in a volume, the pages holding it, bounded in the Turin Bullarium by its number and closing date and elsewhere by the pages found with one either side. The text is the Internet Archive's OCR, uncorrected, shown in the library with the scan beside it and included in search. |
| `python3 tools/sources/priorities.py` | Ranks everything missing by how much it could change a continuity verdict: unresolved tensions first, texts that bind in faith before disciplinary ones, uncited coverage last (`.sources/priorities.md`). |

The first full run (25 November 2026) found 13 catalogued documents with no local text, and 4,745 articles missing in all; every passage already taken from vatican.va matched the official text. Of 238 ranked gaps, 12 are critical, chiefly the primary texts behind the five unresolved tensions (Lateran IV beside Dignitatis Humanae, slavery, torture, Quierzy and Valence, the death penalty). Twelve of the editions they need were found in public-domain scans or on vatican.va; eight more, still in copyright or not online, are listed for consultation in a library.
