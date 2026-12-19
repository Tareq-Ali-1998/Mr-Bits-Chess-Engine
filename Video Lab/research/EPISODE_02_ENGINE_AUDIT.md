# Episode 02 — The Search That Comes Back

<div style="border-left:5px solid #4DE0C3;background:#091621;color:#E6F3FF;padding:14px 18px"><strong>✅ Evidence first.</strong> This film follows one selected, legal, two-ply example through the real original Kernel's ordinary make/restore path. The native harness includes the unchanged engine source. It verifies every board cell and movement counter, both masks, both totals and the game-history vector after restoration.</div>

The important idea is a return contract: **a child may change the working position, but its caller must recover the same position before trying the next candidate.** The suspended caller retains its own local work. It does not retain a full board for each future.

## 1. What was actually checked

| Evidence | Location / result |
|---|---|
| Audited source | [Original Kernel.cpp](../../lichess-bot-master/engines/Kernel.cpp) |
| Source SHA-256 | `79afa02d4216712b5d53327c21c54e0756c4519bd8757be64a158c2e6e1b2a5a` |
| Source-including native harness | [episode02_kernel_trace.cpp](episode02_kernel_trace.cpp) |
| Retained native output | [episode02_native_trace.json](episode02_native_trace.json) — **pass** |
| Animation fixture | [episode02_fixtures.json](../story/episode02_fixtures.json) |
| Independent checker | [verify_episode02_fixtures.py](../scripts/verify_episode02_fixtures.py) — **pass** |

The harness renames the source's `main` while including it; it calls the actual `MakeChanges`, `ReturnChanges`, setup functions and `Magic`. It never starts the bot, connects to Lichess, edits the engine or runs a neural model. The ordinary selected moves also appear in the original generator. Python-chess independently checks their legality, board arrangement and masks. A separate Python calculation parses the actual source piece-square tables and reproduces all score totals.

The comparisons cover all **64 one-byte cells and 64 two-byte counters**, plus both masks, both totals, engine colour and the complete history vector. The native harness compares their serialized values. A retained [byte-comparison report](episode02_restoration_bytes.json) also packs each native snapshot's grid and counters into64 +128 little-endian bytes and confirms all three restorations match exactly. This is not a separate raw-process-memory `memcmp` or allocator inspection. Every element is covered, including squares that did not move.

## 2. The exact example

The starting position follows:

```text
1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 Nc6 5. Nxe5
```

Black is the configured engine. The film selects **Black Nc6xe5**, then **White d2-d4**. Both are legal. White's reply is a quiet two-square pawn move; the capture tag remains ordinary zero.

```text
ROOT                         Black Nc6xe5                 White d2-d4
Black chooses                White chooses                selected leaf
score -165 cp  ───────────▶  score +165 cp  ───────────▶  score +125 cp
       ▲                            ▲                           │
       │                            └──── undo White ──────────┘
       └──────── undo Black ────────┘
       │
       └──── sibling: Black d6xe5 → static score +175 cp
```

**These are selected static positions, not a ranking of all candidates.** In particular, `+125` is the chosen leaf's score. It is not the complete depth-two search result or a best-move claim.

| Move | Encoded value | Hex | Source → destination | Counters before → after |
|---|---:|---|---|---|
| Black Nc6xe5 | 2258 | `0x08D2` | row2,col2 → row3,col4 | Black knight1 →2; captured White knight2 is saved |
| White d2-d4 | 1822 | `0x071E` | row6,col3 → row4,col3 | White pawn0 →1; empty destination counter0 is saved |
| Black d6xe5 sibling | 2266 | `0x08DA` | row2,col3 → row3,col4 | Black pawn1 →2; captured White knight2 is saved |

For every ordinary move, high-to-low fields are `tag / destination column / destination row / source column / source row`. The complete machine-checkable bit groups are in the fixture.

## 3. One working position; local records around it

The actual globals are at source lines23–34:

```cpp
int8_t board[8][8];
int16_t numberOfMovesOfThePieceOnThisSquare[8][8];
int engineScore;
int opponentScore;
long long whitePieces;
long long blackPieces;
vector<int16_t> previousMoves = {};
```

