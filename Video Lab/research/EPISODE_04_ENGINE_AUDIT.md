# Episode 04 · When can the search stop looking?

On the series board, Black can take White’s queen. The original C++ Kernel scored that capture **+415 centipawns** in our two-ply experiment. Comparing three candidate moves took **109 leaf evaluations in one order and 43 in another**. Both orders selected the bishop capture. A six-leaf teaching example shows how one reply can settle a decision before a second reply gets a score.

## Read the six leaves

Suppose the engine is playing White. Every number below is an invented horizon score from its point of view. A *ply* is one player’s move. White chooses A, B or C, then Black chooses one of two replies. Black can choose the lower evaluation in each row. White can choose the largest of those row minima.

| White’s choice | First Black reply | Second Black reply | What White can secure |
|---|---:|---:|---:|
| A | +30 | +50 | +30 |
| B | +10 | −80 | −80 |
| C | +60 | +45 | **+45** |

Try A first. Its two replies establish that White can secure +30. This sets **alpha**, White’s best established alternative at the root. When trying B, the very first reply gives Black a way to hold White to +10. This sets **beta**, the upper bound at this Black node. Any further reply could only lower Black’s chosen value. Since +10 is already below +30, White has enough information to keep A ahead of B.

The call for B returns **+10**. A caller can read that as **“at most +10.”** Opening both leaves reveals the exact score of −80. On C’s first reply, +60 is still above White’s +30 alternative, so the engine needs the other reply. The second gives +45. White chooses C.

| Root order, with unchanged reply order | Examined leaves in order | Leaves | Result |
|---|---|---:|---|
| A, B, C | A1, A2, B1, C1, C2 | 5 | C at +45 |
| C, A, B | C1, C2, A1, B1 | 4 | C at +45 |
| B, A, C | B1, B2, A1, A2, C1, C2 | 6 | C at +45 |

The checker also reverses reply order independently at A, B and C. The six root orders and eight reply configurations all yield C at +45. An equality example verifies that a reply reaching exactly the incumbent can already close the window. The original root loop replaces a chosen move only on strict improvement, so an equally good alternative can leave the first choice in place. [Teaching checker](../scripts/verify_episode04_search.py) · [Recorded results](episode04_teaching_trace.json)

## Follow the original C++

The original `Magic` receives remaining depth, the current side’s role, the previous move, and integer alpha and beta values. `turn == true` means **the engine is choosing**. It could be playing either color. At a normal depth-zero leaf the function returns `engineScore - opponentScore`. A time check and a large score-difference cutoff also occur in the function. An empty generated move list returns zero. The earlier episode examines the original move generator’s king-safety coverage. [Original Kernel](../../lichess-bot-master/engines/Kernel.cpp) · [Episode 03 rules audit](EPISODE_03_ENGINE_AUDIT.html)

| Original source, line numbers at the audited revision | What to watch |
|---|---|
| `GetBestMoveWithItsScore`, lines 2687–2739 | Each worker’s root call starts with the full integer window. The running best carries from one supplied root move to the next. A root record indicates whether the return improved its entry bound. |
| `Magic`, lines 2445–2497 | The engine color and the caller’s role choose the side whose pieces will generate candidates. The leaf returns use the engine’s point of view. |
| Lines 2603–2619 | Save the affected values, make one move, recurse with `!turn`, restore both masks and scores, and call `ReturnChanges`. The board has been recovered before the cutoff test. |
| Lines 2621–2637 | MAX raises alpha. MIN lowers beta. Either side ends the current sibling loop when `beta <= alpha`. The function returns its best child score seen so far. |

This return convention is called **fail-soft alpha–beta**. At a MIN cutoff, the returned value gives an upper bound on the branch. At a MAX cutoff, it gives a lower bound. A bound can differ from the threshold that closed the window. A different ancestor can use the bound because it already has an alternative that is at least as good. A timeout can also return zero, so the outer search records whether an iteration completed before using it as its finished result. [Original Kernel](../../lichess-bot-master/engines/Kernel.cpp) · [Knuth and Moore’s analysis of alpha–beta](https://www.sciencedirect.com/science/article/pii/0004370275900193)

## Reproduce the board experiment

Replay `1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 Nc6 5. Nxe5`. Black is the engine here. We supplied three legal Black candidates. For each one the original Kernel searched one further ply using its own move generator and static evaluation. Each single-candidate run started with a full window. Those isolated scores provide the reference for all six permutations of the shared-window run. The horizon ends after White’s reply.

| Supplied Black move | Full-window score, Black point of view | Evaluated leaves |
|---|---:|---:|
| Knight c6 takes e5 | −145 | 34 |
| Pawn d6 takes e5 | −135 | 34 |
| Bishop g4 takes d1 | +415 | 41 |

| Order | Scores the real root loop returned | Leaves | Cutoff events |
|---|---|---:|---:|
| Knight, pawn, bishop | −145 exact, −135 exact, +415 exact | 109 | 0 |
| Bishop, knight, pawn | +415 exact, ≤ +165, ≤ +175 | 43 | 2 |

The second order examines all 41 replies to the bishop capture and just one reply to each remaining move. The knight’s returned **+165** is compatible with its independently measured **−145**. Both numbers are below the +415 incumbent. Across all six permutations the original root loop chose the bishop and reported +415. All searches restored the tested board cells, movement counters, masks, evaluation totals and game history. The result describes the supplied three-move list, this evaluator and this horizon. [Native C++ harness](episode04_kernel_trace.cpp) · [All six native runs](episode04_native_trace.json)

## Where the guarantee ends

A bound cutoff preserves the minimax value of the *same* finite candidate tree. The original Kernel also changes which candidates receive deeper search. These thresholds refer to remaining depth inside `Magic` at lines 2499–2531.

| Remaining plies | How candidates are ordered for the main recursive loop | Maximum retained by this step |
|---|---|---:|
| 1 | Generated order | All |
| 2–3 | Simple heuristic using move type, captures and square values | All |
| 4–5 | Score candidates with a two-ply ordering search | All |
| 6 | Score candidates with a four-ply ordering search | 4 |
| Above 6 | Score candidates at depth 4 for 7 or 8 remaining plies, 6 for 9 or 10, and so on | 4 |

At the worker root, `GetBestMoveAndItsScoreToInitializeProcessHandler` has its own switch. Its depth-6, depth-8 and default branches cap the supplied list at four. The explicit depth-7 branch orders without that cap. The normal iteration loop advances through even depths. A strong move ranked fifth can disappear in a capped search. Alpha–beta can only compare the candidates it receives. [Original Kernel](../../lichess-bot-master/engines/Kernel.cpp)

An ordering search also costs positions of its own. In the native comparison the two-ply root loop calls `Magic` at remaining depth one, so it isolates the effect of root order without deeper sorting or a four-move cap. The source increments its pruning counter once per window closure, even when the current move was the last sibling. A counter reading of two therefore has a different meaning from a measured difference of 66 leaf evaluations. [Native results](episode04_native_trace.json)

The tested `Kernel.cpp` has SHA-256 `79afa02d4216712b5d53327c21c54e0756c4519bd8757be64a158c2e6e1b2a5a`. From the repository root on Windows, the following commands print both experiments.

```powershell
python 'Video Lab/scripts/verify_episode04_search.py'
g++ -std=c++17 -O2 -static-libgcc -static-libstdc++ 'Video Lab/research/episode04_kernel_trace.cpp' -o 'Video Lab/research/episode04_kernel_trace.exe'
& '.\Video Lab\research\episode04_kernel_trace.exe'
```
