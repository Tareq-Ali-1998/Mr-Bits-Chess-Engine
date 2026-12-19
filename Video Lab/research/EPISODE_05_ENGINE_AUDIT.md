# Episode 05 · Which move deserves the first look?

Black has **41 legal moves** on the episode board. A pawn and a knight can capture the same white knight on e5. The original Mr. Bits Kernel's cheapest ordering puts the pawn second and the knight eighth. Give the engine four plies to order the list and the knight climbs to second. One move keeps first place throughout, and White can force checkmate against it.

Play `1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 Nc6 5. Nxe5` to reach the position. In every table below **Black is the engine**. A *ply* means one player's move. A *probe* here is a short search used to decide which move to examine first in a later search. [Native trace](episode05_native_trace.json) · [Legal board states and moves](episode05_legal_line.json)

## 🟠 A guess you can calculate by hand

For an ordinary move, the Kernel reads the attacker's source and destination bonuses from its piece-square table. Their difference gives the square term. For a capture, it adds twice the captured piece's value minus twice the attacker's value. A pawn is 100, a knight or bishop 300, and a queen 900. The result is a **priority key**. The sort can calculate it directly from the unchanged board.

| Black candidate | Capture term | Source → destination table values | Priority key | Rank of 41 |
|---|---:|---:|---:|---:|
| Bishop g4 takes queen d1 · **Bxd1** | 2 × (900 − 300) = 1,200 | 5 → −10 | **1,185** | 1 |
| Pawn d6 takes knight e5 · **dxe5** | 2 × (300 − 100) = 400 | 0 → 20 | **420** | 2 |
| Knight g8 develops to f6 · **Nf6** | 0 | −40 → 10 | **50** | 3 |
| Pawn d6 advances to d5 · **d5** | 0 | 0 → 20 | **20** | 5 |
| Knight c6 takes knight e5 · **Nxe5** | 2 × (300 − 300) = 0 | 10 → 20 | **10** | 8 |

The knight's key of 10 ties four other candidates. The C++ sorter orders pairs by descending key and then by descending packed move number. That second comparison puts **Nxe5** eighth. The encoded number settles a tie mechanically. It carries no claim about which tied move plays better.

Special move tags receive fixed keys in this implementation. A queen promotion gets 1,000, knight and rook promotions 500, a bishop promotion 300, en passant 250, short castling 175 and long castling 150. The 41 roots here all have the ordinary move tag. For **m** candidates, the cheap pass computes **m** keys, uses **O(m log m)** comparison work and allocates **O(m)** auxiliary space. [Kernel.cpp, function `SortTheMovesWithMySimpleHeuristic`](../../lichess-bot-master/engines/Kernel.cpp)

## 🔵 Pay for a reply

The next sorter first applies the cheap order. For each candidate it makes the move, calls `MagicForIterativeDeepening` with the opposite side to play, restores the position and records the returned score. Each candidate starts with its own full alpha–beta window. The engine's side wants a larger score. Its opponent wants a smaller one. Equal search scores fall back to the packed move number, descending at the engine's turn and ascending at the opponent's turn.

| Black candidate | Cheap rank | Two-ply score for Black | Two-ply rank | Four-ply score for Black | Four-ply rank |
|---|---:|---:|---:|---:|---:|
| Bxd1 | 1 | +415 cp | 1 | +185 cp | 1 |
| dxe5 | 2 | −135 cp | 2 | −195 cp | 3 |
| Nf6 | 3 | −425 cp | 4 | −525 cp | 9 |
| d5 | 5 | −455 cp | 6 | −420 cp | 4 |
| Nxe5 | **8** | **−145 cp** | **3** | **−130 cp** | **2** |

What did White actually do in the two-ply comparison? After either capture on e5, White's unique minimizing reply was **Qxg4**, taking the bishop that Black had left exposed. The two Black recaptures were only ten centipawns apart at this horizon. After **Bxd1**, White's minimizing reply was **Nxc6**, scoring +415 for Black. A centipawn is one hundredth of a pawn on this evaluator's scale.

Scoring all 41 candidates cost **1,672 leaf evaluations** at two plies and **159,391** at four. The original helper counted 1,713 and 172,088 visits respectively, including those leaves. These totals cover the ordering probe alone, with the original generator inside every branch. The experiment supplied all 41 legal roots together. A live game can divide that initial list among workers. [Per-candidate scores, counts and reply witnesses](episode05_native_trace.json)

