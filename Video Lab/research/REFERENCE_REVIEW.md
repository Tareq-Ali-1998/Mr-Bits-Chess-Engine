# Reference film review: what to carry forward, what to surpass

<div style="border-left:5px solid #2B59FF;background:#EDF1FF;color:#18244A;padding:12px 16px"><strong>Scope:</strong> this is a sampled visual review of the supplied Sentinel-Core tutorial, not a review of its entire film. Three two-minute windows were extracted, their frames inspected, and three short motion sequences examined as filmstrips. The reference audio has been extracted and measured, but it has not been listened to or transcribed in this review.</div>

## The reference we actually inspected

| Item | Observed value |
|---|---|
| Source | `Claude Example Video - Sentinel-Core v2.0 - Video Tutorial v1.mp4` |
| Total duration | **1:24:19.77** |
| Picture | **1920 × 1080**, H.264, approximately **29.94 fps** |
| Audio stream | AAC, 48 kHz, stereo, approximately 192 kb/s |
| Embedded chapters | None reported by FFmpeg's metadata probe |
| Sample windows | **00:00–02:00**, **28:00–30:00**, **56:00–58:00** |
| Sample coverage | **360 of 5,059.77 seconds**, approximately **7.1%** |
| Visual inspection | 36 ten-second survey frames, 48 half-second motion frames, three full-resolution detail frames |

No frames outside those three windows were required. FFmpeg decoded only the selected media ranges for the proxies and audio; the separate container probe read metadata. The dense filmstrips cover **00:08–00:16**, **28:20–28:28**, and **56:20–56:28**. Their last saved frames are at 15.5, 1,707.5 and 3,387.5 seconds respectively.

The original is an **84-minute technical tutorial**, so its pace should not be copied wholesale into a 15-minute introduction. This review does not judge its other 78 minutes.

## What makes the reference work

The design is coherent: a near-black navy stage, teal and violet light fields, occasional warm gold, glass-like panels, bold white headings, and monospaced technical values. A small chapter marker stays at the upper left and project branding stays at the upper right. The viewer can recognize a new section without learning a new layout language.

The film also does more than move text onto a slide. Objects progressively build into a mechanism. Names split into tokens, keys travel toward a dictionary, individual ingredients fill a score, and those ingredient scores feed a larger result. Those are useful teaching moves because the animation has a causal role.

### Opening: a problem before an architecture

| Time | What is visible | Why it matters for Mr. Bits |
|---|---|---|
| **00:08–00:15.5** | A large population count gives way to a concrete customer-name question; concentric rings expand, then the small name token travels toward a result card. | Start with one understandable decision before explaining the machinery. Preserve the moving token's identity through a transformation. |
| **00:30–00:40** | One name fans out into spelling, ordering and script variations. | A single chess position should similarly branch into concrete alternatives before any search formula appears. |
| **01:00** | Two stages of work are separated visually. | Establish a clear distinction between evaluating a position and searching its possible continuations. |
| **01:10–01:40** | The system's cast appears progressively: portal, API, database and supporting pipeline. | Keep the architecture pullback for later in Mr. Bits, after viewers understand the job of one search worker. |
| **01:50** | A short visual thesis summarizes the system's division of labor. | Give Mr. Bits one equally memorable thesis grounded in its reversible search loop. |

The introduction keeps its early labels relatively sparse, then increases detail. That escalation is worth retaining. The expanding rings are visually pleasant; their conceptual meaning is less explicit than the moving data token. For Mr. Bits, an expanding search frontier can make a similar motion explain actual work instead of acting mainly as atmosphere.

### Early middle: follow the transformation

At **28:10**, the reference introduces the dictionary question with a short title. At **28:20**, two near-identical names are compared through three key types. The difference is made visible before the mechanism that solves it is introduced.

The dense **28:20–28:28** strip shows a clean transition from that comparison into a customer panel on the left and a tall dictionary on the right. Tokens appear in order, and blue arrows then connect those tokens to lookup destinations. The viewer can follow the same data between states.

At the full-resolution **28:40** detail, the letter/length/edit constraints are highlighted above a long lookup arrow, while a separate panel shows several spelling variants. It is readable on a full-size desktop frame. At a reduced viewing size, the secondary labels, alphabet rail and example-list explanations become much harder to read.

At **29:20–29:40**, a key/credit grid fills gradually and a neighboring legend explains the weights. This is a strong example of building a diagram in steps rather than presenting a finished dense diagram immediately.

**Transfer to Mr. Bits:** keep a board, its move token and the active branch as persistent objects. A square becoming a bit field should visibly come from that square. A saved state should visibly return to the same parent board. Those correspondences can carry far more of the explanation than decorative scene transitions.

