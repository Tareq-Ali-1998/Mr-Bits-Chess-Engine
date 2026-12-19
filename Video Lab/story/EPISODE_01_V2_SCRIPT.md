# Mr. Bits — One Capture, Many Futures

<div style="border-left:5px solid #53DDFF;background:#091621;color:#E6F3FF;padding:12px 16px"><strong>Preserved V2 script - dark motion cut.</strong> This earlier cut, Bella narration and scene sources remain available. The <a href="EPISODE_01_V3_SCRIPT.html">expanded V3 teaching cut</a> develops the chess goal, state and architecture further. The spoken V2 paragraphs below are unchanged.</div>

<div style="border-left:5px solid #41D9F4;background:#091621;color:#E6F3FF;padding:14px 18px"><strong>V2: a complete change in direction.</strong> Dark, vivid, continuous mechanism animation. Start inside the engine's decision. No origin story, no competitive-programming background and no unrelated opening example. A single legal knight capture connects the explanation.</div>

**Complete V2 review cut - 1 December 2026.** English, third person, narrated by **Bella**. **[Watch the preserved V2 film](../WATCH_EPISODE_V2.html)**: 14:49, 1080p at 30 fps, twelve chapters and 252 English caption blocks. This script contains **2,077 spoken words** in **72 causal animation beats**. Actual playback follows the [measured V2 timeline](../renders/episode01-v2/timeline.json). Full-file decoding, automated narration-tail checks and browser playback checks passed; a full human listening review has not been claimed.

Each spoken paragraph maps to one causal animation beat. Actual speech sets the edit, with a short lead and complete final-word tail. No long title holds or padding to fifteen minutes. Sparse sounds mark commitments, encoded data, reversals and cutoffs beneath the voice.

The validated hero line is **f3xd4 → g8f6 → b1c3**. The second move attacks e4, and the third defends it. This is a legal explanatory line, not a best-line claim. Its history and exact FENs are in [the V2 storyboard](episode01-v2.storyboard.json). The capture token is **1837 / 0x072D**. Only chapter paragraphs are spoken; production notes are not narration.

## 01_decision — A capture is only the beginning

Mr. Bits has a decision: should White's knight take the pawn on d four? A capture is easy to draw. Choosing it requires this C plus plus engine to examine what follows.

Watch the reply. Black's knight can jump from g eight to f six, attacking White's pawn on e four. Taking a pawn on one square does not end the decision.

White can develop the other knight to c three and defend that pawn. Now the position has changed again. The engine is comparing sequences, rather than admiring a single capture.

Other choices open other lines. Each reply can demand another answer. A useful engine must distinguish a tempting picture from a position worth reaching.

Every future has a cost: find pieces, generate moves, change the board, obtain a score. Those operations happen repeatedly. Saving work inside that repeated loop is the central engineering problem.

Its moves fit into two bytes. Bit masks help locate its pieces. And a future can be explored, then carefully undone on the same board. Follow that capture through the machinery.

## 02_growth — The tree grows one reply at a time

Keep the knight capture in view. White chooses, Black replies, and White chooses again. One choice by one side is a ply. The search alternates sides at every step.

Widen the picture. Suppose every position in this model offers thirty choices. The first level has thirty branches. The second has nine hundred. The third already has twenty-seven thousand.

Continue to six plies: seven hundred and twenty-nine million paths to the leaves. Adding depth does not simply add another board. It multiplies the work waiting underneath.

The program does not hold that whole diagram in memory. It follows one path downward, returns, then tries another. The active path shows the work happening now.

There are two questions. How much work happens at each visited node? And how many nodes need visiting? Representation attacks the first. Search bounds and ordering attack the second.

Start with the repeated work. Before asking whether a move is good, the engine needs a precise, cheap way to describe the position and find its pieces.

## 03_position — Two views of one position

The board is an eight-by-eight grid of byte-sized cells. Each cell contains a small piece code. Type bits identify the piece; a color bit distinguishes White.

That answers what is on a square. Two sixty-four-bit occupancy masks answer where the pieces are. One marks White's occupied squares. The other marks Black's.

Here, a eight is bit zero, and h one is bit sixty-three. With that consistent mapping, a set bit translates back into exactly one row and column.

The search copies the moving side's mask. It finds the highest set bit, visits that piece, and clears the bit in the local copy. Repeat until the copy is empty.

The live position stays unchanged during enumeration. The loop avoids inspecting every empty cell merely to locate pieces. Generating moves still requires its own work after finding a piece.

