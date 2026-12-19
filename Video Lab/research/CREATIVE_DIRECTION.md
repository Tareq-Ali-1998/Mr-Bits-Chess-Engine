# ♟️ Mr. Bits — creative direction for the first 15 minutes

<div style="border-left:5px solid #B77918;background:#FFF3DB;color:#5A411B;padding:12px 16px"><strong>Preserved V1 direction - Ivory Circuit.</strong> This proposal records the earlier ivory direction. The <a href="../story/EPISODE_01_V2_SCRIPT.html">V2 dark motion cut</a> and <a href="../story/EPISODE_01_V3_SCRIPT.html">V3 expanded teaching cut</a> remain alongside it. See the <a href="../WATCH_EPISODE.html">latest film</a>. The proposal below is development history, not current production guidance.</div>

<div style="border-left:5px solid #2B59FF;background:#EDF1FF;color:#18244A;padding:12px 16px"><strong>Working direction:</strong> make the viewer care about one decision, then let that same decision reveal the engineering beneath it. The board remains our visual anchor while we move between a chess move, its bits, its state changes and its search tree.</div>

**Status:** creative development, 1 December 2026. The creator has chosen **English**, **curious programmers with chess explained as needed**, and **third-person narration focused on Mr. Bits**. The project is a C++ chess engine; the film is not a C++ language tutorial. A bespoke ElevenLabs channel voice is being designed and auditioned separately. The identity remains a direction to review in a pilot. Reference-video observations come from the separate sampling task, not from assumptions in this document.

## The emotional promise

The opening question is personal and understandable: **“Can you code a chess engine?”** A friend asked it while the creator was doing competitive programming beside him. The answer grew into years of returning, learning, rewriting and removing repeated work.

The film's dramatic question should follow naturally: **how can a program explore so many possibilities without spending the same effort again and again?** We answer that question through visible transformations. Each optimization solves a problem the audience has just felt.

The central image is **one board exploring many futures, returning intact after every attempt**. The make/search/unmake loop is the hero. The creator explicitly identifies this flow as the part he is proudest of; it earns the longest continuous explanation.

The intended takeaway is specific: “I understand why these small representation choices matter when they repeat throughout a search.” Pride comes from the evidence and the visual explanation, rather than a stream of superlatives.

## Three possible visual worlds

| Route | Character | Strength | Production tradeoff |
|---|---|---|---|
| **A · Ivory Circuit — recommended** | Warm ivory, graphite chess pieces, cobalt data paths, restrained brass detail | Personal and welcoming; readable bits and diagrams; a distinctive identity can carry both the story and the mathematics | Requires careful restraint so it feels crafted rather than like presentation slides |
| B · Midnight Workshop | Deep blue-black, porcelain pieces, copper traces, soft pools of light | Intimate engineering atmosphere; strong depth and dramatic opening shots | Dense technical labels need particular attention to contrast and small-screen readability |
| C · The Living Notebook | Cream drawing surface, ink diagrams, hand-drawn annotations that resolve into exact geometry | Closely connects the competitive-programming story to discovery and iteration | Handwritten flourishes can reduce precision if they spread into data or code |

### Recommended identity: Ivory Circuit

Use a light, architectural stage with enough warmth to make the story feel human. Give the engine a recognisable motif: **four fine coordinate lines becoming a 16-cell move ribbon**. Reuse that motif in chapter transitions, lower thirds and the end card.

| Meaning | Color | Other cue, so meaning survives grayscale |
|---|---|---|
| Background | Ivory `#F5F1E8` | Broad, uncluttered negative space |
| Pieces, ordinary labels | Graphite `#14202B` | Solid silhouette and clear type hierarchy |
| Current move / active path | Cobalt `#2B59FF` | Continuous line and a moving cursor |
| Saved state / restoration | Teal `#0B8F83` | Brackets and a returning-arrow symbol |
| Bound / reusable knowledge | Brass `#B77918` | A horizontal threshold bar and explicit number |
| A branch ended by a cutoff | Muted rose `#B84B61` | Dashed termination and a small stop mark |

White and Black remain piece identities, not good and bad. Cobalt always means the active exploration path; it must never switch midway to mean “White is winning.” Avoid assigning separate arbitrary colors to every topic.

Typography should use a calm humanist sans for narration labels and a crisp monospaced face for bit fields, coordinates and scores. Existing Segoe UI/Consolas are suitable prototype fallbacks. Final font files and their redistribution terms belong in the asset manifest before delivery. No license approval or font download is implied by this proposal.

## The 900-second lesson arc

The current draft uses twelve chapters totaling exactly **15:00**, with **1,931 spoken words**. These are editorial targets, not measured voice timings. The detailed third-person narration is in [Episode 01 script](../story/EPISODE_01_SCRIPT.md) and its [storyboard](../story/episode01.storyboard.json).

