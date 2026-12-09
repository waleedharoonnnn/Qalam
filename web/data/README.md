# Lexicon data

Generated files that let the server answer roots, patterns, grammar and word families from data,
so the model only writes meanings. Both are rebuilt by scripts and committed as-is.

| File         | Built by                                                    | Source                                                                                                              | License         |
| ------------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------- |
| `quran.json` | `npm run build:quran -w web -- quran-morphology.txt`        | [Quranic Arabic Corpus](https://corpus.quran.com) v0.4 morphology, via the corrected fork [mustafa0x/quran-morphology](https://github.com/mustafa0x/quran-morphology) | GNU GPL         |
| `msa.json`   | `npm run build:msa -w web -- kaikki.org-dictionary-Arabic.jsonl.gz` | [Wiktionary](https://en.wiktionary.org), extracted by [kaikki.org](https://kaikki.org/dictionary/Arabic/) (Wiktextract) | CC BY-SA 4.0 / GFDL |

Build `quran.json` first: `build:msa` reads it to rank word families by Quran frequency.

## Attribution

- Quranic Arabic Corpus © Kais Dukes, University of Leeds. Used under the GNU General Public License;
  this project is GPL-3.0-or-later for that reason. See https://corpus.quran.com.
- Dictionary data from Wiktionary contributors, under CC BY-SA 4.0. `msa.json` is an adapted
  extract (headwords, roots, plurals, verb forms) and is shared under the same license.
