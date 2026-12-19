# Mr. Bits · Play Room

**Take either side against Mr. Bits, then give the same position to a different kernel.** The board, both engines and game history stay on this PC. You can leave the Lichess bot running independently.

[First game](#first-game) · [Continue after a timeout](#after-timeout) · [Search controls](#search-controls) · [History and PGN](#history-and-pgn)

<a id="first-game"></a>

## ♞ Your first game

1. Double-click **Launch Play Room.bat** in this folder. Leave its console open while you play. The board opens in an Edge app window, with the default browser as a fallback.
2. Select **New game**. Enter your friend's name, choose White, Black or Random, and set each clock. Zero minutes makes that side untimed. The increment is added after each move.
3. For a clean baseline, use **v3.0** (the former v7), **4 cores**, **3 seconds per move**, **10 + 0** clocks and **0 Stockfish opening moves**. Leave **Stockfish takeover** off. The selected kernel then makes every engine move.
4. Click a piece and its destination, or drag it. Move the king two squares to castle. At promotion, choose the new piece. The palette changes the square colors, coordinates, legal targets and last-move highlight. The speaker toggles move sounds.

The clock starts with the first human move or when the engine begins as White. The room automatically declares a draw on threefold repetition or the fifty-move rule. For a break, press **Pause**. To close, exit the board window. The normal launcher stops the local service after about 75 seconds without a connected board.

On a fresh checkout, choose **original** if you don't have the trained weights. The default **v3.0** requires the Small model. See the [neural deployment guide](../lichess-bot-master/engines/Neural%20Networks/README.md) for the export steps.

### 🏁 A two-game match with a friend

Turn on **Hide evaluations until the game ends**, play one game and choose **Swap & play** on the result screen. The second game switches colors and keeps the player's name, time controls and engine settings. The two games each get their own timestamp. For a fair comparison, play with equal clocks and keep the same engine settings throughout.

Hiding the scores covers the board panel, move tooltips and review chart during play. The previews still run so you can review the game afterward. This is a courtesy setting for local matches. Anyone at the computer can switch it off.

<a id="after-timeout"></a>

## ⏱️ Continue after a timeout

**The result is saved when the clock hits zero.** If either side runs out of time, the opponent wins unless they have insufficient mating material, in which case the game is drawn.

1. Select **Continue playing** on the result screen. To come back later, open the timed-out game in **History** and select **Continue playing** there.
2. The board resumes from the exact position with the same side to move. Both clocks show **∞**. The engine still uses your chosen seconds per move or fixed depth.
3. Play to the end or pause and resume later. **Undo** works back to the timeout position. To explore an earlier move, select it in review and choose **Play from here** to create a separate branch.

> **White wins on time, then Black finds mate.** History still records one White win. You can replay Black's mating line in the same game. The PGN keeps the scored moves and result, with the practice moves in a comment.

The **Continued after timeout** label identifies these games in History. Changing kernels or player details during practice leaves the original statistics intact.

<a id="search-controls"></a>

## 🎛 Try another search

| Control | What changes |
| --- | --- |
| **Kernel** and **Cores** | Stay in effect across turns. The core setting caps Mr. Bits worker processes or sets Stockfish threads. Windows schedules them. |
| **Game settings → Seconds per move** | Sets the usual thinking budget in whole seconds. It is separate from the engine's game clock. |
| **Depth → Every engine move** | Choose an even depth from 2 through 30 half-moves. Set 4 once and every reply uses depth 4 until you select **Time**. The depth stays selected through undo, pause, switching kernels and reopening the game. |
| **Time → Next engine move** | Returns to your usual seconds per move. Changing the seconds here overrides just one reply. **Reset** cancels that override. New games and rematches start in Time mode. |
| **Stockfish opening moves** | Counts engine turns. With 2 and the human playing White, Stockfish plays Black's first two replies. Mr. Bits takes the third. |
| **Stockfish takeover** | Keeps Stockfish playing until switched off. The opening rule still applies when takeover ends. |
| **Wait before each engine reply** | Pauses at each engine turn. Adjust the controls, then click **Play move**. |

Changing the active search cancels its old request. The replacement starts from the same position, with elapsed clock time already spent. Renaming a player or hiding the bars leaves the search running. Fixed depth replaces the move budget. **The game clock still applies**, so choose unlimited engine time for deep tests.

In time mode, the room reserves a little time for the reply to reach the board. Stockfish can use milliseconds. If less than a whole search second fits after the reserve, Mr. Bits tries a depth-2 reply and marks it **Low clock** in review. This can still lose on time. An explicit depth request always keeps its chosen depth.

**Compare two kernels.** Turn on **Wait before each engine reply**, play a move and ask v3.0 for a depth-6 reply. Click that move in the list to inspect its search. To keep the first line, return to your move in the list and choose **Play from here**. The new branch inherits the active depth. Choose the second kernel and click **Play move**. Keep worker count, clock, position and Stockfish settings constant. For a quick retry that can replace the old line, use **Undo** instead.

| Shortcut | Action |
| --- | --- |
| **F** | Flip the view without changing sides |
| **Ctrl + Z** | Undo one half-move, even during a search. During untimed practice, undo stops at the timeout position. |
| **Tab** into the board, then **arrows** | Navigate the squares in the current orientation. **Space** or **Enter** chooses the piece and destination. |
| **Home / End** on the board | Reach either end of a rank. Hold **Ctrl** for the first or last visible corner. |
| **← / →** and **Home / End** outside the board | Inspect a move, the start or the latest position |
| **Esc** | Clear the selected piece on the board or leave review outside the board. Resume if the clock is paused. |

<a id="history-and-pgn"></a>

## 📊 Read a game

The evaluation bars always use **White's perspective**, even when the board is flipped. +1.00 means about a pawn in White's favor. A negative number favors Black. **M** denotes forced mate. Captures and the material lead sit beside the players. A material advantage can coexist with a losing position.

Each bar has its own lightweight search. Mr. Bits previews two half-moves with one worker. Stockfish gets about 150 ms on one thread. These run separately from the playing workers. Click the information icon for details. A slow or interrupted preview may be unavailable. Use the move list to inspect the actual search that picked a reply.

**History** orders games by local start time, newest first. Search by player, date or kernel. **By player** and **By kernel** count results from the engine's side. The win rate uses completed games. Games with multiple engines or versions appear under **Mixed**.

| History filter | Games included |
| --- | --- |
| **All games** | Every saved line with a move or a result, including experiments |
| **Kernel tests** | Original games with a kernel reply, no recorded Stockfish moves, no takebacks, no midgame search adjustments, no user-selected fixed-depth replies and no one-move time overrides used |
| **Original games** | Games started from New game or a rematch |
| **Branches only** | Lines created with Play from here. The game they came from stays intact. |

Use **Kernel tests → By player** to compare results against friends. Older journals can only filter events recorded at the time. The filter does not enforce matching clocks or hidden scores. The dashboard measures local results and win rates. It does not assign an Elo rating.

Click a game to review it. Hover over the chart for each engine's score, then click a point to jump to that position. Gaps indicate missing previews. Use the download button in **Moves** for a PGN with clocks, time controls, branch origin when applicable, engine annotations and the end reason. The SQLite journal is `runtime/games.sqlite3`. For a backup, close the room, wait for the server to exit and copy the database.

## Under the board

- **Windows and Python.** Keep this folder next to `lichess-bot-master`. Tested on Windows with Python 3.14. The launcher uses `python` on PATH and installs `chess` from `requirements.txt` only if it is missing. That first installation needs internet. Gameplay uses the local address `http://127.0.0.1:8767/`.
- **Native engines.** `engines.py` uses Engine UCI's kernel pipe protocol. It distributes legal root moves, sends the complete move history and validates replies. Stockfish uses UCI. The room uses the repository's engine files and neural weights. An out-of-date or missing kernel executable may need the project's C++ compiler on first use. Private builds go under `runtime/builds`.
- **Separation.** `game.py` owns chess rules, clocks and cancellation. `storage.py` journals moves and results. `server.py` serves the desktop interface in `static/`. The room has its own kernel selection and does not change the bot configuration.
- **Checks.** Run `python -B -m unittest test_game test_history test_timing` and `python -B test_engines.py` from this folder. The second command starts real local engines. For optional interface tests, install Playwright for Python and run `python -B test_desktop.py` with Edge installed. The checks use isolated databases.
