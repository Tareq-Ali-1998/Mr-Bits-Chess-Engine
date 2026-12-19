# ♜ Many Workers, One Move

**Episode 8 · Mr. Bits, inside the engine**

On White’s ninth move, one worker considered a bishop move and a quiet rook move. Twenty-seven other workers had their own candidates. Follow that pair to see how a collection of searches produces the single line of text the bot needs. [Watch Episode 8](../WATCH_EPISODE_08.html) · [Inspect the recorded move](../research/EPISODE_08_ENGINE_AUDIT.html)

## 🟨 1. One game, thirty-two choices

> White has thirty-two legal moves. A bishop can go to b five. A rook can slide one square left.
>
> Engine U C I shuffles the legal moves and deals them around twenty-eight workers.
>
> Four workers get a second move. Worker five gets both the bishop and the rook.

Look at the bishop on e2 and the rook on f1 in the board at left. White could send the bishop to b5 or slide the rook one square toward the centre without taking a piece. White gets only one turn. A **root move** is one candidate for that turn. Everything below that root explores what Black might do in reply. The current engine asks Stockfish to enumerate legal starts on this path. Mr. Bits searches the assigned alternatives. Shuffling and dealing around the pool gives workers 02 through 05 two candidates each in this example.

## 🟩 2. Inside the pipes

> Each kernel is a separate process. It stays alive between moves. Two pipes connect it to the coordinator.
>
> Down one pipe go the game history, the clock allowance, and this worker's moves. The kernel rebuilds its board.
>
> The answer travels back on the other pipe. A reader thread in the coordinator listens.

Follow the blue line toward the kernel and the green line back. A **process** owns its memory. A **thread** runs inside a process and shares its memory with other threads there. Worker 05 replays the previous 16 plies on its own board. The coordinator’s reader thread can receive an answer while other kernels keep searching. The request diagram shows selected fields. All 28 kernel processes can survive into White’s next turn.

## 🟪 3. Equal shares, unequal work

> Worker five searched two moves in just over six seconds. Worker one searched a single move for fifty-six.
>
> They ran together. The whole kernel stage took fifty-six seconds. Equal shares can hide very different trees.
>
> Each reply carries its request number. The coordinator checks the move belongs to that worker.

The slowest worker in the recording was assigned **Bh6** alone. Its last completed depth was eight. The worker with **Bb5** and **Re1** finished at depth six. A ply is one move by one side. A first move can start a quiet line or a sequence of forcing replies. The number of roots assigned controls how many first moves each worker gets. The work below those moves depends on the positions it encounters. The two bars use actual durations. Their aligned starts let your eye compare lengths.

## 🟦 4. One move goes back

> The knight gets plus thirty-seven. The rook gets plus forty-three, the highest score returned.
>
> One move goes back to the bot. Rook from f one to e one.
>
> Where do those scores begin? Next time we follow a position through the small neural network.

**Re1** means the rook goes to e1. **f1e1** gives the same move in the coordinates that the bot reads. White’s rook wins this comparison by six centipawns over **Ng5**. A centipawn is a hundredth of a pawn in the score scale. Six centipawns measures a gap between search estimates. To understand why a search assigns numbers to positions in the first place, follow the board into the neural evaluator in Episode 9.

[Open the series playlist](../WATCH_PLAYLIST.html)
