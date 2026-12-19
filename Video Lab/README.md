# Mr. Bits Video Lab

<div style="border-left:5px solid #53DDFF;background:#091621;color:#E6F3FF;padding:14px 18px"><strong>The complete series · Ten films inside Mr. Bits</strong><br>Start with a chessboard. Finish with a real game where the engine has less than a second and a half on its clock.</div>

## Watch the series

1. Open the **[ordered playlist](WATCH_PLAYLIST.html)** to watch all ten films in sequence. The series runs **1:23:06**.
2. Already watched through Episode 7? **[Start the final three at Episode 8](WATCH_PLAYLIST.html#episode-08)**. Together they take **4:13**. Choose **Continue to next episode** and press **Play** to watch through the finale.
3. Use the chapter buttons and English captions to revisit a position. Each film also has an illustrated reader guide and an audit where you can inspect the evidence. [Browse the episode library](WATCH_SERIES.html)

| Episode | Film | Duration | Read alongside it |
|---|---|---:|---|
| 01 | [What Makes a Move Good?](WATCH_EPISODE.html) | 17:45 | [Introduction script](story/EPISODE_01_V3_SCRIPT.md) |
| 02 | [The Search That Comes Back](WATCH_EPISODE_02.html) | 16:07 | [Script](story/EPISODE_02_SCRIPT.md) / [source audit](research/EPISODE_02_ENGINE_AUDIT.md) |
| 03 | [The Rules Behind Every Move](WATCH_EPISODE_03.html) | 17:35 | [Script](story/EPISODE_03_SCRIPT.md) / [source audit](research/EPISODE_03_ENGINE_AUDIT.md) |
| 04 | [The Branch You Can Stop Searching](WATCH_EPISODE_04.html) | 9:43 | [Script](story/EPISODE_04_SCRIPT.md) / [source audit](research/EPISODE_04_ENGINE_AUDIT.md) |
| 05 | [Which Move Goes First?](WATCH_EPISODE_05.html) | 7:48 | [Script](story/EPISODE_05_SCRIPT.html) / [source audit](research/EPISODE_05_ENGINE_AUDIT.html) |
| 06 | [The Only Legal Reply](WATCH_EPISODE_06.html) | 5:09 | [Script](story/EPISODE_06_SCRIPT.html) / [source audit](research/EPISODE_06_ENGINE_AUDIT.html) |
| 07 | [One More Depth?](WATCH_EPISODE_07.html) | 4:45 | [Script](story/EPISODE_07_SCRIPT.html) / [source audit](research/EPISODE_07_ENGINE_AUDIT.html) |
| 08 | [Many Workers, One Move](WATCH_EPISODE_08.html) | 1:22 | [Reader guide](story/EPISODE_08_SCRIPT.html) / [worker records](research/EPISODE_08_ENGINE_AUDIT.html) |
| 09 | [What a Position Is Worth](WATCH_EPISODE_09.html) | 1:27 | [Reader guide](story/EPISODE_09_SCRIPT.html) / [network measurements](research/EPISODE_09_ENGINE_AUDIT.html) |
| 10 | [One Game, End to End](WATCH_EPISODE_10.html) | 1:24 | [Reader guide](story/EPISODE_10_SCRIPT.html) / [game evidence](research/EPISODE_10_ENGINE_AUDIT.html) |

## The final three

**08 · Many Workers, One Move.** White has 32 legal moves and the coordinator has 28 workers. Worker five compares a bishop move with a rook move in just over six seconds. Another worker gets one move and takes 56 seconds. Follow the request in one direction and the reply in the other to see why dividing a list evenly can still leave one worker busy long after its neighbours finish. [Watch Episode 8](WATCH_EPISODE_08.html) · [Inspect the worker trace](research/EPISODE_08_ENGINE_AUDIT.html)

**09 · What a Position Is Worth.** Black can move the king or guard a promotion square with a rook. A recorded depth-46 search favors the king. Watch the position light up 16 of the networks’ 782 inputs, then play the two moves. Both exported models prefer the rook. This is a case you can replay to see what the engine risks when it throws away a move on the strength of one prediction. [Watch Episode 9](WATCH_EPISODE_09.html) · [Inspect the measurements](research/EPISODE_09_ENGINE_AUDIT.html)

**10 · One Game, End to End.** With under a second and a half on White’s clock, worker nine receives two bishop moves. Pause and try both. The worker scores, UCI log and game-finished record let you check what the search reported, which move the engine sent and how the game ended. [Watch Episode 10](WATCH_EPISODE_10.html) · [Follow the recorded game](research/EPISODE_10_ENGINE_AUDIT.html)

## Inside Episode 07

Try the two Black captures on the board. The bishop can take White’s queen. The knight can take White’s knight. We gave v3.0 all 41 legal Black moves and let one worker finish depth four. At depth two it chose **Bxd1, +363 centipawns for Black**. At depth four it chose **Nxe5, +141**. The move and score belong to the particular pass that produced them. [Watch Episode 07](WATCH_EPISODE_07.html) · [Read the narration](story/EPISODE_07_SCRIPT.html)

Then try the clock puzzle. With 500 milliseconds left, the worker admits a pass that needs an estimated 405 milliseconds including reserve. With 400 left, it stops. In a separate controlled-clock experiment, the deadline arrived after just **one of 41** root moves had been scored at depth four. That attempt added 1,749 node visits to the record. The worker returned the bishop move from its completed depth-two pass. [Source audit](research/EPISODE_07_ENGINE_AUDIT.html) · [Native worker results](research/episode07_clock_trace.json)

The film runs 284.60 seconds at 1080p30 with four chapters and 84 English caption blocks. [Open the MP4](renders/episode07-v1/Mr_Bits_Episode07_One_More_Depth_Bella_1080p.mp4)

## Inside Episode 06

Pause on the four-piece board in chapter two. A white rook attacks along the back rank, and the black king has nowhere to step. Can another piece save it? Once you find the defense, play White’s reply and decide whether a search that follows captures will see the finish. [Watch the episode](WATCH_EPISODE_06.html) · [Replay the board positions](research/episode06_rules_trace.json)

Chapter three returns to the knight puzzle and runs the same v3.0 C++ kernel twice on the same position after **…Ke7**. At ordinary depth zero its follow-up search returns **+363 centipawns for Black**. Give the regular search one ply and White has a forced mate in one. The knight lands on an empty square. Whether the kernel ever tries that jump depends on which moves it admits at its horizon. [Native measurements](research/episode06_native_trace.json) · [Engineering audit](research/EPISODE_06_ENGINE_AUDIT.html)

The film runs **308.87 seconds** at 1080p30, with 9,266 frames, four chapters and 92 English caption blocks. [Open the MP4](renders/episode06-v1/Mr_Bits_Episode06_The_Only_Legal_Reply_Bella_1080p.mp4) · [Read the narration](story/EPISODE_06_SCRIPT.html)

## Inside Episode 05

Pause when the black pawn and knight both point at e5. Black can take the same knight with either attacker. Would you spend your next second on the pawn capture, the knight capture, or the bishop that can take White’s queen? The film gives all 41 legal Black moves to the original C++ sorters and follows both knight captures through three rankings. [Watch the film](WATCH_EPISODE_05.html) · [Read the narration](story/EPISODE_05_SCRIPT.html)

Under the quick rule, the black knight’s capture comes eighth. Looking two plies ahead moves it to third. At four plies it takes second place, ahead of the pawn. The two previews evaluate 1,672 and 159,391 leaves respectively just to arrange the list. The deeper search that uses the list has its own cost. [Recorded C++ ranks and counts](research/episode05_native_trace.json) · [Engineering audit](research/EPISODE_05_ENGINE_AUDIT.html)

For a final puzzle, play the bishop capture on a chessboard and look for White’s strongest check. At the end of that line, the original generator produces 32 Black candidates. How many of them can actually save the king? The independent rules trace includes each position and its legal replies. Open it after you’ve tried the puzzle. [Legal line and checkmate proof](research/episode05_legal_line.json)

The film runs **7:48** at 1080p and 30 frames per second, with **14,050 frames**, six chapters and 137 English caption blocks. [Open the MP4](renders/episode05-v1/Mr_Bits_Episode05_Which_Move_Goes_First_Bella_1080p.mp4) · [Play the series](WATCH_PLAYLIST.html)

## Inside Episode 04

Try the six-leaf puzzle along with the film. White can secure +30 with one move. Under a different move, Black finds a reply worth +10 for White. A second reply is still face down. Watch the search return to White, then uncover the card afterward to check what the cutoff proved. [Teaching tree and visit orders](research/episode04_teaching_trace.json)

The film then returns to the position after White's knight captured on e5. Black has a bishop attack on the queen. We gave the original C++ kernel **three legal root choices** at a depth of **two plies**, one move for Black and one reply for White. Putting the bishop capture last took **109 leaf evaluations**. Putting it first took **43**. Both runs chose the capture at **+415 centipawns from Black's perspective**. The audit also shows where the original kernel limits the candidate list at greater depth. [Source audit](research/EPISODE_04_ENGINE_AUDIT.html) · [Recorded C++ results](research/episode04_native_trace.json)

The film runs **9:43** in 1080p at 30 frames per second. Its eight chapters and 172 English caption blocks are embedded in the MP4. [Watch with chapters](WATCH_EPISODE_04.html) · [Open the MP4](renders/episode04-v1/Mr_Bits_Episode04_The_Branch_You_Can_Stop_Searching_Bella_1080p.mp4) · [Read the narration](story/EPISODE_04_SCRIPT.html) · [Delivery checks](reports/episode04_v1_delivery.json)

The browser checks exercised all 47 chapter jumps across the four films. With continuous play enabled, the end of Episode 03 played through and Episode 04 began automatically. All four MP4 checksums matched their delivery reports. [Episode player checks](reports/episode04_v1_watch_ui_qa.json) · [Playlist checks](reports/episode04_v1_playlist_qa.json)

## Inside Episode 03

A White knight blocks Black's bishop route toward the queen. White's legal knight capture opens that route without changing the diagonal itself. That distinction anchors the episode: **fixed geometry can be prepared, while current occupancy and chess permissions still require work**.

Short step lists and ordered rays lead into the memory-for-repeated-work trade. Friendly and opposing blockers stop a sliding route differently. The board's picture then gives way to history: castling rights and en passant cannot be recovered from piece locations alone.

Promotion changes identity across two squares. En passant can remove a pawn from a third square. Standard castling coordinates a king and rook across four. The film follows the resulting cells, masks, counters and score obligations, then explains why king safety adds a separate legality question.

The original prepared generator and the later V7 generator appear in separate lanes. **V7 independently generates its candidates; it does not simply consume the original prepared vector.** General king-safety filtering complements valid en passant history and castling transit checks.

The audit also records concrete limitations in the current original source: a retained Black en passant example gives **40 cached cp versus 55 cp after recomputation**, despite an exact return; the original long-castling check rejects a tested case because b1 is attacked even though b1 is not on the king's path. These are documented observations, not engine patches. The film separates forward bookkeeping, restoration and rule permission instead of presenting one passing check as proof of everything.

## Episode 03 files and evidence

- **[Finished MP4](renders/episode03-v1/Mr_Bits_Episode03_The_Rules_Behind_Every_Move_Bella_1080p.mp4)** - approximately **197.86 MB / 188.69 MiB**.
- **[Reader script](story/EPISODE_03_SCRIPT.md)** - 2,480 spoken words and 78 phrase-aligned beats.
- **[Source and rules audit](research/EPISODE_03_ENGINE_AUDIT.md)**, [native output](research/episode03_native_trace.json) and [fixtures](story/episode03_fixtures.json).
- **[Storyboard](story/episode03.storyboard.json)**, [exact cues](story/cues_episode03.json) and [measured timeline](renders/episode03-v1/timeline.json).
- English captions: [WebVTT](renders/episode03-v1/Mr_Bits_Episode03_The_Rules_Behind_Every_Move_Bella_1080p.vtt) / [SRT](renders/episode03-v1/Mr_Bits_Episode03_The_Rules_Behind_Every_Move_Bella_1080p.srt).

The completed MP4 passed full audio/video decoding: **31,659 frames, 1920x1080 at 30 fps, 1,055.3 seconds**, with **thirteen embedded chapters and 284 caption blocks**. Source-including native tests and an independent reference checker cover nineteen retained cases, including legal moves and deliberate rejection examples. They are finite tests, not a universal proof.

Bella's complete narration is supported by the series music bed and **21 causal sound-effect events**. The final master measured **-16.01 LUFS integrated / -1.50 dBTP**. The opening coordinate phrase was recorded clearly as the E-file at rank five; completed narration and ending-word checks passed.

The Episode 03 player passed actual browser checks for all thirteen chapter jumps, all 284 loaded caption cues, Bella and dark-theme metadata, no autoplay, preserved paused/playing behavior, and desktop/mobile layouts. Its links resolve to the ordered playlist, library, introduction and earlier episode.

At the Episode 03 release, the playlist and three-card library passed desktop and mobile checks. All three media checksums matched their completed delivery reports. The checks covered episode order, chapter and caption loading, previous and next controls, and the initially unchecked continuous-play option. The end-of-episode checks used simulated events.

The checks establish file integrity, playback behavior and selected technical facts. Sampled visual inspection and automated speech checks do not substitute for a full human listening/viewing pass or establish artistic superiority over another film.

## Earlier work, preserved

The introduction's three cuts remain available: **[V1](WATCH_EPISODE_V1.html)**, **[V2](WATCH_EPISODE_V2.html)** and **[accepted V3](WATCH_EPISODE_V3.html)**. Their [V1 script](story/EPISODE_01_SCRIPT.md), [V2 script](story/EPISODE_01_V2_SCRIPT.md), narration, scene sources and movies remain intact. Episode 02 also retains its **[stable first-cut player](WATCH_EPISODE_02_V1.html)**.

Development history remains in the [original creative proposal](research/CREATIVE_DIRECTION.md), [silent pilot](renders/pilot/Mr_Bits_Ivory_Circuit_60s_30fps.mp4) and [voice audition player](VOICE_AUDITIONS.html). The [engine fact sheet](research/ENGINE_FACTS.md) provides broader source references; episode audits document the exact examples used by each film.

## Local production and reader exports

These are local video artifacts; no training server is needed to watch them. Keep the watch pages with their lab folders, or open a finished MP4 directly in a video player. The video production work changes no engine behavior.

To rebuild the current episode player, library and ordered playlist after verified delivery:

    python 'Video Lab/scripts/build_series_episode.py' --profile 'Video Lab/config/episode10_v1.json'

To rebuild only the ordered playlist from completed deliveries:

    python 'Video Lab/scripts/build_series_playlist.py'

Markdown sources and their reader HTML stay together. From the workspace root:

    python tools/docs_html.py 'Video Lab'
    python tools/docs_html.py --check

Every completed cut retains its narration, timing alignment and render assets. New revisions use fresh output paths; credentials and private account reports are not embedded in reader pages.
