# Episode 03 — The Rules Behind Every Move

<div style="border-left:5px solid #53DDFF;background:#091621;color:#E6F3FF;padding:14px 18px"><strong>Fixed routes. Changing positions. Rules that still matter.</strong> This episode follows prepared geometry through occupancy, history, special moves and king safety. Bella and the established dark identity continue. Every earlier episode and cut is preserved.</div>

**Complete Episode 03 film.** **[Watch Episode 03](../WATCH_EPISODE_03.html)** or use the **[ordered playlist](../WATCH_PLAYLIST.html)** and **[series library](../WATCH_SERIES.html)**. The film runs **17:35**, with thirteen chapters, 284 English caption blocks and 78 phrase-aligned beats. Bella narrates **2,480 words**, supported by music and 21 causal effects. Full audio/video decoding and narration-ending checks passed. The recorded paragraphs below remain unchanged. Original and later candidate generators remain distinct; this film documents tested behavior without editing the engine.

## 01_route — A route is not yet a move

White is choosing here. Black's bishop on g four points along a diagonal toward White's queen on d one. But a direction is not yet permission to reach her.

A White knight occupies f three. Bishops cannot jump over pieces. For this bishop, an opposing piece could be captured on that square, but the ray must stop there.

White plays a legal knight capture. The knight leaves f three and lands on the E-file at rank five. It vacates the diagonal. The route remains g four, f three, e two, d one; its occupants have changed.

Now the route reaches the queen. That is a movement fact, not a recommendation. The introduction followed the dangerous reply after that tempting capture. Finding a route does not decide whether using it is wise.

Search encounters this separation repeatedly: fixed geometry, changing occupants, and rules that may depend on history or king safety. Reconstructing every route at every position would repeat work that cannot change.

Follow the boundary from prepared geometry to usable moves. Knights, sliding pieces, promotion, en passant and castling will explain why a move is more than a line between two squares.

## 02_repeat — Prepare what cannot change

Every visited position needs candidate moves. One approach would rebuild each knight's offsets, test the board edges, and construct each sliding direction again. New occupants do not make those geometric calculations new.

Mr. Bits separates fixed geometry from changing state. Its original Kernel prepares tables indexed by piece type, source square and color context. The stored entries are compact move tokens, arranged for later traversal.

Preparation spends time once and retains data. Search then reuses that work instead of constructing the same routes at every visit. A table is useful because its contents remain valid while the position changes.

This is a memory-for-repeated-work trade. The entries, vectors and their allocations occupy storage. The gain comes from doing less reconstruction during search, not from making the data cost disappear.

Each persistent worker currently owns its own prepared tables. Reuse happens within that process. Several workers therefore need several sets of storage; parallel execution does not turn them into one shared allocation.

The tables provide candidates, not finished chess decisions. Their meaning becomes clearer by following two different shapes: a knight's bounded jumps and a bishop's ordered ray.

## 03_steps — Some pieces use short step lists

A knight on c six has eight geometric destinations on an empty board. Its two-and-one pattern produces those squares regardless of which pieces currently stand elsewhere.

Near an edge, some offsets leave the board. A knight on a eight has only two geometric destinations. Preparation removes out-of-board results once, rather than rediscovering the same boundary on each visit.

The stored token still names a source and destination using the row and column fields introduced earlier. A compact integer carries the candidate; the board supplies the pieces occupying its squares.

A knight can jump over intervening pieces. It still cannot land on a friendly piece. Whether its own king would remain safe is another question, beyond the geometric jump pattern.

A king also has a short neighboring-square pattern. That pattern does not grant permission to enter attack. The route list and the safety test answer different questions.

For these pieces, preparation produces short step lists. Sliding pieces need ordered directions because an occupant can stop the route before its furthest destination.

## 04_rays — Occupancy decides where a ray stops

Return to the bishop's diagonal. A ray is an ordered sequence of squares along one direction. During generation, the current board determines how far along that sequence a piece may travel.

An empty square can be a destination, and the route can continue. A friendly piece blocks the route before its square: the moving bishop cannot capture its own teammate or pass through it.

An opposing piece can supply a capture destination, then the ray stops. Squares behind that occupant are unavailable along this route. Capturing one piece does not allow a second capture during the same move.

Rooks use straight rays. Bishops use diagonals. Queens combine the straight and diagonal directions. Their long reach is handled by the same idea: prepared order, current occupancy, then a stopping decision.

The route stays fixed when a blocker moves away. That was the opening's knight jump: f three became empty, exposing the following squares without changing the bishop's geometry.

This occupancy filter is already more precise than an empty-board drawing. Yet a board arrangement alone cannot answer every rule question. Some permissions depend on how the position was reached.

## 05_context — The picture does not contain every permission

Two boards can look identical while allowing different moves. A king and rook may return to their starting squares after moving. Their appearance is restored, but their castling permission is not.