| Time | Chapter | Visual purpose |
|---|---|---|
| 00:00-01:05 | A decision hidden inside a board | Hold a correctly oriented board; one candidate route opens into possible replies. |
| 01:05-02:15 | Why another ply changes the problem | Animate e2e4 and the legal reply c7c5; label alternating levels as plies. |
| 02:15-03:40 | What is there, and where is it? | Lift a grid square into a byte tile; highlight type and color fields, then return it to the board. |
| 03:40-04:55 | A move in sixteen bits | Pull four coordinate labels from e2e4 into four groups of three cells. |
| 04:55-06:05 | Prepare geometry once | Show a knight's fixed jumps from one square; stamp them onto a preparation card. |
| 06:05-08:10 | Borrow a future, then return it | Settle on one validated capture position; retain a teal parent bracket throughout. |
| 08:10-09:25 | Update what changed | Reveal two running balance panels beside the board: engine and opponent. |
| 09:25-10:45 | The opponent gets a vote | Build a small alternating tree using explicit engine/max and opponent/min labels. |
| 10:45-12:05 | A reason to stop | Pin the root's known4 to a brass threshold bar; begin the second branch. |
| 12:05-13:20 | Order the work, respect the clock | Reorder the same toy leaves and replay the proof; reveal earlier cutoffs without changing leaf values. |
| 13:20-14:25 | One search unit in a larger system | Pull outward from the single Kernel to the controller, upstream Lichess adapter and platform. |
| 14:25-15:00 | The next questions | Show a compact timeline: original custom engine, then later search/neural/tooling experiments. |

### Why this order works

First establish purpose; then make the cost of search tangible. Representation becomes an answer to that cost. Precomputation leads into avoiding repeated work; reversible state leads into recursion; recursion makes bounds understandable. The architecture appears after the audience knows what work a worker actually performs.

The first 15 minutes should explain a coherent mechanism. A short architectural overview and threading teaser meet the request to introduce the system without taking time away from the single-thread mental model. Detailed worker scheduling, neural training and code walkthroughs deserve subsequent chapters.

## The first 90 seconds - engine first, story in context

The narration now speaks about **Mr. Bits**, never as though the synthetic narrator created the engine. Start with the decision inside the board. The friend's challenge provides a short human origin, then the explanation returns to the engine.

| Time | Picture and motion | Narration intention | Sound |
|---|---|---|---|
| 00:00-00:15 | A still board opens into a candidate and its possible replies. | A quiet position contains many competing futures. | Restrained piece tap and a sparse theme. |
| 00:15-00:31 | A coordinate line becomes the compact Mr. Bits motif, while the board stays visible. | Identify Mr. Bits as a C++ chess engine and introduce representation, exploration and return. | Music supports the identity without a trailer blast. |
| 00:31-00:50 | Brief abstract chess/programming split; the friend's challenge appears. | Third-person origin: a competitive programmer was asked whether he could build a chess engine. | Give the question a short breathing space. |
| 00:50-01:05 | Return to one board and several translucent futures; establish the parent-state bracket. | Introduce the central problem of exploring without retaining a full board for every future. | Resolve the opening phrase cleanly. |
| 01:05-01:23 | Animate e2e4 and the legal reply c7c5 with alternating side-to-move labels. | Explain a ply: one move by one side. | Quiet action-confirming taps. |
| 01:23-01:30 | A visibly labelled toy tree begins to expand beyond the frame. | Lead into the multiplication of possible continuations. | A forward-moving phrase, then space for explanation. |

These are editorial picture cues. Final animation must follow the measured approved narration. Preserve complete final phonemes, never overlap narration clips, and leave an audible end-of-utterance tail. The full script's audio contract is authoritative.

## The make/search/unmake hero sequence

Use one legal capture as a continuous shot. The board is never replaced by a decorative transition during this explanation.

```text
Parent position
  ├─ small saved-state rail: the information needed for restoration
  ├─ make the candidate move
  │    └─ descend into a possible future
  └─ return, restore, verify: parent position recovered
       └─ try the next candidate
```

Keep the parent state's teal bracket fixed in space. Make a change in cobalt. As recursion descends, only the current path receives full opacity; waiting siblings become quiet outlines. On return, animate restoration as an explicit state transition, not a movie rewind. This teaches the mechanism: a saved value is restored because the algorithm retained it.

For each mutation, synchronize the piece movement with the corresponding changed square, occupancy bit and running-score contribution. Introduce one layer at a time. Once the viewer understands an ordinary capture, show compact en-passant, promotion and castling follow-ups to establish that restoration must cover the whole state.

The exact undo payload must follow the engine version shown. The original Kernel saves and restores information around `MakeChanges`/`ReturnChanges`; the later v3.0 position helper uses touched-square guards. Do not silently attribute the later guard implementation to the original code.

## Motion and clarity rules

