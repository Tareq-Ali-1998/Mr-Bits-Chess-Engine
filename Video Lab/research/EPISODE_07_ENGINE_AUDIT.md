# Episode 07 · One More Depth?

Black's bishop can take White's queen. Black's knight can take a knight instead. On the same board, the v3.0 worker returned the bishop capture after depth two and the knight capture after depth four. Which would it send back if its time ran out partway through depth four? [Watch the episode](../WATCH_EPISODE_07.html) · [Recorded C++ answers](episode07_clock_trace.json)

## ♟️ Two answers from one worker

Play **1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 Nc6 5. Nxe5**. The white knight's last move uncovered the black bishop's route from g4 to the queen on d1. Black's knight on c6 also attacks that white knight on e5. The test supplied all **41 legal Black moves** to a single worker. A live game can distribute those moves among several workers. The scores here use Black's perspective.

| Completed depth | Worker’s best move | Evaluation | Nodes this pass | Leaf nodes this pass |
|---:|---|---:|---:|---:|
| 2 | Bxd1 · bishop takes queen | +363 cp | 489 | 275 |
| 4 | Nxe5 · knight takes knight | +141 cp | 15,833 | 10,050 |

At depth four the bishop capture itself receives a mate-loss score. White can answer with **Bxf7+**, forcing **…Ke7**, then **Nd5#**. The +141 belongs to the knight capture. Reading +363 and +141 as successive evaluations of the bishop would miss what happened on the board. These are ordinary search depths, with v3.0’s tactical follow-up at the horizon. [Root moves, scores and exactness flags](episode07_clock_trace.json) · [Independent proof of White's mating continuation](episode05_legal_line.json)

The worker's fixed-depth test mode lets it finish both passes without the online admission forecast. The last pass reports **15,833** nodes. The request reports **16,322 total** because the worker also searched 489 nodes at depth two. Iterative deepening in this kernel revisits the supplied root moves at ordinary depths **2, 4, 6, …**, through at most 30. Every completed pass gets its own best move and score. Root ordering still runs within each pass. [Worker loop and reply construction](../../lichess-bot-master/engines/Kernels/v3.0/Kernel-v3.0.cpp)

## 🕒 Is there enough time to go again?

In timed play the worker measures how long the completed pass took. Suppose an earlier pass took **20 ms** and the most recent pass took **80 ms**. The observed growth is fourfold. At that rate the next pass might take **320 ms**. The kernel multiplies by **1.25** for **400 ms**, then asks for another **5 ms** in reserve. We supplied these illustrative readings directly to the production function `ShouldStartNextIteration`. They are separate from the node-count experiment above.

| Budget | Elapsed | Time left | Required | C++ decision |
|---:|---:|---:|---:|---|
| 1,000 ms | 500 ms | 500 ms | 405 ms | Start the next pass |
| 1,000 ms | 595 ms | 405 ms | 405 ms | Start, exactly at the threshold |
| 1,000 ms | 596 ms | 404 ms | 405 ms | Keep the completed answer |
| 1,000 ms | 600 ms | 400 ms | 405 ms | Keep the completed answer |

With only one duration available, the function initially estimates **16×** growth before applying the margin. Once it has two durations, it clamps their ratio to the range **2× to 64×**, with a floor of 0.25 ms for the duration inputs used in the calculation. A separate condition stops admission once **80%** of the worker budget has elapsed. An admitted search can still run past its estimate. The actual deadline is checked during the search. [Admission formula and in-search deadline checks](../../lichess-bot-master/engines/Kernels/V7%20Search.hpp)

## ⏱️ What survives an interruption?

We ran a separate timed-mode fixture and deliberately advanced the clock reading used by the deadline check as soon as the worker had one depth-four root score. Depth two had completed for all 41 roots. The fields below come from the worker's actual reply to this controlled interruption. The chosen interruption point makes the result repeatable.

| Field | What the worker reported |
|---|---|
| Saved answer | `status=ok`, depth **2**, **Bxd1**, **+363 cp** |
| Completed pass | 489 nodes, 275 leaf nodes |
| Interrupted pass | Depth **4**, `completed=false`, 1,749 nodes, 1,485 leaf nodes |
| Work across both passes | **2,238 nodes** |
| Published root scores | All 41 entries from the completed depth-two pass |

The interrupted pass contributes counters. Its per-depth record omits the move and score. The worker keeps a completed result by copying the search handler, root scores and policy statistics **after** the deadline check for that pass. That lets the reader of the JSON distinguish the answer Black can play from the work spent looking for another one. A separate zero-budget run used the unmodified kernel and reached the deadline on the first pass. It returned `no_completed_depth`, depth zero and null move and score. [Full replies, including the two deadline cases](episode07_clock_trace.json)

The game coordinator accepts an `ok` worker answer only when its move belongs to that worker's assigned list and its score is an integer. It selects from the accepted answers. If every worker fails to return a usable answer, the current coordinator requests a depth-14 Stockfish move. The episode follows one worker's decision. [ChessState worker aggregation](../../lichess-bot-master/engines/Chess%20State.hpp)

## Reproduce it

From the repository root on Windows, use MinGW g++ with C++17 and a Python interpreter with the `chess` module. The verifier replays the legal game, builds the native fixture twice in a temporary directory, loads the shipped Small model and compares the new reports with the saved JSON. One build uses the untouched kernel source. In the test build, the verifier replaces one clock read inside `processTimeExceeded()`. It compares both builds with the injected clock disarmed before running the interruption test. Wall-clock timings vary by machine, so only timing-independent results are compared. The report includes hashes of the production search inputs.

```powershell
python 'Video Lab/research/episode07_verify.py'
```

[Verification script](episode07_verify.py) · [C++ fixture](episode07_clock.cpp) · [Saved JSON](episode07_clock_trace.json)
