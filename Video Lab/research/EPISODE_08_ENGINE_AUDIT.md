# ♜ Episode 8 · A worker decision you can replay

**Game KxiWm83F, White’s ninth move, kernel v3.0.** The archived coordinator sent `bestmove f1e1`. Its database records 32 legal candidates, 28 worker replies and a peak score of +43 centipawns. The film reconstructs this decision from the move history and the recorded assignments. [Watch Episode 8](../WATCH_EPISODE_08.html) · [Read the full recorded fixture](episode08_worker_trace.json)

## ♟️ Rebuild the board

Play **1. e4 e5 2. Nf3 Nf6 3. Nxe5 Qe7 4. d4 d6 5. Nf3 Qxe4+ 6. Be2 Bf5 7. Na3 Nc6 8. O-O O-O-O**. Both sides have castled. The white rook on f1 can slide to e1, placing it on the same file as Black’s queen on e4. White’s bishop on e2 still stands between them. The bishop has a route to b5 along d3 and c4. [Game history and starting diagram](episode08_worker_trace.json)

```text
2kr1b1r/ppp2ppp/2np1n2/5b2/3Pq3/N4N2/PPP1BPPP/R1BQ1RK1 w - - 6 9
```

The local UCI log contains the first 16 plies in one `position startpos moves` line. Two lines later comes the reply. The read-only verifier replays those plies with python-chess, checks the side to move and checks the union of every worker’s assignment against every legal move on the resulting board. Every candidate occurs once. [Verification script](../scripts/verify_episode08_workers.py)

## 🟦 How Engine UCI assigns the work

The current coordinator configures **28** workers. On the kernel path it asks the persistent Stockfish helper for the legal moves with `go perft 1`. For a position requiring search, it limits the worker count by the configured maximum, available workers and legal moves. It shuffles the candidates and assigns one per slot cyclically. The counter starts at one, so when all 28 slots are available the first card goes to worker 02. In this game, workers **02 through 05** each received two moves. The other 24 each received one. [Coordinator](<../../lichess-bot-master/engines/Engine UCI.cpp>) · [Assignment and score selection](<../../lichess-bot-master/engines/Chess State.hpp>) · [Legal-move query](<../../lichess-bot-master/engines/Stockfish Handler.hpp>)

The input pipe takes a newline-delimited JSON search request. Each worker gets the game history, engine colour, time allowance, its own candidate list and a request identifier. A persistent kernel rebuilds the board for each search and checks its supplied roots against the legal roots after replay. Each child has a separate output pipe. A dedicated thread in Engine UCI reads that child’s messages. The arrows in the film show the actual directions of travel. [Worker process and reader thread](<../../lichess-bot-master/engines/Kernel Workers.hpp>) · [v3.0 replay and result contract](<../../lichess-bot-master/engines/Kernels/v3.0/Kernel-v3.0.cpp>)

## 🟨 Read the clocks and scores

| Worker | Assigned roots | Reported move | Final depth | Search time | Score for White |
|---:|---|---|---:|---:|---:|
| 05 | Bb5, Re1 | Re1 | 6 | 6.425 s | +43 cp |
| 22 | Ng5 | Ng5 | 6 | 4.424 s | +37 cp |
| 03 | Ne5, h3 | h3 | 6 | 5.833 s | +33 cp |
| 16 | Bd3 | Bd3 | 8 | 22.090 s | +27 cp |
| 01 | Bh6 | Bh6 | 8 | 56.116 s | −177 cp |

The first four rows are the highest-scoring worker answers. Worker 01 illustrates the longest search in this pool. Each worker had a **92-second allowance**. The engine measured **56.1163331 seconds** around the worker-pool call and **56.1191113 seconds** from the UCI search command until just before sending the result. The common baseline on the bar chart makes the individual durations comparable. SQLite records elapsed search times there. It does not supply their exact wall-clock start instants. [All 28 worker records and coordinator clocks](episode08_worker_trace.json)

The pool matches each result or error to an outstanding request ID. The coordinator accepts a successful result when the move is in that worker’s own list and the score is an integer. It sorts accepted `(score, move)` pairs in descending order. Equal scores therefore use the descending coordinate string as a tiebreaker. All 28 answers passed in this example. With no usable answer, the current code requests a depth-14 Stockfish fallback. The stale reply in the diagram is a teaching example with illustrative IDs 41 and 42. [Pool response handling](<../../lichess-bot-master/engines/Kernel Workers.hpp>) · [Decision rule and fallback](<../../lichess-bot-master/engines/Chess State.hpp>)

The **+43** is the worker’s completed search score. The board-to-network sketch at the end introduces the next episode. Reproducing the recorded number would also require the search, its evaluation policy and the historical build. The log establishes which move the engine actually sent. [Recorded build identifier and winner](episode08_worker_trace.json)

## 🔎 Check the fixture locally

From the workspace root, use a Python environment containing python-chess and a checkout with the archived log and game database.

```powershell
python "Video Lab/scripts/verify_episode08_workers.py"
```

This checks both the reader’s JSON and the animation’s compact copy against the same evidence. The public-facing fixture contains the moves, statistics and engine build identifier needed for this one decision. [Frozen animation data](../episode08/trace.js)
