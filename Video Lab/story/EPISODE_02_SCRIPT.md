# Episode 02 — The Search That Comes Back

<div style="border-left:5px solid #53DDFF;background:#091621;color:#E6F3FF;padding:14px 18px"><strong>Inside one worker, one reversible search path.</strong> This episode follows the original Kernel's ordinary make/recurse/restore loop in detail. Bella and the dark identity continue. Every Episode 01 cut remains preserved.</div>

**Complete Episode 02 film.** **[Watch Episode 02](../WATCH_EPISODE_02.html)** or open the **[series index](../WATCH_SERIES.html)**. The film runs **16:07**, with twelve chapters, 265 English caption blocks and 72 phrase-aligned beats. Bella narrates **2,298 words**. Full audio/video decoding and automated narration-tail checks passed; a complete human listening/viewing review has not been claimed. The recorded paragraphs below remain unchanged. The selected legal line is **Black Nc6xe5 -> White d2d4**, then undo both moves before trying the sibling **Black d6xe5**. This illustrates execution, not an unmeasured engine solve, actual move ordering or a claim that either reply is best.

The example uses **ENGINE_COLOR = Black**. The boolean argument **turn** means engine/maximizing or opponent/minimizing; it does not mean White or Black directly. The original manual restoration protocol must not be replaced on screen by the later RAII guard. Code appears progressively after the corresponding visual action, using exact original-source excerpts.

## 01_promise — The next candidate needs the same parent

Black's knight is about to capture on e five. After exploring White's reply, the search must try another Black candidate from exactly this position. Nothing left by the first attempt may contaminate the second.

Returning a number is only half the job. The program also needs its parent position back: pieces, movement counters, occupancy masks and running scores. A correct result cannot repair a board that was restored incorrectly.

Follow two moves: Black's knight from c six to e five, then White's pawn from d two to d four. We are tracing one selected legal line, not announcing the search's preferred continuation.

Pause at each boundary. See what changes, what waits, and what comes back. Then follow a different Black capture from the restored starting position. The comparison will make the return contract visible.

There is one working board. Ghosted earlier positions help us compare frames, but the recursive path does not keep a complete board for every future. It remembers the information needed to reverse its changes.

This is the original Kernel's manual loop: remember, make, call the child, restore, continue. Once the motion is clear, a few lines of the actual C plus plus will show exactly where each responsibility lives.

## 02_inventory — Shared position, separate unfinished work

The working position uses shared global data inside this worker: the board, movement counters, two occupancy masks and two evaluation totals. Each recursive call sees those same objects, currently describing its active position.

The calls also have their own information. Depth says how many plies remain. Turn identifies the engine's or opponent's choice. Previous move supplies context needed by move generation. Alpha and beta carry search limits.

A call frame holds one invocation's parameters and locals. The parent pauses with its frame alive while the child receives its own context. Both use the shared position.

A searching call builds its own candidate vector: moves waiting to be tried there. The parent keeps its unfinished list while the child builds a different list for the child position.

The restoration target is the position and its associated context. Search knowledge must progress: returned values, the best result found, bounds, candidate progress and profiling counters need not rewind with the board.

That distinction is essential. Undo a candidate's effects on the position, while preserving what searching it taught the parent. Otherwise the program would either corrupt its next branch or forget why it searched this one.

## 03_save — Remember what the move will overwrite

At the parent, the selected move token identifies c six as source and e five as destination. The destination contains White's knight. Before overwriting it, the loop reads that piece and its movement counter.

The ordinary move token does not contain the captured piece. Saving the destination now supplies information that would otherwise disappear when Black's knight replaces White's knight on the shared board.

The loop also copies both occupancy masks and both running scores into local variables. These are fixed-size values. It does not copy the whole board as part of this per-candidate return record.

White's captured knight has moved twice. Black's knight on c six has moved once. The destination will also show two after the move, but those equal numbers belong to different pieces and different moments.

Keep saved destination data separate from the current board. Return Changes needs the old White piece and counter while e five currently contains Black's moved knight.

Now show the destination reads and six saved fields. The parent retains them across the child call, supplying a return path without another complete board.

## 04_commit — MakeChanges updates the ordinary move

Make Changes decodes the token and selects the ordinary branch. Token two thousand two hundred and fifty-eight describes Black's knight capture from c six to e five.

