# Episode 07 · One More Depth?

**4:45 · Four chapters · Narrated by Bella · English captions**  
[Watch Episode 07](../WATCH_EPISODE_07.html) · [Open the playlist](../WATCH_PLAYLIST.html)

A bishop can take White’s queen. A knight can take White’s knight. On the board from Episode 6, v3.0’s choice between those two captures changes when it completes a deeper pass. Follow one search worker, then try its clock calculation with two different amounts of time remaining. [Engineering audit](../research/EPISODE_07_ENGINE_AUDIT.html) · [Recorded kernel results](../research/episode07_clock_trace.json)

## 1. A move in hand

You're playing Black. A bishop can take the white queen. A knight can take the white knight in the center. You've looked at both and have a favorite. You look again, but the first move sends you down a long line. The clock rings before you get back to the second move. Which answer do you trust?

Put the clock beside the board. Mr. Bits gives one kernel worker a time allowance and a list of moves to compare. Two arrows are lit here. There are forty one legal choices on this board. Some lead to a quiet position. Others begin a fight that takes the worker much longer to settle.

Version three point zero starts at depth two. A move by Black and a reply by White make two plies. The tactical follow-up from last episode can keep a line going. Once the worker finishes its assigned list in time, it puts away the move, the score, and the depth together.

Return to the same board and allow four plies. Black gets to answer White, and White gets to answer back. The worker searches from the root again. While the new comparison is running, the answer from depth two stays available. Let's try it on those two captures.

## 2. When the favorite changes

For this experiment we gave one worker all forty one moves and asked it to finish depth four with its clock limit switched off. Same pieces, same side to move. That lets us see what the worker would have in hand if it stopped after the first pass or finished the second.

At depth two, the bishop takes the queen. The worker scores that choice at plus three hundred and sixty three centipawns for Black. Its first pass visited four hundred and eighty nine positions. Write the bishop move and score beside depth two. That card is complete.

At depth four, watch the other arrow. The black knight takes the white knight instead. That choice scores plus a hundred and forty one for Black. Those numbers belong to different depths. The worker keeps the knight move because it won the new comparison, even though the earlier card carried a bigger number.

The second pass made fifteen thousand eight hundred and thirty three visits. Count both passes and you get sixteen thousand three hundred and twenty two. A position can be visited more than once. In a timed game the worker must decide whether it can afford another pass before it knows how big that pass will be.

## 3. Would you start another pass?

Suppose the worker has a one second budget. Here are two example readings from its clock. An earlier pass took twenty milliseconds. The one that just finished took eighty. At that rate, how much time would you set aside for the next pass?

Eighty divided by twenty gives a growth factor of four. Multiply eighty by four and the forecast is three hundred and twenty milliseconds. The code adds a quarter for uncertainty, bringing that to four hundred. It wants five milliseconds in reserve. That puts the bar at four hundred and five.

Slide the clock to halfway through the second. Five hundred milliseconds remain, and the worker needs four hundred and five. It starts another pass. Now give it those same two readings with only four hundred milliseconds left. Five milliseconds short. This time it sends back the answer it already has.

There's another reason to stop. Once eighty percent of the allowance has elapsed, this version stops starting deeper passes, even if the last one was cheap. For the first forecast it has just one reading and uses a growth factor of sixteen. After that it uses the measured growth, bounded between two and sixty four.

## 4. What the worker sends back

A forecast can be wrong. A reply can open a whole line of captures that the last pass never had to settle. We wanted to see exactly what the worker would send back if time ran out, so we tested a copy with a clock we could control.

We let depth two finish. At depth four, one root move had been scored when we made the clock reach its deadline. The interrupted pass still got a row in the record, with its time and work. Look for its move and score. Those two fields are absent.

If an earlier pass finished, its move, its score and its depth travel together. If time expires during the very first pass, there's no completed depth to report. Then the worker sends an empty move, an empty score, and depth zero. Its caller can tell the difference.

Put the two runs side by side. Stop the second comparison early, and the worker sends back the bishop capture from depth two. Let depth four finish, and it sends the knight capture. Both answers came from this same board. What happens when several workers hand back moves of their own?
