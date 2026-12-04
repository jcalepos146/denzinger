# Development Observatory — roadmap v1

The public Development & Roadmap page at `progress/` tracks the eleven workstreams originally proposed for Eodem Sensu. It is an engineering and editorial delivery register, not a numerical estimate of doctrinal certainty or comprehensive coverage. Each initial workstream has five bounded milestones; all are equally weighted. Implemented means that the described scoped deliverable has evidence in the repository, not that the release has been deployed or independently reviewed. The initial baseline includes the proposed restoration of the validation patch from PR #40 and the observatory itself; do not describe it as the state of the previously deployed site.

## Status protocol

- `complete`: deliverable implemented against its explicit acceptance description, with public source evidence.
- `in_progress`: work is underway but a criterion remains unmet; record the remaining gap.
- `planned`: scope identified but not delivered.
- `blocked`: a concrete rights, provenance, dependency or review issue prevents completion.

Percent = implemented milestones / scoped milestones × 100. No partial credit. The overall percentage weights milestones equally, not estimated hours or scholarly difficulty. Maintain a stable denominator within this roadmap scope; if it changes, document the revised scope and keep historical denominators. The dashboard separately computes real corpus counts from the build and never treats an indexed record or external scan as proof of human verification.

## Updating progress

1. Edit `src/data/development-progress.json` only when the milestone criteria or evidence changes. Include a public evidence path and note, update the as-of date, and avoid referencing encrypted/private research.
2. Run tests and strict build. Review any source rights and editorial claims; record limitations and the next concrete action.
3. For a reviewed release, record a new snapshot using `python3 tools/snapshot_progress.py --date YYYY-MM-DD --label "Release or PR reference"`. Do not rewrite historical snapshots; they keep the original denominators. The initial baseline is the only historical point until another actual review.
4. Merge only after CI and browser checks, then verify the published `progress/` and `progress/data.json` endpoints. The public page, counts, register and history are generated from one manifest.

## Next feature wave: Scholarly synthesis and evidence

Build the doctrinal encyclopedia on top of the graph and proposition register, starting with grace, justification, predestination, final perseverance and concupiscence. Pair this with a proposition review ledger (250 individually reviewed claims, not merely indexed records), source-edition links, a citation-fidelity benchmark for the AI assistant, and rights/provenance coverage metrics. Continue continuity work by probative source gaps; do not resolve a tension merely to raise a completion score. This wave also proposes one consistent navigation pattern across modules. Ecumenical comparison and historical mapping should follow the source-critical foundation.

## Release gate

Validate every milestone evidence path and the eleven workstreams, inspect dashboard on desktop and mobile, check graph links and scan links, verify no private data in public exports, and run the strict build. The initial manifest and this documentation are proposed editorial criteria, not an independent academic assessment.
