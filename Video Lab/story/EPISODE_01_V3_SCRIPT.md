# Mr. Bits — What Makes a Move Good?

<div style="border-left:5px solid #53DDFF;background:#091621;color:#E6F3FF;padding:14px 18px"><strong>V3 teaching direction.</strong> Begin with a concrete chess dilemma, explain the goal and the search, then introduce the state and optimizations that make it practical. Terms are defined when first used. Bella and the dark motion identity remain; every earlier cut, script and audio file is preserved.</div>

**Complete V3 teaching cut - 1 December 2026.** **[Watch V3](../WATCH_EPISODE.html)**: 17:45, 1080p at 30 fps, fourteen chapters and 287 English caption blocks. Bella narrates **2,497 words** in **84 phrase-aligned beats**, supported by music and **28 sound-effect events**. The master measured **-16.00 LUFS integrated / -1.50 dBTP**. Full audio/video decoding and automated narration-tail checks passed. A full human listening/viewing review has not been claimed. Only the six paragraphs beneath each numbered heading are narration; those recorded paragraphs remain unchanged.

The opening position is a verified legal chess example. Black can take White's queen and still be checkmated. The film then restores that same position and follows **Black's knight from c6 to e5**, another legal candidate. It is not labelled the best move, and the example is not presented as an unmeasured Mr. Bits solve.

## 01_decision — A queen, or the game?

Mr. Bits is a chess engine: a program that chooses moves. Here it is choosing for Black. Black's bishop has a clear diagonal to White's queen. Should it take her?

The bishop takes the queen. That looks attractive: a queen is a powerful piece, usually valued at nine pawns. Black is now far ahead if only the captured material is counted.

But White has a reply. Its bishop captures the pawn on f seven and attacks Black's king. An attack on the king is called check. Black must answer that threat.

The king has only one legal answer: move to e seven. Then White's knight jumps from c three to d five. The king is attacked again, with no legal way to escape.

That is checkmate. The game ends; the king is not actually captured. Black still has much more material, but loses. A move cannot be judged by the piece it wins alone.

Restore the position. Another candidate is Black's knight capturing White's knight on e five. It removes an attacker from that trap. Now the question is how this C plus plus engine compares such continuations.

## 02_value — What does a better position mean?

The goal is checkmate while keeping your king safe. Pieces help achieve it. Their usual values compare exchanges, but they are not the game's final verdict.

A pawn counts as one, bishops and knights about three, rooks five, and queens nine. White already had an extra pawn here, so taking the queen leaves Black eight pawns ahead on material.

After White's checking bishop capture, Black is still seven ahead. Yet checkmate follows. The material meter describes one feature of the position. It does not describe every threat or determine the winner.

Placement matters. Pieces control useful squares, support each other and join attacks. White's knights and bishop cooperate around Black's king, making the queen sacrifice possible.

The original Kernel estimates positions from material and piece-square contributions: bonuses or penalties for placement. That quick score does not describe every threat or replace search.

Search tests what can happen next. A promising estimate must survive the opponent's replies. To understand that process, begin with a small tree where each branch is one move and each node is a position.

## 03_tree — A move, a reply, another choice

Here are three Black candidates: capture the queen, capture the knight with a knight, or capture it with a pawn. These are selected examples, not all available moves.

Show two legal White replies below each. Three choices times two replies produce six end positions. Add the root and three intermediate positions: ten nodes.

One move by one side is called a ply. Black moves: one ply. White replies: another. A full move pairs one White move and one Black move, so it contains two plies.

The trap takes four plies from Black's capture to White's checkmate. One ply sees the queen disappear. Looking through the replies reveals the losing consequence.

For a larger model, suppose every node offers thirty choices. Two plies produce nine hundred end positions. Six produce seven hundred and twenty-nine million. Real branching varies; these numbers illustrate multiplication, not measured engine traffic.

The search needs both less work per visited position and fewer unnecessary visits. Before either optimization makes sense, define exactly what the program must know about its current position and its unfinished search.

## 04_state — What the search must remember

State means the information needed to continue from this moment. The board tells which piece occupies each square. The side to move tells who chooses next. The picture alone does not contain every rule condition.

Special moves need history. Castling depends on king and rook movement and current conditions. En passant depends on the previous pawn move. Counters and surrounding state retain that context.

Two occupancy masks mark occupied squares by color without identifying pieces. They are fast views of the same board, rather than independent positions that may disagree.

Running scores cache evaluation totals so they need not be reconstructed from scratch. These are derived information: when the position changes, the cached values must stay consistent with it.

Each search node also has candidates still to try. A vector is a resizable list; this candidate vector stores moves. It belongs to the search's working data, not to the chess position's permanent rules.

Depth and bounds guide unfinished work. Board information, rule context, cached values and local search records must remain correct when exploring a child and returning to its parent.

