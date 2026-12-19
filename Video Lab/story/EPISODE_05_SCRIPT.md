# Episode 05 · Which Move Goes First?

**7:48 · Six chapters · Narrated by Bella · English captions**  
[Watch Episode 05](../WATCH_EPISODE_05.html) · [Play the series in order](../WATCH_PLAYLIST.html)

Two black pieces can take the same white knight. Why would a C++ chess engine try one capture before the other? Follow one position through both move sorters in the original Mr. Bits kernel, then count the work each one did. [Read the engineering audit](../research/EPISODE_05_ENGINE_AUDIT.html) · [Compare the recorded rankings](../research/episode05_native_trace.json)

Before the final chapter, try the bishop capture on a chessboard and look for a forcing reply. The rules trace lets you check your answer move by move. [Legal line and checkmate proof](../research/episode05_legal_line.json)

## 1. Two ways to take a knight

Look at the white knight in the center. It's Black's turn. The black knight can jump in and take it. The little black pawn standing beside that knight can take it too. If you were playing this position, which capture would you spend your next few seconds thinking about?

Trace both routes to the same square, e five. If Black goes with the pawn, a pawn will be standing there for White to attack. If Black goes with the knight, a much more valuable piece will be standing there. The piece that disappears is identical. The piece left behind changes the question.

Now follow the black bishop's diagonal all the way down. White's knight just stepped out of its path. At the far end sits the white queen. That's a third capture worth a look. And now the order matters. How long would you spend comparing those first two ideas before even noticing the queen?

Our test gives the original C plus plus kernel all forty one legal Black moves. Put one move at the front and the search gets to learn from it first. Let's build the list two ways, starting with everything Black can learn while the pieces stand perfectly still.

## 2. The price of a capture

Pick up the card for the pawn capture. The move is a small packed integer. It carries the starting square, the landing square and a tag for the kind of move. The sorter reads those fields and looks up the pieces on the two squares. Here the tag says ordinary move, and the destination is occupied.

The kernel values a knight at three hundred and a pawn at one hundred. Its rule for this capture is to subtract the attacker's value from the victim's, then double the difference. Three hundred minus one hundred, twice. That gives the pawn capture four hundred points of priority before we look at either square.

There's a second ingredient. The black pawn has a table with a number for each square. Look up where the pawn would land, subtract the number where it stands now, and the improvement is twenty. That brings the pawn capture to four hundred and twenty. The board in front of you is still exactly as Black found it.

Try the knight capture beside it. A knight taking a knight gets zero from the material rule. Its square improves by ten, so ten is the whole priority. Both pieces can remove the same white knight. Would you really give the pawn capture that big a head start?

## 3. Put the cards in order

Follow the bishop to the queen again. The queen is worth nine hundred, the bishop three hundred. Double their difference and the capture starts at twelve hundred. The bishop gives back fifteen on its square table. Its card lands at eleven eighty five, easily ahead of both knight captures. Remember that bishop. We'll come back to it.

A move to an empty square gets just the square adjustment under the ordinary move rule. Special moves have their own entries. Promoting a pawn to a queen gets a flat thousand. Castling on the king's side gets a hundred and seventy five. The same little sorting routine can now compare very different moves.

Every card carries two numbers, its priority and the packed move itself. The kernel sorts these pairs from largest to smallest. When two priorities are equal, the larger move code wins the tie. That can decide which piece gets the first look even if the programmer gave the moves exactly the same priority.

For a list of moves, there's one quick calculation per card, then the cost of sorting the cards. The kernel keeps one temporary pair per entry. The board stays in place throughout. That buys a useful first guess, with one conspicuous gap. Where in all that arithmetic did White get a say?

## 4. Give White a reply

This time, let Black actually move. The second sorter begins with the cheap order we just built. It plays a candidate, hands the turn to White and runs a smaller search with the original kernel's own move generator. For a two ply preview, Black's candidate counts as the first ply. White supplies the second.

Black is the engine in this experiment, so a larger position score favors Black. White chooses the reply that brings it down. The number that comes back to Black's move belongs to the position after both sides have had a say. It's measured in centipawns, a hundred to the pawn.

The kernel then puts the pieces, the occupancy masks and the running scores back where they were. It tries the next candidate with the full starting range of scores again. A great result for the first move doesn't cut the next preview short. Each candidate gets a value it can enter in the new list.

Each move now carries the score of its preview. On the engine's turn the new list goes from high to low. On the opponent's turn it goes from low to high. Flip the turn and the meaning of a good reply flips with it. Let's see what these two ways of ordering actually buy.

## 5. Count the work

Let's follow the black knight. Its capture on e five came eighth out of forty one in the cheap order. The pawn capture came second. If somebody had kept just the first four cards right then, the knight's move would already be gone. Keep the whole deck for now and see how that decision ages.

After the two ply probe, the knight jumps to third. Its score is minus a hundred and forty five for Black. The pawn capture scores minus a hundred and thirty five and holds second place. Only ten centipawns separate them here. The gap of four hundred and ten on the earlier cards belonged to a different calculation entirely.

Give the preview four plies and the knight edges ahead. Now its capture scores minus a hundred and thirty and moves into second place. The pawn falls to third at minus a hundred and ninety five. Nothing about the starting board changed. Two more turns of play changed which of those two captures the kernel would try first.

Here's the bill for arranging all forty one cards. The two ply preview evaluated one thousand six hundred and seventy two leaves. The four ply preview evaluated more than a hundred and fifty nine thousand. Those counts cover the preview alone. To learn whether either order saves time overall, the clock has to include the deeper search that uses it.

## 6. When to pay for the preview

Distance from the end of the search changes the bargain. Inside the main recursive search, with one move left to look ahead, the original kernel takes the moves in the order its generator produced them. At two or three plies remaining, it uses the cheap sorter. A ply is one move by one side.

At four or five plies remaining, the kernel asks a different question. What order would a two ply preview suggest? It uses that answer to arrange the moves, then carries on with the main search. The list still has every candidate it had before. A low rating can mean a long wait for a turn.

At six plies remaining, it orders the list with a four ply preview and keeps only the first four entries. Farther from the leaves it still keeps at most four. On our board, the knight that started in eighth place would survive that four ply selection. Once a move falls below the cut, the deeper search never gets to try it here.

Remember the bishop that takes the queen? All three lists put that capture first. Play it out under the rules of chess. White's bishop takes the pawn on f seven. Check. Black has just one way out of check. The king steps one square toward the white pieces. Now White's other knight jumps from c three to d five. Checkmate. The king is under attack, and no move can save it. Black got the queen. White won the game.
