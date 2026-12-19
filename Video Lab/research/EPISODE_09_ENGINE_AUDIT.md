# Episode 09 engineering audit · What a Position Is Worth

**This board gives a reproducible counterexample.** On one real position, Small comes closer to the recorded evaluation than Large. On the test set, Large has the lower mean error. When Black has to choose between two specific replies, both static evaluators rank the teacher’s second move first. [Watch Episode 09](../WATCH_EPISODE_09.html) · [Read the narrated walkthrough](../story/EPISODE_09_SCRIPT.html)

## 1 · The board and the label

The first record in the lab’s local `lichess_db_eval.jsonl.zst` supplies the four-field FEN below. White’s pawn is on d6. Black can play `Kg7` or move its rook from h8 onto d8, the square where the pawn would promote. Both moves are legal. There are 25 legal Black moves in total.

```text
7r/1p3k2/p1bPR3/5p2/2B2P1p/8/PP4P1/3K4 b - -
```

The row reports depth 46 and 4,189,972 **knodes** (thousands of nodes). Its first variation begins `f7g7 e6e2` and gives White +69 cp. The second begins `h8d8 d1e1` and gives White +163 cp. These are two variation scores from the **same parent search**. The native model values later in this audit come from separate forward passes on each child.

The lab selects the deepest available analysis and breaks ties by search work. This release requires reported depth 20–80, at least 1,000 knodes, a valid nonterminal orthodox board, a fully replayable first variation and an integer centipawn label within ±1,500. It rejects mate labels. The probe runs the actual filter on the row and gets `accepted_candidate`. Selection into the final sampled split is a separate step. [Dataset preparation](../../lichess-bot-master/Mr%20Bits%20Docs/ChatGPT%20Neural%20Network%20Lab/chesslab/prepare.py) · [Release manifest](../../lichess-bot-master/Mr%20Bits%20Docs/ChatGPT%20Neural%20Network%20Lab/data/clean-10m-20261026T080646Z/manifest.json)

## 2 · The exact input

Both evaluators accept the same 782 logical features. Piece planes run in the order `P N B R Q K p n b r q k`. Within a plane, a8 is index 0 and h1 is 63. The white rook on e6 sets feature `3 × 64 + 2 × 8 + 4 = 212`.

| Zero-based index | Meaning | Value on this board |
|---|---|---|
| 0–767 | 12 binary planes of 64 squares | 15 active piece-square entries |
| 768 | White to move | 0 |
| 769–772 | Four rights, in K Q k q order | All 0 |
| 773–781 | One-hot en passant, ordered none, a through h | 773 is 1 |

The C++ entry point takes the Kernel’s `int8_t[8][8]` board plus side to move, the four rights and the recorded en-passant file. It builds a list of active indices. At the root, the projection starts at the learned bias and adds a vector for each of **16 active features**. Both children have White to move and activate a seventeenth feature. Clock values, repetition history and the full sequence of moves are outside this input. [Kernel feature conversion](../../lichess-bot-master/engines/Neural%20Networks/common.hpp)

## 3 · Two trained functions

| Model | Path from board to score | Learned parameters |
|---|---|---:|
| Small | 782 → 256 → 64 → 1, ReLU after both hidden layers | 216,961 |
| Large | 782 → 1,024 → 8 residual blocks of width 1,024 → 256 → 1 | 17,858,049 |

In a Large block, two learned linear maps form a correction. The first has a ReLU. The block adds the correction to its incoming signal and applies another ReLU. There is also a ReLU after the initial projection and after the 256-unit head. The final unit in either model is linear and returns **pawns from White’s perspective**. The probe multiplies by 100 to present centipawns. [Small export](../../lichess-bot-master/engines/Neural%20Networks/Small/Small.hpp) · [Large export](../../lichess-bot-master/engines/Neural%20Networks/Large/Large.hpp)

| Position | Small, cp | Large, cp | Archived search, cp |
|---|---:|---:|---:|
| Parent, Black to play | +13.5330 | +166.6620 | +69 |
| After `Kg7`, White to play | +69.3978 | +289.7034 | +69 on the first parent variation |
| After `Rd8`, White to play | +22.3734 | +88.8452 | +163 on the second parent variation |

For the **parent**, the absolute errors are 55.4670 and 97.6620 cp. For the **choice between the two moves**, Black wants the lower White-perspective score. The models prefer `Rd8`, while the depth-46 parent search prefers `Kg7`. A teacher search also has a finite horizon. These figures establish what that recorded search concluded.

## 4 · What the training results establish

Both models trained for 20 epochs on the same prepared release. It contains 9,001,091 training positions, 499,588 validation positions and 499,321 held-out test positions. Positions were deduplicated and split by position hash. Game identifiers were unavailable for game-level grouping. Both FP32 test reports carry the manifest’s data fingerprint.

| Held-out metric | Always predict zero | Small | Large |
|---|---:|---:|---:|
| Mean absolute error | 168.39 cp | 117.47 cp | 90.82 cp |
| Root mean square error | — | 199.78 cp | 173.57 cp |
| Within 100 cp of the label | — | 66.18% | 75.27% |

Mean absolute error measures the average distance to a score. To measure top-five retention, each parent needs a trusted reference move, scores or a ranking for the candidate moves, and an explicit tie rule. Count the parents for which the keeper list still includes the reference. Record the number of legal moves as well, since any list of five retains everything on a board with five or fewer candidates. Matching time controls and openings in engine games answers a further question about playing strength. [Small test report](../../lichess-bot-master/Mr%20Bits%20Docs/ChatGPT%20Neural%20Network%20Lab/runs/clean-10m-20261026T080646Z/small/test.json) · [Large test report](../../lichess-bot-master/Mr%20Bits%20Docs/ChatGPT%20Neural%20Network%20Lab/runs/clean-10m-20261026T080646Z/large/test.json)

The two-move cut on screen illustrates a possible experiment. For comparison, v3.0 blends Small with the handcrafted score at equal weights when it calls its static evaluator. Its regular ordering puts tactical moves first and can reorder quiet moves with Small at depth three or greater when its reserve checks pass. The ordering function retains those candidates. It also translates between White-pawn units and engine-relative centipawns where the search requires it. [v3.0 search](../../lichess-bot-master/engines/Kernels/V7%20Search.hpp) · [Child state and sorting](../../lichess-bot-master/engines/Neural%20Networks/Move%20Ordering.hpp)

## Reproduce the values

From the workspace root in PowerShell, the command below uses the training lab’s existing Python environment, the local archive, the two exported weight files and a C++17-capable `g++` on PATH. It streams one raw row, verifies the two moves and release metrics, builds the native probe in a temporary directory and checks all six predictions. The tolerance of 0.01 cp allows for small floating-point differences across builds.

```powershell
& 'lichess-bot-master/Mr Bits Docs/ChatGPT Neural Network Lab/.venv/Scripts/python.exe' 'Video Lab/research/episode09_verify.py'
```

[Verifier](episode09_verify.py) · [C++ probe with the exact board](episode09_probe.cpp)
