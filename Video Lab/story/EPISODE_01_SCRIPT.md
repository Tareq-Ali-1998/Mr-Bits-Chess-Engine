# Mr. Bits - Episode 01: One Board, Many Futures

<div style="border-left:5px solid #B77918;background:#FFF3DB;color:#5A411B;padding:12px 16px"><strong>Preserved V1 script - earlier ivory direction.</strong> The first cut, its narration and source material remain available. The <a href="EPISODE_01_V3_SCRIPT.html">V3 teaching cut</a> expands the explanation. The text below records the earlier production.</div>

<div style="border-left:5px solid #2B59FF;background:#EDF1FF;color:#18244A;padding:12px 16px"><strong>English narration. Curious programmers. Third-person, engine-focused storytelling.</strong> Mr. Bits is a C++ chess engine; this is a film about its engineering, not a C++ language tutorial.</div>

**Complete episode review cut — 1 December 2026.** The approved **F5 · usv2** voice narrates the rendered fifteen-minute episode: **[watch the preserved V1 cut](../WATCH_EPISODE_V1.html)**. This reference contains **1931 spoken words** and twelve chapters. The tables below preserve the original editorial planning windows; actual playback follows the [measured final timeline](../renders/episode01/timeline.json). Full-file decoding and automated audio/caption checks passed. A full human listening review has not been claimed.

## Timing and audio contract

The chapter starts, visual cues and pause budgets below are the original proposed edit. The completed film aligns its animation to measured F5 narration; the watch page uses those actual chapter starts. The rules remain the same for revisions: never crop a final word or phoneme to force a target duration, and never overlap two narration clips. Preserve at least 0.35 seconds after the complete utterance; listen to the actual tail, rather than assuming waveform silence proves completion. If a section exceeds its window, revise the edit or narration before locking the final timeline.

The cumulative proposed visual-pause allowance is **102 seconds**. Estimated speaking rates are planning values, not a direction to accelerate generated audio. Music and effects may continue underneath speech at suitable levels, but narration remains one unbroken, intelligible voice at a time.

**Source of truth:** [episode01.storyboard.json](episode01.storyboard.json). This readable script is generated from that storyboard, so chapter narration, timing and sources agree.

## At a glance

| Target interval | Chapter | Spoken words | Visual-pause allowance |
|---|---|---:|---:|
| 00:00-01:05 | A decision hidden inside a board | 142 | 8 s |
| 01:05-02:15 | Why another ply changes the problem | 154 | 8 s |
| 02:15-03:40 | What is there, and where is it? | 175 | 9 s |
| 03:40-04:55 | A move in sixteen bits | 163 | 7 s |
| 04:55-06:05 | Prepare geometry once | 161 | 7 s |
| 06:05-08:10 | Borrow a future, then return it | 238 | 18 s |
| 08:10-09:25 | Update what changed | 169 | 8 s |
| 09:25-10:45 | The opponent gets a vote | 174 | 8 s |
| 10:45-12:05 | A reason to stop | 173 | 9 s |
| 12:05-13:20 | Order the work, respect the clock | 162 | 8 s |
| 13:20-14:25 | One search unit in a larger system | 144 | 7 s |
| 14:25-15:00 | The next questions | 76 | 5 s |

## Authorship and fact boundaries

The main technical story follows the original custom `Kernel.cpp`: compact move representation, masks, tables, manual make/search/return restoration, incremental scoring and search bounds. The current persistent-worker protocol is introduced as a later architectural evolution. Legal-search refinements, quiescence and trained neural variants receive a brief, explicitly later chapter card. Their code must not be presented as the original 2022-2023 implementation.

No rating, six-opening-move claim, human-rating conversion, memory-free claim, universal speed ranking or invented benchmark appears in this narration. The opening configuration and historical rating need separate verification before any achievement graphic is added. Stockfish support is acknowledged without making current testing settings the subject of this introductory film.

The visual identity proposed in [Creative direction](../research/CREATIVE_DIRECTION.md) remains a production direction to validate in a pilot. Technical values and source details follow [Engine facts](../research/ENGINE_FACTS.md).

