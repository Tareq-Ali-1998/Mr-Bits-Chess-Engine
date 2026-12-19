"use strict";
// Original vector motion design. Every visible state is a function of timeline time.
// Rendering has no network, random numbers, engine calls, CSS animation or wall-clock effects.
(() => {
const NS="http://www.w3.org/2000/svg",stage=document.getElementById("stage");
const C={ivory:"#F5F1E8",paper:"#FFFDF8",ink:"#14202B",blue:"#2B59FF",teal:"#0B8F83",brass:"#B77918",muted:"#737A7C",line:"#D7D1C6",rose:"#B84B61",pale:"#E7E1D6"};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ease=v=>{v=clamp(v);return v*v*(3-2*v);};
const ramp=(p,a,b)=>ease((p-a)/(b-a));
const lerp=(a,b,p)=>a+(b-a)*p;
function el(tag,attrs={},parent=stage,text=null){const n=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,v);if(text!==null)n.textContent=text;parent.appendChild(n);return n;}
function set(n,attrs){for(const[k,v]of Object.entries(attrs))n.setAttribute(k,v);return n;}
function opacity(n,v){n.setAttribute("opacity",clamp(v).toFixed(5));}
function tx(parent,x,y,text,cls="body",fill=C.ink,extra={}){return el("text",{x,y,class:cls,fill,...extra},parent,text);}
function line(parent,x1,y1,x2,y2,color=C.line,width=2,extra={}){return el("line",{x1,y1,x2,y2,stroke:color,"stroke-width":width,...extra},parent);}
function box(parent,x,y,w,h,fill=C.paper,stroke=C.line,rx=12){return el("rect",{x,y,width:w,height:h,rx,fill,stroke,"stroke-width":1.4},parent);}
function group(parent=stage,attrs={}){return el("g",attrs,parent);}
function pill(parent,x,y,text,color=C.blue,w=null){const width=w||text.length*12+36,g=group(parent);box(g,x,y,width,40,color,color,20);tx(g,x+width/2,y+27,text,"label",C.paper,{"font-size":18,"text-anchor":"middle"});return g;}
function linesText(parent,x,y,arr,cls="body",color=C.ink,space=42,extra={}){return arr.map((s,i)=>tx(parent,x,y+i*space,s,cls,color,extra));}
function title(parent,eyebrow,main,sub=null){tx(parent,80,209,eyebrow,"eyebrow",C.blue);tx(parent,78,289,main,"title");if(sub)tx(parent,82,333,sub,"small",C.muted);}
function arrow(parent,x1,y1,x2,y2,color=C.blue,width=3,extra={}){return line(parent,x1,y1,x2,y2,color,width,{"marker-end":`url(#arrow-${color.replace("#","")})`,...extra});}
function curve(parent,x1,y1,x2,y2,color=C.line,width=3,extra={}){const mid=(y1+y2)/2;return el("path",{d:`M${x1} ${y1}C${x1} ${mid} ${x2} ${mid} ${x2} ${y2}`,fill:"none",stroke:color,"stroke-width":width,...extra},parent);}
function glowDot(parent,x,y,color=C.blue){el("circle",{cx:x,cy:y,r:18,fill:color,opacity:.08},parent);return el("circle",{cx:x,cy:y,r:6,fill:color},parent);}
const defs=el("defs");
for(const color of[C.blue,C.teal,C.brass,C.ink,C.rose]){const m=el("marker",{id:`arrow-${color.replace("#","")}`,viewBox:"0 0 10 10",refX:8,refY:5,markerWidth:6,markerHeight:6,orient:"auto-start-reverse"},defs);el("path",{d:"M0 0L10 5L0 10Z",fill:color},m);}
const shadow=el("filter",{id:"boardShadow",x:"-25%",y:"-25%",width:"150%",height:"180%"},defs);el("feDropShadow",{dx:0,dy:14,stdDeviation:17,"flood-color":C.ink,"flood-opacity":.09},shadow);
el("rect",{width:1920,height:1080,fill:C.ivory});
for(let x=80;x<1920;x+=80)line(stage,x,145,x,1000,C.ink,1,{"stroke-opacity":.022});
for(let y=200;y<1000;y+=80)line(stage,80,y,1840,y,C.ink,1,{"stroke-opacity":.022});
line(stage,80,145,1840,145);line(stage,80,1000,1840,1000);
const logo=group(stage,{transform:"translate(82 62)"});
for(let i=0;i<16;i++)el("rect",{x:(i%4)*9,y:Math.floor(i/4)*9,width:6,height:6,rx:1,fill:((0x0926>>i)&1)?C.blue:C.ink,opacity:((0x0926>>i)&1)?1:.23},logo);
tx(stage,135,92,"MR. BITS","sans",C.ink,{"font-size":31,"font-weight":700,"letter-spacing":4});
const chapterHeading=tx(stage,1840,89,"INSIDE THE SEARCH","eyebrow",C.muted,{"text-anchor":"end","font-size":18});
const footer=tx(stage,80,1044,"EPISODE 01  /  INSIDE THE SEARCH","eyebrow",C.muted,{"font-size":15,"letter-spacing":2});
const chapterCounter=tx(stage,1840,1044,"01 / 12","eyebrow",C.muted,{"font-size":15,"letter-spacing":2,"text-anchor":"end"});
const progressLine=line(stage,80,1000,80,1000,C.blue,3),content=group(stage,{id:"episodeContent"});

// Hand-drawn pieces; geometry is owned by this project, not a chess font.
function piece(type,white,parent){
 const g=group(parent),fill=white?C.paper:C.ink,detail=white?C.ink:C.ivory;
 const path=d=>el("path",{d,fill,stroke:C.ink,"stroke-width":2.6,"stroke-linejoin":"round","stroke-linecap":"round"},g);
 if(type==="P"){el("circle",{cx:30,cy:16,r:9,fill,stroke:C.ink,"stroke-width":2.6},g);path("M24 26L21 43L16 53H44L39 43L36 26Z");}
 if(type==="R"){path("M13 8H22V18H27V8H34V18H39V8H48V29L42 34L40 53H20L18 34L13 29Z");line(g,19,31,42,31,detail,2);}
 if(type==="N"){path("M17 53L20 39L14 34L20 21L31 12L33 5L39 13L46 20L48 35L41 40L42 53Z");path("M20 22L17 30L26 32L34 27L30 19");el("circle",{cx:35,cy:21,r:1.9,fill:detail},g);}
 if(type==="B"){path("M30 7C15 16 16 30 25 35L20 53H40L35 35C44 30 45 16 30 7Z");line(g,25,14,34,25,detail,3,{"stroke-linecap":"round"});}
 if(type==="Q"){path("M14 18L22 30L30 15L38 30L46 18L41 43L42 53H18L19 43Z");for(const[x,y]of[[14,15],[30,12],[46,15]])el("circle",{cx:x,cy:y,r:3.5,fill,stroke:C.ink,"stroke-width":2},g);line(g,21,42,39,42,detail,2);}
 if(type==="K"){path("M26 5H34V13H42V20H34V26C45 26 47 34 39 40L41 53H19L21 40C13 34 15 26 26 26V20H18V13H26Z");line(g,23,39,37,39,detail,2);}
 path("M14 54H46L49 62H11Z");path("M10 63H50V67H10Z");return g;
}
const F={
 start:"rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR",
 e4:"rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR",
 sicilian:"rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR",
 hero:"rnbqkbnr/pp2pppp/3p4/8/3pP3/5N2/PPP2PPP/RNBQKB1R",
 captured:"rnbqkbnr/pp2pppp/3p4/8/3NP3/8/PPP2PPP/RNBQKB1R",
 ep:"rnbqkbnr/1pp1pppp/p7/3pP3/8/8/PPPP1PPP/RNBQKBNR",
 castle:"r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R",
 promotion:"7k/P7/8/8/8/8/8/K7"
};
function fenPieces(fen){const out=[];let r=0,c=0;for(const char of fen.split(" ")[0]){if(char==="/"){r++;c=0;}else if(/\d/.test(char))c+=Number(char);else out.push({r,c:c++,type:char.toUpperCase(),white:char===char.toUpperCase()});}return out;}
const square=s=>({r:8-Number(s[1]),c:s.charCodeAt(0)-97});
const sqName=(r,c)=>String.fromCharCode(c+97)+(8-r);
function board(parent,x=155,y=380,size=500,label="THE POSITION"){
 const g=group(parent,{transform:`translate(${x} ${y})`}),s=size/8;
 box(g,-20,-20,size+40,size+40,"#FCF9F3","#DFD8CA",12).setAttribute("filter","url(#boardShadow)");
 const squares=[];for(let r=0;r<8;r++)for(let c=0;c<8;c++)squares.push(el("rect",{x:c*s,y:r*s,width:s,height:s,fill:(r+c)%2?"#C7BFAF":"#EEE9DF"},g));
 const highlights=group(g),paths=group(g),piecesLayer=group(g);let signature=null,pieces=[];
 const fileLabels=[];for(let c=0;c<8;c++)fileLabels.push(tx(g,(c+.5)*s,size+46,String.fromCharCode(97+c),"mono",C.muted,{"font-size":17,"text-anchor":"middle"}));
 for(let r=0;r<8;r++)tx(g,-39,(r+.5)*s+6,String(8-r),"mono",C.muted,{"font-size":17,"text-anchor":"middle"});
 const labelNode=tx(g,size/2,-48,label,"eyebrow",C.muted,{"font-size":16,"text-anchor":"middle"});
 function place(p,r=p.r,c=p.c){set(p.node,{transform:`translate(${c*s+s*.045} ${r*s-s*.045}) scale(${s/66})`});}
 function setFen(fen){if(signature===fen)return;signature=fen;piecesLayer.replaceChildren();pieces=fenPieces(fen).map(p=>({...p,node:piece(p.type,p.white,piecesLayer)}));pieces.forEach(p=>place(p));}
 function highlight(name,color=C.blue,a=.24){const q=square(name);return el("rect",{x:q.c*s,y:q.r*s,width:s,height:s,fill:color,opacity:a},highlights);}
 function path(from,to,color=C.blue){const a=square(from),b=square(to);return arrow(paths,(a.c+.5)*s,(a.r+.5)*s,(b.c+.5)*s,(b.r+.5)*s,color,3);}
 function move(from,to,p,{capture=null,rook=null}={}){const a=square(from),b=square(to),moving=pieces.find(q=>q.r===a.r&&q.c===a.c);if(!moving)return;place(moving,lerp(a.r,b.r,p),lerp(a.c,b.c,p));const dest=capture?square(capture):b;for(const other of pieces)if(other!==moving&&other.r===dest.r&&other.c===dest.c)opacity(other.node,1-ramp(p,.35,.72));if(rook){const ra=square(rook[0]),rb=square(rook[1]),rp=pieces.find(q=>q.r===ra.r&&q.c===ra.c);if(rp){const lane=1.6*Math.sin(Math.PI*p);place(rp,lerp(ra.r,rb.r,p)+lane,lerp(ra.c,rb.c,p));const labelOpacity=1-ramp(p,.01,.12)*(1-ramp(p,.88,.99));fileLabels.forEach(n=>opacity(n,labelOpacity));}}}
 function reset(fen){setFen(fen);for(const p of pieces){place(p);opacity(p.node,1);}fileLabels.forEach(n=>opacity(n,1));}
 setFen(F.start);return{g,s,size,label:labelNode,setFen,reset,highlight,path,move,pieces:()=>pieces,squares,clearOverlay(){highlights.replaceChildren();paths.replaceChildren();},signature:()=>signature};
}
function networkTree(parent,{x=920,y=400,width=850,levels=4,branches=3}={}){
 const g=group(parent),nodes=[],edges=[];
 for(let l=0;l<levels;l++){
  const count=branches**l,row=[];
  for(let i=0;i<count;i++){
   const nx=l===0?x+width/2:x+(i+.5)*width/count,ny=y+l*112;
   let edge=null;if(l){const pi=Math.floor(i/branches),px=l===1?x+width/2:x+(pi+.5)*width/(branches**(l-1));edge=curve(g,px,ny-112,nx,ny,C.line,l===levels-1?1.5:2);edges.push({node:edge,level:l,index:i});}
   const node=el("circle",{cx:nx,cy:ny,r:l===0?13:l===levels-1?4:8,fill:C.pale,stroke:"#BEB8AE","stroke-width":1},g);row.push({node,x:nx,y:ny,index:i,level:l});
  }nodes.push(row);
 }
 return{g,nodes,edges,reveal(p){nodes.forEach((row,l)=>row.forEach(n=>opacity(n.node,ramp(p,l*.17,l*.17+.16))));edges.forEach(e=>opacity(e.node,ramp(p,e.level*.17,e.level*.17+.16)));}};
}
function node(parent,x,y,value,{color=C.ink,r=29,label=null}={}){const g=group(parent);el("circle",{cx:x,cy:y,r,fill:C.paper,stroke:color,"stroke-width":2.5},g);const valueText=tx(g,x,y+10,String(value),"mono",color,{"font-size":28,"font-weight":600,"text-anchor":"middle"});if(label)tx(g,x,y-r-18,label,"eyebrow",color,{"font-size":16,"text-anchor":"middle"});return{g,text:valueText,x,y};}

// Defaults are embedded below. A measured narration timeline can replace all timing values.
const DEFAULT_DATA={"duration_seconds":900,"chapters":[{"id":"01_decision","title":"A decision hidden inside a board","start":0,"target_duration":65,"visual_beats":[{"offset":0,"duration":15,"action":"Hold a correctly oriented board; one candidate route opens into possible replies.","onscreen":"ONE POSITION","notes":"Illustrative candidates, not claimed engine rankings. White at bottom; a1 dark."},{"offset":15,"duration":16,"action":"The active route becomes the Mr. Bits coordinate-to-bit motif; reveal the engine title.","onscreen":"MR. BITS · C++ CHESS ENGINE","notes":"Keep the title compact and the board present."},{"offset":31,"duration":19,"action":"Brief abstract split between chess and competitive programming; show the friend's question.","onscreen":"Can you code a chess engine?","notes":"No fabricated personal photographs; use an abstract scene unless creator supplies assets."},{"offset":50,"duration":15,"action":"Return to one board and several translucent futures; establish the teal parent-state bracket.","onscreen":"ONE BOARD. MANY FUTURES.","notes":"Let the last phrase finish before the next chapter."}]},{"id":"02_growth","title":"Why another ply changes the problem","start":65,"target_duration":70,"visual_beats":[{"offset":0,"duration":18,"action":"Animate e2e4 and the legal reply c7c5; label alternating levels as plies.","onscreen":"1 PLY = ONE SIDE'S MOVE","notes":"Validate this line in the production chess fixture."},{"offset":18,"duration":28,"action":"Grow a stylized tree from 30 to 900 to 30^6; expand density without pretending every drawn line is present.","onscreen":"TOY MODEL: 30 CHOICES AT EVERY PLY","notes":"Label 729,000,000 leaf paths as illustrative, not benchmark telemetry."},{"offset":46,"duration":24,"action":"Zoom into one visited node; show four small work tokens repeating across the tree.","onscreen":"SMALL COST × MANY NODES","notes":"The camera settles before explaining the four tokens."}]},{"id":"03_position","title":"What is there, and where is it?","start":135,"target_duration":85,"visual_beats":[{"offset":0,"duration":22,"action":"Lift a grid square into a byte tile; highlight type and color fields, then return it to the board.","onscreen":"GRID: WHAT IS ON A SQUARE?","notes":"Use original low-four-bit piece codes: White knight 1011; Black knight 0011."},{"offset":22,"duration":20,"action":"Slide aligned White and Black 64-lamp panels beside the board.","onscreen":"MASKS: WHERE ARE THE PIECES?","notes":"Actual engine mapping is a8=bit0 and h1=bit63; do not use library a1-first indexing."},{"offset":42,"duration":27,"action":"Highlight the local mask's highest set bit, connect it to its square, clear the local copy and repeat.","onscreen":"FIND · VISIT · CLEAR LOCAL BIT","notes":"Do not clear the live position mask; while(nonzero) protects the MSB operation."},{"offset":69,"duration":16,"action":"Connect grid, masks and movement counters into one compact state panel.","onscreen":"COMPLEMENTARY VIEWS","notes":"Do not label the small payload as total engine memory."}]},{"id":"04_move","title":"A move in sixteen bits","start":220,"target_duration":75,"visual_beats":[{"offset":0,"duration":16,"action":"Pull four coordinate labels from e2e4 into four groups of three cells.","onscreen":"4 COORDINATES × 3 BITS = 12 BITS","notes":"Source row6,col4; destination row4,col4."},{"offset":16,"duration":23,"action":"Add the four-bit move tag and resolve the complete ribbon.","onscreen":"0000 | 100 | 100 | 100 | 110","notes":"High-to-low: tag, destination column, destination row, source column, source row. Ordinary tag=0."},{"offset":39,"duration":20,"action":"Decode the ribbon into e2 and e4, then show decimal and hexadecimal values.","onscreen":"e2e4 → 2342 → 0x0926","notes":"No alternate 6-bit-from/6-bit-to encoding."},{"offset":59,"duration":16,"action":"Carry the same two-byte token through a move list into the active search path.","onscreen":"ONE MOVE TOKEN THROUGH THE SEARCH","notes":"No large code listing; a short verified encoding expression may annotate the final hold."}]},{"id":"05_tables","title":"Prepare geometry once","start":295,"target_duration":70,"visual_beats":[{"offset":0,"duration":18,"action":"Show a knight's fixed jumps from one square; stamp them onto a preparation card.","onscreen":"BOARD GEOMETRY","notes":"Potential geometric steps are distinct from legal moves in a full position."},{"offset":18,"duration":24,"action":"Build bishop/rook ray cards, then combine them into queen geometry.","onscreen":"PREPARE ONCE PER WORKER","notes":"No animation that suggests the entire future game tree is stored."},{"offset":42,"duration":18,"action":"Restore occupied pieces; stop a ray at a friendly blocker, then demonstrate capture-and-stop.","onscreen":"THE POSITION STILL MATTERS","notes":"Use legal fixture arrangements."},{"offset":60,"duration":10,"action":"Show prepared cards being read repeatedly as nodes change.","onscreen":"REUSE THE ANSWER","notes":"Avoid invented timing or speedup counters."}]},{"id":"06_restore","title":"Borrow a future, then return it","start":365,"target_duration":125,"visual_beats":[{"offset":0,"duration":18,"action":"Settle on one validated capture position; retain a teal parent bracket throughout.","onscreen":"THE PARENT POSITION","notes":"Use the original manual restoration protocol, not the later RAII guard. Fixture: hero_knight_capture (f3d4), prepared by its explicit legal history."},{"offset":18,"duration":24,"action":"Save captured piece/counter, masks and scores onto a small state rail; animate commitment.","onscreen":"REMEMBER → MAKE","notes":"The rail represents the actual saved information, not a whole-board snapshot."},{"offset":42,"duration":24,"action":"Follow one child reply down the active path; keep siblings faint and waiting.","onscreen":"Magic(depth − 1, other side, …)","notes":"A short source-label annotation appears only after the visual mechanism is clear."},{"offset":66,"duration":25,"action":"Return from the child, restore masks/scores, then restore cells/counters; compare with the saved parent.","onscreen":"RESTORE GLOBALS + ReturnChanges","notes":"Animate data restoration explicitly; do not reverse the entire movie as a substitute."},{"offset":91,"duration":20,"action":"Show compact en-passant and castling touched-square examples.","onscreen":"2 SQUARES · 3 SQUARES · 4 SQUARES","notes":"Use white_en_passant and white_castling fixtures. Promotion uses white_promotion if shown; it retains a two-square footprint. Do not silently use the later Black EP fix as original code."},{"offset":111,"duration":14,"action":"Pull back to one board and an active-path stack, while previously visited branches fade away.","onscreen":"KEEP THE RETURN PATH, NOT EVERY VISITED BOARD","notes":"Do not display total RAM or claim zero memory."}]},{"id":"07_score","title":"Update what changed","start":490,"target_duration":75,"visual_beats":[{"offset":0,"duration":18,"action":"Reveal two running balance panels beside the board: engine and opponent.","onscreen":"MATERIAL + SQUARE CONTRIBUTIONS","notes":"Use actual table contributions if numbers are displayed."},{"offset":18,"duration":25,"action":"Move a knight; subtract the old square tile and add the new one. Follow with a capture adjustment.","onscreen":"UPDATE THE DELTA","notes":"Contribution amounts must follow the selected engine color and audited table."},{"offset":43,"duration":20,"action":"Resolve the maintained totals into their difference at a leaf.","onscreen":"engineScore − opponentScore","notes":"Original handcrafted score is engine-perspective; do not label it universally White-perspective."},{"offset":63,"duration":12,"action":"Return the estimate to a tree leaf; keep the opponent's reply visible beyond it.","onscreen":"AN ESTIMATE, USED BY SEARCH","notes":"No win-probability label."}]},{"id":"08_recursion","title":"The opponent gets a vote","start":565,"target_duration":80,"visual_beats":[{"offset":0,"duration":20,"action":"Build a small alternating tree using explicit engine/max and opponent/min labels.","onscreen":"ENGINE: HIGHER · OPPONENT: LOWER","notes":"Toy search values, not analysis of the visible chess position."},{"offset":20,"duration":26,"action":"Back up min(3,8)=3; compare that branch with a branch returning4.","onscreen":"THE OPPONENT CAN CHOOSE 3","notes":"Animate the opponent choice before lifting its score toward the root."},{"offset":46,"duration":22,"action":"Trace make/call/return/restore through the tree; reveal only the current path at full opacity.","onscreen":"THE SAME QUESTION, ONE LEVEL DEEPER","notes":"Keep exact turn alternation."},{"offset":68,"duration":12,"action":"Resolve the backed-up choice at the root and retain the alternative branch for the next bounds example.","onscreen":"VALUES RETURN THROUGH CHOICES","notes":"Explain this as the minimax model, not a claim that every deployed variant searches every branch."}]},{"id":"09_bounds","title":"A reason to stop","start":645,"target_duration":80,"visual_beats":[{"offset":0,"duration":18,"action":"Pin the root's known4 to a brass threshold bar; begin the second branch.","onscreen":"ROOT ALREADY HAS 4","notes":"All values explicitly marked illustrative."},{"offset":18,"duration":25,"action":"Reveal the minimizing reply2; lower that branch's upper bound to≤2.","onscreen":"THIS MINIMUM IS NOW ≤ 2","notes":"Pause before the cutoff so the viewer can predict it."},{"offset":43,"duration":23,"action":"Terminate the remaining sibling edges with dashed rose stops while preserving the proof labels.","onscreen":"≤ 2 CANNOT BEAT 4","notes":"Do not show unknown leaves as measured losing scores."},{"offset":66,"duration":14,"action":"Show the alpha/beta interval meeting, then return to the board and its finite horizon.","onscreen":"A BOUND IN THE SEARCHED TREE","notes":"No claim that experimental top-K deletion has this guarantee."}]},{"id":"10_order_clock","title":"Order the work, respect the clock","start":725,"target_duration":75,"visual_beats":[{"offset":0,"duration":22,"action":"Reorder the same toy leaves and replay the proof; reveal earlier cutoffs without changing leaf values.","onscreen":"SAME TREE · EARLIER INFORMATION","notes":"Toy visited-node counts may be shown only if derived from this exact replay."},{"offset":22,"duration":20,"action":"Show cheap heuristic tokens, then a separate shallow-search ordering pass.","onscreen":"ORDERING ALSO HAS A COST","notes":"No neural inference attributed to the original cheap heuristic."},{"offset":42,"duration":16,"action":"Introduce a visibly separate experimental shortlist card with a dotted omitted branch.","onscreen":"TOP-K IS A TRADEOFF","notes":"The original currently has top-four deletions at selected depths; do not depict all original pruning as safe bounds."},{"offset":58,"duration":17,"action":"Complete depths2,4,6; stop an unfinished later attempt and return to the last completed result.","onscreen":"KEEP THE LAST COMPLETED ITERATION","notes":"Do not use the later v3.0 measured-growth policy as original code."}]},{"id":"11_system","title":"One search unit in a larger system","start":800,"target_duration":65,"visual_beats":[{"offset":0,"duration":19,"action":"Pull outward from the single Kernel to the controller, upstream Lichess adapter and platform.","onscreen":"KERNEL → CONTROLLER → LICHESS BRIDGE","notes":"Use actual direction arrows for bidirectional protocol; credit the upstream bridge."},{"offset":19,"duration":16,"action":"Add configured Stockfish support and SQLite/dashboard paths as separate labeled components.","onscreen":"DISTINCT RESPONSIBILITIES","notes":"No six-opening-move or rating claim; assistance settings remain outside this conceptual benchmark-free story."},{"offset":35,"duration":18,"action":"Replicate the understood search unit into independent process panels connected by pipes.","onscreen":"EACH WORKER HAS ITS OWN STATE","notes":"Show root buckets, not one globally shared mutable board or shared alpha/beta bound."},{"offset":53,"duration":12,"action":"Show a configuration card with up-to28 and a smaller actual assignment example.","onscreen":"CONFIGURATION: UP TO 28 WORKERS","notes":"Not a measured speedup or a requirement to use28 active workers."}]},{"id":"12_next","title":"The next questions","start":865,"target_duration":35,"visual_beats":[{"offset":0,"duration":12,"action":"Show a compact timeline: original custom engine, then later search/neural/tooling experiments.","onscreen":"LATER CHAPTERS: PARALLEL WORK · NEURAL EXPERIMENTS","notes":"Respect authorship boundaries; do not imply later assisted code was part of the2022–2023 original."},{"offset":12,"duration":18,"action":"Resolve all panels back into the original board and the coordinate-to-bit motif.","onscreen":"ONE BOARD. MANY FUTURES.","notes":"Make the ending feel like a completed explanation, not a sudden interruption."},{"offset":30,"duration":5,"action":"Hold Mr. Bits title with concise source/component credits and next-chapter line.","onscreen":"MR. BITS · INSIDE THE SEARCH","notes":"Preserve the complete final utterance and measured audio tail; never fade or cut the last phoneme."}]}]};
let data=null,currentKey="",updateScene=null,currentTime=0,lastMetadata=null;

function decisionScene(g,b){
 const B=board(g,155,338,520,"ONE POSITION");
 const tr=networkTree(g,{x:930,y:420,width:820,levels:4});
 if(b===0){tx(g,918,248,"A DECISION HIDES HERE","eyebrow",C.blue);linesText(g,910,346,["One move.","Many consequences."],"title",C.ink,78);opacity(tr.g,.5);}
 if(b===1){tx(g,924,250,"ENGINEERING A CHOICE","eyebrow",C.blue);linesText(g,910,370,["Mr. Bits."],"headline");tx(g,925,442,"A chess engine built in C++","body",C.muted);opacity(tr.g,.48);}
 if(b===2){opacity(tr.g,0);tx(g,925,254,"A FRIEND. A CHALLENGE.","eyebrow",C.brass);linesText(g,910,385,["Can you code", "a chess engine?"],"title",C.ink,88);line(g,925,605,1720,605);tx(g,925,662,"Chess on one side.","body",C.muted);tx(g,925,710,"Competitive programming on the other.","body",C.muted);pill(g,925,787,"THE ORIGINAL PROJECT · 2022–2023",C.ink,530);}
 if(b===3){tx(g,925,252,"THE CENTRAL IDEA","eyebrow",C.teal);linesText(g,910,365,["One board.","Many futures."],"headline",C.ink,125);opacity(tr.g,.3);tx(g,925,883,"Change it. Explore it. Bring it back.","body",C.teal);}
 const ray=B.path("e2","e4"),from=B.highlight("e2",C.teal),to=B.highlight("e4");
 return p=>{B.reset(F.start);const m=b===0?ramp(p,.15,.68):b===3?(1-ramp(p,.55,.88)):ramp(p,.08,.42);B.move("e2","e4",m);tr.reveal(p);opacity(ray,1-ramp(p,.5,.75));opacity(from,.22);opacity(to,.22);return{boardState:m>.999?"e2e4":m<.001?"parent":"moving",encodedMove:2342};};
}

function growthScene(g,b){
 title(g,"02 / THE SIZE OF THE QUESTION",b===2?"A small cost, repeated.":"One more ply.");
 const B=board(g,135,421,440,b===0?"ONE SIDE'S MOVE":"A POSITION IN THE TREE");
 if(b===0){
  tx(g,805,445,"PLY 1","eyebrow",C.blue);tx(g,805,525,"e2 → e4","title");tx(g,1295,445,"PLY 2","eyebrow",C.teal);tx(g,1295,525,"c7 → c5","title");arrow(g,1165,492,1250,492,C.ink);line(g,805,595,1770,595);tx(g,805,675,"A ply is one side's move.","body");tx(g,805,728,"The reply creates the next question.","body",C.muted);
  const h1=B.highlight("e4"),h2=B.highlight("c5",C.teal),a1=B.path("e2","e4"),a2=B.path("c7","c5",C.teal);
  return p=>{if(p<.5){B.reset(F.start);B.move("e2","e4",ramp(p,.05,.35));}else{B.reset(F.e4);B.move("c7","c5",ramp(p,.55,.86));}opacity(a1,1-ramp(p,.28,.45));opacity(a2,ramp(p,.45,.5)*(1-ramp(p,.8,.93)));opacity(h1,.22);opacity(h2,p>.5?.24:0);return{ply:p<.5?1:2};};
 }
 const tr=networkTree(g,{x:790,y:420,width:980,levels:4});
 if(b===1){
  tx(g,790,370,"TOY MODEL · 30 CHOICES AT EVERY PLY","eyebrow",C.brass);
  const num=tx(g,788,914,"30","number",C.blue,{"font-size":68}),label=tx(g,1775,914,"PLY 1","eyebrow",C.muted,{"text-anchor":"end"});
  tx(g,790,962,"Illustrative growth, not measured engine nodes","small",C.muted,{"font-size":20});
  return p=>{tr.reveal(p);const k=Math.min(5,Math.floor(p*6));num.textContent=["30","900","27,000","810,000","24,300,000","729,000,000"][k];label.textContent=`PLY ${k+1}`;return{toyBranching:30,toyLeafPaths:30**(k+1),isBenchmark:false};};
 }
 opacity(tr.g,.4);const tokens=["FIND THE PIECES","GENERATE CANDIDATES","MAKE + RESTORE","COMPARE A SCORE"],dots=[];
 tokens.forEach((s,i)=>{const y=414+i*124;box(g,815,y,895,83,C.paper,C.line,8);dots.push(glowDot(g,851,y+41));tx(g,894,y+51,s,"label",C.ink,{"font-size":24});});
 return p=>{const k=Math.min(3,Math.floor(p*4));dots.forEach((d,i)=>set(d,{fill:i===k?C.blue:C.line}));return{repeatedWork:tokens[k]};};
}

function maskPanel(g,x,y,color,label,fen,white,{size=292,local=false}={}){
 tx(g,x,y-28,label,"eyebrow",color,{"font-size":17});const cell=size/8,rects=[],occupied=fenPieces(fen).filter(p=>p.white===white).map(p=>p.r*8+p.c).sort((a,b)=>b-a);
 box(g,x-12,y-12,size+24,size+24,C.paper,C.line,10);
 for(let i=0;i<64;i++)rects.push(el("rect",{x:x+(i%8)*cell+3,y:y+Math.floor(i/8)*cell+3,width:cell-6,height:cell-6,rx:3,fill:occupied.includes(i)?color:C.pale,opacity:occupied.includes(i)?1:.7},g));
 tx(g,x,y+size+39,local?"LOCAL ENUMERATION COPY":"a8 = bit 0 · h1 = bit 63","mono",C.muted,{"font-size":16});
 return{rects,occupied,update(count=0,active=-1){for(let i=0;i<64;i++){const cleared=occupied.slice(0,count).includes(i);set(rects[i],{fill:i===active?C.brass:occupied.includes(i)&&!cleared?color:C.pale,opacity:cleared?.28:occupied.includes(i)?1:.7,stroke:i===active?C.brass:"none","stroke-width":3});}}};
}
function positionScene(g,b){
 title(g,"03 / REPRESENT THE POSITION",b===0?"What is here?":b===2?"Visit the occupied squares.":b===3?"Different views. One position.":"Where is it?");
 const B=board(g,140,415,448,"GRID · a8-FIRST");
 B.setFen(F.hero);
 if(b===0){
  B.highlight("f3",C.blue,.4);B.path("f3","h5");
  const pc=piece("N",true,g);set(pc,{transform:"translate(790 390) scale(2.4)"});
  tx(g,1010,439,"WHITE KNIGHT","eyebrow",C.blue);
  const chars="00001011",bits=[];for(let i=0;i<8;i++){const color=i===4?C.teal:i>4?C.blue:C.pale;box(g,1012+i*78,487,68,82,chars[i]==="1"?color:C.paper,C.line,6);bits.push(tx(g,1046+i*78,544,chars[i],"mono",chars[i]==="1"?C.paper:C.muted,{"font-size":42,"text-anchor":"middle"}));}
  tx(g,1045,625,"unused high bits","mono",C.muted,{"font-size":20});tx(g,1370,625,"White","mono",C.teal,{"font-size":20});tx(g,1540,625,"type = 3","mono",C.blue,{"font-size":20});
  linesText(g,805,728,["8 × 8 cells · int8_t","The cell identifies the piece.","Black knight: 00000011"],"body",C.ink,58);
  return p=>{bits.forEach((n,i)=>opacity(n,ramp(p,i*.055,i*.055+.2)));return{pieceCode:11,blackKnight:3,boardPayloadBytes:64};};
 }
 if(b===1){const white=maskPanel(g,865,430,C.blue,"WHITE OCCUPANCY",F.hero,true),black=maskPanel(g,1305,430,C.ink,"BLACK OCCUPANCY",F.hero,false);tx(g,865,870,"Two 64-bit masks locate the pieces.","body");tx(g,865,920,"The grid tells us which pieces they are.","small",C.muted);return p=>{opacity(white.rects[63],.7+.3*ease(p));return{mapping:"a8-first",whiteMask:"0xBFE7201000000000",blackMask:"0x000000080008F3FF"};};}
 if(b===2){
  const local=maskPanel(g,870,420,C.blue,"LOCAL WHITE MASK",F.hero,true,{size:320,local:true});
  tx(g,1300,446,"while (mask)","mono",C.ink,{"font-size":32});tx(g,1300,510,"find highest set bit","small",C.blue);tx(g,1300,562,"visit that piece","small",C.ink);tx(g,1300,614,"clear local bit","small",C.teal);line(g,1300,666,1750,666);
  const output=tx(g,1300,735,"h1 → bit 63","mono",C.brass,{"font-size":32});tx(g,865,899,"Find pieces without checking every empty cell.","body");tx(g,865,946,"Move generation still has its own work.","small",C.muted);
  let last=-2;return p=>{const done=p>=.93,count=done?local.occupied.length:Math.min(local.occupied.length-1,Math.floor(p/.93*local.occupied.length)),bit=done?-1:local.occupied[count];local.update(count,bit);output.textContent=done?"mask = 0 → stop":`${sqName(Math.floor(bit/8),bit%8)} → bit ${bit}`;if(last!==bit){B.clearOverlay();if(!done)B.highlight(sqName(Math.floor(bit/8),bit%8),C.brass,.48);last=bit;}return{activeBit:done?null:bit,clearedLocalBits:count,globalMaskUnchanged:true,localMaskEmpty:done};};
 }
 const entries=[{x:840,y:424,n:"64",u:"bytes",label:"BOARD CELLS",color:C.blue},{x:1320,y:424,n:"128",u:"bytes",label:"MOVE COUNTERS",color:C.teal},{x:840,y:680,n:"16",u:"bytes",label:"TWO MASKS",color:C.brass}];
 entries.forEach(e=>{tx(g,e.x,e.y,e.label,"eyebrow",e.color);tx(g,e.x,e.y+99,e.n,"number",e.color);tx(g,e.x+200,e.y+95,e.u,"small",C.muted);});
 tx(g,1320,680,"208 bytes","title",C.ink,{"font-size":60});tx(g,1320,735,"these payloads only","small",C.muted);tx(g,840,922,"Scores, tables, vectors, history and runtime use more memory.","small",C.muted,{"font-size":21});
 return p=>({selectedPayloadBytes:208,totalEngineMemoryClaim:false});
}

function bitRibbon(g,x,y,{cell=70,gap=6}={}){
 const fields=[{label:"MOVE TAG",data:"0000",color:C.brass},{label:"TO COL",data:"100",color:C.blue},{label:"TO ROW",data:"100",color:C.blue},{label:"FROM COL",data:"100",color:C.teal},{label:"FROM ROW",data:"110",color:C.teal}],items=[];let xx=x,k=0;
 for(const f of fields){const width=f.data.length*(cell+gap)-gap;tx(g,xx+width/2,y-33,f.label,"mono",f.color,{"font-size":18,"text-anchor":"middle"});for(const char of f.data){const bg=box(g,xx,y,cell,80,char==="1"?f.color:C.paper,C.line,5),text=tx(g,xx+cell/2,y+55,char,"mono",char==="1"?C.paper:C.muted,{"font-size":40,"text-anchor":"middle"});tx(g,xx+cell/2,y+106,String(15-k),"mono",C.muted,{"font-size":15,"text-anchor":"middle"});items.push({bg,text});xx+=cell+gap;k++;}xx+=25;}
 return{items,reveal(p){items.forEach((n,i)=>{const a=ramp(p,i*.028,i*.028+.2);opacity(n.bg,a);opacity(n.text,a);});}};
}
function moveScene(g,b){
 title(g,"04 / A COMPACT LANGUAGE",b===3?"The move travels with the search.":"A move in sixteen bits.");
 const B=board(g,143,380,396,"e2 → e4");B.highlight("e2",C.teal);B.highlight("e4",C.blue);const a=B.path("e2","e4");
 if(b===0){
  tx(g,735,414,"FROM","eyebrow",C.teal);tx(g,1240,414,"TO","eyebrow",C.blue);
  const coords=[{x:735,y:480,label:"row",n:"6",bits:"110",c:C.teal},{x:970,y:480,label:"col",n:"4",bits:"100",c:C.teal},{x:1240,y:480,label:"row",n:"4",bits:"100",c:C.blue},{x:1475,y:480,label:"col",n:"4",bits:"100",c:C.blue}];
  coords.forEach(e=>{tx(g,e.x,e.y,e.label,"small",C.muted);tx(g,e.x,e.y+96,e.n,"number",e.c);tx(g,e.x,e.y+164,e.bits,"mono",e.c,{"font-size":38});});
  tx(g,735,787,"4 coordinates × 3 bits = 12 bits","body");tx(g,735,846,"Each row or column ranges from 0 to 7.","small",C.muted);
  return p=>{B.reset(F.start);B.move("e2","e4",ramp(p,.12,.65));opacity(a,1-ramp(p,.6,.85));return{sr:6,sc:4,dr:4,dc:4};};
 }
 if(b===1||b===2){
  tx(g,735,426,b===1?"12 COORDINATE BITS + 4 TAG BITS":"DECODE THE SAME TWO-BYTE VALUE","eyebrow",C.blue);
  tx(g,730,548,b===1?"e2 → e4":"0x0926","headline",C.ink,{"font-size":112});tx(g,740,624,b===1?"tag 0 · an ordinary move":"2342 in decimal · e2e4 in coordinates","body",C.muted);
  const ribbon=bitRibbon(g,215,835,{cell:70,gap:5});
  return p=>{ribbon.reveal(b===1?p:1);B.reset(F.start);B.move("e2","e4",ramp(p,.15,.7));opacity(a,1-ramp(p,.65,.9));return{encodedMove:2342,hex:"0x0926",binary:"0000100100100110",fieldWidths:[4,3,3,3,3]};};
 }
 const tokens=[];for(let i=0;i<4;i++){const yy=410+i*118;box(g,800,yy,350,72,C.paper,C.line,6);tx(g,830,yy+48,["0x0926","0x0B3E","0x01B9","0x0A35"][i],"mono",C.ink,{"font-size":30});tx(g,1190,yy+48,i===0?"e2e4":"another encoded move","small",i===0?C.blue:C.muted);tokens.push(glowDot(g,1100,yy+36));}
 tx(g,800,925,"Candidate list → commitment → recursive path","small",C.muted);return p=>{tokens.forEach((d,i)=>opacity(d,i===0?1:.15));return{tokenBytes:2};};
}

function tablesScene(g,b){
 title(g,"05 / MOVE THE WORK OUT OF THE SEARCH",b===2?"Geometry meets occupancy.":b===3?"Prepare once. Reuse often.":"The board has fixed geometry.");
 const B=board(g,145,410,460,b===2?"RUNTIME POSITION CHECKS":"EMPTY-BOARD GEOMETRY");
 if(b===0){
  B.setFen("8/8/8/8/3N4/8/8/8");const jumps=["b3","b5","c2","c6","e2","e6","f3","f5"],paths=jumps.map(s=>{B.highlight(s,C.blue,.2);return B.path("d4",s);});
  tx(g,855,423,"KNIGHT FROM d4","eyebrow",C.blue);tx(g,848,524,"Eight fixed jumps.","title",C.ink,{"font-size":64});tx(g,855,593,"Their geometry can be prepared.","body",C.muted);
  const chips=jumps.map((s,i)=>pill(g,855+(i%4)*200,686+Math.floor(i/4)*83,s,C.blue,150));
  tx(g,855,906,"This does not decide which squares are legal now.","small",C.muted,{"font-size":22});
  return p=>{paths.forEach((q,i)=>opacity(q,ramp(p,i*.06,i*.06+.16)));chips.forEach((q,i)=>opacity(q,ramp(p,.1+i*.06,.24+i*.06)));return{geometry:"knight",candidateSquares:jumps};};
 }
 if(b===1){
  B.setFen("8/8/8/8/3Q4/8/8/8");const bishop=["a7","h8","a1","g1"],rook=["d8","h4","d1","a4"],bp=bishop.map(s=>B.path("d4",s,C.teal)),rp=rook.map(s=>B.path("d4",s,C.blue));
  const labels=[{x:840,color:C.teal,label:"BISHOP",type:"B"},{x:1200,color:C.blue,label:"ROOK",type:"R"},{x:1555,color:C.ink,label:"QUEEN",type:"Q"}];
  labels.forEach(e=>{tx(g,e.x+66,439,e.label,"eyebrow",e.color,{"text-anchor":"middle"});const q=piece(e.type,true,g);set(q,{transform:`translate(${e.x} 490) scale(2.2)`});});
  tx(g,1080,585,"+","title",C.muted);tx(g,1445,585,"=","title",C.muted);
  tx(g,850,765,"Directional ray lists","body");tx(g,850,817,"built once per persistent worker process","small",C.muted);tx(g,850,922,"Geometry is reusable. Occupancy changes.","small",C.teal);
  return p=>{bp.forEach((q,i)=>opacity(q,ramp(p,i*.04,.15+i*.04)));rp.forEach((q,i)=>opacity(q,ramp(p,.28+i*.04,.43+i*.04)));return{geometry:"bishop + rook = queen",crossProcessSharing:false};};
 }
 if(b===2){
  B.setFen("8/8/3P4/8/3Q1p2/8/8/8");const stopFriend=B.highlight("d6",C.brass,.38),stopEnemy=B.highlight("f4",C.rose,.38);const north=B.path("d4","d5",C.teal),east=B.path("d4","f4",C.blue);
  tx(g,855,422,"A FRIENDLY BLOCKER","eyebrow",C.brass);tx(g,855,487,"Stop before d6.","title",C.ink,{"font-size":58});tx(g,855,601,"AN OPPONENT PIECE","eyebrow",C.rose);tx(g,855,666,"Capture f4, then stop.","title",C.ink,{"font-size":58});
  line(g,855,742,1740,742);tx(g,855,812,"No ray jumps through an occupied square.","body");tx(g,855,909,"Special moves still need position-dependent logic.","small",C.muted,{"font-size":22});
  return p=>{opacity(north,ramp(p,.05,.22));opacity(stopFriend,.38*ramp(p,.15,.4));opacity(east,ramp(p,.45,.65));opacity(stopEnemy,.38*ramp(p,.5,.75));return{friendlyStop:"d6",captureAndStop:"f4",beyondBlockerVisited:false};};
 }
 B.setFen("8/8/8/8/3Q4/8/8/8");const rays=["d8","h4","a1","h8"].map(s=>B.path("d4",s));
 box(g,865,430,370,310,C.paper,C.line,12);tx(g,905,485,"PREPARED RAY LISTS","eyebrow",C.blue,{"font-size":17});for(let i=0;i<5;i++){line(g,905,535+i*36,1190-i*22,535+i*36,i===0?C.blue:C.line,5);}
 box(g,1430,488,280,190,C.ink,C.ink,12);tx(g,1570,571,"SEARCH NODE","eyebrow",C.paper,{"font-size":18,"text-anchor":"middle"});tx(g,1570,620,"read + filter","mono","#A7B4C3",{"font-size":21,"text-anchor":"middle"});const link=arrow(g,1245,582,1412,582,C.blue,4),dot=glowDot(g,1255,582);
 tx(g,865,842,"Reuse the fixed answer.","title",C.ink,{"font-size":61});tx(g,865,902,"Check the changing position.","body",C.muted);
 return p=>{set(dot,{cx:lerp(1255,1400,(p*3)%1)});rays.forEach((q,i)=>opacity(q,ramp(p,.04+i*.1,.18+i*.1)));return{tableRead:true};};
}

function undoRail(g,{active=0,mode="save"}={}){
 const entries=[{label:"CAPTURED PAWN + COUNTER",sub:"destination data",c:C.brass},{label:"WHITE MASK · BLACK MASK",sub:"saved by the caller",c:C.blue},{label:"ENGINE SCORE · OPPONENT SCORE",sub:"saved by the caller",c:C.teal}];
 return entries.map((e,i)=>{const y=415+i*128,gg=group(g);box(gg,900,y,830,99,C.paper,C.line,8);tx(gg,932,y+40,e.label,"mono",e.c,{"font-size":22});tx(gg,932,y+76,e.sub,"small",C.muted,{"font-size":20});return gg;});
}
function restoreScene(g,b){
 title(g,"06 / THE HEART OF THE KERNEL",b===3?"Come back to the same parent.":b===4?"Special moves. Small changes.":b===5?"Remember the way back.":"Borrow a future.");
 if(b===4){
  const configs=[{x:115,fen:F.hero,from:"f3",to:"d4",n:"2",label:"NORMAL CAPTURE",sub:"two board cells"},{x:735,fen:F.ep,from:"e5",to:"d6",capture:"d5",n:"3",label:"EN PASSANT",sub:"a third square"},{x:1355,fen:F.castle,from:"e1",to:"g1",rook:["h1","f1"],n:"4",label:"CASTLING",sub:"king and rook"}];
  const boards=configs.map(e=>{tx(g,e.x+170,383,e.label,"eyebrow",C.blue,{"text-anchor":"middle","font-size":18});const bb=board(g,e.x,429,340,"");bb.setFen(e.fen);bb.label.textContent="";bb.highlight(e.from,C.teal);bb.highlight(e.to,C.blue);if(e.capture)bb.highlight(e.capture,C.rose);if(e.rook){bb.highlight(e.rook[0],C.teal);bb.highlight(e.rook[1],C.blue);}tx(g,e.x+170,891,e.n+" TOUCHED SQUARES","mono",C.ink,{"font-size":25,"text-anchor":"middle"});tx(g,e.x+170,936,e.sub,"small",C.muted,{"text-anchor":"middle"});return bb;});
  return p=>{const travel=ramp(p,.08,.72);configs.forEach((e,i)=>{boards[i].reset(e.fen);boards[i].move(e.from,e.to,travel,{capture:e.capture,rook:e.rook});});return{touchedSquares:[2,3,4],enPassantCapturedSquare:"d5",castleRook:["h1","f1"]};};
 }
 const B=board(g,140,423,465,b===0||b===1?"PARENT · BEFORE Nxd4":b===3?"EXACT PARENT RESTORATION":"ONE MUTABLE BOARD");B.setFen(F.hero);
 const bracket=el("path",{d:"M110 389H90V914H110M640 389H660V914H640",fill:"none",stroke:C.teal,"stroke-width":3},g);tx(g,375,966,"THE PARENT IS OUR RETURN POINT","mono",C.teal,{"font-size":16,"text-anchor":"middle"});
 if(b===0){
  tx(g,875,432,"Nf3 × d4","title");tx(g,880,505,"A knight can capture the pawn.","body",C.muted);tx(g,880,565,"But the next branch still needs", "body",C.muted);tx(g,880,609,"this exact starting position.","body",C.muted);
  line(g,880,675,1740,675);tx(g,880,746,"Not a permanent change.","title",C.ink,{"font-size":61});tx(g,880,815,"A reversible visit.","title",C.teal,{"font-size":61});const a=B.path("f3","d4");B.highlight("f3",C.teal);B.highlight("d4",C.blue);
  return p=>{opacity(a,.6+.4*ease(p));return{boardState:"parent",parentRestored:true};};
 }
 if(b===1){
  const rail=undoRail(g);tx(g,900,852,"Remember what this edge will overwrite.","body");tx(g,900,910,"No full-board copy in this recursive hot path.","small",C.muted,{"font-size":22});
  return p=>{rail.forEach((q,i)=>opacity(q,ramp(p,i*.2,i*.2+.22)));return{boardState:"parent",rememberedFields:["captured piece","captured counter","white mask","black mask","engine score","opponent score"]};};
 }
 if(b===2){
  const tree=networkTree(g,{x:900,y:465,width:810,levels:4,branches:2});tx(g,900,403,"MAKE → SEARCH THE CHILD","eyebrow",C.blue);tx(g,900,890,"Magic(depth − 1, other side, …)","mono",C.ink,{"font-size":29});const call=glowDot(g,1305,465);
  return p=>{if(p<.44){B.reset(F.hero);B.move("f3","d4",ramp(p,.02,.3));}else{B.reset(F.captured);B.move("g8","f6",ramp(p,.5,.8));}tree.reveal(ramp(p,.16,.8));set(call,{cy:465+336*ramp(p,.25,.85),cx:1305-220*ramp(p,.25,.85)});return{boardState:p<.44?"commit capture":"explore child reply",parentRestored:false};};
 }
 if(b===3){
  const steps=["RETURN FROM THE CHILD","RESTORE MASKS + SCORES","ReturnChanges: CELLS + COUNTERS","READY FOR THE NEXT SIBLING"],dots=[];
  steps.forEach((s,i)=>{const yy=443+i*112;dots.push(glowDot(g,912,yy));tx(g,950,yy+8,s,"mono",i===2?C.teal:C.ink,{"font-size":i===2?23:24});});
  const check=tx(g,900,929,"✓ parent restored","mono",C.teal,{"font-size":33});
  return p=>{const reverse=1-ramp(p,.38,.76);B.reset(F.hero);B.move("f3","d4",reverse);dots.forEach((q,i)=>set(q,{fill:p>(i*.2)?C.teal:C.pale}));opacity(check,ramp(p,.76,.9));return{boardState:reverse<.001?"parent":"restoring",parentRestored:reverse<.001,undoProtocol:"caller globals + ReturnChanges cells/counters"};};
 }
 tx(g,885,420,"ACTIVE PATH","eyebrow",C.teal);const stack=[];
 for(let i=0;i<5;i++){const y=460+i*72;box(g,885+i*30,y,680-i*30,55,C.paper,C.line,5);tx(g,910+i*30,y+36,`depth ${6-i}   move + undo data + pending moves`,"mono",C.ink,{"font-size":20});stack.push(g.lastChild);}
 tx(g,885,898,"Active depth × live move lists","body",C.ink);tx(g,885,947,"Tables, scores, history and runtime are additional.","small",C.muted,{"font-size":22});
 return p=>{const k=Math.floor(p*5);stack.forEach((q,i)=>opacity(q,i<=k?1:.22));return{memoryModel:"active path + live move lists",storesEveryVisitedBoard:false};};
}

function scoreScene(g,b){
 title(g,"07 / INCREMENTAL EVALUATION",b===3?"A leaf estimate, not the future.":b===2?"Two totals. One difference.":b===1?"Update what changed.":"Keep a running balance.");
 const B=board(g,140,414,460,"SAME CAPTURE · Nf3 × d4");B.setFen(F.hero);
 if(b===0||b===1){
  const panels=[{x:860,label:"ENGINE · WHITE",color:C.blue},{x:1350,label:"OPPONENT · BLACK",color:C.ink}];
  panels.forEach(e=>{tx(g,e.x,434,e.label,"eyebrow",e.color);line(g,e.x,459,e.x+380,459,e.color,3);});
  if(b===0){
   tx(g,860,545,"material","body",C.blue);tx(g,860,597,"+ square contributions","body",C.blue);tx(g,1350,545,"material","body",C.ink);tx(g,1350,597,"+ square contributions","body",C.ink);
   tx(g,860,760,"Initialize once.","title",C.ink,{"font-size":67});tx(g,860,832,"Maintain through make and restore.","body",C.muted);tx(g,860,925,"The leaf need not rescan all pieces for this sum.","small",C.muted,{"font-size":22});
   return p=>({scorePerspective:"engine",fullRescanAtLeaf:false});
  }
  const old=tx(g,860,538,"− 10 old square","mono",C.muted,{"font-size":28}),fresh=tx(g,860,601,"+ 20 new square","mono",C.blue,{"font-size":28}),capture=tx(g,1350,538,"− 100 pawn","mono",C.rose,{"font-size":28}),captSq=tx(g,1350,601,"− 25 square","mono",C.rose,{"font-size":28});
  tx(g,860,729,"+10","number",C.blue);tx(g,1350,729,"−125","number",C.rose);tx(g,860,800,"engine total change","small",C.muted);tx(g,1350,800,"opponent total change","small",C.muted);tx(g,860,922,"Exact bookkeeping deltas for this move · not a full searched score","small",C.muted,{"font-size":20});
  B.highlight("f3",C.teal);B.highlight("d4",C.blue);
  return p=>{B.reset(F.hero);B.move("f3","d4",ramp(p,.08,.6));opacity(old,ramp(p,.05,.2));opacity(fresh,ramp(p,.2,.4));opacity(capture,ramp(p,.4,.6));opacity(captSq,ramp(p,.55,.72));return{engineDelta:10,opponentDelta:-125,scoreDelta:135,isSearchedEvaluation:false};};
 }
 if(b===2){
  B.setFen(F.captured);tx(g,850,452,"STATIC LEAF VALUE","eyebrow",C.blue);linesText(g,840,570,["engineScore","− opponentScore"],"title",C.ink,94);line(g,850,723,1715,723,C.ink,2);tx(g,850,808,"Capture swing: +135 cp","body",C.teal);tx(g,850,868,"+10 − (−125)","mono",C.muted,{"font-size":30});tx(g,850,931,"Engine perspective · the full position score is not shown","small",C.muted,{"font-size":20});return p=>({scoreFormula:"engineScore-opponentScore",exampleDelta:135});
 }
 B.setFen(F.captured);const tr=networkTree(g,{x:850,y:435,width:880,levels:4,branches:2});tx(g,850,386,"THE SEARCH PUTS THE ESTIMATE IN CONTEXT","eyebrow",C.blue);tx(g,850,899,"The opponent still gets a reply.","title",C.ink,{"font-size":59});tx(g,850,949,"A material advantage alone is not a tactical proof.","small",C.muted,{"font-size":22});return p=>{tr.reveal(p);return{staticEvaluationIsPerfect:false};};
}

function numericTree(g,{x=780,y=397,width=940,dy=180,scale=1,order=["A","B","C"],swapC=false}={}){
 const root=node(g,x+width/2,y,"?",{color:C.blue,r:32*scale,label:"ENGINE / MAX"}),branches={},edges={},leaves={},leafEdges={};
 const vals={A:[3,8],B:[4,6],C:swapC?[9,2]:[2,9]};
 order.forEach((name,i)=>{
  const xx=x+(i+.5)*width/3,yy=y+dy;edges[name]=curve(g,root.x,root.y+32*scale,xx,yy-29*scale,C.line,2.4);
  branches[name]=node(g,xx,yy,"?",{r:29*scale,label:name+" / MIN"});
  vals[name].forEach((value,k)=>{const lx=xx+(k-.5)*width/5.5,ly=yy+dy,id=name+value;leafEdges[id]=curve(g,xx,yy+29*scale,lx,ly-27*scale,C.line,2);leaves[id]=node(g,lx,ly,value,{r:27*scale});});
 });
 return{root,branches,edges,leaves,leafEdges,vals,setRoot(v){root.text.textContent=v;},setBranch(n,v){branches[n].text.textContent=v;},all(){for(const[n,v]of Object.entries({A:3,B:4,C:2}))this.setBranch(n,v);this.setRoot(4);},showLeaves(names){for(const[k,v]of Object.entries(leaves))opacity(v.g,names.includes(k)?1:.12);for(const[k,v]of Object.entries(leafEdges))opacity(v,names.includes(k)?1:.2);},edge(name,color=C.blue){set(edges[name],{stroke:color,"stroke-width":4});},leaf(id,color=C.blue){set(leafEdges[id],{stroke:color,"stroke-width":4});set(leaves[id].g.querySelector("circle"),{stroke:color});}};
}
function recursionScene(g,b){
 title(g,"08 / RECURSION WITH AN OPPONENT",b===0?"The opponent gets a vote.":b===1?"A good move must survive a reply.":b===2?"The same question, one level deeper.":"Values return through choices.");
 const T=numericTree(g),B=board(g,135,515,290,"");B.setFen(F.hero);
 tx(g,80,411,"ENGINE","eyebrow",C.blue);tx(g,80,457,"higher is better","body",C.blue);tx(g,80,906,"Toy search values · engine perspective","small",C.muted,{"font-size":20});
 if(b===0){tx(g,780,916,"Engine chooses the maximum. Opponent chooses the minimum.","small",C.ink,{"font-size":23});return p=>{opacity(T.root.g,ramp(p,0,.1));for(const name of["A","B","C"]){opacity(T.branches[name].g,ramp(p,.15,.4));opacity(T.edges[name],ramp(p,.1,.32));}T.showLeaves(p>.52?["A3","A8","B4","B6","C2","C9"]:[]);return{rootTurn:"max",replyTurn:"min"};};}
 if(b===1){const formula=tx(g,780,924,"min(3, 8) = 3","mono",C.blue,{"font-size":31});return p=>{const showB=ramp(p,.4,.7);T.showLeaves(["A3","A8",...(showB>.2?["B4","B6"]:[])]);T.setBranch("A",p>.23?3:"?");T.setBranch("B",p>.57?4:"?");T.edge("A");set(T.edges.B,{stroke:p>.57?C.teal:C.line,"stroke-width":p>.57?4:2.4});formula.textContent=p>.57?"max(3, 4, …) → 4 so far":"min(3, 8) = 3";return{A:3,B:p>.57?4:null,opponentCanChooseLower:true};};}
 if(b===2){
  const steps=["MAKE","CALL","RETURN","RESTORE"],active=tx(g,80,960,"MAKE","mono",C.blue,{"font-size":29});tx(g,780,926,"Magic(depth − 1, other side, …)","mono",C.ink,{"font-size":30});
  return p=>{T.all();const k=Math.min(3,Math.floor(p*4));active.textContent=steps[k];const travel=k===0?ease(p*4):k===3?1-ease((p-.75)*4):1;B.reset(F.hero);B.move("f3","d4",travel);T.edge("B");for(const id of["B4","B6"]){set(T.leafEdges[id],{stroke:C.line,"stroke-width":2});set(T.leaves[id].g.querySelector("circle"),{stroke:C.ink});}T.leaf(k===2?"B6":"B4",C.teal);return{recursionStep:steps[k],boardRestored:k===3&&travel<.001};};
 }
 T.all();T.edge("B");T.leaf("B4");tx(g,780,924,"max(min(3,8), min(4,6), min(2,9)) = 4","mono",C.ink,{"font-size":28});
 return p=>{const a=ramp(p,.05,.6);set(T.root.g.querySelector("circle"),{fill:a>.6?"#E7EDFF":C.paper});return{backedUp:{A:3,B:4,C:2,root:4},selectedRootMove:"B"};};
}

function boundsScene(g,b){
 title(g,"09 / ALPHA–BETA",b===0?"We already have a four.":b===1?"The minimum can only fall.":b===2?"This branch cannot beat four.":"When the bounds meet, stop.");
 const T=numericTree(g),left=group(g);T.setRoot(4);T.setBranch("B",4);T.edge("B");
 opacity(T.branches.A.g,.2);opacity(T.edges.A,.2);for(const id of["A3","A8"]) {opacity(T.leaves[id].g,.12);opacity(T.leafEdges[id],.12);}
 const known=tx(left,85,445,"4","number",C.blue,{"font-size":110});tx(left,85,493,"BEST ROOT CHOICE","eyebrow",C.blue,{"font-size":18});
 tx(left,85,581,"A minimizing reply", "body",C.muted);tx(left,85,625,"sets an upper bound.", "body",C.muted);
 T.leaves.C9.text.textContent="?";opacity(T.leaves.C9.g,.45);
 if(b===0){T.showLeaves(["B4","B6"]);tx(g,780,924,"Can another branch improve the root's known choice?","small",C.muted,{"font-size":25});return p=>{opacity(T.edges.C,ramp(p,.25,.6));opacity(T.branches.C.g,ramp(p,.35,.7));return{alpha:4,beta:null};};}
 const bound=tx(left,85,756,"≤ 2","title",C.brass,{"font-size":86});tx(left,85,815,"NEW MIN BRANCH","eyebrow",C.brass,{"font-size":18});T.showLeaves(["B4","B6","C2"]);T.edge("C",C.brass);
 if(b===1){tx(g,780,924,"min(2, anything else) ≤ 2","mono",C.brass,{"font-size":33});return p=>{const r=ramp(p,.08,.42);opacity(T.leaves.C2.g,r);T.leaf("C2",C.brass);T.setBranch("C",p>.32?"≤2":"?");opacity(bound,r);return{alpha:4,beta:p>.32?2:null,minimumUpperBound:2};};}
 T.setBranch("C","≤2");T.leaf("C2",C.brass);set(T.leafEdges.C9,{stroke:C.rose,"stroke-dasharray":"8 9",opacity:.6});T.leaves.C9.text.textContent="×";set(T.leaves.C9.text,{fill:C.rose});opacity(T.leaves.C9.g,.6);
 const stopX=T.leaves.C9.x,stopY=T.leaves.C9.y;line(g,stopX-22,stopY-83,stopX+22,stopY-83,C.rose,5);
 if(b===2){tx(g,780,924,"The remaining reply is unnecessary for this root decision.","small",C.ink,{"font-size":24});return p=>({alpha:4,beta:2,cutoff:true,skippedLeaf:"C9",isSafeBoundCutoff:true});}
 tx(g,85,917,"β ≤ α","mono",C.brass,{"font-size":46});tx(g,780,921,"A bound in the searched tree · not a proof beyond its horizon","small",C.muted,{"font-size":22});
 return p=>({alpha:4,beta:2,condition:"beta <= alpha",cutoff:true,exactUnsearchedLeafValueClaim:false});
}

function orderingScene(g,b){
 title(g,"10 / SPEND THE WORK WISELY",b===0?"Same tree. Earlier information.":b===1?"Ordering has a cost, too.":b===2?"A shortlist is a different promise.":"Keep the last completed answer.");
 if(b===0){
  const L=numericTree(g,{x:165,y:437,width:650,dy:170,scale:.8,order:["A","B","C"],swapC:true}),R=numericTree(g,{x:1100,y:437,width:650,dy:170,scale:.8,order:["B","C","A"]});
  tx(g,145,355,"LESS HELPFUL ORDER","eyebrow",C.muted);tx(g,1095,355,"HELPFUL ORDER","eyebrow",C.blue);
  line(g,960,356,960,933,C.line,1);const lc=tx(g,145,925,"0 leaf evaluations","mono",C.muted,{"font-size":27}),rc=tx(g,1095,925,"0 leaf evaluations","mono",C.blue,{"font-size":27});
  const leftOrder=["A3","A8","B4","B6","C9","C2"],rightOrder=["B4","B6","C2","A3"];
  return p=>{for(const T of[L,R]){T.setRoot("?");for(const name of["A","B","C"])T.setBranch(name,"?");}R.leaves.C9.text.textContent="9";R.leaves.A8.text.textContent="8";set(R.leafEdges.C9,{stroke:C.line,"stroke-dasharray":"none"});set(R.leafEdges.A8,{stroke:C.line,"stroke-dasharray":"none"});const n=Math.min(6,Math.floor(p*7)),m=Math.min(4,Math.floor(p*5));L.showLeaves(leftOrder.slice(0,n));R.showLeaves(rightOrder.slice(0,m));lc.textContent=`${n} leaf evaluations`;rc.textContent=`${m} leaf evaluations`;if(n>=2)L.setBranch("A",3);if(n>=4)L.setBranch("B",4);if(n>=6){L.setBranch("C",2);L.setRoot(4);}if(m>=2){R.setBranch("B",4);R.setRoot(4);}if(m>=3){R.setBranch("C","≤2");set(R.leafEdges.C9,{stroke:C.rose,"stroke-dasharray":"6 7"});R.leaves.C9.text.textContent="×";opacity(R.leaves.C9.g,.5);}if(m>=4){R.setBranch("A","≤3");set(R.leafEdges.A8,{stroke:C.rose,"stroke-dasharray":"6 7"});R.leaves.A8.text.textContent="×";opacity(R.leaves.A8.g,.5);}return{sameRootValue:4,evaluatedLeavesLessHelpful:n,evaluatedLeavesHelpful:m,finalLeafCounts:[6,4],toyTree:true};};
 }
 if(b===1){
  const B=board(g,135,430,420,"ORIGINAL HEURISTIC · NO NETWORK");B.setFen(F.hero);
  const names=["CAPTURE / MATERIAL","PIECE-SQUARE DELTA","SPECIAL-MOVE PRIORITY"],rows=[];
  names.forEach((s,i)=>{const y=407+i*100;box(g,810,y,930,73,C.paper,C.line,8);rows.push(glowDot(g,845,y+36));tx(g,890,y+45,s,"mono",C.ink,{"font-size":25});});
  line(g,810,741,1740,741);tx(g,810,808,"Cheap scores → sort the candidates","body",C.blue);tx(g,810,861,"A shallow-search ordering pass costs more work.","body",C.muted);tx(g,810,933,"Ordering changes the visit order, not the set of moves.","small",C.muted,{"font-size":22});
  return p=>{rows.forEach((d,i)=>opacity(d,ramp(p,i*.17,i*.17+.25)));return{heuristicSort:"O(m log m) + O(m) scoring",usesNeuralInference:false};};
 }
 if(b===2){
  const ys=[445,532,619,706,793],labels=["candidate A","candidate B","candidate C","candidate D","candidate E"],tokens=[];
  labels.forEach((s,i)=>{const fill=i<3?C.paper:"none",color=i<3?C.blue:C.rose;const r=box(g,190,ys[i],560,63,fill,i<3?C.line:C.rose,6);if(i>=3)set(r,{"stroke-dasharray":"8 8"});tx(g,220,ys[i]+42,s,"mono",i<3?C.ink:C.rose,{"font-size":27});tokens.push(r);});
  tx(g,945,444,"ORDERING","eyebrow",C.blue);tx(g,945,508,"All candidates stay eligible.","body");tx(g,945,622,"HARD TOP-K","eyebrow",C.rose);tx(g,945,686,"Omitted moves may contain", "body",C.ink);tx(g,945,730,"the best continuation.","body",C.ink);
  tx(g,945,870,"Original experiments include hard top-four limits.","small",C.muted,{"font-size":23});tx(g,945,919,"That is not a bound-based alpha–beta proof.","small",C.rose,{"font-size":23});
  return p=>{tokens.forEach((n,i)=>opacity(n,i<3?1:1-.7*ramp(p,.15,.65)));return{topKIsGuaranteedSafe:false,originalExperimentTopK:4};};
 }
 const depths=[2,4,6,8],cards=[];
 depths.forEach((depth,i)=>{const x=150+i*440;box(g,x,428,370,290,C.paper,C.line,10);tx(g,x+36,483,"DEPTH","eyebrow",C.muted);tx(g,x+36,595,String(depth),"number",i<3?C.blue:C.brass,{"font-size":90});const status=tx(g,x+36,667,i<3?"completed":"unfinished","mono",i<3?C.teal:C.brass,{"font-size":25});const bar=box(g,x+36,696,298,5,C.pale,C.pale,2);cards.push({x,status,bar});});
 line(g,150,803,1775,803,C.ink,2);const clock=glowDot(g,150,803,C.brass);tx(g,150,908,"A deadline can discard the unfinished iteration.","body");tx(g,150,954,"Return the last completed search result.","small",C.teal,{"font-size":27});
 return p=>{cards.forEach((c,i)=>{const fill=ramp(p,i*.19,i*.19+.17);set(c.bar,{width:298*(i===3?.62:1)*fill,fill:i<3?C.teal:C.brass});opacity(c.status,i<3?ramp(p,i*.19+.14,i*.19+.18):ramp(p,.75,.9));});set(clock,{cx:lerp(150,1775,ease(p))});return{iterations:[2,4,6],unfinishedDepth:8,lastCompletedDepth:6};};
}

const helpers={C,el,group,tx,line,box,title,arrow,curve,pill,glowDot,board,F,networkTree,piece,clamp,ease,ramp,lerp,opacity,set,linesText};
const systemScenes=window.MrBitsSystemScenes?window.MrBitsSystemScenes(helpers):null;
function pendingScene(g,b){title(g,"PICTURE MASTER IN PRODUCTION","The next scene is being prepared.");tx(g,82,425,"This temporary editorial marker is not a finished episode frame.","body",C.muted);return p=>({productionPlaceholder:true});}
const builders=[decisionScene,growthScene,positionScene,moveScene,tablesScene,restoreScene,scoreScene,recursionScene,boundsScene,orderingScene,systemScenes?.systemScene||pendingScene,systemScenes?.nextScene||pendingScene];
function normalizeTimeline(input){
 const source=input||DEFAULT_DATA,chapters=source.chapters.map((c,i)=>{
  const duration=Number(c.duration??c.target_duration??DEFAULT_DATA.chapters[i]?.duration??60),start=Number(c.start??0),fallback=DEFAULT_DATA.chapters.find(d=>d.id===c.id)||DEFAULT_DATA.chapters[i];
  const beats=(c.visual_beats?.length?c.visual_beats:fallback?.visual_beats||[{offset:0,duration}]).map((b,j,all)=>({...b,offset:Number(b.offset??0),duration:Number(b.duration??((all[j+1]?.offset??duration)-(b.offset??0)))}));
  return{...fallback,...c,start,duration,visual_beats:beats};
 });
 return{...source,chapters,duration_seconds:Number(source.duration_seconds??Math.max(...chapters.map(c=>c.start+c.duration)))};
}
function setEpisodeData(input){data=normalizeTimeline(input);currentKey="";document.getElementById("scrubber").max=data.duration_seconds;const select=document.getElementById("chapterSelect");select.replaceChildren();data.chapters.forEach((c,i)=>{const o=document.createElement("option");o.value=i;o.textContent=`${String(i+1).padStart(2,"0")} · ${c.title}`;select.append(o);});return{duration_seconds:data.duration_seconds,chapter_count:data.chapters.length,scene_count:builders.length};}
const formatTime=t=>`${String(Math.floor(t/60)).padStart(2,"0")}:${String(Math.floor(t%60)).padStart(2,"0")}`;
function renderAt(input){
 const t=clamp(Number(input)||0,0,data.duration_seconds);currentTime=t;
 // The latest explicit start owns a boundary. Adjacent chapter end sums can differ
 // by one floating-point rounding unit, so matching both start and end is unsafe.
 let index=0;for(let i=0;i<data.chapters.length;i++)if(data.chapters[i].start<=t+1e-8)index=i;
 const c=data.chapters[index],local=clamp(t-c.start,0,c.duration);let bi=0;for(let i=0;i<c.visual_beats.length;i++)if(local>=c.visual_beats[i].offset)bi=i;
 const beat=c.visual_beats[bi],p=clamp((local-beat.offset)/Math.max(.001,beat.duration));
 const key=c.id+":"+bi;if(key!==currentKey){content.replaceChildren();updateScene=(builders[index]||pendingScene)(content,bi);currentKey=key;}
 const sceneState=updateScene(p)||{};
 // Quick fade at chapter entry only; sentence-anchored beats change without a blackout.
 opacity(content,ramp(local,0,.4));
 set(progressLine,{x2:80+1760*t/data.duration_seconds});chapterHeading.textContent=c.title.toUpperCase();chapterCounter.textContent=`${String(index+1).padStart(2,"0")} / ${String(data.chapters.length).padStart(2,"0")}`;
 footer.textContent="EPISODE 01  /  INSIDE THE SEARCH";
 document.getElementById("scrubber").value=t;document.getElementById("time").textContent=`${formatTime(t)} / ${formatTime(data.duration_seconds)}`;document.getElementById("chapterSelect").value=index;
 lastMetadata={time:t,chapterId:c.id,chapterIndex:index,beatIndex:bi,chapterStart:c.start,chapterDuration:c.duration,chapterProgress:local/c.duration,beatProgress:p,beatOnscreen:beat.onscreen||null,...sceneState};return lastMetadata;
}
window.setEpisodeData=setEpisodeData;window.renderAt=renderAt;
window.MrBitsEpisode={version:"episode01-ivory-circuit-v1",palette:C,stageSize:[1920,1080],getTimeline:()=>data,getState:()=>lastMetadata,fixtures:{e2e4:2342,moveBinary:"0000100100100110",mapping:"a8-first",heroParent:F.hero,heroChild:F.captured},sceneCount:builders.length};
setEpisodeData(DEFAULT_DATA);renderAt(0);
let playing=false,previous=0;
document.getElementById("play").addEventListener("click",()=>{if(window.__CAPTURE_MODE__)return;playing=!playing;previous=0;document.getElementById("play").textContent=playing?"Pause visuals":"Play visuals";if(playing)requestAnimationFrame(tick);});
function tick(now){if(!playing||window.__CAPTURE_MODE__)return;if(previous)renderAt(Math.min(data.duration_seconds,currentTime+(now-previous)/1000));previous=now;if(currentTime>=data.duration_seconds){playing=false;document.getElementById("play").textContent="Play visuals";}else requestAnimationFrame(tick);}
document.getElementById("scrubber").addEventListener("input",e=>renderAt(Number(e.target.value)));
document.getElementById("chapterSelect").addEventListener("change",e=>renderAt(data.chapters[Number(e.target.value)].start+.5));
})();