Black's occupancy mask clears c six and sets e five. White's mask clears e five because its knight is captured. The operations toggle known bits whose meanings come from the current position.

The original function adjusts evaluation next. Black's knight changes its square contribution. The captured White knight's material and square contribution leave the opponent's total. The moving knight's material remains counted once.

Then the board cells change. Black's piece code moves into e five, and c six becomes empty. The moving piece's destination counter becomes its old source counter plus one; its source counter becomes zero.

Instructions execute in sequence. A mask may change before its cells change. The views must agree at the boundary when Make Changes returns.

At that boundary, the board, counters, masks and totals describe the same child position. The saved return data still describes what must be recovered. The search is ready to ask White's next question.

## 05_call — A child call changes the context

The parent calls Magic with one less depth, the opposite turn, the current move as previous move, and its current alpha and beta. The board is already changed; the call does not receive a new board.

Turn needs careful reading. True means the engine is maximizing its score; false means the opponent is minimizing it. With this engine configured as Black, true belongs to Black's choice, not to White.

Our parent has depth two and engine turn true. Its child has depth one and turn false, so White chooses there. The previous-move argument becomes the Black knight capture that just happened.

The parent remains suspended with its vector and saved return values available. The child has its own unfinished work; it does not replace the parent frame.

Alpha and beta are passed by value in this signature. The child receives its bounds as local values. It returns a score; the caller will decide how that score changes its own best value and limits.

The shared board now describes the child's active position. Notice the waiting call frames beside it. Another invocation adds unfinished work, rather than another permanently stored board.

## 06_reply — White makes a move inside that child

The White call reaches the same candidate-generation machinery. It builds its own list from the position after Black's capture. White's knight on e five is gone; Black's knight now occupies that square.

Follow the pawn from d two to d four. It is one selected move in this frame's local candidate vector; the other moves remain waiting.

Before making it, this frame saves its own destination data, masks and scores. The destination is empty in this example. A quiet ordinary move still uses the same general remember-and-return structure.

The pawn leaves d two and arrives on d four. Its counter changes from zero to one. White's occupancy changes at those two squares; no Black piece is captured, so Black's occupancy stays the same.

The pawn's square contribution changes White's total. The Black knight's earlier capture is still in force. This frame's return target is the position after that capture, not the original Black parent.

White calls Magic again: depth zero, turn true, and the pawn move as previous move. A second saved return record is waiting above it. The active board is now two moves away from our starting position.

## 07_leaf — A score returns before another move list

At depth zero, the ordinary leaf returns the maintained engine score minus the opponent score. It does not generate another candidate vector first. This line has reached its chosen horizon.

The engine is Black, so a positive result favors Black in this static estimate. The source-derived values for our selected position give positive one hundred and twenty-five centipawns: one point two five pawn units.

Before White's pawn move the estimate was positive one hundred and sixty-five. White improved its own square contribution by forty, so the Black-perspective difference fell by forty. Material did not change during that quiet move.

The displayed ledgers can omit equal king constants from both totals; the difference stays identical. This is arithmetic from the original evaluation tables, not a claim that the position is won.

The number returns to White's caller. It is one reply's leaf value. A complete White search would compare its other returned replies unless a valid cutoff or another stopping condition intervenes.

Do not lift the sample leaf straight to the root. First restore the reply's effects, then let the White frame continue comparing its own candidates.

## 08_undo_reply — Return to the child position

White's frame resumes after its recursive call. Its saved data refers to the position before d two to d four: Black's knight already on e five, not the original root.

The caller restores both masks and both running scores from its local saved values. This recovers the derived views for that parent position. The board cells and counters still require their separate return step.

Return Changes moves the White pawn back to d two. It restores the destination's earlier empty cell and its saved counter. The source counter is recovered from the moved piece's counter minus one.

Now compare against this frame's own parent snapshot. The pawn is home, but the captured White knight has not returned. Black's knight remains on e five because undoing White's reply must not undo Black's move too.

Only after that restoration does the original loop update its current score and bound. Because this is the opponent's turn, it seeks a smaller engine-perspective value. The local candidate list still has its own progress.

That loop may explore more White replies. Our animation isolates one path to explain the mechanics; it does not substitute that path for the complete minimum returned by searching the White node.

## 09_undo_candidate — Recover the original Black parent

When the White call eventually returns its result, Black's suspended frame resumes. The appropriate position at that boundary is the child after Black's knight capture, with any explored White reply already undone.