## 01 - A decision hidden inside a board

**Target: 00:00-01:05 | 142 words | 8 s visual-pause allowance.**

### Narration

A chessboard can look completely still. But ask a computer to choose its next move, and that quiet position opens into a crowd of possible futures. A promising move. An awkward reply. A capture that looks brilliant until something captures back.

This is Mr. Bits, a chess engine written in C plus plus. Its story is about the engineering inside that decision: how a position is represented, how a future is explored, and how the program returns to try another one.

The project began around 2022 and 2023, when its creator was doing competitive programming beside a friend who had started playing chess. The friend asked a simple question: could he code a chess engine?

What followed became a long-running personal project. And its most revealing idea is surprisingly small: explore another future, without needing another complete world to keep it in.

### What the viewer sees

| Relative cue | Picture / action | On-screen text | Production check |
|---|---|---|---|
| +00:00-00:15 | Hold a correctly oriented board; one candidate route opens into possible replies. | ONE POSITION | Illustrative candidates, not claimed engine rankings. White at bottom; a1 dark. |
| +00:15-00:31 | The active route becomes the Mr. Bits coordinate-to-bit motif; reveal the engine title. | MR. BITS · C++ CHESS ENGINE | Keep the title compact and the board present. |
| +00:31-00:50 | Brief abstract split between chess and competitive programming; show the friend's question. | Can you code a chess engine? | No fabricated personal photographs; use an abstract scene unless creator supplies assets. |
| +00:50-01:05 | Return to one board and several translucent futures; establish the teal parent-state bracket. | ONE BOARD. MANY FUTURES. | Let the last phrase finish before the next chapter. |

### Source notes

