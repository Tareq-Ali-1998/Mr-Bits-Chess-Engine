# Episode 09 · What a Position Is Worth

**1:27 · Bella · English captions · Four chapters**

Black can step the king from f7 to g7 or put the rook on d8, directly in front of White’s advancing pawn. The first row in the local Lichess archive contains both moves. It also gives us something unusual for a demonstration: a deep search and two locally trained networks that disagree about the same choice. [Watch the episode](../WATCH_EPISODE_09.html) · [Open the playlist](../WATCH_PLAYLIST.html)

## 1. A price on this position

> Black to move. Shift the king, or guard the promotion square with the rook?

> Lichess saved this board with a search at depth forty-six.

> Its first line starts with the king. Plus sixty-nine favors White.

> That's the training target. A hundred centipawns make one pawn.

**Reading the record.** The archive stores a board as piece placement, turn, castling rights and en-passant target. Its search entry contains depth, work measured in thousands of nodes, and candidate lines. The first candidate begins `f7g7` and carries `+69 cp`. The second begins `h8d8` and carries `+163 cp`. Both use White’s perspective. Among these replies, Black prefers the smaller number.

The lab selects an analysis by depth and then work, checks the entire first line for legal moves, and uses that line’s centipawn score. This particular row passes those filters. Its label says how the search viewed the board after accounting for future play.

## 2. How a board becomes numbers

> Light up e6 on the white rook plane. Each piece type and color gets a plane.

> Twelve planes of sixty-four squares. Add the turn and four castling rights.

> Eight files, or none, describe en passant. Seven hundred eighty-two inputs in all.

> Sixteen light up here. The first layer adds weights for those switches.

**Building the input.** Each of the 12 boards has 64 binary entries. A white rook on e6 sets a different entry from a black rook there, or a white rook one square away. The final 14 entries represent the turn, four castling rights and nine possibilities for the recorded en-passant file, including `none`. The complete vector has 782 entries.

On our board, 15 pieces and the `none` flag are active. Black to move leaves the White-to-move feature at zero. In the first layer, the C++ evaluator starts with each unit’s bias and sums only the weights of its 16 active inputs. Deeper layers combine the resulting continuous values.

## 3. Two ways to estimate

> Small has two hidden layers. Their gates turn negative values into zero.

> Large has eight blocks. Each adds a learned correction to its input.

> Small says plus fourteen here. Large says plus one hundred sixty-seven.

> On the test set, Large is closer on average. Can it choose the better move?

**Two routes to one number.** Small has 256 hidden units followed by 64. ReLU passes positive values and sets negative ones to zero. Its final linear unit produces a score in White-pawn units. Large starts at width 1,024, applies eight residual blocks, narrows to 256 and emits the same kind of score. A residual block gets to reuse its input while learning a correction.

Here the teacher’s `+69 cp` sits between the models. Small’s error is 55.47 cp and Large’s is 97.66 cp. Over 499,321 held-out positions, the average absolute errors reverse that result: **117.47 cp for Small** and **90.82 cp for Large**. Both use the same reference labels.

## 4. A score becomes a choice

> Play each move. Score the child, then restore the board.

> Black wants less. Both networks prefer the rook. The search prefers the king.

> Order both and search can revisit the king. Cut one and that chance disappears.

> Next, follow one recorded decision from the board to the move Mr. Bits plays.

**The difference search feels.** After `Kg7`, Small gives White `+69.40 cp`. After `Rd8`, it gives `+22.37 cp`. Large gives `+289.70 cp` and `+88.85 cp`. Either model puts the rook move first for Black. In the stored search, the king move earns the better score for Black.

A move-ordering routine can explore the rook move first and still reach the king later. Keeping only the first move in this two-move comparison would discard the teacher’s preference. A deployment decision needs three measurements: how often the teacher’s preferred move survives, how long scoring and search take, and how the resulting engine performs under equal clocks. The finale takes that question back to a recorded decision.

[Read the engineering audit and reproduce the evidence](../research/EPISODE_09_ENGINE_AUDIT.html)
