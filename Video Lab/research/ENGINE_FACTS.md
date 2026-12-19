# Engine facts for the Mr. Bits film

**Production research, 1 December 2026.** This is a source-based fact sheet for the animated introduction. The primary subject is the author's original `engines/Kernel.cpp`; later legal-search, worker-protocol, neural and documentation additions must remain distinguishable in the story. No engine files were changed, and no credentials were read for this audit.

## The strongest truthful central idea

> The search explores many possible futures, but it does not need to keep a separate board for every future. It changes one board, remembers the small amount needed to reverse the change, explores, and comes back.

That idea connects recursion, compact moves, occupancy masks, incremental scoring and memory discipline. It is stronger and more concrete than saying the engine uses ?no memory? or is ?optimal.? The engine absolutely uses memory for lookup tables, move vectors, histories, stack frames, model weights in neural variants, and process/runtime overhead.

## 1. Two complementary views of one position

| Fact | Exact source evidence | Suggested visual |
|---|---|---|
| `int8_t board[8][8]`: 64 byte-sized cells | [Kernel.cpp:23](../../lichess-bot-master/engines/Kernel.cpp#L23) | Lift one square into an eight-bit tile; pull back to the full 64-cell board. |
| `int16_t numberOfMovesOfThePieceOnThisSquare[8][8]`: 128 bytes of counters | [Kernel.cpp:24](../../lichess-bot-master/engines/Kernel.cpp#L24) | A small counter travels with a moving piece and rewinds on undo. These counters help retain movement/castling state. |
| Separate White and Black occupancy masks | [Kernel.cpp:27](../../lichess-bot-master/engines/Kernel.cpp#L27) | Two transparent 64-lamp panels align with the same board. The masks say where pieces are; the cell says what each piece is. |
| Piece type is `piece & 7`; bit 3 (`& 8`) means White | [Board initialization:533](../../lichess-bot-master/engines/Kernel.cpp#L533) | Highlight the three type bits and one color bit. Do not invent active high-bit flags: this original board initialization/move writer uses low-four-bit piece codes. |
| Original piece codes: pawn 1, unused 2, knight 3, bishop 4, rook 5, queen 6, king 7; White adds 8 | [Board initialization:533](../../lichess-bot-master/engines/Kernel.cpp#L533) | White knight = `1011`; Black knight = `0011`. Empty cell = 0. |
| Square mapping is a8-first: row 0 is rank 8, column 0 is file a; bit = row*8+column | [Mapping initialization:574](../../lichess-bot-master/engines/Kernel.cpp#L574), [UCI conversion:252](../../lichess-bot-master/engines/Kernel.cpp#L252) | Animate a8 to bit 0, h8 to 7, a1 to 56 and h1 to 63. This differs from a1-first chess-library conventions. |

The 64+128+16 = **208 bytes** above count only these board/counter/mask payloads on the current 64-bit implementation. They are **not the engine's total memory usage**, nor the complete game state. Two 32-bit scores add eight more payload bytes; lookup tables, vectors, runtime and histories are additional.

### Why the masks help

`Magic` copies the moving side's occupancy mask, finds its most-significant set bit, clears it in the local copy, and generates moves for that occupied square. [Kernel.cpp:2457](../../lichess-bot-master/engines/Kernel.cpp#L2457).

The macro is `63 - __builtin_clzll(mask)` at [line 13](../../lichess-bot-master/engines/Kernel.cpp#L13); the surrounding `while(mask)` prevents calling it on zero. This visits **p occupied squares** to enumerate p pieces, rather than checking all 64 board cells to locate them. Move generation still does its own work after finding each piece.

For a fixed chess board both 64 and p are bounded constants. Say ?avoid repeatedly inspecting empty squares just to find the pieces,? not ?turn an unbounded linear board scan into O(1).? Also avoid presenting the original signed `1ll` shifts as universally portable bit-manipulation best practice; the film can show the unsigned 64-bit concept without making that source-level claim.

## 2. A move occupies two bytes

The encoding in [MovesPreCalculation:594](../../lichess-bot-master/engines/Kernel.cpp#L594) and [MakeChanges:1529](../../lichess-bot-master/engines/Kernel.cpp#L1529) is:

```text
bit positions  15......12  11....9  8.....6  5.....3  2.....0
meaning        move tag    to col  to row   from col from row
width          4 bits      3 bits  3 bits   3 bits   3 bits

move = sr | (sc << 3) | (dr << 6) | (dc << 9) | (tag << 12)
```

Four three-bit coordinates consume twelve bits; four bits are allocated to the move tag. Only tags 0-7 are currently used, so the top allocated bit remains spare for those moves.

| Tag | Meaning |
|---:|---|
| 0 | Ordinary move, including ordinary captures |
| 1 | Promote to queen |
| 2 | Promote to knight |
| 3 | En passant |
| 4 | Short castling |
| 5 | Long castling |
| 6 | Promote to rook |
| 7 | Promote to bishop |

**Concrete animation anchor:** e2-e4 is `(sr,sc,dr,dc,tag)=(6,4,4,4,0)`, encoded as **2342 / 0x0926**. Decode each three-bit field back into its square. The coordinates live as separate row/column bit groups; do not substitute another engine's 6-bit-from/6-bit-to illustration without labeling it as a different convention.

## 3. Precalculate geometry, not the whole game tree

[MovesPreCalculation:594-882](../../lichess-bot-master/engines/Kernel.cpp#L594) builds potential piece movement on an otherwise empty board:

- Pawn candidates have color-specific direction.
- Knights and kings have bounded step lists.
- Bishops and rooks have separate directional ray vectors.
- Queens combine bishop and rook rays.
- Runtime generation walks a ray until occupancy blocks it, including an opponent capture before stopping.
- Castling, en passant and promotion require position-dependent logic in [GetMovesForThisPiece:1229](../../lichess-bot-master/engines/Kernel.cpp#L1229), not the empty-board precompute alone.

The nested table has **1,024 outer vector objects** from `[8][8][8][2]`. Translating the exact geometry-building loops into a separate Python count yields **7,660 encoded move entries / 15,320 bytes of int16 payload**: pawns324, knights672, bishops1120, rooks1792, queens2912, kings840. This is a derived payload count, not a measured heap/RSS figure. Vector objects, capacities, empty rays, allocations and allocator overhead are extra. The construction contains 2,432 inner ray/step vectors, including empty rays.

[BuildTheTablesOnce:2863](../../lichess-bot-master/engines/Kernel.cpp#L2863) protects the one-time setup per persistent worker process. Calling the append-based precompute twice would duplicate its contents. Different worker processes currently keep their own tables; they are not one shared cross-process allocation.

Piece-square score tables are initialized at [line884](../../lichess-bot-master/engines/Kernel.cpp#L884). Black tables are generated by copying and reversing the White table's rows at [lines973-974](../../lichess-bot-master/engines/Kernel.cpp#L973). Their fixed array payload is separate from movement tables.

## 4. Make, recurse, restore: the heart of the original kernel

The original loop at [Kernel.cpp:2603-2619](../../lichess-bot-master/engines/Kernel.cpp#L2603) does this:

```text
remember destination piece + its move counter
remember White mask, Black mask, engine score, opponent score
MakeChanges(move)
    Magic(depth - 1, opposite side, move, alpha, beta)
restore the two masks and two scores
ReturnChanges(move, captured piece, captured move counter)
continue with the next sibling
```

This recursive hot path does **not** copy all 64 board cells for every child. Root/history conversion does contain some full-board copying elsewhere, so avoid ?the program never copies the board.?

[MakeChanges:1529](../../lichess-bot-master/engines/Kernel.cpp#L1529) updates occupied squares, move counters, occupancy masks and running scores using fixed branches for each move tag. [ReturnChanges:2071](../../lichess-bot-master/engines/Kernel.cpp#L2071) restores board/counter cells; the caller separately restores masks and running scores. Calling ReturnChanges alone is not the whole undo protocol.

Logical touched-square counts:

| Move | Board cells involved |
|---|---:|
| Ordinary move / capture / promotion | 2 |
| En passant | 3 |
| Castling | 4 |

With this fixed board and fixed set of move types, commitment/rollback use a bounded amount of work and constant-size per-edge undo information. Move lists at recursive nodes still take memory proportional to their sizes. A depth-first search keeps the active path and its pending siblings, not the entire visited tree: a useful simplified bound is **O(depth ? maximum live move-list size)** plus fixed tables and game state, not O(number of positions visited).

**Authorship boundary:** later [V7 Position.hpp:79](../../lichess-bot-master/engines/Kernels/V7%20Position.hpp#L79), used by canonical v3.x, introduces an exact RAII touched-cell undo guard. It saves the actual two/three/four cells and global masks/scores, restoring them in its destructor. Do not credit that later guard as the original ReturnChanges implementation or describe both as the same code. The underlying author-designed make/recurse/undo approach is present in the original Kernel.

## 5. Incremental evaluation: update what changed

[InitializeEngineScore:497](../../lichess-bot-master/engines/Kernel.cpp#L497) and its opponent counterpart scan the initial board to sum material and piece-square values. Piece values are in units where a pawn=100, knight/bishop=300, rook=500 and queen=900; the original king uses a large sentinel-like value of10,000,000 at [line17](../../lichess-bot-master/engines/Kernel.cpp#L17).

An ordinary MakeChanges operation subtracts the captured piece's value and square contribution and updates the moving piece's square contribution. Promotions add the material upgrade; en passant removes a pawn on a third square; castling updates both king and rook contributions. See [lines1549-1593](../../lichess-bot-master/engines/Kernel.cpp#L1549).

Original static leaf score = **`engineScore - opponentScore`** at [Magic:2452-2454](../../lichess-bot-master/engines/Kernel.cpp#L2452). It is from the engine's perspective, not always White's perspective. The leaf does not rescan all pieces just to recompute that material/position sum.

**Good visual:** move a knight, remove its old square-table contribution, add the new one, and rewind the same two adjustments on undo. Follow with a capture so viewers see both sides' running totals change.

## 6. Minimax, bounds and ordering: keep distinct ideas distinct

`Magic` maximizes on the engine's turn and minimizes on the opponent's turn; [lines2621-2634](../../lichess-bot-master/engines/Kernel.cpp#L2621) update alpha/beta and stop when beta<=alpha.

Use a small illustrative proof: the root already has a candidate worth4. A new opponent/minimizing branch reveals a reply worth2. That branch's final minimum can only be2 or lower, so it cannot beat the root's existing4; its remaining siblings can be skipped. Label these numbers as illustrative search values, not actual analysis of a displayed chess position.

[Heuristic ordering:1434](../../lichess-bot-master/engines/Kernel.cpp#L1434) uses capture/material differences, piece-square deltas and explicit special-move priorities, then sorts cached move scores. It costs O(m log m) for m candidate moves plus O(m) scoring work; inference is not used in that original heuristic.

[SortTheMovesAccordingToIterativeDeepening:2388](../../lichess-bot-master/engines/Kernel.cpp#L2388) does shallow searches to order moves. It is a different cost from a cheap heuristic sort.

**Critical current-original-policy distinction:** original Magic at remaining depths6+ orders with shallow search and then keeps at most four candidates ([lines2517-2529](../../lichess-bot-master/engines/Kernel.cpp#L2517)). Root preparation also has top-four deletions at selected depths ([lines2801-2835](../../lichess-bot-master/engines/Kernel.cpp#L2801)). This is selective search, not a mathematically safe alpha-beta cutoff. The film should distinguish safe bound-based cutoffs from experimental hard move-count reductions. Do not imply every original branch deletion is proved safe or that the original engine searches a full-width minimax tree at all depths.

## 7. Iterative deepening and the clock

Original [RunIterativeDeepening:2939](../../lichess-bot-master/engines/Kernel.cpp#L2939) tries completed depths2,4,6,... up to30. A deadline aborts/discards incomplete work. Its experimental5% threshold is an admission rule for starting another iteration; it does not mean every in-progress search stops after using only5% of the total allowed time.

Canonical v3.0 later uses measured-growth iteration admission and a check-aware quiescence extension of up to six extra plies ([V7 Search.hpp](../../lichess-bot-master/engines/Kernels/V7%20Search.hpp)). These are later changes. For an original-core film, show the original design first and use a later-version card rather than quietly mixing their algorithms.

## 8. Outer architecture: a short final reveal, not the initial burden

The current coordinator sets **28 worker processes** ([Engine UCI.cpp:42-43](../../lichess-bot-master/engines/Engine%20UCI.cpp#L42)), capped for each position by available ready workers and root move count ([Chess State.hpp:319](../../lichess-bot-master/engines/Chess%20State.hpp#L319)). It shuffles root moves, distributes them round-robin, sends one JSON line per bucket and gathers answers ([lines332-359](../../lichess-bot-master/engines/Chess%20State.hpp#L332)).

[Kernel Workers.hpp:16-23](../../lichess-bot-master/engines/Kernel%20Workers.hpp#L16) documents persistent processes with stdin/stdout pipes, rather than per-move temporary JSON files and shell-spawned kernels. Reader threads manage blocking pipe I/O. Each search worker has its own global board/state; this is **not 28 threads mutating one shared board**.

A suitable closing shot duplicates the already-understood single-worker search into several independent worker panels, then pulls back to Lichess adapter -> UCI coordinator -> worker pool -> recorded game/dashboard. Do not promise linear speedup or a globally shared alpha/beta bound: the current root buckets and isolated processes do not establish either.

## 9. Editorial fact checks still needed before the final narration

- The user reports a bot rating around2000 in Rapid, Blitz and Bullet. Treat this as a user-reported achievement until the exact public account/profile, relevant dates and assistance configuration are verified. Bot-pool ratings do not justify claiming a higher human rating.
- The user recalls a successful six-opening-move Stockfish configuration. Current source [Engine UCI.cpp:211](../../lichess-bot-master/engines/Engine%20UCI.cpp#L211) sets the opening parameter to8, compared against completed plies as parameter*2. Distinguish the historical rated configuration from today's test settings. ?Six moves? also needs clarification: six plies or six full White/Black pairs?
- We need not include the current experimental endgame handoff in this introduction, but should not falsely claim this running configuration has no assistance anywhere. Current code also checks Kernel moves for tie/stalemate behavior and can override one with Stockfish ([Engine UCI.cpp:294-307](../../lichess-bot-master/engines/Engine%20UCI.cpp#L294)). A film about the author's search design can keep current testing details out of scope without inventing performance attribution.
- The origin story and early depth6/depth8 milestones are author-reported historical memories, not results measured by this audit. Preserve that distinction in production notes.
- ?Fast,? ?memory-conscious? and ?carefully engineered? can be illustrated concretely. ?No memory,? ?fastest engine,? ?optimal speed? and ?guaranteed stronger? are unsupported.

## Proposed dependency order for a fifteen-minute introduction

| Approximate interval | Audience question | Visual answer |
|---|---|---|
| 0:00-0:45 | Why is deciding one move hard? | One board opens into competing futures; one decisive move lands. |
| 0:45-1:30 | Why did a competitive programmer build this? | Author's friend/challenge story, then the search question returns. |
| 1:30-2:50 | Why consider the opponent? | Small alternating max/min tree, no code wall. |
| 2:50-4:15 | What does the machine remember? | Byte cells and the two occupancy masks, linked views. |
| 4:15-5:30 | How small can a move be? | e2-e4 becomes0x0926 in a16-bit ribbon. |
| 5:30-6:40 | What work can happen before search? | Precomputed rays; blocker stops a ray; queen combines bishop+rook. |
| 6:40-8:10 | How can it explore without storing every future? | One board, small undo record, recursive descent, exact visual rewind. |
| 8:10-9:20 | Why recount the whole position? | Incremental score deltas with capture/promotion examples. |
| 9:20-10:40 | Which work can we prove unnecessary? | Alpha/beta cutoff demonstrated through a tiny numeric tree. |
| 10:40-11:50 | Why does search order matter? | Same candidates, different visit order and earlier cutoffs; distinguish top-K experiments. |
| 11:50-13:00 | How does thinking fit the clock? | Completed2/4/6 iterations and a stopped unfinished branch. |
| 13:00-14:15 | How does one worker fit the application? | UCI boundary, compact worker contract, game recording and dashboard. |
| 14:15-15:00 | What comes after understanding one worker? | Independent process panels reveal parallel root work; later neural variants remain a separate future chapter. |

This is a research-backed ordering proposal, not final approved narration. The motion identity, narrative voice and exact durations still need to match the creative decisions made with the user.