- [README.md](../../README.md): Creator-reported origin story, 2022–2023 period and original-engine ownership.
- [Kernel.cpp:2603](../../lichess-bot-master/engines/Kernel.cpp#L2603): Original make/search/restore loop.

## 02 - Why another ply changes the problem

**Target: 01:05-02:15 | 154 words | 8 s visual-pause allowance.**

### Narration

Start with a familiar move: the White pawn goes from e two to e four. Black gets a reply, and White gets another choice after that. One move by one side is called a ply. Searching six plies means looking through six alternating choices, rather than six complete White-and-Black pairs.

Now imagine a simplified tree where every position offers thirty choices. One level has thirty branches. Two levels have nine hundred. After six levels, there are seven hundred and twenty-nine million paths to the leaves. Real chess does not keep a fixed branching factor, and this is not a measured Mr. Bits node count. It is an illustration of the pressure.

Every operation repeated at a node joins that multiplication. Finding the pieces. Carrying a move. Updating a score. Copying state. Saving a little work once may be unremarkable. Saving it throughout a search can change how much useful thinking fits inside the clock.

### What the viewer sees

| Relative cue | Picture / action | On-screen text | Production check |
|---|---|---|---|
| +00:00-00:18 | Animate e2e4 and the legal reply c7c5; label alternating levels as plies. | 1 PLY = ONE SIDE'S MOVE | Validate this line in the production chess fixture. |
| +00:18-00:46 | Grow a stylized tree from 30 to 900 to 30^6; expand density without pretending every drawn line is present. | TOY MODEL: 30 CHOICES AT EVERY PLY | Label 729,000,000 leaf paths as illustrative, not benchmark telemetry. |
| +00:46-01:10 | Zoom into one visited node; show four small work tokens repeating across the tree. | SMALL COST × MANY NODES | The camera settles before explaining the four tokens. |

### Source notes

- [Kernel.cpp:2450](../../lichess-bot-master/engines/Kernel.cpp#L2450): Recursive search decreases remaining depth per move.
- [ENGINE_FACTS.md](../../Video%20Lab/research/ENGINE_FACTS.md): Growth illustration is editorial mathematics, not an engine measurement.

## 03 - What is there, and where is it?

**Target: 02:15-03:40 | 175 words | 9 s visual-pause allowance.**

### Narration

Mr. Bits keeps two complementary views of the position. The first is a grid: eight rows, eight columns, with a byte-sized cell for each square. A small piece code identifies the type, and another bit distinguishes White. The grid answers a direct question: what is on this square?

Two more integers answer a different question: where are White's pieces, and where are Black's? Each is a sixty-four-bit occupancy mask. A set bit marks an occupied square for that color.

To visit the moving side's pieces, the search copies its mask, finds the most significant set bit, and clears that bit from the local copy. Lookup tables translate the bit into a row and column. The loop continues until no occupied bits remain. It does not need to inspect every empty square just to locate pieces.

The grid still matters: occupancy alone cannot tell a rook from a pawn. Movement counters and the surrounding state also retain information that a board image cannot show. These structures work together; none is a complete chess position by itself.

### What the viewer sees

| Relative cue | Picture / action | On-screen text | Production check |
|---|---|---|---|
| +00:00-00:22 | Lift a grid square into a byte tile; highlight type and color fields, then return it to the board. | GRID: WHAT IS ON A SQUARE? | Use original low-four-bit piece codes: White knight 1011; Black knight 0011. |
| +00:22-00:42 | Slide aligned White and Black 64-lamp panels beside the board. | MASKS: WHERE ARE THE PIECES? | Actual engine mapping is a8=bit0 and h1=bit63; do not use library a1-first indexing. |
| +00:42-01:09 | Highlight the local mask's highest set bit, connect it to its square, clear the local copy and repeat. | FIND · VISIT · CLEAR LOCAL BIT | Do not clear the live position mask; while(nonzero) protects the MSB operation. |
| +01:09-01:25 | Connect grid, masks and movement counters into one compact state panel. | COMPLEMENTARY VIEWS | Do not label the small payload as total engine memory. |

### Source notes

- [Kernel.cpp:23](../../lichess-bot-master/engines/Kernel.cpp#L23): Board, counters and occupancy-mask declarations.
- [Kernel.cpp:533](../../lichess-bot-master/engines/Kernel.cpp#L533): Piece codes and board initialization.
- [Kernel.cpp:574](../../lichess-bot-master/engines/Kernel.cpp#L574): a8-first bit/square lookup tables.
- [Kernel.cpp:2457](../../lichess-bot-master/engines/Kernel.cpp#L2457): Occupied-piece iteration through the copied mask.

## 04 - A move in sixteen bits

**Target: 03:40-04:55 | 163 words | 7 s visual-pause allowance.**

### Narration

A move does not need to travel through the search as a sentence. Mr. Bits packs it into sixteen bits: two bytes.

A row has eight possible values, so three bits are enough. The same is true of a column. A source row, source column, destination row and destination column therefore take twelve bits altogether. Four more are reserved for the move type, including promotions, castling and en passant.

Return to e two to e four. In this engine's top-to-bottom row convention, those coordinates are six, four, four, four. With the ordinary-move tag, they become hexadecimal zero nine two six. Each colored section of the ribbon still points back to the coordinate it represents.

Shifts and masks recover the fields when the program needs them. That compact token can sit inside a move list, enter a recursive call, and identify the move that must later be reversed. The benefit is not a magical number. It is a consistent representation used throughout the work.

### What the viewer sees

| Relative cue | Picture / action | On-screen text | Production check |
|---|---|---|---|
| +00:00-00:16 | Pull four coordinate labels from e2e4 into four groups of three cells. | 4 COORDINATES × 3 BITS = 12 BITS | Source row6,col4; destination row4,col4. |
| +00:16-00:39 | Add the four-bit move tag and resolve the complete ribbon. | 0000  /  100  /  100  /  100  /  110 | High-to-low: tag, destination column, destination row, source column, source row. Ordinary tag=0. |
| +00:39-00:59 | Decode the ribbon into e2 and e4, then show decimal and hexadecimal values. | e2e4 → 2342 → 0x0926 | No alternate 6-bit-from/6-bit-to encoding. |
| +00:59-01:15 | Carry the same two-byte token through a move list into the active search path. | ONE MOVE TOKEN THROUGH THE SEARCH | No large code listing; a short verified encoding expression may annotate the final hold. |

### Source notes

- [Kernel.cpp:594](../../lichess-bot-master/engines/Kernel.cpp#L594): Packed move construction in precomputation.
- [Kernel.cpp:1529](../../lichess-bot-master/engines/Kernel.cpp#L1529): Move-field decoding and move-tag handling.

## 05 - Prepare geometry once

**Target: 04:55-06:05 | 161 words | 7 s visual-pause allowance.**

### Narration

Some questions depend on the position. Others depend only on the geometry of the board. A knight's possible jumps from a square do not need to be rediscovered every time a new position reaches that square.

Before searching, Mr. Bits prepares movement tables. Knights and kings have short step lists. Rooks and bishops have directional rays. Queens combine the two kinds of sliding movement. Pawn candidates account for their direction.

These are possibilities on an otherwise empty board, not a precalculated chess game. During search, the actual position still decides what a ray can reach. A friendly piece blocks it. An enemy piece can be captured, and then the ray stops. Special moves need their own state-dependent checks.

The prepared information is reused inside a worker. That is a deliberate memory trade: keep useful geometry available, and remove repeated construction from a much more frequently executed path. Preparing the table once matters just as much as having the table at all.

### What the viewer sees

| Relative cue | Picture / action | On-screen text | Production check |
|---|---|---|---|
| +00:00-00:18 | Show a knight's fixed jumps from one square; stamp them onto a preparation card. | BOARD GEOMETRY | Potential geometric steps are distinct from legal moves in a full position. |
| +00:18-00:42 | Build bishop/rook ray cards, then combine them into queen geometry. | PREPARE ONCE PER WORKER | No animation that suggests the entire future game tree is stored. |
| +00:42-01:00 | Restore occupied pieces; stop a ray at a friendly blocker, then demonstrate capture-and-stop. | THE POSITION STILL MATTERS | Use legal fixture arrangements. |
| +01:00-01:10 | Show prepared cards being read repeatedly as nodes change. | REUSE THE ANSWER | Avoid invented timing or speedup counters. |

### Source notes

- [Kernel.cpp:594](../../lichess-bot-master/engines/Kernel.cpp#L594): Empty-board move geometry tables.
- [Kernel.cpp:1229](../../lichess-bot-master/engines/Kernel.cpp#L1229): Runtime occupancy and special-move logic.
- [Kernel.cpp:2863](../../lichess-bot-master/engines/Kernel.cpp#L2863): One-time table construction guard.

## 06 - Borrow a future, then return it

**Target: 06:05-08:10 | 238 words | 18 s visual-pause allowance.**

### Narration

Now comes the loop at the heart of the original Kernel. Suppose a candidate move captures a piece. The search needs to see the resulting position, explore replies, and then try a different candidate from exactly the same parent.

One approach would be to copy a complete board for each child. The original recursive hot path takes another approach. Before changing the current board, it remembers the information needed for the return: the destination's piece and movement counter, the occupancy masks, and the two running scores.

Then Make Changes commits the move. The program calls its recursive search, named Magic, for the other side with one less ply remaining. For a moment, this board belongs to that possible future.

When the call returns, the caller restores the saved masks and scores. Return Changes restores the board cells and counters. Those two parts together complete the undo. Calling Return Changes alone is not the whole restoration protocol.

The next candidate therefore starts from the same parent, rather than from the previous candidate's leftovers. An ordinary move or capture involves two board squares. En passant touches a third square, and castling involves four. Those special cases are why reversible state deserves so much attention.

Memory is still being used for saved values, move lists, tables and the active call stack. The important saving is more precise: this path does not keep a separate complete board for every future it visits.

### What the viewer sees

| Relative cue | Picture / action | On-screen text | Production check |
|---|---|---|---|
| +00:00-00:18 | Settle on one validated capture position; retain a teal parent bracket throughout. | THE PARENT POSITION | Use the original manual restoration protocol, not the later RAII guard. Fixture: hero_knight_capture (f3d4), prepared by its explicit legal history. |
| +00:18-00:42 | Save captured piece/counter, masks and scores onto a small state rail; animate commitment. | REMEMBER → MAKE | The rail represents the actual saved information, not a whole-board snapshot. |
| +00:42-01:06 | Follow one child reply down the active path; keep siblings faint and waiting. | Magic(depth − 1, other side, …) | A short source-label annotation appears only after the visual mechanism is clear. |
| +01:06-01:31 | Return from the child, restore masks/scores, then restore cells/counters; compare with the saved parent. | RESTORE GLOBALS + ReturnChanges | Animate data restoration explicitly; do not reverse the entire movie as a substitute. |
| +01:31-01:51 | Show compact en-passant and castling touched-square examples. | 2 SQUARES · 3 SQUARES · 4 SQUARES | Use white_en_passant and white_castling fixtures. Promotion uses white_promotion if shown; it retains a two-square footprint. Do not silently use the later Black EP fix as original code. |
| +01:51-02:05 | Pull back to one board and an active-path stack, while previously visited branches fade away. | KEEP THE RETURN PATH, NOT EVERY VISITED BOARD | Do not display total RAM or claim zero memory. |

### Source notes

- [Kernel.cpp:2603](../../lichess-bot-master/engines/Kernel.cpp#L2603): Saved values and make/search/restore sequence in original recursion.
- [Kernel.cpp:1529](../../lichess-bot-master/engines/Kernel.cpp#L1529): MakeChanges branches.
- [Kernel.cpp:2071](../../lichess-bot-master/engines/Kernel.cpp#L2071): ReturnChanges restores board/counter cells; caller restores masks/scores.

## 07 - Update what changed

**Target: 08:10-09:25 | 169 words | 8 s visual-pause allowance.**

### Narration

The same principle appears in the original evaluation. A position has material on the board, but it also matters where that material stands. Mr. Bits combines piece values with piece-square contributions, and keeps running totals for the engine and its opponent.

Move a knight from one square to another. Its old square contribution leaves the total, and its new contribution enters. If the move captures something, the captured piece's material and square contribution leave the opponent's total. A promotion changes the material as well.

The initial totals are calculated when the state is set up. They are then maintained as moves are made. At an ordinary leaf in the original Kernel, the static score is simply the engine's total minus the opponent's. The leaf does not recount every piece just to reconstruct that sum.

This is an estimate of the position, not a proof of its eventual result. The search still has to discover what each side can do next. Efficient bookkeeping makes those repeated estimates cheaper to obtain.

### What the viewer sees

| Relative cue | Picture / action | On-screen text | Production check |
|---|---|---|---|
| +00:00-00:18 | Reveal two running balance panels beside the board: engine and opponent. | MATERIAL + SQUARE CONTRIBUTIONS | Use actual table contributions if numbers are displayed. |
| +00:18-00:43 | Move a knight; subtract the old square tile and add the new one. Follow with a capture adjustment. | UPDATE THE DELTA | Contribution amounts must follow the selected engine color and audited table. |
| +00:43-01:03 | Resolve the maintained totals into their difference at a leaf. | engineScore − opponentScore | Original handcrafted score is engine-perspective; do not label it universally White-perspective. |
| +01:03-01:15 | Return the estimate to a tree leaf; keep the opponent's reply visible beyond it. | AN ESTIMATE, USED BY SEARCH | No win-probability label. |

### Source notes

- [Kernel.cpp:497](../../lichess-bot-master/engines/Kernel.cpp#L497): Initial running-score construction.
- [Kernel.cpp:1549](../../lichess-bot-master/engines/Kernel.cpp#L1549): Incremental movement/capture contributions.
- [Kernel.cpp:2452](../../lichess-bot-master/engines/Kernel.cpp#L2452): Original ordinary static leaf expression.

## 08 - The opponent gets a vote

**Target: 09:25-10:45 | 174 words | 8 s visual-pause allowance.**

### Narration

A collection of good-looking positions is not yet a chess decision. The opponent is allowed to choose the reply that causes the most trouble.

That is the alternating logic inside Magic. On the engine's turn, a larger engine-perspective score is preferred. On the opponent's turn, a smaller one is preferred. Values travel back up the tree through those alternating choices.

Take a small illustrative branch. One move offers outcomes of three and eight, depending on the opponent's reply. The engine cannot count on eight. An opponent minimizing its score can choose three. Another move might reliably offer four. Looking at the largest leaf alone would have selected the wrong branch.

Recursion turns this repeated rule into a reusable procedure. Make one candidate. Ask the same question from the child. Receive a score. Restore the parent. Continue.

The diagram shows many possibilities at once so the reasoning is visible. The depth-first program follows an active path through them. Its display can look like a whole tree while its working state follows a much narrower route.

### What the viewer sees

| Relative cue | Picture / action | On-screen text | Production check |
|---|---|---|---|
| +00:00-00:20 | Build a small alternating tree using explicit engine/max and opponent/min labels. | ENGINE: HIGHER · OPPONENT: LOWER | Toy search values, not analysis of the visible chess position. |
| +00:20-00:46 | Back up min(3,8)=3; compare that branch with a branch returning4. | THE OPPONENT CAN CHOOSE 3 | Animate the opponent choice before lifting its score toward the root. |
| +00:46-01:08 | Trace make/call/return/restore through the tree; reveal only the current path at full opacity. | THE SAME QUESTION, ONE LEVEL DEEPER | Keep exact turn alternation. |
| +01:08-01:20 | Resolve the backed-up choice at the root and retain the alternative branch for the next bounds example. | VALUES RETURN THROUGH CHOICES | Explain this as the minimax model, not a claim that every deployed variant searches every branch. |

### Source notes

- [Kernel.cpp:2450](../../lichess-bot-master/engines/Kernel.cpp#L2450): Recursive Magic entry.
- [Kernel.cpp:2621](../../lichess-bot-master/engines/Kernel.cpp#L2621): Max/min score and bound updates.

## 09 - A reason to stop

**Target: 10:45-12:05 | 173 words | 9 s visual-pause allowance.**

### Narration

Once useful information has returned from one branch, it can limit how much work another branch deserves. This is the idea behind alpha-beta pruning.

Suppose the root already has a candidate returning four in this illustrative search. Another candidate leads to an opponent's choice. The first reply examined there returns two.

That branch is a minimum: after seeing two, its final value can only be two or lower. Looking at more opponent replies might make it worse for the engine. It cannot turn that minimum into something above four. The root already has a better option, so the remaining replies in that branch do not need to be examined.

The visible cutoff is the consequence of a bound. It is not a prediction that the unexplored moves look boring.

Mr. Bits updates alpha and beta as values return, and stops a branch when the bounds meet. This reasoning belongs to the tree being searched, with its evaluation and depth limits. It does not turn a finite search into a proof of perfect chess.

### What the viewer sees

| Relative cue | Picture / action | On-screen text | Production check |
|---|---|---|---|
| +00:00-00:18 | Pin the root's known4 to a brass threshold bar; begin the second branch. | ROOT ALREADY HAS 4 | All values explicitly marked illustrative. |
| +00:18-00:43 | Reveal the minimizing reply2; lower that branch's upper bound to≤2. | THIS MINIMUM IS NOW ≤ 2 | Pause before the cutoff so the viewer can predict it. |
| +00:43-01:06 | Terminate the remaining sibling edges with dashed rose stops while preserving the proof labels. | ≤ 2 CANNOT BEAT 4 | Do not show unknown leaves as measured losing scores. |
| +01:06-01:20 | Show the alpha/beta interval meeting, then return to the board and its finite horizon. | A BOUND IN THE SEARCHED TREE | No claim that experimental top-K deletion has this guarantee. |

### Source notes

- [Kernel.cpp:2621](../../lichess-bot-master/engines/Kernel.cpp#L2621): Alpha/beta updates and beta<=alpha cutoff.
- [ENGINE_FACTS.md](../../Video%20Lab/research/ENGINE_FACTS.md): Illustrative4-versus2 bound proof and selective-search distinction.

## 10 - Order the work, respect the clock

**Target: 12:05-13:20 | 162 words | 8 s visual-pause allowance.**

### Narration

A bound is more useful when it arrives early. Examine promising moves first, and a strong result may end later branches sooner. Change only the order of the same search tree, and the amount of work can change substantially.

The original heuristic uses information such as captures, material differences and piece-square changes. It computes candidate scores and sorts them. Other ordering paths spend shallow searches to learn which moves to try first. Those two approaches have different costs.

Some experimental policies also keep only a short list of candidates. That can reduce the tree, but it can remove a hidden tactical resource. Hard move-count reduction must remain distinct from a cutoff justified by alpha-beta bounds.

The clock adds another constraint. Mr. Bits tries successive even depths, retaining completed work. If a deeper attempt runs out of time, its incomplete result is discarded. The aim is useful search finished before the deadline, rather than an impressive depth label attached to an unfinished decision.

### What the viewer sees

| Relative cue | Picture / action | On-screen text | Production check |
|---|---|---|---|
| +00:00-00:22 | Reorder the same toy leaves and replay the proof; reveal earlier cutoffs without changing leaf values. | SAME TREE · EARLIER INFORMATION | Toy visited-node counts may be shown only if derived from this exact replay. |
| +00:22-00:42 | Show cheap heuristic tokens, then a separate shallow-search ordering pass. | ORDERING ALSO HAS A COST | No neural inference attributed to the original cheap heuristic. |
| +00:42-00:58 | Introduce a visibly separate experimental shortlist card with a dotted omitted branch. | TOP-K IS A TRADEOFF | The original currently has top-four deletions at selected depths; do not depict all original pruning as safe bounds. |
| +00:58-01:15 | Complete depths2,4,6; stop an unfinished later attempt and return to the last completed result. | KEEP THE LAST COMPLETED ITERATION | Do not use the later v3.0 measured-growth policy as original code. |

### Source notes

- [Kernel.cpp:1434](../../lichess-bot-master/engines/Kernel.cpp#L1434): Original cheap move heuristic.
- [Kernel.cpp:2388](../../lichess-bot-master/engines/Kernel.cpp#L2388): Shallow-search ordering.
- [Kernel.cpp:2517](../../lichess-bot-master/engines/Kernel.cpp#L2517): Experimental ordinary top-four candidate reduction.
- [Kernel.cpp:2939](../../lichess-bot-master/engines/Kernel.cpp#L2939): Even-depth iterative deepening and incomplete-iteration handling.

## 11 - One search unit in a larger system

**Target: 13:20-14:25 | 144 words | 7 s visual-pause allowance.**

### Narration

So far, the explanation has followed one search unit. Around it sits an application that connects the engine to real games.

An upstream Lichess bridge handles communication with the chess platform. The C plus plus UCI controller coordinates the custom Kernel workers and configured Stockfish support. A local database records game and search information for a browser dashboard. Each has a distinct job.

Persistent Kernel processes exchange requests through pipes. Each worker owns its own board and search state. It is not a collection of threads all changing one shared board.

The current configuration allows up to twenty-eight workers, with actual assignments limited by available workers and root moves. Splitting that root work introduces coordination, deadlines and uneven branches. More workers do not automatically mean a matching multiple of speed. That is the next layer of engineering, built around the search already explored here.

### What the viewer sees

| Relative cue | Picture / action | On-screen text | Production check |
|---|---|---|---|
| +00:00-00:19 | Pull outward from the single Kernel to the controller, upstream Lichess adapter and platform. | KERNEL → CONTROLLER → LICHESS BRIDGE | Use actual direction arrows for bidirectional protocol; credit the upstream bridge. |
| +00:19-00:35 | Add configured Stockfish support and SQLite/dashboard paths as separate labeled components. | DISTINCT RESPONSIBILITIES | No six-opening-move or rating claim; assistance settings remain outside this conceptual benchmark-free story. |
| +00:35-00:53 | Replicate the understood search unit into independent process panels connected by pipes. | EACH WORKER HAS ITS OWN STATE | Show root buckets, not one globally shared mutable board or shared alpha/beta bound. |
| +00:53-01:05 | Show a configuration card with up-to28 and a smaller actual assignment example. | CONFIGURATION: UP TO 28 WORKERS | Not a measured speedup or a requirement to use28 active workers. |

### Source notes

- [Engine UCI.cpp:42](../../lichess-bot-master/engines/Engine%20UCI.cpp#L42): Current configured worker count.
- [Kernel Workers.hpp:16](../../lichess-bot-master/engines/Kernel%20Workers.hpp#L16): Persistent worker processes and pipe I/O.
- [Chess State.hpp:319](../../lichess-bot-master/engines/Chess%20State.hpp#L319): Root work assignment and available-worker limits.
- [README.md](../../README.md): Outer architecture and upstream component credits.

## 12 - The next questions

**Target: 14:25-15:00 | 76 words | 5 s visual-pause allowance.**

### Narration

Later versions add another chapter: legal-search refinements, tactical extensions, and experiments with trained neural evaluation. Those later additions should stay distinguishable from the creator's original engine.

For now, the board returns to where this story began. A position. A choice. Many possible futures.

Mr. Bits makes that choice through representations, prepared work, reversible changes and carefully ordered search. The next chapter can follow those same ideas outward: from one worker thinking, to a system coordinating many.

### What the viewer sees

| Relative cue | Picture / action | On-screen text | Production check |
|---|---|---|---|
| +00:00-00:12 | Show a compact timeline: original custom engine, then later search/neural/tooling experiments. | LATER CHAPTERS: PARALLEL WORK · NEURAL EXPERIMENTS | Respect authorship boundaries; do not imply later assisted code was part of the2022–2023 original. |
| +00:12-00:30 | Resolve all panels back into the original board and the coordinate-to-bit motif. | ONE BOARD. MANY FUTURES. | Make the ending feel like a completed explanation, not a sudden interruption. |
| +00:30-00:35 | Hold Mr. Bits title with concise source/component credits and next-chapter line. | MR. BITS · INSIDE THE SEARCH | Preserve the complete final utterance and measured audio tail; never fade or cut the last phoneme. |

### Source notes

- [README.md](../../README.md): Original versus later-assisted layers and component authorship.
- [HOW_V3_0_WORKS.md](../../lichess-bot-master/engines/Kernels/v3.0/HOW_V3_0_WORKS.md): Later legal/quiescence/neural foundation, distinct from original Kernel.

## Validated chess fixtures

The storyboard contains machine-readable fixture histories and parent/result FENs, validated with python-chess. They illustrate legal moves rather than claimed engine rankings or benchmark results.

| Fixture | Action | Purpose |
|---|---|---|
| `opening` | `e2e4 c7c5` | Alternating plies |
| `hero_knight_capture` | `f3d4` after the recorded Sicilian-line history | Make/restore and incremental knight/capture contributions |
| `white_en_passant` | `e5d6` | Three touched squares |
| `white_castling` | `e1g1` | Four touched squares |
| `white_promotion` | `a7a8q` | Two squares and changed piece identity |

Use a clearly introduced illustrative position when moving from the opening to a later fixture. The original implementation's known Black en-passant scoring issue must not be hidden by silently showing later corrected code; the introductory en-passant illustration uses White.

## Voice and caption preparation

- Read `C plus plus` naturally; show `C++` in graphics. The film describes Mr. Bits rather than teaching the syntax of the language.
- Speak chess coordinates clearly: `e two to e four`; captions and board labels may use `e2e4`.
- Pronounce `0x0926` as `hexadecimal zero nine two six`, matching the audited packed move.
- Keep `MakeChanges`, `Magic`, and `ReturnChanges` consistent with the named source functions. Spoken text separates the words where that improves pronunciation.
- Use a pronunciation rehearsal for `en passant`, `minimax`, `UCI` and `alpha-beta` before full narration generation.
- Generate captions from the final approved narration and measured timings. Editorial chapter windows are not subtitle timestamps.
- The final end card starts only after the narrator has completed the last sentence, with an intact tail and a deliberate hold.
