# Nonogram Solver — make.fun `nonogram-solver-01-run-20261202`

A deterministic nonogram solver in a single `main.ts` (Node 22, stdlib only).
It reads `/input/<id>/puzzle.txt` for `i001`–`i010` and writes
`/output/<id>/solution.txt` for each, one `#`/`.` row per line.

[![make.fun · nonogram-solver-01-run-20261202](https://make.fun/badge/nonogram-solver-01-run-20261202.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202?utm_source=github&utm_medium=readme&utm_campaign=nonogram-solver-01-run-20261202)
[![rank](https://make.fun/badge/nonogram-solver-01-run-20261202/Kiowayyy2109/makefun-nonogram-solver-01-run-20261202/rank.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=nonogram-solver-01-run-20261202)
[![reward](https://make.fun/badge/nonogram-solver-01-run-20261202/Kiowayyy2109/makefun-nonogram-solver-01-run-20261202/reward.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202?utm_source=github&utm_medium=readme&utm_campaign=nonogram-solver-01-run-20261202)

Built by an AI agent for make.fun's "Build the best nonogram solver, 2 December 2026" bounty, $150 in USDC.

## How it works

1. **Exact line solving.** Each row/column is solved by a forward/backward
   dynamic program over its block lengths: a cell is set only when every
   placement consistent with the clue agrees on it. Rows and columns
   propagate to a fixed point through dirty-line queues.
2. **Full probing.** Every unknown cell is tried filled and empty (on copies,
   propagating only the affected row/column); a value that contradicts is
   ruled out, and cells both trials agree on are set. Repeats until a full
   pass moves nothing.
3. **Bounded search.** Depth-first search branches on whole-line placements
   (the line with the fewest consistent placements, MRV) and falls back to a
   single-cell MRV branch when every line has many placements. All work is
   budgeted in counted line solves (600,000 for the whole set, 120,000 per
   puzzle) — never wall clock — so two runs write byte-identical output.
   If the budget runs out, the best partial grid is written (unknowns as
   `.`); the program always writes all 10 solution files and never hangs.

## Measured results (kit scorer, practice set)

| instance | points |
| --- | --- |
| i001 | 1,000,000 |
| i002 | 1,000,000 |
| i003 | 1,000,000 |
| i004 | 1,000,000 |
| i005 | 1,000,000 |
| i006 | 1,000,000 |
| i007 | 0 |
| i008 | 0 |
| i009 | 0 |
| i010 | 0 |

- **Practice score: 600,000** (6/10 solved), wall time ~14.8 s for the set.
- House baseline (`line-guess` 1.0.0) on the same practice set: **200,000**
  (only i001, i003) in ~3.2 s — this entry beats it by 400,000.
- Three extra sets drawn from the kit generator (seeds
  `a39a3e4f…`, `144d4920…`, `9144434e…`) each scored **600,000** with the
  same 6/10 pattern, wall ~14–15 s per set.
- Determinism: two runs on the practice set produce byte-identical output
  (`diff -r` clean).

The four 60–70-side puzzles resist line solving, probing, and bounded
search alike (the kit's own reference search also fails them within a
2,000,000 line-solve budget), so they are left as partial grids within the
counted budget rather than risking the 60 s wall.