These views cooperate. Occupancy cannot distinguish a rook from a pawn. Movement counters and surrounding state also retain information that a board image cannot show, including special-move conditions.

## 04_move — The capture becomes sixteen bits

Package the knight capture. It needs a source row and column, a destination row and column, and a tag for special cases. It does not need a string inside the search.

Each coordinate ranges from zero to seven, so three bits are enough. Four coordinates use twelve bits. Four more are allocated to the move tag. Together: sixteen bits, two bytes.

For f three to d four, the source is row five, column five. The destination is row four, column three. An ordinary capture uses tag zero.

Pack those fields: hexadecimal zero seven two D, or one thousand eight hundred and thirty-seven. The captured pawn is discovered from the board when the move is made.

Shifts and masks recover the fields. The same compact value travels through a candidate list, enters recursion, and identifies the operation that must later be reversed.

Other tags handle promotion, en passant and castling. Compact does not mean forgetting those cases. It means representing them consistently, with enough information to choose the right update path.

## 05_tables — Prepare geometry before the search

Remove work that does not depend on the position. A knight's geometric jumps from f three are fixed by the board. Those destinations can be prepared before searching.

Rooks and bishops use directional rays. Queens combine both kinds. The engine reads prepared lists, then checks them against the position, instead of rebuilding that geometry at every node.

A friendly piece blocks a ray before its square. An opposing piece can be captured, but the ray stops there. The table supplies the route; occupancy limits its reach.

Pawns need their own direction. Special moves need current state. Prepared geometry cannot decide whether castling is permitted now, or whether the previous move created an en-passant opportunity.

Preparation is a memory trade. The engine keeps reusable tables so that frequently visited nodes can read them. Rebuilding the same information would put more work inside the hot path.

Each persistent worker prepares its tables once. Fixed board geometry stays ready, while changing occupancy and special conditions are handled during search. The fixed and changing parts have different jobs.

## 06_restore — Make it, explore it, bring it back

Before committing the capture, the original Kernel remembers what the return needs: the destination's piece and movement counter, both occupancy masks, and both running scores.

Make Changes moves the knight from f three to d four. It removes the pawn, updates counters and masks, and adjusts scores. The board now describes the child position.

The recursive function is called Magic. It searches that child for the other side, with one less ply remaining. Black can move its knight, adding another return record.

When the child finishes, the caller restores masks and scores. Return Changes restores cells and counters. Together, they restore the parent; Return Changes alone is not the whole undo.

The next candidate starts from that same parent. It inherits no missing pawn, shifted mask or altered score. Precise restoration makes a shared working board usable inside recursion.

Ordinary captures touch two squares. En passant touches three. Castling touches four. Saved values, move lists and stack frames consume memory, but this path does not retain every visited board.

## 07_score — Update the difference

The capture also shows why the engine keeps running scores. Its original evaluation combines material with piece-square contributions. There is a total for the engine and another for its opponent.

Move the knight: its old square contribution leaves the total, and its new contribution enters. Its material value is already counted. Moving that piece does not create another knight.

The captured pawn leaves the opponent's total, together with its square contribution. A pawn's material value is one hundred in these units. The final change also includes the position-dependent terms.

At an ordinary leaf, the original static score is the engine's total minus the opponent's. There is no fresh board scan just to reconstruct that material and square-value sum.

Undo restores the running scores too. Promotions change material. En passant removes a pawn elsewhere, and castling moves two pieces. Every special case must preserve the same accounting agreement.

The score is still an estimate. A fine-looking position may allow a damaging reply. The engine must carry these leaf estimates back through choices made by both sides.

## 08_recursion — The opponent chooses too

The engine cannot choose Black's reply for Black. On its turn, it prefers larger engine-perspective scores. On the opponent's turn, it accounts for the reply producing a smaller one.

Take a candidate whose replies return three and eight. The engine would like eight, but the opponent can choose three. Under this rule, that candidate is worth three.

A second candidate offers four and six. Its opponent chooses four. Compare three with four, and the engine prefers the second candidate. The largest individual leaf was not the answer.

Magic repeats this alternating question: make a candidate, ask the child for a score, restore the parent, update the best value. The next level uses the same procedure.

A depth limit stops the process somewhere. At that horizon, evaluation supplies an estimate. Searching farther can reveal something it missed, so the engine wants useful depth within its budget.

