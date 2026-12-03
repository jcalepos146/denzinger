# Early Church: inventory of binding texts (to 870)

This is the working list for the goal of holding every binding magisterial text complete, era by era, beginning with the early Church. It follows the eras of the Enchiridion (`src/data/eras.json`, eras 0–56). For each text it records what the collection holds, where a complete public-domain text exists, and whether a translation must be made.

**What “held” means.** *Denzinger* means the reader has Denzinger’s excerpts only. *Complete* means the Source Library shows the whole text (`src/data/fulltexts/`). It has been compared with a scan of the printed edition (`tools/sources/scancheck.py`; reports in `docs/scan-checks/`). *Scan* means the shelf holds a public-domain volume with the text, unread.

**Rights.** Only editions published before 1931 are shown whole. A translation made for this site is not such an edition. Before the first Latin-only text is translated, the library needs a decision on how site translations are published (see “Decisions needed” below).

Status as of 3 December 2026.

## Done in this batch: the seven ecumenical councils

| Text | Entries | Held | Source |
|---|---|---|---|
| Nicaea I (325): Creed, 20 canons, synodal letter | 54–57* | Complete | Percival, NPNF II/14 (1900) |
| Constantinople I (381): Creed, letter to Theodosius, 7 canons | 85–86-2 | Complete | Percival. New Advent omits canons 3 and 6; supplied from the scan |
| Ephesus (431): Cyril’s 2nd and 3rd letters with the 12 anathematisms, decree against Nestorius, 8 canons | 111a–127 | Complete | Percival. New Advent omits the Eucharistic paragraph of the 3rd letter; supplied from the scan |
| Chalcedon (451): Definition, 30 canons | 148–149-2 | Complete | Percival. Leo’s Tome was already complete (`tome-of-leo`) |
| Constantinople II (553): Sentence, 14 capitula | 212–228 | Complete | Percival |
| Vigilius, letter to Eutychius confirming Constantinople II (553) | — | Complete | Percival |
| Constantinople III (681): sentence against the Monothelites, Definition | 289–293 | Complete | Percival |
| Nicaea II (787): Decree, 22 canons | 302–308 | Complete | Percival |

Not included, with reasons: the acts beyond the definitions and canons (Percival prints extracts only); the fifteen anathemas against Origen (conciliar origin disputed; Justinian’s nine anathemas are Denzinger 203–211 and belong to the next batch); Agatho’s letter to the council, which Percival abridges (record `agatho-tome`).

## Done: the rest of Percival, and the papal texts with a public-domain English edition

| Text | Entries | Held | Source |
|---|---|---|---|
| Serdica (343): canons in the Greek and Latin versions | 57b–57e | Complete | Percival |
| African Code: Carthage (397) on the Scriptures, Carthage (418) on grace | 92, 101–109a | Complete | Percival |
| Synod of Constantinople (382): letter to Damasus and the Westerns | — | Complete | Percival |
| Justinian’s anathemas against Origen (543) | 203–211 | Complete | Percival |
| Chalcedon to Leo (*Repletum est gaudio*, 451) | 149, 149-2 | Complete | Leo, Ep. 98, NPNF II/12 (1895) |
| Clement I, 1 Clement | 41–42 | Complete | Keith, ANF IX (1896) |
| Cornelius I to Cyprian (251) | 44 | Complete | Cyprian Ep. 45, Wallis, ANF V (1886) |
| Cornelius I to Fabius (251) | 45 | Complete (the extracts in Eusebius) | Eusebius VI.43, NPNF II/1 (1890) |
| Stephen I on heretical baptism (256) | 46–47 | Complete (Cyprian’s letter that quotes him) | Cyprian Ep. 73, ANF V |
| Dionysius against the Sabellians (c. 260) | 48–51 | Complete (the fragment in Athanasius) | *De decretis* 26, NPNF II/4 (1892) |
| Julius I to the Eusebians (341) | 57a | Complete | *Apologia contra Arianos* 21–35, NPNF II/4 |
| Leo I to Theodore of Forum Julii (452) | 146–147 | Complete | Leo, Ep. 108, NPNF II/12 |
| Gregory I to Eulogius on the Agnoetae (600) | 248 | Complete | Register X.39, NPNF II/13 (1898) |
| Gregory I to Quiricus and the bishops of Hiberia (601) | 249–250* | Complete | Register XI.67, NPNF II/13 |
| The Athanasian Creed | 39–40 | Complete, Latin and English | Schaff, *Creeds of Christendom* II (1877), transcribed by hand from the scan |