## 05_locate — Find pieces without scanning empty squares

A bit stores zero or one, like a tiny switch. Eight bits make a byte. The original board uses one byte per square, holding a compact piece code rather than a name.

Three low bits identify the piece type, and another distinguishes White. Black's knight has code three; White's adds eight. The grid answers a direct question: what piece is on this square?

Each occupancy mask has sixty-four bits, one per square. Black's mask lights c six, where its knight starts. The masks locate occupied squares without identifying pieces.

The mapping begins with a eight at bit zero and ends with h one at sixty-three. Here c six maps to eighteen, and e five to twenty-eight.

To enumerate pieces, the search copies the moving side's mask. It finds the highest set bit, visits that piece, then clears that bit only in the local copy. Repeat until the copy is empty.

The live board and mask stay unchanged. Empty squares need not be inspected just to locate pieces. Generating moves still requires work after finding a piece.

## 06_move — Four coordinates inside two bytes

Follow Black's knight from c six to e five. A move needs its source row, source column, destination row and destination column. A separate tag identifies special operations such as castling or promotion.

Rows and columns each have eight possible values, zero through seven. Three bits can represent eight values. Four coordinate fields therefore need twelve bits; the tag receives four more. Sixteen bits occupy two bytes.

Rows count downward from rank eight, starting at zero. Columns count from file a, also starting at zero. Square c six is row two, column two; e five is row three, column four.

The source row and column are each binary zero one zero. The destination row is zero one one; its column is one zero zero. Each three-bit group stays attached to its named coordinate.

The stored order is tag, destination column, destination row, source column, source row. Ordinary-capture tag zero gives hexadecimal zero eight D two, or decimal two thousand two hundred and fifty-eight.

Shifts move bits; masks select groups. The token travels through candidate lists and recursive calls. The captured knight is read from the destination square, rather than packed into the move.

## 07_geometry — Prepare what cannot change

At every new search node, the engine could rebuild the same knight jumps, test board edges again, and construct the same sliding rays. That repeats geometry which has not changed.

Geometry stays fixed while occupancy changes. Store geometric candidates once: short step lists for knights and kings, directional rays for bishops and rooks. Queens combine both kinds of rays.

Return to the bishop's diagonal toward the queen. The squares between them are empty, so the ray reaches the queen. The geometric route is available even though following it leads into the trap.

A friendly piece blocks a ray before its square. An opposing piece may be captured, but stops the ray there. Geometry cannot jump through occupied squares.

Pawn direction and special-move conditions need their own checks. Prepared geometry is therefore not a complete legal-move decision, and certainly not a judgement that a move is strategically good.

Tables trade memory for less repeated construction. Each persistent worker prepares its tables once. Fixed geometry stays ready; occupancy and special conditions still need checking.

## 08_restore — Visit a future, then return

Before Black's knight captures on e five, the original Kernel saves the destination piece and movement counter, both occupancy masks, and both running scores.

Make Changes commits the move. The source becomes empty; the destination holds Black's knight. The captured White knight disappears. Counters, masks and scores change with the board so the different views still agree.

The recursive function, Magic, searches that child for White with one less ply. The parent retains its candidate list. A deeper call saves another small return record.

When that child finishes, the caller restores the saved masks and scores. Return Changes restores the board cells and counters. Those two parts together undo the original move; neither part alone is the whole restoration.

Black's next candidate now starts from the same parent. The White knight is back, the Black knight is on c six, and the masks and totals match. One candidate must never inherit another candidate's leftovers.

Ordinary moves touch two squares; en passant three; castling four. Tables, move lists and stack frames still consume memory. This path avoids keeping a complete board for every visited future.

## 09_score — Change the score by changing its parts

Evaluation estimates a position for the engine. Here larger scores favor Black. The original ordinary leaf score is the engine total minus the opponent's total.

Those totals combine piece values and square contributions. In the code's units a pawn is one hundred, a knight three hundred. The initial totals are calculated once when the state is established.

When Black's knight moves, subtract its contribution on c six and add its contribution on e five. Its material was already counted; moving it creates no extra knight.

The captured White knight's material and square contribution leave the opponent's total. The complete score change therefore combines the moving piece's placement change and the removed piece's contribution.

Undo restores the saved totals along with the position. Promotions, castling and en passant also require their appropriate updates. Board cells and cached scores must continue describing the same situation.

At a normal leaf, these totals avoid recounting the pieces. Remember the queen trap: a quick score is evidence for search, not permission to ignore forcing replies or the game's outcome.

## 10_bounds — Use the opponent's choices

Consider a small value tree. On the engine's turn, larger scores are preferred. On the opponent's turn, smaller engine-perspective scores are preferred. A score must return through both kinds of choice.

One candidate permits replies of three and eight; the opponent can choose three. Another permits four and six, giving four. The engine compares three with four, not the largest leaf, eight.

