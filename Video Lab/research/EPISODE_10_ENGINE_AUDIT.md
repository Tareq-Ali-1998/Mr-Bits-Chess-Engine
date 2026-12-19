# Episode 10 engineering audit · One Game, End to End

**Game Y1knwbM0 · Mr_Bits (White) vs mochi_bot (Black) · 8 November 2026 · bullet · kernel v3.0**

The film follows **30. Bxe7#**, the final move of an actual game. The local engine log records the position command, clock request and reply. The local SQLite database records which kernel workers searched this move. The bot log contains the game server’s recorded finish. Each item below can be checked locally. [Reader script](../story/EPISODE_10_SCRIPT.html) · [Verified fixture](episode10_game_trace.json)

## Three independent checks

| Evidence | Where to look | What it establishes |
| --- | --- | --- |
| Engine process log | `engines/logs/uci_20261108-230638_pid21544.log` | Selected kernel v3.0, game ID, the last `position startpos moves …`, the subsequent clock request and `bestmove d6e7` |
| Dashboard telemetry | `database/mrbits.sqlite`, game `Y1knwbM0`, ply 59 | Kernel route, 51 legal moves, 28 worker assignments, move result and elapsed time |
| Lichess bot log | `lichess_bot_auto_logs/recent.log`, game ID and final move | Successful HTTP 200 submission, `gameFinish` with `mate`, White as winner and a final FEN matching the reconstructed board |

All source paths in this table are relative to `lichess-bot-master`. The footage is a graphical reconstruction with the recorded data. The game record was read locally. The verifier performs no network requests.

## The last decision

The engine received 58 half moves from the normal starting position. Their legal replay produced the position shown below. The bot allowed White 1,420 ms in the UCI clock request. Black had 27,820 ms. Both sides had a 1,000 ms increment. These values belong to the search request.

```text
Before 30. Bxe7#   r2k4/4r3/2QB1p1p/1p6/p2p4/3P4/PqPN2PP/4R1K1 w - - 5 30
After  30. Bxe7#   r2k4/4B3/2Q2p1p/1p6/p2p4/3P4/PqPN2PP/4R1K1 b - - 0 30
```

The 51 root assignments matched the independently generated legal move set, with no duplicates. Of the 28 workers, 23 took two moves and five took one. Worker 9 tested `d6b8` and `d6e7`. Its per-pass records follow.

| Completed depth | Preferred move | Kernel score | Nodes recorded for the pass |
| ---: | --- | ---: | ---: |
| 2 | d6e7 | 999,999 | 5 |
| 4 | d6e7 | 999,999 | 15 |
| 6 | d6e7 | 999,999 | 253 |
| 8 | d6e7 | 999,999 | 3,574 |
| 10 | d6e7 | 999,999 | 45,659 |

Worker 9 recorded **49,506 total nodes** across the passes. At its final completed depth the mating capture had an **exact** kernel score of **999,999**. The quiet bishop move had an **upper bound** of **1,375**. Those engine scores express search results at the recorded depth. The independent chessboard check establishes immediate mate. The controller recorded **1,004.4399 ms** for its decision.

## Board proof and sources of the pictures

1. White’s queen on c6 covers c7 and c8 along the file. It covers d7 and e8 along a diagonal.
2. The rook on e1 protects the checking bishop on e7. The black king cannot take it. The neighboring bishop attacks d8 directly, with no square in between to block.
3. Legal replay gives zero Black replies after the capture. The full sequence ends **28. Bc7+ Kc8 29. Bd6+ Kd8 30. Bxe7#**. White’s check on move 29 comes from the uncovered queen.
4. In the alternative line, **30. Bb8 Rxb8** is legal. This alternate reply illustrates the fork in the decision. The bot log records the capture on e7 as the move actually played.

The dashboard’s production `game_detail` and `move_detail` functions provided the game and search records. In the local snapshot, the game had engine telemetry and no synced two-sided replay. The film derives its board frames from the recorded UCI history and its result from the bot log. This distinction matters when comparing the film with the dashboard on another machine or after a later sync. [Game Observatory guide](../../lichess-bot-master/database/dashboard/README.html)

## Reproduce the audit

From the workspace root, use a Python environment with the project’s chess dependency.

```powershell
python -B "Video Lab/research/episode10_verify.py"
```

The verifier opens SQLite read-only, exercises the dashboard’s actual query functions, checks all 59 half moves with python-chess and verifies each worker assignment, worker 9’s depth records, the alternative line and the recorded result. It compares the current evidence with both retained fixtures. The optional `--write` updates those two Video Lab fixtures after a deliberate change. [Verification code](episode10_verify.py)
