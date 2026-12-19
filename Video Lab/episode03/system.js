"use strict";
// Episode 03 chapters 11-13. Separate implementations are drawn in separate lanes.
// Geometry, rule permission, forward bookkeeping and return equality are not conflated.
window.MrBitsEpisode03System = api => {
 const {C,el,set,group,tx,line,box,title,arrow,pill,glowDot,board,F,FIX,clamp,ramp,lerp,opacity,flowingEdge,beatLayers,rail}=api;
 const cases=FIX.cases||{},anchor=FIX.anchor||{};
 const pinned=cases.pinned_rook,whiteEP=cases.white_ep,blackEP=cases.black_ep_audit;
 const placement=s=>s.placement||s.fen;
 const footer=(g,text)=>tx(g,960,1005,text,"mono",C.muted,{"font-size":18,"text-anchor":"middle"});
 const labels=(g,x,y,lines,color=C.muted,size=27,dy=43)=>lines.map((s,i)=>tx(g,x,y+i*dy,s,"small",color,{"font-size":size}));
 function layerTitles(g,eyebrow,texts){const L=texts.map(()=>group(g));texts.forEach((s,i)=>title(L[i],eyebrow,s));return L;}
 function card(g,x,y,w,h,kicker,main,color=C.cyan,sub=""){
  const q=group(g);box(q,x,y,w,h,"url(#glass)",color,13).setAttribute("stroke-opacity",.5);
  const compact=h<150;
  tx(q,x+23,y+(compact?29:37),kicker,"eyebrow",color,{"font-size":compact?15:17});
  tx(q,x+23,y+(compact?65:83),main,"body",C.ink,{"font-size":compact?27:30});
  if(sub)tx(q,x+23,y+(compact?100:h-24),sub,"small",C.muted,{"font-size":compact?22:23});return q;
 }
 function implementationLanes(g,{y=375}={}){
  const left=group(g),right=group(g),w=780,h=116,x1=115,x2=1025;
  tx(left,x1,y-28,"ORIGINAL / Kernel.cpp","eyebrow",C.cyan,{"font-size":21});
  tx(right,x2,y-28,"LATER / V7 Position.hpp","eyebrow",C.teal,{"font-size":21});
  const a=[
   card(left,x1,y,w,h,"PREPARE FIXED GEOMETRY","MovesPreCalculation",C.cyan,"per-piece / per-square tables"),
   card(left,x1,y+170,w,h,"READ CURRENT POSITION","GetMovesForThisPiece",C.cyan,"occupancy / context / dedicated castling checks"),
   card(left,x1,y+340,w,h,"COMMIT AND RETURN CANDIDATES","MakeChanges / ReturnChanges",C.cyan,"original manual position machinery")
  ];
  const b=[
   card(right,x2,y,w,h,"GENERATE OWN CANDIDATES","LegalMoves",C.teal,"independent offsets and ray loops"),
   card(right,x2,y+170,w,h,"SPECIAL ELIGIBILITY + INSPECTION","Apply / test mover's king",C.teal,"history and castling transit still matter"),
   card(right,x2,y+340,w,h,"RECOVER THE INSPECTED POSITION","Touched-cell return guard",C.teal,"temporary tests do not commit game moves")
  ];
  const edges=[];for(let i=0;i<2;i++){edges.push(flowingEdge(left,x1+w/2,y+h+i*170,x1+w/2,y+170+i*170,C.cyan));edges.push(flowingEdge(right,x2+w/2,y+h+i*170,x2+w/2,y+170+i*170,C.teal));}
  line(g,960,y-55,960,y+485,C.line,1.4,{"stroke-dasharray":"5 10",opacity:.55});
  return{left,right,update(p){a.forEach((n,i)=>opacity(n,ramp(p,i*.12,i*.12+.18)));b.forEach((n,i)=>opacity(n,ramp(p,.05+i*.12,.23+i*.12)));edges.forEach((e,i)=>e.update(ramp(p,.15+(i%2)*.05,.75)));}};
 }
 function legalityScene(g){
  const L=layerTitles(g,"CANDIDATE, LEGAL MOVE, USEFUL CHOICE",[
   "A candidate still has a king-safety question.",
   "An ordinary move can uncover its own king.",
   "The later generator inspects and restores.",
   "Other rule conditions still need their own tests.",
   "Two implementations. Their own candidates.",
   "A legal move can still be a poor choice."
  ]);
  const stages=rail(L[0],120,455,["GEOMETRY","OCCUPANCY + CONTEXT","KING SAFETY"],{width:1670,color:C.cyan,gap:35});
  labels(L[0],155,670,["Which destinations fit the piece?","Which permissions does this position retain?","Would this side's king remain safe?"],C.muted,31,72);
  footer(L[0],"Conceptual questions / not a data pipe joining two different generators");
  const B=board(g,165,395,465,"SELECTED CANDIDATE / e2-d2"),status=tx(g,900,420,"","eyebrow",C.rose,{"font-size":22});
  labels(L[1],900,530,["White rook moves e2 to d2.","Black rook's e8-e1 line opens.","White's king would be attacked."],C.ink,30,75);
  pill(L[1],910,850,"HYPOTHETICAL CANDIDATE / ILLEGAL",C.rose,800);
  const inspectRows=["1  Generate its own candidates","2  Apply one for inspection","3  Test the moving side's king","4  Restore the inspected position"];
  inspectRows.forEach((s,i)=>{box(L[2],900,470+i*91,810,65,"url(#glass)",i===2?C.rose:C.line,9);tx(L[2],924,512+i*91,s,"mono",i===2?C.rose:C.ink,{"font-size":25});});
  const inspected=pill(L[2],900,888,"REJECTED CANDIDATE / GAME POSITION UNCHANGED",C.teal,835);
  card(L[3],130,400,790,345,"EN PASSANT ELIGIBILITY","The preceding pawn move matters.",C.gold);
  labels(L[3],155,540,["opposing pawn / correct rank","two-square advance / adjacent file","immediate opportunity"],C.muted,28,60);
  card(L[3],1010,400,790,345,"CASTLING PERMISSION","The king's transit matters.",C.gold);
  labels(L[3],1035,540,["rights / clear intervening squares","safe starting and transit squares","safe destination"],C.muted,28,60);
  footer(L[3],"A final-position king test complements these conditions; it does not replace them.");
  const lanes=implementationLanes(L[4],{y:365});
  footer(L[4],"V7 builds and filters its own candidates; it does not consume the original prepared vector.");
  labels(L[5],900,455,["GEOMETRY  /  route reachable","LEGALITY  /  move permitted","JUDGMENT  /  examine the replies"],C.ink,30,102);
  pill(L[5],920,860,"SEARCH STILL HAS WORK TO DO",C.gold,690);
  let last=-1;
  return({b,p})=>{
   beatLayers(L,b,p);stages.update(Math.min(2,Math.floor(p*3)));lanes.update(p);
   opacity(B.g,[1,2,5].includes(b)?1:0);opacity(status,[1,2].includes(b)?1:0);
   if([1,2].includes(b)){
    B.reset(placement(pinned.before));
    if(b===1)B.move("e2","d2",ramp(p,.06,.36),{raise:.22});
    else if(p<.62)B.move("e2","d2",ramp(p,.07,.30),{raise:.22});
    else if(p<.86){B.reset(placement(pinned.after_expected));B.move("d2","e2",ramp(p,.65,.84),{raise:.22});}
    else B.reset(placement(pinned.before));
    const open=b===1?p>=.36:p>=.30&&p<.65;
    status.textContent=open?"OWN KING ATTACKED / REJECT":"TEMPORARY INSPECTION / NOT A GAME MOVE";
    set(status,{fill:open?C.rose:C.teal});
    B.clearOverlay();B.highlight("e2",C.cyan,.2);B.highlight("d2",C.violet,.2);
    if(open){B.path("e8","e1",C.rose);B.highlight("e1",C.rose,.35);}
    opacity(inspected,b===2?ramp(p,.3,.5):0);
   }
   if(b===5){B.reset(placement(anchor.after));B.clearOverlay();B.highlight("g4",C.cyan,.25);B.highlight("d1",C.gold,.28);B.path("g4","d1",C.gold);B.caption.textContent="A LEGAL CAPTURE / NOT A RECOMMENDATION";}
   else B.caption.textContent="SELECTED CANDIDATE / e2-d2";
   last=b;
   return{twoIndependentImplementations:true,originalConsumesPreparedTables:true,laterConsumesOriginalVector:false,ordinaryKingSafetyExample:"e2d2",ordinaryCandidateLegal:false,temporaryPositionRestored:b===2&&p>=.86,legalIsBest:false};
  };
 }
 function restoreScene(g){
  const L=layerTitles(g,"FORWARD POSITION AND RETURN CONTRACT",[
   "The original manual return has two owners.",
   "Footprint and meaning are different.",
   "Exercise the functions. Compare the views.",
   "A forward score can drift while undo succeeds.",
   "Check the child and the recovered parent.",
   "The later guard uses a different recovery path."
  ]);
  card(L[0],125,390,780,375,"ORIGINAL CALLER","Restore the saved shared views.",C.cyan);
  labels(L[0],150,540,["White occupancy mask","Black occupancy mask","engineScore / opponentScore"],C.muted,29,65);
  card(L[0],1015,390,780,375,"ReturnChanges","Recover board cells and counters.",C.violet);
  labels(L[0],1040,540,["piece identities / source and target","extra victim or rook squares","movement counters"],C.muted,29,65);
  footer(L[0],"Both parts complete the original manual return; neither part is the whole protocol alone.");
  const footprintCases=[cases.promotion_q,whiteEP,cases.castle_white_short],mini=[];
  footprintCases.forEach((c,i)=>{
   const x=145+i*595,B=board(L[1],x+52,470,300,""),count=[2,3,4][i],names=["PROMOTION","EN PASSANT","STANDARD CASTLING"];
   B.reset(placement(c.before));opacity(B.caption,0);tx(L[1],x+210,375,String(count),"number",i===0?C.cyan:i===1?C.gold:C.violet,{"font-size":79,"text-anchor":"middle"});
   tx(L[1],x+210,424,names[i],"eyebrow",C.muted,{"font-size":17,"text-anchor":"middle"});
   const touched=c.touched_squares;mini.push({B,touched,color:i===0?C.cyan:i===1?C.gold:C.violet});
   tx(L[1],x+210,900,touched.join(" / "),"mono",C.muted,{"font-size":24,"text-anchor":"middle"});
  });
  footer(L[1],"Identity, movement history and derived views also matter; a cell count is not the complete operation.");
  const B=board(g,165,405,450,"SOURCE-VERIFIED SELECTED FIXTURE");
  const testRows=["Exercise the unchanged original functions","Compare cells, counters and masks","Check the rule permission independently","Recompute evaluation from the source tables","Compare the returned parent"];
  testRows.forEach((s,i)=>{box(L[2],850,405+i*102,925,72,"url(#glass)",C.line,9);tx(L[2],876,450+i*102,s,"small",C.ink,{"font-size":25});});
  footer(L[2],"19 retained native cases / independent reference checks / finite examples, not a universal proof");
  tx(L[3],860,395,"OBSERVED ORIGINAL BLACK EN PASSANT", "eyebrow",C.gold,{"font-size":19});
  card(L[3],855,440,420,240,"CACHED ORIGINAL", "+40 cp",C.gold,"maintained total after c4xd3");
  card(L[3],1340,440,455,240,"RECOMPUTED FROM BOARD", "+55 cp",C.teal,"same position / original square tables");
  tx(L[3],860,790,"15 cp difference", "title",C.gold,{"font-size":55});
  tx(L[3],860,858,"Cells / masks / counters match. Tested undo restores.","small",C.muted,{"font-size":25});
  footer(L[3],"Source-audit finding documented; the video work does not modify the engine.");
  const matrix=[
   ["Retained fixture","Cells / masks","Forward score","Parent restored"],
   ["White en passant","match","match","yes"],
   ["Queen promotion","match","match","yes"],
   ["Black en passant","match","15 cp drift","yes"]
  ];
  const widths=[500,360,390,390],starts=[125,625,985,1375];matrix.forEach((row,r)=>row.forEach((text,c)=>{const x=starts[c],y=415+r*117;box(L[4],x,y,widths[c]-12,95,r===0?"#142940":"url(#glass)",r===3&&c===2?C.gold:C.line,8);tx(L[4],x+20,y+59,text,"small",r===0?C.cyan:r===3&&c===2?C.gold:C.ink,{"font-size":c===0?27:26});}));
  footer(L[4],"Forward correctness and return equality are tested separately in these examples.");
  card(L[5],150,390,1620,160,"LATER / V7 Position.hpp","Touched-cell scope guard",C.teal,"a different implementation from the original manual ReturnChanges path");
  const scope=rail(L[5],150,650,["SAVE AFFECTED VIEWS","APPLY / INSPECT","LEAVE SCOPE / RESTORE"],{width:1620,color:C.teal,gap:35});
  tx(L[5],960,850,"Cells + counters + masks + totals", "body",C.ink,{"font-size":34,"text-anchor":"middle"});
  footer(L[5],"Recovery safeguards and chess-rule permission remain separate responsibilities.");
  return({b,p})=>{
   beatLayers(L,b,p);opacity(B.g,b===2||b===3?1:0);scope.update(Math.min(2,Math.floor(p*3)));
   mini.forEach(({B,touched,color})=>{B.clearOverlay();const shown=Math.min(touched.length,Math.ceil(p*touched.length));touched.slice(0,shown).forEach(q=>B.highlight(q,color,.28));});
   if(b===2){B.reset(placement(whiteEP.before));let q=p<.60?ramp(p,.08,.35):1-ramp(p,.65,.88);B.move("e5","d6",q,{capture:"d5",raise:.22});B.clearOverlay();["e5","d6","d5"].forEach(q=>B.highlight(q,C.gold,.18));B.caption.textContent="SELECTED WHITE EN PASSANT / THEN RETURN";}
   if(b===3){B.reset(placement(blackEP.before));B.move("c4","d3",ramp(p,.04,.32),{capture:"d4",raise:.22});B.clearOverlay();["c4","d3","d4"].forEach(q=>B.highlight(q,C.gold,.22));B.caption.textContent="ORIGINAL BLACK EN PASSANT / c4xd3";}
   return{touchedSquareCounts:[2,3,4],manualReturnHasTwoParts:true,nativeCaseCount:19,observedBlackEpCachedCp:40,observedBlackEpRecomputedCp:55,observedDifferenceCp:15,testedBlackEpUndoRestored:true,originalEngineEdited:false,laterGuardIsOriginalManualRoutine:false};
  };
 }
 function sourceScene(g){
  const L=layerTitles(g,"ROUTES, RULES, EFFECTS AND JUDGMENT",[
   "Each implementation owns its path.",
   "The token names an action; state supplies context.",
   "Storage saves one kind of repeated work.",
   "An audit can name the responsibility.",
   "Geometry, legality and judgment ask different questions.",
   "Routes ready. Rules checked. State recovered."
  ]);
  const lanes=implementationLanes(L[0],{y:365});footer(L[0],"Original prepared-vector path and later independent generator are not one serial API pipeline.");
  const move=whiteEP.move,token=group(L[1]),bits=move.value.toString(2).padStart(16,"0"),fields=[{start:0,end:4,name:"TAG",color:C.gold},{start:4,end:7,name:"TO COL",color:C.teal},{start:7,end:10,name:"TO ROW",color:C.teal},{start:10,end:13,name:"FROM COL",color:C.cyan},{start:13,end:16,name:"FROM ROW",color:C.cyan}];
  bits.split("").forEach((v,i)=>{const f=fields.find(f=>i>=f.start&&i<f.end),x=155+i*99;box(token,x,420,84,102,v==="1"?f.color:"url(#glass)",f.color,8);tx(token,x+42,488,v,"mono",v==="1"?C.navy:C.ink,{"font-size":43,"text-anchor":"middle"});});
  fields.forEach(f=>tx(token,155+(f.start+(f.end-f.start)/2)*99-7,382,f.name,"eyebrow",f.color,{"font-size":17,"text-anchor":"middle"}));
  card(L[1],155,630,740,220,"BOARD","e5 source / d6 landing / d5 victim",C.cyan,"piece codes and current occupied squares");
  card(L[1],1020,630,740,220,"CONTEXT","Previous move: d7-d5",C.gold,"eligibility is not encoded by coordinates alone");
  footer(L[1],"Selected original token: "+move.hex+" / "+move.value+" / en passant tag 3");
  card(L[2],135,390,770,425,"ORIGINAL / PREPARED GEOMETRY","Retain the routes.",C.cyan);
  tx(L[2],170,560,String(FIX.tables.entries)+" move entries","number",C.cyan,{"font-size":54});
  tx(L[2],170,650,String(FIX.tables.payload_bytes)+" payload bytes","body",C.ink,{"font-size":33});
  labels(L[2],170,720,["plus vectors / capacities / allocations","per persistent worker"],C.muted,26,45);
  card(L[2],1010,390,770,425,"RUNTIME QUESTIONS REMAIN","Reuse is one saving.",C.violet);
  labels(L[2],1040,550,["current occupants","history and special eligibility","attack and king-safety decisions","search and evaluation"],C.muted,29,63);
  footer(L[2],"Move-entry payload is not the complete allocation footprint or the process's RAM usage.");
  const responsibilities=[
   ["GEOMETRY","fixed routes",C.cyan], ["OCCUPANCY","current blockers",C.teal], ["CONTEXT","history and permission",C.gold],
   ["EFFECTS","cells and cached views",C.violet], ["KING SAFETY","legal position",C.rose], ["JUDGMENT","opponent's replies",C.blue]
  ];
  responsibilities.forEach(([a,b,color],i)=>{const col=i%3,row=Math.floor(i/3);card(L[3],120+col*595,395+row*235,555,185,a,b,color);});
  footer(L[3],"A condition, changed cell or score mismatch can be investigated at its responsibility boundary.");
  const B=board(g,155,410,455,"THE OPEN DIAGONAL / SAME FAMILY POSITION");
  const questions=[card(L[4],830,395,950,130,"GEOMETRY","The route can reach d1.",C.cyan),card(L[4],830,580,950,130,"LEGALITY","A permitted capture is still a candidate.",C.teal),card(L[4],830,765,950,130,"JUDGMENT","The opponent's replies still matter.",C.gold)];
  const finalB=board(L[5],270,395,485,"THE POSITION REMAINS COHERENT");finalB.reset(placement(anchor.after));
  tx(L[5],1000,460,"Mr. Bits.","title",C.ink,{"font-size":85});
  labels(L[5],1005,600,["Fixed geometry stays ready.","Context travels with the position.","Search explores and recovers."],C.muted,31,90);
  pill(L[5],1010,920,"THE RULES BEHIND EVERY MOVE",C.cyan,700);
  return({b,p})=>{
   beatLayers(L,b,p);lanes.update(p);opacity(B.g,b===4?1:0);
   questions.forEach((q,i)=>opacity(q,b===4?ramp(p,i*.16,i*.16+.22):0));
   if(b===4){B.reset(placement(anchor.after));B.clearOverlay();B.highlight("g4",C.cyan,.25);B.highlight("d1",C.gold,.24);B.path("g4","d1",C.gold);}
   opacity(finalB.g,b===5?ramp(p,0,.12):0);
   return{twoIndependentSourcePaths:true,originalPreparedEntries:FIX.tables.entries,movePayloadBytes:FIX.tables.payload_bytes,payloadIsTotalRam:false,selectedEpToken:move.value,legalDoesNotMeanBest:true,allEarlierEpisodesPreserved:true};
  };
 }
 return{legalityScene,restoreScene,sourceScene};
};