The board identifies pieces. The masks locate each colour's occupied squares. The counters retain movement information. The totals cache material plus square contributions. These views must describe the same position at completed search boundaries.

`allPossibleMoves` is a **local vector of candidate moves** declared at line2457. It is not a permanent vector of pieces. The caller's list and current loop position remain alive while the child constructs its own list. The `previousMoves` global retains the root game history in this trace; recursive children receive their immediate previous move through a parameter instead of appending to this history vector.

## 4. The six saved values are a return record

At lines2606–2612 the caller saves:

| Saved item | Why it is needed |
|---|---|
| Destination piece | The capture will overwrite its identity; zero still matters for a quiet move. |
| Destination movement counter | The overwritten square may belong to a captured piece, or be empty. |
| White mask | Recover the parent's occupancy exactly. |
| Black mask | Recover the other colour's occupancy exactly. |
| Engine total | Recover the parent's cached evaluation contribution. |
| Opponent total | Recover the other cached contribution. |

The original code stores these as local scalar variables. A labelled record in the animation groups them for understanding; it is not an invented production struct.

For Black's capture, save **White knight code11, counter2**. For White's quiet reply, save **empty code0, counter0**. The latter must still restore d4 to empty.

## 5. What making an ordinary move changes

The decoder is at lines1531–1538. For Black's ordinary move, lines1570–1574 toggle source and destination in the Black mask and remove the captured piece from White's mask. XOR works here because the move's preconditions provide the expected occupied/empty bits; it is not an unrestricted replacement for setting arbitrary state.

The common cell update at lines1589–1593 is:

```cpp
board[destinationPieceRow][destinationPieceColumn] = board[sourcePieceRow][sourcePieceColumn];
numberOfMovesOfThePieceOnThisSquare[destinationPieceRow][destinationPieceColumn] =
                numberOfMovesOfThePieceOnThisSquare[sourcePieceRow][sourcePieceColumn] + 1;
board[sourcePieceRow][sourcePieceColumn] = 0;
numberOfMovesOfThePieceOnThisSquare[sourcePieceRow][sourcePieceColumn] = 0;
```

<div style="border-left:5px solid #FFD366;background:#211D14;color:#FFF1C7;padding:12px 16px"><strong>⚙️ An update is a sequence of instructions.</strong> During the illustrated transaction, some views can temporarily differ. Label that interval as an update in progress. Require agreement after the complete make or restore; do not present an intermediate subtotal as a completed position evaluation.</div>

## 6. Scores and masks that the animation can show

The source counts a common king value of10,000,000 in each total. The table below displays totals with that same constant removed from each side; it cancels in `E - O`. Full raw totals are retained in the fixture.

| Position | Display E, Black | Display O, White | E − O |
|---|---:|---:|---:|
| Root | 3810 | 3975 | −165 |
| After Black Nc6xe5 | 3820 | 3655 | +165 |
| After White d2-d4 | 3820 | 3695 | +125 |
| After undo White | 3820 | 3655 | +165 |
| After undo Black | 3810 | 3975 | −165 |
| Black d6xe5 sibling | 3830 | 3655 | +175 |

Black's knight square term changes10→20, adding10 to E. The captured White knight contributes300 material plus20 on e5, removing320 from O: score delta **+330**. White's pawn then changes from a −20 square term on d2 to +20 on d4, adding40 to O: Black's score falls by40. No extra pawn material is created by moving it. The sibling Black pawn's square term changes0→20; together with the same captured White knight, its delta from the root is+340.

| Position | White mask | Black mask |
|---|---|---|
| Root | `0x9DEF041410000000` | `0x00000040000CE7F9` |
| After Black knight | `0x9DEF041400000000` | `0x000000401008E7F9` |
| After White pawn | `0x9DE7041C00000000` | `0x000000401008E7F9` |
| Black pawn sibling | `0x9DEF041400000000` | `0x000000401004E7F9` |

Mask indices are a8-first: c6=18, e5=28, d2=51, d4=35 and d6=19. Moving White's pawn changes its two White bits; Black's mask stays unchanged.