En passant has a different memory requirement. Its opportunity depends on the immediately preceding double pawn move. Waiting for another move loses that opportunity, even if the same pieces remain nearby.

The original Kernel uses movement counters and the previous-move argument alongside its board checks. Those fields carry information that cannot be recovered by examining piece locations alone.

The compact move tag identifies a special operation once a candidate is formed. It does not prove the operation was permitted. A castling tag, for example, cannot replace testing the conditions for castling.

Keep three questions separate: what route exists, what the position and history permit, and whether the king remains safe. A fast representation helps carry the answer; it cannot supply missing rule checks by itself.

The special moves now make that context tangible. Promotion changes a piece's identity. En passant removes a piece from a third square. Castling moves two pieces in one operation.

## 06_promotion — Two squares, a different piece

A pawn reaching its final rank must become a queen, rook, bishop or knight. Choosing a knight is allowed even when a queen is available. Remaining a pawn on that rank is not an option.

The destination therefore needs more than coordinates. Mr. Bits uses separate promotion tags to distinguish the four choices. The same source and destination can produce different resulting piece codes.

The ordinary two-square footprint remains: the source becomes empty and the chosen piece occupies the destination. A capturing promotion also removes the opposing piece that stood there.

Evaluation must reflect the new material and square contribution. Counting a queen while leaving a pawn code on the board would make the cached score and the visible position disagree.

Undo must recover the pawn, not merely move the promoted queen backward. If a capture occurred, its saved destination piece and counter must also return. The tag selects the corresponding reverse operation.

The earlier return contract still applies, but identity is now part of the change. Two touched squares do not mean every two-square move has the same effects.

## 07_enpassant — The captured piece is somewhere else

White's pawn stands on e five. Black has just moved a pawn from d seven to d five. White may capture en passant by moving to the empty square d six.

The captured pawn is on d five, beside the source, not on the destination. This permission applies immediately after that opposing pawn's two-square advance. The pawn's rank, adjacency and preceding move all matter.

Three cells change: e five becomes empty, d six receives White's pawn, and d five becomes empty. Reading only the destination would find no captured piece and miss the actual removal.

White's mask changes at source and destination. Black's mask loses the victim square. Evaluation removes the Black pawn's material and square contribution from d five, rather than from the empty landing square.

The reverse operation needs enough context to recover that third-square pawn too. The destination's earlier empty cell cannot supply all that information. The operation tag and the relevant state must identify the complete effect.

The return contract is familiar, but its footprint has grown. A move can land on an empty square and still capture. It can also reveal a king-safety problem that its destination alone cannot explain.

## 08_ep_safety — Removing two blockers can expose the king

Consider this focused position: White's king is on h five, its pawn on g five. Black's pawn on f five has just advanced two squares. A Black rook waits on a five.

The two pawns interrupt the rook's line toward the White king. The en passant candidate g five to f six appears to satisfy the pawn's movement pattern and its recent-history condition.

If applied, it would remove both blockers from rank five: White's pawn leaves g five, and Black's pawn disappears from f five. The rook's line to h five becomes open.

The king has not moved, yet it would be attacked. That makes this candidate illegal. Inspecting only the pawn's destination cannot detect every consequence of changing three different cells.

The original candidate generator offers this route. The later legal-position layer rejects it after considering the resulting attack on the moving side's king. These are different responsibilities in the engine's development.

An illegal candidate need not wait for an opponent's next turn to be rejected. King safety is a condition for entering the search as a legal move, rather than a preference that a favorable score can outweigh.

## 09_castling — One move changes four squares

In standard short castling, White's king travels from e one to g one while its rook travels from h one to f one. The pair moves as one chess move, using one ply.

Four cells change: the two sources become empty, and the king and rook occupy their destinations. One compact castling tag tells the commitment routine to perform that coordinated operation.

The pieces must retain the right to castle. Returning them to their starting squares after earlier moves does not restore that permission. Their movement history matters alongside their current locations.

The occupancy mask changes at four squares without changing the number of pieces. Evaluation adjusts both pieces' placement contributions. Castling does not create a rook or award material for moving the king.

Undo must put both pieces and their required movement state back, together with the saved masks and totals. Reversing only the king's journey would leave a different position for the next candidate.

The four-square update remains bounded work. Permission to perform it requires more than locating a king, a rook and two apparently available destinations. The route between them must satisfy additional rules.

## 10_castle_safety — Empty squares are not sufficient

The squares between the king and rook must be clear. In short castling, the king crosses f one and lands on g one. Empty cells make that travel possible, but do not establish that it is safe.

The king cannot castle while in check, cross an attacked square, or finish on an attacked square. Its starting square, transit square and destination each need the relevant safety check.