- **Give every transformation a reason.** A square becomes a bit because it represents that square; a move becomes a ribbon because those bits encode that move. Preserve spatial correspondence.
- **Use the board as an orientation anchor.** Keep White at the bottom and `a1` dark. If the view changes, show an explicit orientation cue. Never mirror chess coordinates for composition.
- **Make chess motion legal.** Validate every scripted move with a rules library. Animate castling's two pieces, the en-passant captured square and promotions explicitly. A knight may follow an expressive curve, but lands on its actual legal destination.
- **Keep code readable and purposeful.** Introduce a short verified excerpt only after the viewer has understood its visual mechanism. Code can annotate the proof; it should not become background texture pretending to explain it.
- **Let the eye finish before the next sentence begins.** After a new bit layout, a restored state or a cutoff, hold the image long enough for the viewer to inspect it. Use narration timing to place these holds.
- **Keep the camera steady during reasoning.** Gentle repositioning can introduce a scale change. A settled view should carry the actual explanation. Avoid continuous drifting, unnecessary board spins and text sliding under narration.
- **Use shapes and labels with color.** A bound needs a number and a threshold bar. A cutoff needs an explicit branch termination. Color alone is insufficient.
- **Design captions as part of the frame.** Reserve a consistent lower safe area, keep equations above it, and provide both timed subtitles and a clean master.

Motion durations are starting points, not fixed recipes: roughly 0.3–0.5 seconds for a small emphasis, 0.6–1.2 seconds for a meaningful object transformation, and several seconds for an explanatory state. Ease into positions naturally, then stop completely when the viewer needs to read.

## Narration, pacing and music

The creator wants a **bespoke channel voice** designed through ElevenLabs, rather than an assumed generic stock narrator. Aim for calm confidence, curiosity and affection for the engineering. Use third-person, engine-focused English with clear pauses around new terms. Accent and vocal character should follow the actual auditions. Do not infer them from the creator's location or clone a real person's voice without that person's explicit permission.

Start the script around **1,800–2,000 words**, then adjust to measured narration and actual visual holds. Fifteen minutes is a duration contract, not a word-count guarantee. Generate and review short sections before committing a full soundtrack. Keep a pronunciation sheet for Mr. Bits, alpha-beta, en passant, minimax, bitmask, UCI, and the creator's name if used.

Prepare an audition using the same two short passages for each candidate: the personal opening and a technical make/unmake paragraph. Listen for warmth, intelligibility, unnatural stress, number handling and whether the voice can explain a bound without sounding like a trailer.

Music should carry continuity underneath the explanation and step back for reasoning. A small original or properly licensed theme can recur at the opening, the restored board and the ending. Sound effects should confirm actions sparingly. A 15-minute soundscape of clicks becomes tiring quickly. Keep voice, music and effects on separate stems; final loudness and intelligibility should be measured and auditioned across headphones, laptop speakers and a phone.

## Accuracy that protects the story

<div style="border-left:5px solid #B77918;background:#FFF6E5;color:#64420B;padding:12px 16px"><strong>Make the accomplishments concrete.</strong> Show compact moves, occupied-bit traversal, reused tables, reversible state and saved repeated work. These are strong engineering ideas without calling the engine memory-free or universally faster than every other engine.</div>

The bit ribbon can follow the repository's verified four-coordinate layout: twelve coordinate bits and a four-bit move tag. Exact special-move values and bit-to-square mapping should come from the separate source audit before animation is locked.

The tree may use a toy branching factor to illustrate growth, but label it as a toy assumption. A displayed node counter, elapsed time or speed comparison must come from a recorded run with a stated position, version, hardware and time budget. Do not animate an invented benchmark as though it was measured.

The user reports roughly 2000-rated play in several Lichess bot time controls. Verify the public profile and capture date before using a rating graphic; do not infer a higher human rating from a bot-pool number. Opening assistance can be described accurately without claiming an unassisted benchmark. The current testing-only endgame handoff need not become a feature in this conceptual intro, and its omission must not turn into a false claim that the displayed integrated run has no assistance.

Credit the original C++ engine as the creator's own engineering. The current README distinguishes later AI-assisted refactoring, neural infrastructure, tooling and documentation. The architecture scene should likewise credit the upstream Lichess bridge and Stockfish rather than presenting them as custom engine code. The later neural and v3.0 search additions are a distinct historical layer.

## Deliverable direction

The proposed final frame is **16:9**, with a high-quality master and a smaller review copy. Lock resolution and frame rate only after a short render proves text readability, chess-piece quality, camera movement and render cost. A pilot should be finished enough to judge the actual visual identity and voice; it should use the same production pipeline as the full intro.

Before a full 15-minute render, review: the opening hook, one difficult reversible-state passage, and one alpha-beta passage. These three samples test emotion, visual mechanics and explanation. Then assemble the complete timed storyboard, generate approved narration, and render the full intro from its scene manifest. A polished opening cannot compensate for eleven unclear minutes in the middle.

### Source basis for this proposal

- [Project story and original engineering](../../README.md): the friend's challenge, 2022–2023 start, compact moves, occupancy masks, make/unmake, parallel history, and authorship distinction.
- [How v3.0 thinks](../../lichess-bot-master/engines/Kernels/v3.0/HOW_V3_0_WORKS.md): legal/Q foundation, actual ordering policy, incremental restoration, neural evaluation, clock behavior and limitations.
- A separate source audit is checking the original Kernel's exact implementation; production facts must follow that audit rather than treating this creative proposal as a technical specification.
