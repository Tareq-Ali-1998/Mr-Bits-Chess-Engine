# Episode 03 - The Rules Behind Every Move

<div style="border-left:5px solid #4DE0C3;background:#091621;color:#E6F3FF;padding:14px 18px"><strong>Evidence before narration.</strong> The original move geometry, special updates and returns were exercised through the unchanged C++ source. The later legal-position implementation was checked separately. Nineteen retained cases distinguish candidate generation, legal permission, forward bookkeeping and restoration.</div>

This audit accompanies the film. It does not modify the engine, start the bot, contact Lichess, or assert that a selected legal move is best. The examples are educational positions, not attributed historical games or engine-strength measurements.

## 1. Reproducible evidence

| Artifact | Purpose |
|---|---|
| [Original Kernel.cpp](../../lichess-bot-master/engines/Kernel.cpp) | The original movement tables, candidate generation, MakeChanges and ReturnChanges. |
| [Later V7 Position.hpp](../../lichess-bot-master/engines/Kernels/V7%20Position.hpp) | Its independently generated candidates, attack detection and touched-cell lifetime guard. Canonical v3.x uses this later implementation. |
| [Source-including harness](episode03_kernel_trace.cpp) | Includes Kernel.cpp under a renamed main and calls the actual functions; includes the unchanged later position header. |
| [Native input](episode03_native_input.json) | Explicit boards, counters, previous-move arguments and selected operations. |
| [Native results](episode03_native_trace.json) | Every board cell, counter, both occupancy masks, both score totals and history before, after, and after return. |
| [Film fixtures](../story/episode03_fixtures.json) | Positions, encodings, expected states, source excerpts, reference legal status and native observations. |
| [Independent checker](../scripts/verify_episode03_fixtures.py) | Python-chess move legality and independent full score reconstruction from the source's piece-square tables. |

The retained original-source SHA-256 is `79afa02d4216712b5d53327c21c54e0756c4519bd8757be64a158c2e6e1b2a5a`. The fixture records the later header hash too. Engine source files were read, not edited.

The checker uses Python-chess 1.10.0. It validates each starting FEN and selected move, then compares the native update with independently constructed board/counter/mask and score expectations. FEN validity is not an exhaustive proof of historical reachability. Custom positions carry explicit movement counters; they are not claimed to come from a recorded game.

```text
fixed geometry        current position         legal permission       search judgement
routes / jumps   ->   occupancy + context  ->  king + special rules -> consequences

These are responsibilities. They are not one actual list passed between both implementations.
```

## 2. The continuous opening position

The legal setup is:

```text
1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 Nc6
```

White is choosing. Black's bishop on g4 has the geometric diagonal **g4-f3-e2-d1**, but White's knight on f3 interrupts it. If computing candidates for that bishop, f3 may be captured and the ray then stops; it cannot continue through the knight to the queen on d1. This illustration does not play a Black move during White's turn.

White's legal **Nf3xe5** removes the Black pawn on e5 and vacates f3. Black now chooses, and the route to d1 is open. The geometry is unchanged; the board information has changed. The resulting queen capture is not labelled best. Episode 01 already demonstrated that an available capture can lose to a forcing reply.

| Position | FEN |
|---|---|
| Before White's move | `r2qkbnr/ppp2ppp/2np4/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 4 5` |
| After Nf3xe5 | `r2qkbnr/ppp2ppp/2np4/4N3/2B1P1b1/2N5/PPPP1PPP/R1BQK2R b KQkq - 0 5` |

## 3. What is actually precomputed

The original `MovesPreCalculation` prepares empty-board routes. Pawn geometry depends on colour. Knights and kings have bounded step lists; bishops and rooks have directional rays; queens combine straight and diagonal rays. The original runtime generator consults the board, ending a ray at its first occupied square.

The actual native table counts match the independent earlier derivation:

| Piece type | Encoded entries, both colours |
|---|---:|
| Pawn | 324 |
| Knight | 672 |
| Bishop | 1,120 |
| Rook | 1,792 |
| Queen | 2,912 |
| King | 840 |
| **Total** | **7,660** |

