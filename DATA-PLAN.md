# Data Plan

## Word bank (10,000 words, built 2026-12-13)

The original 293 curated core words (Day 1's first 10 unchanged, in original
order) ship in the main bundle. The remaining 9,707 words were selected at
build time by corpus frequency rank and stored as a lazily fetched asset
(`client/src/assets/wordbank.dat`, tab-separated), so first paint does not
wait for the full bank. Levels are by frequency rank (basic ≤2500,
intermediate 2501–6500, advanced >6500); themes are assigned by keyword
classification over the Chinese gloss and English definition, with manual
overrides for common words, falling back to 通用詞彙 (general).

Sources used at build time (no runtime external fetching):

- ECDICT (MIT) — word selection, frequency ranks, Chinese glosses, POS.
  Repository: https://github.com/skywind3000/ECDICT
  Data file: https://raw.githubusercontent.com/skywind3000/ECDICT/master/ecdict.csv
- ipa-dict en_US (MIT) — American IPA phonetics.
  Project readme: https://raw.githubusercontent.com/dophist/ipa-dict/master/README.md
- Tatoeba (CC BY 2.0 FR) — bilingual example sentences for 5,883 of the
  9,707 extended words (all core words have hand-written examples).
  Downloads page: https://tatoeba.org/en/downloads
- OpenCC (Apache-2.0) — Simplified → Traditional Chinese (Taiwan, s2twp)
  conversion of glosses and example translations.
  Repository: https://github.com/BYVoid/OpenCC

Attribution for ECDICT / Tatoeba / ipa-dict / OpenCC is shown in the app's
Progress tab. User progress, sessions, quiz history, custom words, and
settings live in the artifact database via server actions; the word bank
expansion does not alter existing progress rows (word keys are unchanged).