Not found in a public-domain English edition, so moved to the translation list below: Leo, Ep. 168 on secret confession (145; not in NPNF, uncorrected Latin OCR in `ocr/145`). Still to do from Schaff: the early forms of the Apostles’ Creed and the creeds of the Fathers (1–38). Most are not magisterial acts, and they come after the binding texts below.

## Latin or Greek only: translation needed

No pre-1931 English translation is known to us for these. The originals are on the shelf: Mansi’s councils, Migne’s PL and PG, and the MGH volumes published before 1931. The volume and column of each text are still to be found.

| Era | Text | Entries | Original |
|---|---|---|---|
| Elvira (c. 300–306) | 81 canons | 52a–52e | Mansi II |
| Arles I (314) | Canons | 53*, 53 | Mansi II |
| Rome (382) | Tome of Damasus; the canon of Scripture | 58–84 | Mansi III; PL 13 |
| Siricius | Letter to Himerius of Tarragona (385) and other letters | 87–91 | PL 13 |
| Anastasius I | Letter on Origen | 93, 93* | PL 20 |
| Innocent I | Letters to Exuperius, Decentius, Carthage and Milevis | 94–100* | PL 20 |
| Leo I | Letter 168 on secret confession | 145 | PL 54 (uncorrected OCR: `ocr/145`) |
| Boniface I, Celestine I | Letters | 110, 111 | PL 20, PL 50 |
| Ephesus period | *Indiculus* (Capitula Caelestini) | 129–142 | PL 51 |
| Simplicius | Letter to Basiliscus | 159–160 | PL 58 |
| Arles (475) | Lucidus’s submission | 160a–160b | Mansi VII |
| Gelasius I | Letters; the *Decretum Gelasianum* | 161–168 | PL 59 (uncorrected OCR of one letter: `ocr/164`) |
| Anastasius II | Letter to the bishops of Gaul | 169–170 | PL 59 (uncorrected OCR: `ocr/169`) |
| Hormisdas | The Formula of Hormisdas; letter to Possessor | 171–173a | Mansi VIII; PL 63 |
| Orange II (529) | 25 canons and the conclusion | 173b–199 | Mansi VIII |
| Boniface II | Confirmation of Orange | 200a–200b | PL 65 |
| John II | Letter to the senators of Constantinople | 201–202 | PL 66 |
| Pelagius I | *Humani generis* (confession of faith) and letters | 228a–230 | PL 69 |
| Braga I (561) | Anathemas against the Priscillianists | 231–245 | Mansi IX |
| Pelagius II | Letters to the bishops of Istria | 246–247 | PL 72 |
| Honorius I | Letters to Sergius | 251–252 | Mansi XI (Greek and Latin) |
| John IV | Apology for Honorius | 253 | PL 80 |
| Lateran (649) | Canons (record `lateran-649`) | 254–274 | Mansi X |
| Toledo XI (675) | Creed | 275–287 | Mansi XI |
| Agatho | Letter to the emperor and the Roman synod’s letter (record `agatho-tome`); Percival abridges both | 288 | Mansi XI; PL 87 |
| Toledo XV, XVI | Creeds | 294–296 | Mansi XII |
| Gregory II, Gregory III, Zachary | Letters to Boniface | 296a–297a | MGH Epistolae selectae I (Tangl, 1916) |
| Hadrian I | Letters to the bishops of Spain | 298–301 | MGH Concilia II (1906–8) |
| Frankfurt (794), Friuli (796) | Synodal letters, canons, creed | 311–314a | MGH Concilia II |
| Pavia (850), Quiersy (853), Valence (855) | Canons on predestination and the sacraments | 315–325 | Mansi XIV–XV |
| Roman synods under Nicholas I (860–863) | Canons | 326–335 | Mansi XV; MGH Epistolae VI (1925) |
| Constantinople IV (869–870) | Canons | 336–341 | Mansi XVI |

## Decisions needed

1. **How site translations are shown.** The library shows only editions published before 1931. A translation made for this site would need its own basis, for example `site-translation`. It would be shown beside the public-domain original, carry the label already used for post-1958 texts (“Translated for this site from the official Latin text”), and be marked unreviewed until a human checks it. This needs a small change to `build/sources_app.py` and its tests. The decision belongs to the editor.
2. **What counts as binding.** This list follows the Enchiridion’s choice of texts. The record for each text should say what kind of authority it has, kept separate from the grading in `weights.json`. Examples: a definition of faith; a canon received only in the East (Chalcedon 28); a regional council later received (Orange II); a disputed text (the Origen anathemas).