This is minimax: choose while allowing the opponent its strongest reply. These teaching numbers are separate from the visible chess position's actual score.

Suppose the root already has four. Another candidate reaches an opponent-choice node whose first reply returns two. Its final minimum can only stay at two or fall lower. It cannot rise above four.

The other replies there need not be examined to reject that candidate. Alpha and beta carry such limits through the search. When their interval closes, a bound justifies ending that branch.

An alpha-beta cutoff follows from returned values, rather than guessing that a move looks unpromising. Trying useful moves earlier can make those bounds arrive sooner.

## 11_order — Decide where to spend the clock

Move ordering means choosing which candidates to examine first. The original cheap heuristic uses captures, material differences, square-value changes and special priorities. It caches one ordering score per move, then sorts the list.

With m candidates, a comparison sort takes order m log m comparisons after obtaining those scores. A vector carries the compact moves; a separate score helps arrange them. Better ordering still has a cost.

Shallow searches can also learn an order. They buy information by doing extra search, a cost that matters when ordering repeats at many nodes.

Some experiments keep only a short list after sorting. This cuts the tree aggressively but may discard a useful move. A hard shortlist is selective search, not the same guarantee as an alpha-beta cutoff.

The original engine tries successive even depths, retaining completed work. If a deeper iteration times out, discard its incomplete answer and keep the last finished one.

Representations reduce repeated work. Bounds and ordering can reduce visits. Deadlines limit the attempt. Together, they help return a move supported by search that finished.

## 12_architecture — The application around the search

Search belongs to an application. Engine U C I is the controller: a running program that receives positions and coordinates work. Kernel executables perform the search.

The upstream Lichess bridge connects this controller to online games. It handles platform communication, while the custom C plus plus engine handles chess calculation. They communicate through a protocol.

Stockfish is a separate engine with configured support duties. Its work and the custom Kernel's work are distinct parts of the application.

The controller also records game and search information in a local database. A browser dashboard displays those records. Observation helps explain what happened; it is separate from making the chess decision.

One worker has searched. But root candidates lead into different subtrees. The controller can divide those assignments among several running Kernel processes, each exploring its assigned work.

One controller, many search units. Before following the messages, see what each worker owns, how candidates are divided, and why its mutable position stays separate.

## 13_workers — Divide root work, preserve independent state

Begin with the root candidate list. A bucket is a group of assigned moves. The controller distributes candidates across worker buckets, placing successive moves into successive available groups.

A worker receives the root position and its assigned candidates. It searches those subtrees. The search bounds inside one worker are local; this design does not establish one globally shared alpha-beta bound.

Each process owns its board, masks, counters, scores and search data. Two workers do not take turns editing one shared board. Their independent positions can follow different futures at the same time.

Prepared tables also belong to each persistent worker. Reusing them removes repeated construction within that process. Several workers require several sets of memory; parallel execution does not make that storage free.

The configuration permits up to twenty-eight workers. Assignments depend on ready workers and root moves: four ready workers with three candidates can receive only three distinct root assignments.

Branches take unequal work. One worker may finish while another explores a difficult subtree. More workers do not guarantee proportional speed; results and deadlines still need coordination.

## 14_next — Requests, results and the final move

A pipe is a channel carrying bytes between programs. The controller writes a request; the Kernel reads it. Here requests use lines of structured text, rather than a new temporary input file for every exchange.

The process stays alive between requests, retaining its prepared tables. Different workers may reply in a different order from their assignments. Each result must remain associated with the work that produced it.

Reader threads let the controller wait for different replies independently. Synchronization gathers those events into one coherent decision, with each result still linked to its assignment.

The clock applies to the whole move. Completed results must remain distinguishable from unfinished attempts. The controller needs usable answers within its deadline, not merely activity from every available worker.

Records then make the move and search observable through the database and dashboard. Later neural experiments add another kind of estimate; their usefulness still requires testing inside the search.

Return to the position where the queen looked free. The goal, state and continuations now explain the engineering. Mr. Bits turns that one decision into compact data, reversible work, coordinated searches and a move.

## Production and fact boundaries

- The opening line is a legal explanatory example, not a historical-game attribution, best-move claim or measured engine solve.
- Checkmate wins; the king is never actually captured in legal chess. Material-only meters are separate from full evaluation.
- The three-candidate, two-reply tree shows selected examples: six leaves and ten total nodes, not all legal choices.
- The continuous alternative c6e5 encodes as **2258 / 0x08D2**: tag0000 / destination-column100 / destination-row011 / source-column010 / source-row010.
- The original manual undo protocol, incremental evaluation and tables remain distinct from later legal, neural and persistent-process additions.
- Sources: [Engine facts](../research/ENGINE_FACTS.md), [V3 storyboard](episode01-v3.storyboard.json), [exact phrase cues](cues_v3.json).
