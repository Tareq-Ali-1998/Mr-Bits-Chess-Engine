# Episode 06 · The Only Legal Reply

**5:09 · four chapters · narrated by Bella · English captions**  
[Watch Episode 06](../WATCH_EPISODE_06.html) · [Open the playlist](../WATCH_PLAYLIST.html)

A check reaches the end of the ordinary C++ search. Play two short positions alongside the film and see if you can predict which quiet moves version 3.0 will examine. In the measured search example, scores are from Black’s side. [Engineering audit](../research/EPISODE_06_ENGINE_AUDIT.html)

## 1. When the counter reaches zero

Freeze the board here. Black has just taken the white queen. White answers by taking a pawn with the bishop, and suddenly Black is in check. If a computer counted the pieces right now, which side would you expect it to like? Hold that answer for a moment.

Let's put a counter beside the board. It measures how many more moves this part of the search is supposed to look ahead. Give it one move. Play the bishop capture again and the counter reaches zero, right as the bishop points straight at the king.

The old kernel gave us a reason to pause here. After the bishop check, its generator offered thirty seven candidates. On a chessboard Black has exactly one legal reply. If you're judging Black's chances, imagine how different the outlook would be if you could simply ignore the bishop and keep the extra queen.

This is where version three point zero of Mr. Bits takes a different route. At ordinary depth zero, it hands the board to a short follow-up search called quiescence. Its first questions are simple enough to answer by hand. Is the king in check? And can the side to move do anything legal about it?

## 2. An escape can be quiet

Black's king can step one square forward. Watch the bishop's diagonal. The king leaves that line and lands on an empty square. It hasn't won anything back. It hasn't taken a piece. Yet cross that quiet move off the list and you've just declared a perfectly escapable check to be mate.

Try a different board. Four pieces, Black to move. The white rook on the left attacks along the entire back rank. Black's king is in the corner. The white king covers the two squares below it. Staying on the back rank would leave the black king in the rook's line. Where can Black go?

Look at the black bishop. It can slide one square, right into the beam. Now the rook attacks the bishop and the king is safe behind it. Again, the destination was empty. Again, this was the only legal reply. The king didn't even have to move.

That's why, in check, this kernel keeps every legal escape eligible while there's room to search. Watch what happens after the block. The white rook takes the bishop and delivers checkmate. A quiet defense, then a capture to finish. Would the same short search see a finish on an empty square?

## 3. The move beyond the horizon

Return to the first board, just after Black's king stepped out of check. Now it's White's turn. See the knight on the left? Jump two squares up and one to the right. That's checkmate. Keep your eye on the destination. This knight won the game without taking a thing.

Rewind the knight. Suppose the ordinary search ends on this board. White's king is safe, so the follow-up search takes a static reading. The kernel blends its own board score with its small neural network, half from each. This reading is called stand pat. Think of it as the score a tactical continuation has to improve.

If it keeps looking from here, the follow-up tries only captures and promotions. White has thirty nine legal moves. Four are captures. Our mating knight jump belongs to the other thirty five. Giving check doesn't get it onto that shorter list. Give the regular search one more move, though, and the knight jump is eligible.

We ran both calls on that board, with Black as the engine. At ordinary depth zero, the shorter search came back favoring Black by three hundred and sixty three centipawns. That's a little over three and a half pawns. At depth one, it found White's mate in one. A single extra move changed the answer from a Black advantage to a forced loss.

## 4. Knowing when to stop

Why stop at all? Every new move may uncover more replies. Version three point zero allows up to six extra moves along a line. At the limit it still checks for legal moves. If one exists, it takes a static reading, even in check. There's a counter for those checked positions so the programmer can see how often that compromise is used.

Here's a test for the order of those decisions. Black to play in the corner again. White's king and queen cover every exit, but the black king's own square is safe. There are no legal moves. That's stalemate, a draw. The kernel returns zero, even with a whole queen more for White.

Set up the same test with the white queen one square higher. Keep Black to move. The queen now attacks the king's square as well. No exits, and this time it's checkmate. We ran both positions with the extra search budget already spent. Across the two tests, how many static evaluations did the kernel need? Zero.

Back on our board, two pieces stepped onto empty squares. Black's quiet king move was the only way to survive check. White's quiet knight move was the way to give mate. One enters the short search because the king is in danger. The other needs a regular ply to be seen from there. That's how much can hinge on where the search ends.