Black now restores the masks and scores saved before the knight capture. They are different saved values from White's record. The caller must use its own level's data, rather than whichever record was used most recently.

Return Changes moves Black's knight back from e five to c six. The saved White knight returns to e five with its own counter. Black's source counter returns from two to one.

The parent position now agrees across cells, counters, masks and evaluation totals. Black's local best result and bound can advance after the returned score is considered. Position restored; knowledge retained.

Notice where the cutoff check appears. The original code restores first, compares the returned value, then checks whether beta is no greater than alpha. A normal cutoff therefore leaves this parent position recovered before breaking.

The next candidate need not know which descendants were visited. It needs the parent information restored by the return contract, because every sibling depends on that parent.

## 10_sibling — Another move starts from that same parent

Take another legal Black candidate: the pawn on d six captures the White knight on e five. The token differs from the knight capture, but the destination originally contains that same White knight.

This is a sibling, a different child of the same parent. The Black knight remains on c six. It must not already be on e five, and White's knight must not be missing before this attempt begins.

The loop saves the destination piece and counter again, together with the current parent masks and scores. Then Make Changes applies the pawn capture. A fresh return record belongs to this particular edge.

The pawn's square contribution changes differently from the knight's. For this position, the source-derived static estimate after the pawn capture is positive one hundred and seventy-five for Black. That is a position estimate, not the searched candidate's final value.

Descendants must still be searched. Immediate static pictures cannot replace comparison of the opponent's continuations. The same procedure searches either candidate.

When this sibling finishes, it too must return the same parent position. Reversible execution is the common rule across candidates; the returned search information is what lets the parent distinguish them.

## 11_memory — Keep the active path and its unfinished lists

The picture may show many visited positions, but the working board holds the current one. The active chain of calls retains return information and unfinished candidate lists for the route back.

Call frames hold local variables and vector objects. A vector normally owns a separate dynamically allocated buffer for its move elements. Do not imagine every candidate token packed directly inside the call stack.

At a simplified level, live move-list memory depends on depth times the largest live candidate list, plus fixed position data and tables. It does not require a complete stored board for every visited node.

That saving is a trade. The manual protocol must restore all required position fields correctly. A quiet move, capture, cutoff and ordinary return cannot quietly disagree about what their caller will find.

The deadline guard may return zero early; the caller still restores its move. That zero is not automatically a draw. Outer time control handles incomplete iterations.

Profiling counters, elapsed time and search knowledge continue forward. Not every byte rewinds. Each caller recovers the position and context needed to continue coherently.

## 12_source_loop — Let the source catch up with the motion

Here is the actual source beside the completed animation. Make Changes commits the move. Magic explores the child. Four assignments restore the masks and scores; Return Changes then recovers the board cells and counters.

Watch the matching source lines follow the motion. Their long names identify which caller saved each value. Beside the board, they make restoration responsibilities explicit: the caller restores global views, and Return Changes restores cells.

For the ordinary two-square moves in this episode, commitment and return perform bounded work. The full search also pays for generation, vectors, ordering and recursion. A compact update does not make the entire search constant time.

The original depth-zero leaf and bound updates belong to this implementation. Its selected-depth top-four reduction is a separate selective policy. Later legal-search and neural versions must not be silently substituted into this source trace.

En passant, castling and promotion impose additional restoration constraints. Their special cases deserve their own close inspection. The later RAII guard is another implementation with different safeguards, rather than the manual routine we just followed.

The board is back. The caller keeps what it learned. The next sibling can begin. This is the search that comes back: a returned score, a recovered parent, and one controlled path through many futures.

## Source and production boundaries

- The selected line and source-derived arithmetic are educational trace fixtures. They do not identify a best reply, actual candidate order, complete minimax value or measured engine strength.
- The original ordinary loop saves destination piece/counter, both masks and both scores. The caller restores global views; ReturnChanges restores board/counter cells.
- Magic's turn parameter means engine/max or opponent/min, not absolute White/Black.
- Candidate vectors are local to calls and own dynamic storage. No invented exact frame size, zero-memory claim or universal performance ranking is used.
- Sources: [original Kernel.cpp](../../lichess-bot-master/engines/Kernel.cpp), [Episode 02 storyboard](episode02.storyboard.json), [exact cues](cues_episode02.json). The audit fixture and exact source excerpts will accompany the production.
