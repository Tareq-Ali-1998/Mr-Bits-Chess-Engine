# Episode 04 · The Branch You Can Stop Searching

**9:43 · Eight chapters · Bella · English captions**  
[Watch Episode 04](../WATCH_EPISODE_04.html) · [Play the series in order](../WATCH_PLAYLIST.html)

White chooses among three moves in a small teaching tree. One Black reply can rule out a move while another reply stays hidden. Later, the film returns to the position from Episode 3, where Black can take the queen, and measures how many leaves the C++ kernel evaluates when that capture comes first or last.

The animation uses six invented scores. Follow the choices once with the search, then turn over the last card to check its answer. Each section below follows Bella's narration. [Read the engineering audit](../research/EPISODE_04_ENGINE_AUDIT.html)

## 1. One reply can be enough

Suppose you have a move you would be happy to play. You look at a second move, and your opponent has an answer that would make you regret switching. How many of their other answers do you need to see before you go back to your first choice?

Give White three moves to choose from. Call them A, B, and C. After each move, Black has two replies. Each path stands for a possible line of play. We've given the six resulting positions simple example scores so you can follow the whole search in your head.

Read every number from White's side of the board. A hundred centipawns is one pawn unit on this scale. A positive number favors White. Black would like the number to fall. Keep that same measuring stick even when the turn passes from one player to the other.

For this little tree, looking ahead ends after Black replies. Each endpoint is called a leaf. An exhaustive search would ask for the score at all six leaves. Let's leave the numbers covered until the search actually visits them. Pay particular attention to the second reply under B.

## 2. Who gets to choose the reply?

Start with A. For a moment, follow just that move down from the top. The next fork belongs to Black. This change of hands is easy to miss in a diagram. White can choose to enter this branch. Once White has committed, Black gets to decide how the branch ends.

Black's first reply leaves White with plus thirty. At the bottom of the drawing, thirty is simply the score of this one position. Follow it up one level. Now it says something about Black's options. Black already knows a way to hold White to thirty.

The other reply leaves White with plus fifty. If White could pick the ending, fifty would be lovely. Black has a choice, though. Looking at both replies, Black takes the smaller number. Cover the fifty again with your hand. Its presence never persuaded Black to give up the thirty.

We can write plus thirty beside A itself. Both of Black's replies have been counted, so this number is exact for A in our example. Working this way, taking the smaller score on Black's turn and the larger on White's, is called minimax.

## 3. Carry one number into the next branch

Come back up to White's turn. The entire little calculation under A has bought White an option worth thirty. White could choose A right now. Whatever turns up under B or C, the best choice among all three is already worth at least that much in this tree.

Put a marker at plus thirty. Its name is alpha. Here it records the floor White has established by examining A. It stays on the drawing when the search walks into B, because the option to choose A still exists back at the fork.

Inside B, it is Black's turn again. Read the marker as a question from the parent. Can Black find any reply here that holds White to thirty or less? One such reply would settle White's decision about switching to B, even while another reply still sat under its cover.

There is a second marker called beta. At this fork it tracks a ceiling on what Black will let White get from B. Before the first reply has been inspected, the search starts with that ceiling wide open. Watch what happens to the distance between the markers when one number appears.

## 4. The reply under the cover

Turn over Black's first reply under B. Plus ten. The old move, A, still gives White thirty. If White switches to B in the hope of something better, Black can choose the reply we just saw and hold White to ten. That single reply is enough evidence.

The sign beside the ten matters. B is worth at most ten. Imagine its covered reply is wonderful for White. Black can still choose ten. Imagine instead that the covered reply is even stronger for Black. That only makes B less attractive to White. Try inventing a number that could rescue B.

Move beta down to ten. Alpha is still at thirty. When beta is less than or equal to alpha, the search can break out of the loop over the remaining replies here. That's the alpha-beta cutoff. The search leaves B's second card face down and goes back up.

What should White write down for B? At most ten. Writing exactly ten would claim more than the search learned. We have enough information to keep A ahead of B. Leave the cover where it is. There is another White move to examine, and it could still change the decision.

