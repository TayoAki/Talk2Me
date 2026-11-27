# Reference projects

Open-source Wispr Flow alternatives we study while building Talk2Me. The research
and ratings live in [`docs/research/wispr-flow-alternatives.md`](../docs/research/wispr-flow-alternatives.md).

## Getting the code

The source trees are **not** committed here. Fetch them with:

```bash
scripts/fetch-references.sh
```

That shallow-clones every project in [`manifest.tsv`](manifest.tsv) into
`references/repos/<owner>__<repo>/` (gitignored, roughly 13 GB for everything).
Useful flags:

| Flag | Effect |
| --- | --- |
| `--tier A` | Only the deep-dive set (also `B`, `C`) |
| `--update` | Fast-forward clones that already exist |
| `--pinned` | Check out the exact commit recorded in the manifest (the one the research was done against) |

## Manifest

`manifest.tsv` columns: `tier`, `repo`, `license` (as reported by GitHub; see the
research doc for cases where the LICENSE file says something different), and
`commit` (the commit that was reviewed).

- **Tier A** – read in depth; each has a teardown in `docs/research/teardowns/`.
- **Tier B** – 100+ stars or listed in a curated directory; rated from repo facts and README.
- **Tier C** – 50–99 stars; rated from repo facts and README.

Everything below 50 stars is catalogued in `docs/research/all-candidates.csv` but not cloned.

## License rules for using this code

We intend to sell Talk2Me, so the license of each reference decides what we may do with it:

| License | Read for ideas | Copy code into Talk2Me |
| --- | --- | --- |
| MIT, Apache-2.0, BSD, Unlicense | Yes | Yes, keeping the copyright/license notice (Apache also needs the NOTICE file and a statement of changes) |
| MPL-2.0 | Yes | Only as separate files that stay MPL and stay published |
| GPL-3.0, GPL-2.0 | Yes | No, unless Talk2Me itself ships under the GPL with source |
| AGPL-3.0 | Yes | No, same as GPL and it also covers network use |
| No license / custom / "source-available" | Yes | No. No license means all rights reserved |

Never paste code from a GPL, AGPL, or unlicensed project into this repository, and
do not commit anything under `references/repos/`.