## 7. What the recursive call means

**`turn` means engine versus opponent, not White versus Black.** With `ENGINE_COLOR=false` for Black, `turn=true` is Black/MAX; `turn=false` is White/MIN.

```text
parent: Magic(2, true,  2285, alpha, beta)  // engine / Black
child:  Magic(1, false, 2258, alpha, beta)  // opponent / White
leaf:   Magic(0, true,  1822, alpha, beta)  // selected static leaf: 125
```

The source signature uses const references for `depth`, `turn` and `previousMove`; `alpha` and `beta` are value parameters. The parent parameters and local vector remain valid during the call. The child receives the selected move as its previous-move context. At depth zero, `Magic` returns **before** the local candidate vector is declared, so the leaf picture should not show a newly constructed move list.

The native call `Magic(0, true, 1822, INT_MIN, INT_MAX)` returned125. The original function also checks the clock and a large score-difference condition. This is the original evaluation/termination path; it is not a complete modern legal checkmate adjudicator.

## 8. Returning from a child has two parts

The exact core sequence, source lines2613–2619:

```cpp
MakeChanges(currentMove);
int correspondingScore = Magic(depth - 1, !turn, currentMove, alpha, beta);
whitePieces = whitePiecesBeforeCommittingTheCurrentMove;
blackPieces = blackPiecesBeforeCommittingTheCurrentMove;
engineScore = engineScoreBeforeCommittingTheCurrentMove;
opponentScore = opponentScoreBeforeCommittingTheCurrentMove;
ReturnChanges(currentMove, takenPiece, numberOfMovesOfTheTakenPiece);
```

The caller restores masks and scores. `ReturnChanges` restores cells and counters. Its ordinary path, lines2081–2085, reconstructs the moving piece's old counter from its destination counter minus one, moves the piece back, and reinstates the saved destination piece/counter.

**Undo White first, then Black.** Reversing the outer move while an inner move remains committed would break the assumptions used to recover it. After White returns, Black's knight still occupies e5: that is the correct child position. Only after Black returns does White's captured knight reappear on e5 and Black's knight return to c6. The next Black pawn candidate begins from that restored root.

After restoration, the score is backed up: MAX updates `currentScore`/alpha; MIN updates `currentScore`/beta, then `beta <= alpha` can end the loop. A returned selected leaf is one input to that process; it is not automatically the final value of its parent.

## 9. The memory claim, precisely

On the tested ABI, board64 + counters128 + two masks16 + two totals8 = **216 bytes of those fixed payloads**. That excludes engine colour, history, tables, vectors, other globals, allocator overhead and stack data.

The six ordinary saved scalar values contain **27 bytes of raw field payload**:1 +2 +8 +8 +4 +4. A grouped struct in the Lab harness measures32 bytes with padding, but the production code uses individual locals. Neither number is a measured production call-frame size. The tested `vector<int16_t>` object is24 bytes; its move storage is additional.

This path avoids a complete board copy for every visited child. It still retains local move vectors and stack frames along the active recursion path. Setup replay and the evidence harness can copy boards for their own jobs. No zero-RAM, universal memory upper-bound or full-engine speed claim follows from this trace.

## 10. Recheck the evidence and keep the boundaries

From the workspace root, use global Python with python-chess:

```powershell
python "Video Lab/scripts/verify_episode02_fixtures.py"
```

The checker verifies the current source hash, exact excerpts, legal selected moves, all source-derived totals and full-state restorations against the retained native output. A source change requires another explicit audit; the checker does not silently replace the fixture.

The retained harness also made a separate complete original `Magic(2)` call. It returned415 and restored the parent. Keep415 in this audit boundary, away from the film's selected-leaf result125. Its reported node counter126 is cumulative across the earlier selected leaf and the later depth-two call; it is not an isolated performance benchmark.

This episode studies **ordinary moves in the original manual restoration path**. Later RAII guards, legal-search checks, quiescence and neural scoring policies are different implementations. This evidence neither proves all special moves correct nor claims that the demonstrated line is best. Its verified result is narrower and useful: **the selected children change the intended state, and their complete return protocol recovers the parent exactly.**
