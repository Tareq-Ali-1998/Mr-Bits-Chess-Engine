# Episode 06 · The Only Legal Reply

White has 39 legal moves. Exactly one ends the game immediately. Can a search that recognizes checkmate still miss it? In this position, Mr. Bits v3.0 returns **+363 centipawns for Black** when called with zero regular plies. Give the same function one regular ply and it returns **mate in one for White**. Follow the knight on c3 to see what changed. [Watch the episode](../WATCH_EPISODE_06.html) · [Inspect the native results](episode06_native_trace.json)

## ♟️ One quiet escape, one quiet win

From the initial position, play **1.e4 e5 2.Nf3 d6 3.Bc4 Bg4 4.Nc3 Nc6 5.Nxe5 Bxd1 6.Bxf7+**. Black has taken the queen, but the bishop on f7 checks the king on e8. The only legal reply is **6…Ke7**. The king steps onto an empty square. A checker that kept only captures would throw away Black's sole escape.

Now it is White's turn. White's own king is safe. There are **39 legal moves** and **four captures**. The other **35** are quiet under the kernel's tactical filter. One of them, **7.Nd5#**, jumps from c3 to the empty d5 square. It is the only mate in one. The other white knight stays on e5. [FENs, SAN and complete legal lists](episode06_rules_trace.json)

| White capture after 6…Ke7 | What actually happens |
|---|---|
| Bxg8 | Bishop from f7 takes the knight on g8. |
| Nxc6+ | Knight from e5 takes the knight on c6 and gives check. |
| Nxd1 | Knight from c3 takes the bishop on d1. |
| Kxd1 | King from e1 takes the same bishop on d1. |

An ordinary checking move earns no special admission to v3.0's quiet-position extension. **Nxc6+** qualifies through the capture. **Nd5#** has an empty destination and an ordinary move tag. The filter also recognizes promotions and en passant. A quiet promotion can therefore be eligible even with an empty landing square. [Tactical test and legal generator](../../lichess-bot-master/engines/Kernels/V7%20Position.hpp)

## 🔵 What happens when regular depth reaches zero?

The regular search calls `Quiescence` with **six extension plies available**. At each node, after the deadline check, the function tests whether the side to move is in check and generates its legal moves. Then it applies these decisions in order.

| At this node | What v3.0 does |
|---|---|
| No legal moves | In check gives a distance-adjusted mate result. Out of check gives stalemate and zero. Both paths return before any static evaluation. |
| At least one legal move, extension budget exhausted | Return the static value. A checked position that reaches this fallback is counted separately. |
| Budget left, side to move in check | Make every legal evasion eligible, including a quiet king move or interposition. Search the ordered list under the current alpha–beta bounds. |
| Budget left, side to move safe | Evaluate the current board. This *stand-pat* value can satisfy a search bound immediately. Otherwise consider the legal captures and promotions alongside that baseline. |

Stand pat supplies a score for the search. No player passes a turn on the board. Here the static evaluator blends the handcrafted score and the Small network equally, converts the network's White-perspective pawn output to Black-perspective centipawns, and rounds the result. [Actual search and evaluation implementation](../../lichess-bot-master/engines/Kernels/V7%20Search.hpp)

## 🟣 Compare the two runs on exactly the same board

The harness sets Black as the engine, uses a full alpha–beta window and calls the shipped v3.0 search after **6…Ke7**. Its move generator, search functions and Small network weights come from the project. Each run starts with clean statistics. The harness checks the board, counters, occupancy, scores and history after the call. [Compiled harness source](episode06_horizon.cpp)

| Regular depth | Result from Black's perspective | Regular nodes | Quiescence nodes | Static evaluations |
|---:|---|---:|---:|---:|
| 0 | **+363 cp**, an estimate in Black's favor | 0 | 38 | 36 |
| 1 | **−999,999**, the internal mate-in-one loss score | 1 | 79 | 75 |

At depth zero White's quiescence search explores the tactical continuation with the in-check exception for descendants. The quiet mating move at this root never enters its loop. At depth one the regular root can consider **Nd5#**. Its child has Black to move in check with zero replies, so the result is already decisive. The minus sign means a loss for Black. A mate result carries distance information on a separate scale from centipawns. These counts describe this position, window, weight file and traversal order. [Recorded values and counters](episode06_native_trace.json)

## 🟠 Test the boundary on purpose

The following direct calls vary the **remaining** extension budget. Setting it to zero models a search that has already spent all six plies. An ordinary `Search(0)` starts with six.

| Position and call | Observed result for Black | Evidence |
|---|---|---|
| After 6.Bxf7+, checked, budget 0 | +534 cp | 1 checked-cap hit, 1 static evaluation. There is a legal reply. |
| Same board, budget 1 | +476 cp | 2 quiescence nodes, 1 static evaluation. Black plays the only legal move, Ke7, and White's position reaches the cap. |
| Same board, ordinary `Search(0)` | +363 cp | 39 quiescence nodes, 36 static evaluations. Black's quiet escape is eligible. |
| After 7.Nd5#, directly at budget 0 and ply 0 | −1,000,000, immediate mate loss | 1 mate, 0 cap hits, 0 static evaluations. |
| Stalemate study, directly at budget 0 | 0, draw | 1 stalemate, 0 cap hits, 0 static evaluations. |
| Same study with the white queen on g7, directly at budget 0 | −1,000,000, immediate mate loss | 1 mate, 0 cap hits, 0 static evaluations. |

For the stalemate study, put the black king on **h8**, the white king on **f7** and the white queen on **g6**, with Black to move. Black has no legal move. The queen attacks h7, the white king covers g8, and neither checks h8. Set up a second position with the same side to move and the queen one square higher, on **g7**. Now the queen attacks h8 and the white king protects the queen. This time the kernel records checkmate. [Study positions and independently verified status](episode06_rules_trace.json)

## 🟢 A quiet block you can test by eye

Put a white rook on **a8**, a white king on **g6**, a black bishop on **g7** and a black king on **h8**. Black to move. The rook attacks along the eighth rank. The white king covers the escape squares g7 and h7. **…Bf8** slides the bishop onto an empty square, breaks the rook's line and is Black's only legal reply. Now White can play **Rxf8#**. In this example even `Search(0)` finds the mate in two individual moves, because the block qualifies as an evasion and White's mating move is a capture. [Native interposition trace](episode06_native_trace.json) · [Independent board replay](episode06_rules_trace.json)

## Reproduce the comparison

From the repository root on Windows, use MinGW g++ with C++17 and Python with the `chess` module. The checker selects the shipped Small weights for the native rerun. It also replays the chess line independently with python-chess, checks all legal and tactical moves, verifies mate and stalemate, compares the entire native report and checks the recorded hashes of the search inputs.

```powershell
g++ -std=c++17 -O2 -static-libgcc -static-libstdc++ -I 'lichess-bot-master/engines' 'Video Lab/research/episode06_horizon.cpp' -o 'Video Lab/.tools/episode06_horizon.exe'
python 'Video Lab/scripts/verify_episode06_horizon.py' --native-exe 'Video Lab/.tools/episode06_horizon.exe'
```

The source file uses the historical header names `V7 Search.hpp` and `V7 Position.hpp`. The current **v3.0** kernel includes both. The numerical comparison concerns this version of the chess engine. [v3.0 entry point](../../lichess-bot-master/engines/Kernels/v3.0/Kernel-v3.0.cpp) · [Verification script](../scripts/verify_episode06_horizon.py)