But every reply need not always be explored. Some returned values already prove that a branch cannot improve the choice above it. Bounds can save work without guessing which moves look exciting.

## 09_bounds — A bound tells the search to stop

Keep the root's existing value of four. Inspect another candidate, where the opponent chooses the minimum. The first reply returns two. Notice what that already tells the engine.

That branch finishes at two or lower. Another reply could reduce its minimum, but cannot raise it above two. This candidate cannot beat the four already available at the root.

The remaining replies can be skipped. Their exact values are unnecessary for this decision. The cutoff follows from a bound, rather than a prediction that those moves are uninteresting.

Alpha and beta carry this information through the search. Mr. Bits updates them as values return, ending a branch when the interval closes. The same logic works inside a larger tree.

Now change which reply is examined first. An earlier useful bound can eliminate more remaining work. The values have not changed. The order in which the search learns them has.

That makes ordering part of the strategy. It costs time itself. Spend enough to encounter useful results early, without consuming the search budget merely arranging the candidates.

## 10_order_clock — Spend the search budget deliberately

The original cheap heuristic uses captures, material differences, square-value changes and special-move priorities. Each candidate gets a cached ordering score. The list is sorted before the search uses it.

For m moves, this comparison sort takes order m log m comparisons after obtaining the scores. Useful results may arrive sooner, but arranging the list has already spent work.

Another path uses shallow searches to learn an order. It buys information with more search. That cost matters, especially when the ordering operation is repeated at many nodes.

Some experiments keep only a short list after sorting. That shrinks the tree aggressively, but can exclude a useful move. A hard shortlist is a selective choice, not an alpha-beta proof.

The clock adds another constraint. The original engine tries successive even depths, retaining completed work. If a deeper attempt times out, its incomplete result does not replace the last finished answer.

Representation, ordering, pruning and deadlines share one budget. Saving operations at many nodes helps. Avoiding unnecessary nodes helps too. The useful outcome is a move supported by search that finished.

## 11_system — One worker becomes an application

Until now, one worker has done the thinking. A C plus plus U C I controller coordinates the custom Kernel. The upstream Lichess bridge handles communication with the chess platform.

Configured Stockfish support has a separate role. A local database records game and search information. A browser dashboard makes it visible. These components surround the custom search, with distinct responsibilities.

The current worker architecture uses persistent processes connected through input and output pipes. Requests reach ready workers; replies return through those connections. Reusing the process keeps its prepared tables available.

Each worker owns its board and search state. These are not threads all changing one board. Different root assignments can be explored independently, while the controller gathers their answers.

The configuration allows up to twenty-eight workers. Actual assignments depend on ready workers and root moves. Coordination, deadlines and uneven branches mean that more processes do not automatically multiply speed.

Every worker still finds pieces, carries compact moves, changes state, searches and restores it. Parallel work makes the efficiency and correctness of that individual search unit more important.

## 12_next — The mechanisms make the decision

Return to the knight capture. It is now more than an arrow: a packed move, a precise state transition, a recursive question and a return path to the parent.

The grid identifies pieces. Masks locate them. Prepared geometry supplies possibilities, while occupancy determines which paths are open. Those views cooperate at every visited node.

Make, search and restore reuse the working position. Incremental scores make estimates cheaper. Alternating choices account for the opponent. Bounds can end work that cannot improve the choice above it.

The original custom Kernel provides that foundation. Later versions add legal-search refinements, tactical extensions and trained neural-evaluation experiments. Those additions build on the engineering already inside the original search.

Next comes the larger problem: divide root work, compare completed answers and respect a shared deadline. Then another question: where can a learned evaluator help, and what must search still verify?

For now, the position is restored. The next candidate is ready. This is Mr. Bits at its core: small representations, reversible work, and effort directed toward the decision.

## Production and fact checks

- The original manual make/search/restore protocol stays distinct from the later RAII guard, legal-search refinements and neural work.
- Illustrative tree values explain minimax and bounds; they are not evaluations of the visible chess position.
- A mask enumerates occupied squares through a local copy. It neither replaces piece identity nor eliminates move-generation work.
- The capture changes masks, cells, counters and scores. Captured-piece identity comes from the board, not the move token.
- Music and effects stay underneath narration. Use sparse causal accents, complete words and separate narration clips.
- Sources: [Engine facts](../research/ENGINE_FACTS.md), [V2 storyboard](episode01-v2.storyboard.json), [exact phrase cues](narration_cues_v2.json).
