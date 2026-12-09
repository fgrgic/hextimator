---
"hextimator": minor
---

Make `positive`, `negative` and `caution` read as green, red and amber for any input.

- Gray and near-gray inputs now get a muted minimum chroma for semantic colors. `accent` keeps the input's gray.
- The default `positive` range is now [140, 180]. Hues below 140 looked olive or chartreuse. Orange, yellow, violet and purple inputs get a greener `positive`.