Each entry is an `int16_t`, so the encoded move payload is **15,320 bytes**. On the checked Windows/MinGW build, the outer fixed array contains 1,024 vector objects and occupies **24,576 bytes**; there are **2,432 inner vectors**, and `sizeof(vector<int16_t>)` is 24 bytes. Those inner objects and their storage also cost memory. The native sum of move-buffer capacities was 15,320 bytes on this build.

These are data-layout/count observations, **not** process RSS, allocator-overhead or universal C++ layout measurements. The 15,320-byte number alone is not the total table cost. Each current persistent worker owns its own prepared tables; `BuildTheTablesOnce` prepares them once per process. The later V7 legal generator uses its own offset and ray loops rather than consuming this original precomputed move list.

## 4. Rule reference

The [official FIDE Laws of Chess](https://handbook.fide.com/chapter/E012023), Articles 3.7.3.1-3.7.3.5, 3.8.2 and 3.9.2, support the rule distinctions used here. En passant requires the immediately preceding opposing two-square pawn advance. Promotion replaces the pawn on arrival with a same-colour queen, rook, bishop or knight. Castling requires retained king/rook rights, a clear intervening path, and an unattacked king start, transit and destination. A move may not expose its own king. In queenside castling b1 must be empty, but an attack on b1 alone does not forbid it because the king travels e1-d1-c1.

No long rulebook quotation is used. The film's positions and arithmetic are checked through the retained native and independent fixtures.

## 5. Promotion: same footprint, changed identity

The tested position is `r5k1/1P3ppp/8/8/8/8/6PP/5RK1 w - - 0 1`. White can promote the b7 pawn quietly on b8 or capture the rook on a8 while promoting. All four choices on both destinations are legal in the reference, offered by the original generator, and accepted by the later legal generator.

| Promotion | Tag | Native tests |
|---|---:|---|
| Queen | 1 | Quiet and capture updates/returns pass. |
| Knight | 2 | Quiet and capture updates/returns pass. |
| Rook | 6 | Quiet and capture updates/returns pass. |
| Bishop | 7 | Quiet and capture updates/returns pass. |

The source and destination are the two touched cells, but the new piece's identity and evaluation contribution differ from a normal pawn move. Return must recover a pawn and any saved destination victim. There is no claim that every promotion choice is equally strong or that queen promotion is always best.

## 6. En passant: the third cell matters

The rich White example follows `e2e4 a7a6 e4e5 d7d5`. White's **e5xd6 en passant** is encoded as **13987 / 0x36A3 / tag 3**. Its three cells are e5, d6 and d5: the victim disappears from d5, not the empty destination d6.

The native White path updates the board, counters, masks and both totals as expected. Its caller restores masks/scores and `ReturnChanges` restores all tested cells/counters. Repeating the same placement with no en passant context rejects the candidate in both generators.

The focused king-safety position is `4k3/8/8/r4pPK/8/8/8/8 w - f6 0 1`. White's king is h5, its pawn g5; Black has a rook a5 and a pawn f5 which just came from f7. Applying the candidate g5xf6 would clear **both g5 and f5**, opening the a5-h5 rank against White's king. The original generator offers the candidate. Python-chess and the later legal generator reject it. Its temporary application is an inspection step, **not a legal played move**.

The original en passant candidate condition also admits the retained first-single-push counterexample: `4k3/8/Pp6/8/8/8/8/4K3 w - - 0 1`, with Black's last move b7-b6 and its pawn counter one. White a6-b7 tag 3 is not permitted by chess rules, but the original condition offers it. The later `RawEnPassantFile` explicitly checks the appropriate original rank, two-square displacement, source/intermediate emptiness and opposing pawn; it rejects this example.

### Confirmed forward-score issue in the original Black branch

<div style="border-left:5px solid #FFD366;background:#1c1a12;color:#F5E8C6;padding:14px 18px"><strong>Recorded finding, not an engine change.</strong> Black's legal c4xd3 en passant leaves correct tested cells, counters and masks, but the original cached score differs from a full reconstruction. Undo still recovers the parent exactly.</div>

The setup is `e2e4 c7c5 e4e5 c5c4 d2d4`, with Black to move. The selected token is **14164 / 0x3754**. With the engine configured as Black, the original parent difference is -85 cp. After c4xd3, the full source-table recomputation gives **+55 cp**, while the native cached result is **+40 cp**, a **15 cp discrepancy**.

The Black en passant moving-pawn update uses `pieceSquaresTable[1 | 8]`, the White pawn table, where the Black pawn's table is needed. This is separate from the victim removal and separate from restoration. The later touched-cell guard calls the same `MakeChanges`, so its restoration safeguards do not themselves repair this forward-score calculation. The production work leaves the source unchanged.

## 7. Castling: four cells and three king-safety checkpoints

The legal White short-castling example follows `e4 e5 Nf3 Nc6 Bc4 Nf6`. **e1-g1** has tag 4 and value **19943 / 0x4DE7**. It also moves h1-f1. Both implementations offer this move, and the source updates and returns all tested cells, counters, masks and scores correctly.

For long castling the king moves e1-c1 and the rook a1-d1, using tag 5. The tested legal rich-board long-castling update/return passes too. Empty-square checks include b1, c1 and d1; the king's safety route is e1, d1 and c1.

In `r3k2r/ppp2ppp/2n5/8/2b5/5N2/PPP2PPP/R3K2R w KQkq - 0 1`, Black's bishop c4 attacks **f1** through d3 and e2. White's king is not currently in check, but short castling crosses an attacked square. The reference and **both** implementations reject e1-g1. The original does contain dedicated `IsSafeSquareForCastling` checks; the film must not claim otherwise.

The retained rook-only-path counterexample is `1r4k1/8/8/8/8/8/8/R3K3 w Q - 0 1`. Black's rook b8 attacks b1. White's king route e1-d1-c1 is safe, so long castling is legal. The later generator and reference accept it. The original additionally tests b1 for attack and rejects it. This is a distinction between an empty rook-path square and an attacked king-path square.

## 8. Candidate generation is not general legality

The original runtime routine filters occupancy, handles promotions/en passant, and contains dedicated castling safety logic. It does **not** apply every ordinary candidate and reject it when its own king would be attacked. The retained pinned-rook example confirms that difference: e2-d2 uncovers the Black rook's e-file attack on White's king.

The later `V7 Position.hpp::LegalMoves` constructs its **own** candidate set. It does not receive the original prepared list. Its `UndoMove` temporarily applies each candidate; an attack test for the moving king decides acceptance; destruction of the guard restores the touched cells and shared views. Castling additionally tests king start and transit safety. The full final-position test then covers the destination, including discoveries created by castling or en passant.

This later legal layer can reject illegal candidates while still calling a shared forward-update function with an evaluation bug. Legal permission, child-state bookkeeping, restoration and strategic strength remain different claims.

## 9. What passed, and what was deliberately not asserted

All **nineteen** native manual return sequences recovered the full tested arrays, masks, totals and history. All nineteen later-guard restores and later-generator temporary inspections recovered their parents too. The later generator's selected-move legality agreed with Python-chess for every case. Every tested forward board/counter/mask update matched the independent construction. The sole expected forward-score mismatch is the recorded Black en passant example.

This is a finite, source-backed set of checks. It is not a universal proof over every possible board, counter history or implementation platform. Rejected candidates are applied temporarily in the harness to inspect effects; that does not make them legal chess moves. No strength, best-move, speed ranking, zero-memory or neural-accuracy claim follows from these tests.

To check the retained evidence from the workspace root:

```powershell
python 'Video Lab/scripts/verify_episode03_fixtures.py'
```

Regenerating native evidence is a separate explicit development operation; the checker does not compile, launch or modify the engine on its default path.