### Late middle: make arithmetic tangible

The **56:00–56:30** portion builds a score from separate ingredients. The dense **56:20–56:28** strip shows the last ingredient becoming active and its score being capped before its contribution is finalized. A colored stacked bar above the gauges makes the total concrete.

At **56:40–57:00**, the presentation moves to a counterexample about an unavailable ingredient. The full-resolution **56:50** frame pairs an ingredient table with a large weighted ring. That is a useful combination: a precise data view and a simpler visual summary share the frame.

At **57:10–57:30**, a branching diagram becomes three outcome cards, then example recipes enter the relevant outcomes. At **57:40**, a small winner's podium summarizes selection. These frames demonstrate deliberate visual reduction after a detailed explanation.

**Transfer to Mr. Bits:** incremental evaluation can use contribution tiles entering and leaving a balance. Alpha-beta should use a worked counterexample that earns the cutoff. The audience should see why an opponent can already reject a branch before the branch disappears.

## Where the Mr. Bits film can go further

<div style="border-left:5px solid #0B8F83;background:#EAF8F5;color:#164B45;padding:12px 16px"><strong>The improvement should come from clearer explanation and stronger visual continuity, not simply more effects.</strong> The reference already has polished progressive reveals. Mr. Bits needs a visual language that explains physical board state, reversible changes and search depth with the same clarity.</div>

| Opportunity | Specific production rule for Mr. Bits |
|---|---|
| More readable focal objects | Let the board, bit ribbon or active search path occupy the frame. Move secondary details into later close-ups instead of shrinking everything. |
| More causal motion | Every main movement should mean make, encode, visit, save, restore, bound or discard. Ambient particles and orbiting rings should never compete with those actions. |
| Stronger object permanence | Use the same move, square and active-path token across representation, precomputation, recursion and undo. Avoid unrelated cards that make the viewer repeatedly reorient. |
| A more distinctive identity | Develop an original palette, typography, piece design and transition grammar. Do not reuse the reference's branding, screenshots, backgrounds or audio. |
| More visible restoration | Make the parent board's recovery an observable event: saved counters, captured pieces, masks and scores all return consistently. |
| Better small-screen legibility | Test the final render at reduced size. Explanatory labels must remain understandable without reading a miniature dashboard. |
| Deliberate attention management | Keep only the active diagram region bright; dim completed context without making essential text unreadable. One new concept should have one obvious focal point. |
| Proof before spectacle | Search counters, speed claims and ratings need actual recorded evidence. Use explicitly labeled toy trees for teaching rather than fabricated benchmark numbers. |

Half-second filmstrips expose staged construction and large transitions, but they do **not** establish exact easing curves, frame-by-frame smoothness or full audiovisual synchronization. Those qualities need the corresponding proxy to be played with sound before making a final comparative judgment.

## Audio: measured, not auditioned

Each sampled window has a **120-second, 16 kHz mono PCM WAV** for later listening/transcription. FFmpeg loudness analysis of those derived mono extracts reported:

| Extract | Integrated input loudness | Input true peak | Input loudness range |
|---|---:|---:|---:|
| Opening | -19.49 LUFS | -1.42 dBTP | 5.60 LU |
| Early middle | -19.09 LUFS | -1.25 dBTP | 4.90 LU |
| Late middle | -18.91 LUFS | -1.20 dBTP | 4.30 LU |

These are measurements of the **downmixed extracts**, not a delivery specification or an assessment of the original stereo master. They indicate similar measured levels across the sampled windows. They do not prove that the narrator is engaging, the pronunciation is correct, the music is appropriate or the words align with the diagram. Those judgments are still pending actual audio review.

## Reproduce the inspection

From the workspace root:

```powershell
& '.\Video Lab\.venv\Scripts\python.exe' 'Video Lab/scripts/inspect_reference.py'
```

The script uses the FFmpeg binary supplied by the local `imageio-ffmpeg` package. It creates only the selected contact sheets, filmstrips, proxy clips and audio extracts. `--no-proxies` skips encoding the proxies/audio while retaining the frame samples.

- [Probe, time windows and command log](../reports/reference_probe.json)
- [Opening survey](../reference/frames/contact_opening.jpg) · [opening motion strip](../reference/frames/motion_opening.jpg)
- [Early-middle survey](../reference/frames/contact_early_middle.jpg) · [early-middle motion strip](../reference/frames/motion_early_middle.jpg)
- [Late-middle survey](../reference/frames/contact_late_middle.jpg) · [late-middle motion strip](../reference/frames/motion_late_middle.jpg)
- [Original visual-direction proposal](CREATIVE_DIRECTION.md)

The extracted reference material is for private production analysis only. It is not an asset pack for the original Mr. Bits film.
