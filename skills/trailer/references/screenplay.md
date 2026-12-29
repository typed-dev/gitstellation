# Screenplay

```json
{ "title": "BREWBOT", "style": "constellation", "scenes": [ { "type": "first", "commit": "1a2b3c4" }, "…" ] }
```

`title` becomes a constellation. Latin letters, digits and `- _ . / ! ? + #` are drawn with strokes; other scripts are filled with stars. Up to about 9 characters fit one line, longer names break at a space, dash, dot or underscore.

`style` is one of `constellation`, `blockbuster`, `kinetic`, `log`, `grindhouse`, `silent`. Every scene works in every style; the table describes `constellation`.

## Scenes, in this order

| Type | What happens | Fields |
| --- | --- | --- |
| `first` * | the first star lights up with its commit message | `commit`, `note` (short, e.g. "41 files") |
| `run` | the next commits light up one by one; more than 24 light up as a swarm | `count` or `until` (hash), `line` |
| `silence` | the camera crosses an empty sky; put it exactly where the gap is | `line` |
| `burst` | the next commits light up at the same moment | `count` or `until`, `line` |
| `storm` * | all the remaining commits, the camera pulls out | `line`, `highlight`: `"night"` or hashes |
| `rename` | the old name is struck out, the new one shines | `from`, `to`, `kicker`, `commit` |
| `bang` * | the sky collapses and explodes into a galaxy | `commit` + `quote` (the line that causes it) |
| `galaxy` | huge numbers over the galaxy | `numbers`: `[["96", "commits"], ["10", "days"]]` |
| `figure` | the stars draw something | one of `figure`, `text`, `strokes`; `commit` + `quote`, or `line`; `punchline`, `highlight` (hashes that burn orange, `constellation` only) |
| `title` * | the stars form the name | `line` |
| `stinger` | one star is left: the commit you quote | `commit`, `quote`, `punchline` |

\* required, exactly once; `storm` only if commits are left for it. `run`, `silence`, `burst` may repeat. `quote` (`commit`, `quote`, `punchline`) is a line over a dimmed sky and fits anywhere before `bang`.

`run`, `burst` and `storm` consume commits in order. To put a silence after commit X, end the previous `run` with `"until": "X"`.

## Figures

`lock phone bug rocket cup heart bolt star crown ghost database cloud branch key flame bomb robot skull button cat check cross`

`"text": "404"` draws up to 8 characters. Anything else, draw yourself: `strokes` is a list of polylines in any units, y goes down. Keep it to 2–8 simple outlines that read as a silhouette.

```json
{ "type": "figure", "strokes": [[[0,1],[0.5,0],[1,1],[0,1]], [[0.35,1],[0.35,0.7],[0.65,0.7],[0.65,1]]], "line": "It needed a home." }
```

## A good cut

- 40 to 65 seconds. Two or three figures. Two numbers.
- One idea per line, 2 to 7 words. Quote commits exactly; you may cut the `feat:` prefix or end with `…`, but never reword.
- Set up, then turn. `quote` is the straight man, `punchline` is the joke. "add a big red button" / "Removed the next day."
- Punchlines are comments, not claims. "Allegedly." is a joke; "It crashed the bank." is a lie.
- The `bang` quote should sound like a cause: "launch", "full pressure", "rewrite everything", "it works". Without one, leave the quote out.
- End on the smallest thing. The stinger works best with a modest commit and a dry reply.
- Write lines in the language of the user. English travels furthest if the trailer is meant to be shared.
- If no joke is there, be sincere. "Ten years. One maintainer." needs no punchline.