## 5. Choose the move, then check the hidden card

White tries C. Its first reply gives plus sixty. Work the same test before uncovering anything else. Black can hold White to sixty, but White's other option gives thirty. A ceiling of sixty still leaves room for C to be better. This time, the search needs Black's other reply.

Black's second reply gives plus forty-five. Black compares the two available endings and chooses forty-five over sixty. With both replies accounted for, C is worth exactly forty-five. White's best option has improved, so the alpha marker can rise from thirty to forty-five.

White chooses C. Count the leaf scores the search requested. Two under A. One under B. Two under C. Five in all. The winning move and its value are settled for this tree, while one score is still covered. Now we can check that claim from outside the search.

Lift the last cover. Black's second reply under B was minus eighty. The full calculation gives A thirty, B minus eighty, and C forty-five. White still chooses C. Notice that the search got the decision right while keeping an honest upper bound of ten for the branch it left early.

## 6. What changes when the best candidate comes first?

Keep the six scores exactly where they were and start over with a fresh set of markers. This time inspect C first, then A, then B. The order in which White investigates its moves is ours to choose. Black still has precisely the same two replies under each one.

C takes two leaf evaluations again. Black chooses forty-five over sixty, just as before. This time the return from C gives White a floor of forty-five before either of the competing moves has been examined. Think back to the first Black reply waiting under A.

Thirty. With forty-five available elsewhere, that first reply rules A out. Under B, ten rules B out as well. Two scores to establish C, one to dismiss A, one to dismiss B. Four leaf evaluations find the same winning move and the same score as the first pass.

Try a less fortunate order. B first, then A, then C, with the reply order unchanged. White's first floor is minus eighty. Then A really does improve it to thirty. Then C improves it to forty-five. All six leaves are visited. The earlier discovery of a strong alternative is what saved work.

## 7. Find the same decision in the C++ kernel

In the original Mr. Bits kernel, follow the recursive function called Magic. Its score is measured from the engine's side. At an ordinary depth limit, it subtracts the opponent's score from the engine's score. White played the engine in our drawing. With Black as the engine, Black would be the player trying to raise that number.

For one candidate, Magic saves the fields it needs and changes the working board. It calls itself with one less level to search, the other side to move, and the current alpha and beta. When that call comes back, it restores the saved masks and scores and undoes the changes to the board.

Only then does the caller use the returned score. On the engine's turn it keeps the larger result and raises alpha when it can. On the opponent's turn it keeps the smaller result and lowers beta when it can. If beta has reached or fallen below alpha, the loop stops trying siblings here.

The root code records whether a move's score improved the incoming bound. Let's run that code on the board from Episode Three, just after White's knight capture. Black is the engine. Give it three legal choices and a depth of two. Try the knight capture first, the pawn capture second, and the bishop taking the queen last. The kernel evaluates a hundred and nine leaves. It chooses the bishop capture, with a score of plus four hundred and fifteen for Black.

## 8. Two ways a branch can disappear

Reset the very same position. Put that bishop capture first and keep the same three choices, depth, and scoring code. This time the kernel evaluates forty-three leaves. It records two cutoffs and again picks the bishop capture at plus four hundred and fifteen for Black. The counts come from those specific runs. Searching further could change the decision.

In the original Magic function, at six levels remaining, another decision happens before the main child loop begins. The kernel uses a four-level search to help order the candidates. If more than four remain, it pops moves from the back of the list until four are left.

For a move removed at that stage, the deeper comparison never gets a chance to show what an opponent could do. A shallow ordering can underrate a move. The guarantee we just worked through applies to alpha-beta on the same tree with the same leaf scores. Changing which candidates enter the tree changes that question.

Go back to the face-down card and leave it there this time. White can get thirty from A. Black can hold B to ten or less. C is worth forty-five. If a friend asks what was on the covered card, the search can give a better answer about its job. It can show exactly why White could choose C before anybody turned that card over.