Here a Black bishop attacks f one along a diagonal. White's king is not currently in check, and g one may be unattacked. Castling is still forbidden because the king would cross f one.

Attack detection must describe attacks, not just forward movement. Pawns attack diagonally, including empty squares. A list of ordinary pawn advances would answer the wrong question about a king's transit square.

The original Kernel has dedicated castling safety checks. On the long side, its extra attack test on b one is stricter than required: b one must be empty, but the king crosses d one and c one.

Castling joins history, occupancy and attack conditions in one operation. The compact tag is useful after those questions have been answered. It cannot compress the need to answer them away.

## 11_legality — A candidate still needs a legal answer

Geometry offers destinations. Occupancy and special-move conditions narrow them. A legal move must also leave the moving side's king safe. These layers explain why a candidate list and a legal-move list can differ.

An ordinary piece can expose its king by moving away from a blocking line. The same principle made en passant surprising: the consequence may occur on a line far from the landing square.

The later implementation generates its own candidates. It applies one, checks whether that side's king is attacked, and restores the position. A rejected temporary position is an inspection step, not an accepted move in the game.

That final-position test works alongside special conditions. En passant eligibility needs valid pawn history. Castling needs its transit checks; safety after landing alone does not prove the king crossed a safe square.

These are two implementations, rather than one prepared list flowing through both. The original uses its tables and dedicated castling tests. The later generator builds and filters its own candidates.

Legality is still not strength. A permitted move may lose material or allow mate. Search and evaluation compare the consequences of legal choices, with the opponent allowed its own replies.

## 12_restore — Recover every affected view

Episode Two established the original manual return contract. The caller restores saved masks and scores, while Return Changes recovers board cells and counters. Special operations add conditions to what that recovery must mean.

Promotion touches two squares, en passant three, and standard castling four. Piece identity, capture location and movement history can change too. A square count describes the footprint, rather than the complete meaning of the operation.

Our checks exercise the actual original functions, then compare the position before and after restoration. Independent chess-rule checks establish which examples are legal. Source-derived evaluation totals provide another view of the same state.

Both colors need testing. The source audit found a Black en passant score mismatch in the current original code. A position can return correctly while a forward cached total still requires a correction.

Restoration and forward correctness are therefore separate obligations. Cells, masks, counters and scores must describe the intended child, then recover the intended parent. Testing only the final rewind can overlook a wrong intermediate estimate.

The later touched-cell guard implements recovery differently, saving the affected cells and shared views for its lifetime. Its safeguards remain distinct from the original manual code. Neither mechanism replaces the chess-rule tests that decide permission.

## 13_source — Put each responsibility in its place

The source now has a clear map. Original movement preparation stores fixed geometry; generation consults occupancy and context. Special branches commit and return their effects. The later generator independently constructs candidates and checks the king's resulting safety.

These responsibilities meet in the compact move token. Its coordinates identify squares, while its tag selects an operation. The board and surrounding state supply information that would be wasteful or insufficient to infer from the token alone.

The tables spend storage to remove repeated geometric construction. Runtime still pays for occupied-square tests, special conditions and king safety. A prepared route saves one kind of work without completing every other kind.

This separation also makes an audit useful. A wrong condition, missed third-square effect or mismatched score can be traced to a responsibility, instead of being hidden beneath a claim that the engine simply generates moves.

Return to the bishop and queen. A changing blocker altered the available ray. A rule can reject a candidate, and search can reject a legal temptation. Geometry, legality and judgment answer successively different questions.

The board changes; the geometry remains ready. Context travels with the position. Every permitted move must leave a state the search can explore and recover. Those boundaries turn small bit-level operations into a coherent chess engine.

## Source and production boundaries

- The rich opening begins with White to move. The Black bishop's route is a geometric illustration, not an out-of-turn Black move. White's selected Nf3xe5 is legal; no best-move recommendation is made.
- Original table preparation and GetMovesForThisPiece are distinct from V7's independent candidate generator and its king-safety filtering. The latter does not simply consume the original prepared vector.
- Chess rules, candidate generation, commitment, restoration and evaluation are checked as separate responsibilities. A successful rewind does not establish forward score correctness.
- The retained native audit found the original Black en passant example at **40 cached cp versus 55 cp after full recomputation**. Its tested undo restored the parent. The film documents this finding without editing the engine.
- Long castling requires an empty b1 between king and rook, but an attack on b1 alone does not prohibit it. The king's e1-d1-c1 path is the relevant attack path. The retained original-versus-later fixture demonstrates the current original over-restriction.
- [Source audit](../research/EPISODE_03_ENGINE_AUDIT.md), [native and legal fixtures](episode03_fixtures.json), [original Kernel.cpp](../../lichess-bot-master/engines/Kernel.cpp), [later position implementation](../../lichess-bot-master/engines/Kernels/V7%20Position.hpp).
