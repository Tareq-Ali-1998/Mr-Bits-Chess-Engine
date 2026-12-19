# Episode 10 · One Game, End to End

**Series finale · 1:24 · Bella narration · English captions**  
[Watch Episode 10](../WATCH_EPISODE_10.html) · [Open the playlist](../WATCH_PLAYLIST.html)

A white bishop has just chased a king across the back rank. Put yourself in White’s seat, with just 1.42 seconds showing in the search request. The next move in this real bullet game has a remarkable paper trail. [Read the engineering audit](../research/EPISODE_10_ENGINE_AUDIT.html) · [Inspect the verified trace](../research/episode10_game_trace.json)

## 0:00 · The black king returns

The black king steps back. Can White finish the game in one move?

Mr. Bits has White against Mochi Bot. Its bishop has chased the king to the edge.

The engine gets the starting position and fifty-eight half moves.

Then the clock arrives. White has less than a second and a half.

**At the board.** Read the four plies from left to right: **28. Bc7+ Kc8 29. Bd6+ Kd8**. A plus sign means check. White’s bishop gave the first check directly. The second move uncovered the white queen’s attack up the c-file. The king returned to d8. A full move has a turn by each side, so both players have already moved 29 times when the engine takes its last turn. The clock message gives White 1,420 milliseconds and a one-second increment.

## 0:19 · Fifty-one ways to move

White has fifty one legal moves. How do you search them all?

Twenty eight workers share the moves. Each gets one or two.

Worker nine compares two bishop moves. One lands on an empty square.

Try that square. Black can take the bishop with the corner rook.

**At the board.** Each worker starts from the same position and receives its own list of first moves. The 23 pairs and five singles cover the 51 legal moves exactly once. Worker nine held **d6b8** and **d6e7**. The film visits **30. Bb8 Rxb8** as a legal alternative. You can try it by moving the white bishop up the diagonal and then sliding the black rook from a8 across to b8. The played game took the other route.

## 0:36 · The answer comes back

Go back. Take the other rook instead. Now the bishop gives check.

Can the king capture it? The white rook guards it from far below.

The queen covers the other four exits. Worker nine finds mate at depth two.

Four deeper passes agree. In about one second, the engine sends the move. White wins.

**At the board.** After **30. Bxe7#**, the white bishop attacks d8 from one square away. A black piece cannot fit between bishop and king. From e1 the white rook protects the bishop on e7. The queen on c6 controls c7, c8, d7 and e8. Together those pieces account for all five adjacent squares the black king could otherwise reach. The hash sign means checkmate. The replay and Lichess’s recorded finish agree on the result.

## 0:58 · Read the receipt

Open this game in the dashboard. Select ply fifty nine.

Open worker nine. Its two assigned moves and its winning score are there.

The database kept the search. The game log kept the moves and the result.

Watch it once more. The queen closes the exits. The rook guards the bishop. One step by the bishop ends the game.

**At the board.** Double-click **Launch Dashboard.bat** in `lichess-bot-master`, search for opponent **mochi_bot** and select **Y1knwbM0**. Click the move **d6e7** at ply **59**. Expand **Worker 9 – depth history** for its five completed passes. Expand the recorded root candidates farther down for the individual scores and their exact/bound flags. The copy of the database audited for this episode had search telemetry for this game. The film used the UCI and bot logs to recover the two-sided replay and result.