## 🟣 Where the original Kernel draws the line

| Remaining plies inside `Magic` | Order used | How many candidates continue before alpha–beta? |
|---|---|---|
| 1 | Generator order | All |
| 2–3 | Cheap priority key | All |
| 4–5 | Two-ply ordering probe | All |
| 6 | Four-ply ordering probe | Up to four |
| 7–8, 9–10, 11–12, … | Four-, six-, eight-ply probe, … | Up to four |

At six remaining plies the code sorts, then removes candidates from the back until at most four remain. On the full episode list that policy would keep **Bxd1, Nxe5, dxe5 and d5**. Taking four immediately after the cheap pass would instead keep **Bxd1, dxe5, Nf6 and Nge7**. The difference decides whether the knight capture on e5 ever reaches the later search. Alpha–beta can close a branch when the bounds settle the decision. A fixed four-move limit can drop a candidate before that evidence exists.

The worker root has a separate switch. It starts with the cheap sort even at depth one. Depths four and five request a two-ply probe. Depth six probes four plies and caps the list, the explicit depth-seven branch probes four with no cap, and depth eight probes six and caps the list. Higher default depths apply the even-depth formula used inside `Magic` and cap the list. The normal outer loop actually runs **2, 4, 6, 8, …**. Each worker receives its own share of the initial root moves, so its four survivors belong to that share. The original file also defines neural ordering helpers. These active paths use the hand-coded key and the shallow search. [Kernel.cpp, functions `Magic`, `GetBestMoveAndItsScoreToInitializeProcessHandler` and `RunIterativeDeepening`](../../lichess-bot-master/engines/Kernel.cpp) · [Root distribution in Chess State.hpp](../../lichess-bot-master/engines/Chess%20State.hpp)

## 🟢 Why taking the queen still loses

After **5…Bxd1**, White can choose **6.Bxf7+!**. Black has precisely one legal reply, **6…Ke7**. White's other knight now jumps from c3 to d5 with **7.Nd5#**. The checking knight attacks e7, and Black has zero legal replies. The forcing continuation begins with White's choice to play Bxf7+.

| Position reached | Original generator's candidates | Legal replies | Original static evaluation for Black |
|---|---:|---:|---:|
| After 5…Bxd1 | 41 | 40 | +715 cp |
| After 6.Bxf7+ | 37 | **1** | +615 cp |
| After 6…Ke7 | 40 | 39 | +615 cp |
| After 7.Nd5# | 32 | **0** | +605 cp |

At the two-ply horizon White compares +415 after Nxc6 with +615 after Bxf7+ and takes the smaller number. With four plies the original probe still places the queen capture first. Its generator can include replies that leave a king in check, and its ordinary horizon reads the material and square totals. A longer probe still inherits those choices. The bishop move demonstrates exactly what a priority ranking tells a reader about the implementation, and how far that evidence extends. [Rules-verified continuation and FEN for every frame](episode05_legal_line.json) · [Original generator counts and static scores](episode05_native_trace.json)

## Reproduce the evidence

The harness compiles the project's original Kernel into a separate test program. It compares all three complete sorted vectors with their reconstructed scores and checks that the board, move counters, masks, evaluation totals and game history return to the parent position. It independently sums the individual probes and checks the counts against the native sorting call. The Python checker replays the game, compares every root with python-chess, and verifies the unique reply and checkmate on the final line.

From the repository root on Windows, use a MinGW C++17 compiler and Python with the `chess` module. The recorded rules run used `chess` version 1.10.0.

```powershell
g++ -std=c++17 -O2 -static-libgcc -static-libstdc++ 'Video Lab/research/episode05_kernel_trace.cpp' -o 'Video Lab/.tools/episode05_kernel_trace.exe'
python 'Video Lab/scripts/verify_episode05_ordering.py' --native-exe 'Video Lab/.tools/episode05_kernel_trace.exe'
```

Original `Kernel.cpp` SHA-256 at capture was `79afa02d4216712b5d53327c21c54e0756c4519bd8757be64a158c2e6e1b2a5a`. [Native harness](episode05_kernel_trace.cpp) · [Independent rules checker](../scripts/verify_episode05_ordering.py)
