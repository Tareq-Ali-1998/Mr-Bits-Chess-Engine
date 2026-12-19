"use strict";
// Episode 02 chapters 10-12. Original source excerpts and native audited states
// are supplied by the core. This module performs no engine or network calls.
window.MrBitsEpisode02System = api => {
 const {C,el,set,group,tx,line,box,title,arrow,pill,glowDot,board,F,S,M,CODE,clamp,ramp,lerp,opacity,flowingEdge,beatLayers,stateInspector,candidateRail,codePanel,recordPanel,moveToken}=api;
 function signed(n){return n>0?"+"+n:String(n);}
 function blendState(base,restore){
  return {...base,whiteMask:restore.whiteMask,blackMask:restore.blackMask,engineScore:restore.engineScore,opponentScore:restore.opponentScore,evaluation:restore.evaluation};
 }
 function footer(g,text){return tx(g,960,1012,text,"mono",C.muted,{"font-size":18,"text-anchor":"middle"});}
 function siblingScene(g){
  const L=Array.from({length:6},()=>group(g)),B=board(g,150,410,455,"THE RESTORED BLACK PARENT");
  [
   "Another candidate. The same parent.",
   "The previous attempt left no pieces behind.",
   "Save again. Commit a different edge.",
   "A different static picture.",
   "Its descendants still need searching.",
   "The sibling returns the same parent."
  ].forEach((s,i)=>title(L[i],"A DIFFERENT CHILD / THE SAME RETURN CONTRACT",s));
  const rail=candidateRail(g,840,345,{width:890}),inspect=stateInspector(g,910,455,{width:840,keys:["c6","d6","e5","whiteMask","blackMask","evaluation"],heading:"POSITION VIEWS",rowHeight:62});
  moveToken(L[0],940,925,M.sibling,C.cyan);
  tx(L[0],1320,971,"selected / not yet applied","mono",C.muted,{"font-size":20});
  tx(L[1],940,935,"c6: Black knight / e5: White knight","small",C.teal,{"font-size":26});
  const record=recordPanel(L[2],910,450,S.root,{width:840,heading:"FRESH RETURN RECORD FOR d6xe5",capturedPiece:11,capturedCounter:2});
  tx(L[3],945,930,"+175 cp = this static position estimate","small",C.gold,{"font-size":28});
  tx(L[4],940,945,"Static pictures do not replace opponents' replies.","small",C.muted,{"font-size":25});
  tx(L[4],940,520,"Magic(1, false, 2266, alpha, beta)","mono",C.cyan,{"font-size":27});
  tx(L[4],940,605,"White still has a choice.","body",C.violet,{"font-size":33});
  const branch=group(L[4]);const parentDot=glowDot(branch,1340,740,C.cyan,8),edges=[];
  [1080,1340,1600].forEach((x,i)=>{edges.push(flowingEdge(branch,1340,750,x,865,i===1?C.violet:C.cyan));el("circle",{cx:x,cy:865,r:17,fill:"none",stroke:C.line,"stroke-width":2},branch);tx(branch,x,915,"?","mono",C.muted,{"font-size":26,"text-anchor":"middle"});});
  const back=pill(L[5],955,930,"PARENT RESTORED / KNOWLEDGE RETAINED",C.teal,770);
  let last=-1;
  return({b,p})=>{
   beatLayers(L,b,p);rail.update(1);
   opacity(inspect.g,b===2||b===4?0:1);
   if(last!==b){B.clearOverlay();B.highlight("d6",C.cyan,.24);B.highlight("e5",C.gold,.25);if(b!==1)B.path("d6","e5",C.cyan);if(b===1)B.highlight("c6",C.teal,.25);last=b;}
   const captureEnd=.72078,returnEnd=.31210;
   let state=S.root,inProgress=false;
   if(b<=1)B.reset(S.root.fen);
   if(b===2){B.reset(S.root.fen);B.move("d6","e5",ramp(p,.50,captureEnd),{raise:.23});record.update(ramp(p,.03,.50));state=p>=captureEnd?S.sibling:S.root;inProgress=p>.50&&p<captureEnd;}
   if(b===3||b===4){B.reset(S.sibling.fen);state=S.sibling;}
   if(b===5){
    B.reset(S.root.fen);B.move("d6","e5",1-ramp(p,.14,returnEnd),{raise:.23});
    state=p<.09?S.sibling:p<returnEnd?blendState(S.sibling,S.root):S.root;
    inProgress=p>=.09&&p<returnEnd;opacity(back,ramp(p,returnEnd,.46));
   }
   B.caption.textContent=b<=1||(b===5&&p>=returnEnd)?"THE RESTORED BLACK PARENT":b===5?"RETURN IN PROGRESS":b===2&&p<captureEnd?"COMMITTING THE PAWN CAPTURE":"THE PAWN-CAPTURE CHILD";
   inspect.update(state,{activeKeys:b===1?["c6","d6","e5"]:b===3?["evaluation"]:b===5?["whiteMask","blackMask","evaluation","d6","e5"]:[],inProgress});
   edges.forEach((e,i)=>e.update(ramp(p,.05+i*.1,.65+i*.1)));
   return {selectedSibling:"d6e5",encodedMove:2266,staticEstimate:b>=3?175:null,completeCandidateValueClaim:false,parentRestored:b<=1||(b===5&&p>=returnEnd)};
  };
 }
 function memoryScene(g){
  const L=Array.from({length:6},()=>group(g)),B=board(g,135,425,365,"ONE CURRENT POSITION");
  [
   "One position. A chain of unfinished calls.",
   "Vector objects own separate move buffers.",
   "Live memory follows the active work.",
   "The saving requires precise restoration.",
   "An early return still has a caller.",
   "Position rewinds. Search progress continues."
  ].forEach((s,i)=>title(L[i],"WHAT REMAINS LIVE DURING THE SEARCH",s));
  const frames=group(L[0]),frameRects=[];
  [
   {y:375,name:"BLACK / depth 2",sub:"candidate list + saved return record",c:C.cyan},
   {y:565,name:"WHITE / depth 1",sub:"its own list + its own return record",c:C.violet},
   {y:755,name:"BLACK / depth 0",sub:"leaf returns before move vector exists",c:C.teal}
  ].forEach(e=>{const q=group(frames);box(q,840,e.y,900,140,"url(#glass)",e.c,12);tx(q,875,e.y+52,e.name,"mono",e.c,{"font-size":28});tx(q,875,e.y+104,e.sub,"small",C.muted,{"font-size":26});frameRects.push(q);});
  arrow(L[0],790,622,825,622,C.cyan,3);
  const objects=[],buffers=[],links=[];
  [0,1].forEach(i=>{
   const y=418+i*240;
   box(L[1],120,y,600,165,"url(#glass)",i?C.violet:C.cyan,13);
   tx(L[1],150,y+57,i?"WHITE CALL FRAME":"BLACK CALL FRAME","eyebrow",i?C.violet:C.cyan,{"font-size":19});
   objects.push(pill(L[1],150,y+90,"vector object",i?C.violet:C.cyan,420));
   box(L[1],1060,y,700,165,"url(#glass)",C.line,13);
   tx(L[1],1090,y+45,"DYNAMIC MOVE-ELEMENT STORAGE","eyebrow",C.muted,{"font-size":17});
   const row=group(L[1]);for(let j=0;j<7;j++){box(row,1090+j*87,y+80,66,53,"url(#glass)",i?C.violet:C.cyan,6);tx(row,1123+j*87,y+115,j===6?"...":"move","mono",C.ink,{"font-size":15,"text-anchor":"middle"});}buffers.push(row);
   links.push(flowingEdge(L[1],742,y+117,1030,y+117,i?C.violet:C.cyan));
  });
  tx(L[1],120,976,"A vector's element buffer is not the same thing as the local vector object.","small",C.muted,{"font-size":26});
  tx(L[2],120,440,"O(depth x maximum live list size)","mono",C.cyan,{"font-size":53});
  tx(L[2],125,515,"plus fixed position data, tables and other runtime storage","small",C.muted,{"font-size":29});
  const sizes=[];for(let i=0;i<5;i++){const y=590+i*71;box(L[2],125+i*36,y,640-i*36,48,"url(#glass)",i<3?C.cyan:C.line,6);tx(L[2],145+i*36,y+32,"active frame / pending moves / return data","mono",i<3?C.ink:C.muted,{"font-size":19});sizes.push(glowDot(L[2],805,y+24,i<3?C.cyan:C.line,5));}
  tx(L[2],1020,715,"Visited positions can fade.","title",C.ink,{"font-size":53});
  tx(L[2],1020,805,"The return path remains live.","body",C.teal,{"font-size":30});
  const checklist=["board cells","movement counters","occupancy masks","running scores"],checks=[];
  checklist.forEach((s,i)=>{const y=408+i*125;box(L[3],855,y,880,90,"url(#glass)",C.line,10);tx(L[3],895,y+56,s,"mono",C.ink,{"font-size":30});checks.push(tx(L[3],1660,y+56,"OK","mono",C.teal,{"font-size":27,"text-anchor":"end"}));});
  tx(L[3],120,950,"Manual restoration is a correctness obligation, not free memory.","small",C.muted,{"font-size":26});
  const earlyLines=CODE.magic_entry_leaf.code.split("\n");
  const guard=earlyLines.slice(2,5).map(s=>s.replace(/^    /,""));
  const guardPanel=codePanel(L[4],850,400,{width:930,lines:guard,lineNumbers:[CODE.magic_entry_leaf.startLine+2,CODE.magic_entry_leaf.startLine+3,CODE.magic_entry_leaf.startLine+4],heading:"ORIGINAL TIME GUARD / EARLY RETURN",fontSize:25,lineHeight:61});
  tx(L[4],855,790,"Return to caller -> ordinary restoration","small",C.teal,{"font-size":29});
  tx(L[4],855,870,"0 here is not automatically a chess draw.","small",C.gold,{"font-size":27});
  const progress=group(L[5]),forward=glowDot(progress,900,500,C.cyan,8);
  ["elapsed time","profiling counters","returned knowledge"].forEach((s,i)=>{const y=470+i*155;tx(progress,900,y,s,"eyebrow",i===2?C.teal:C.cyan,{"font-size":20});arrow(progress,900,y+45,1710,y+45,i===2?C.teal:C.cyan,3);});
  pill(L[5],875,952,"RECOVER THE POSITION / KEEP THE WORK",C.teal,860);
  return({b,p})=>{
   beatLayers(L,b,p);opacity(B.g,b===1||b===2?0:1);B.reset(b<=2?S.reply.fen:S.root.fen);
   if(b===0)frameRects.forEach((q,i)=>opacity(q,ramp(p,.04+i*.12,.23+i*.12)));
   if(b===1){links.forEach((e,i)=>e.update(ramp(p,.05+i*.18,.65+i*.18)));buffers.forEach((q,i)=>opacity(q,ramp(p,.18+i*.18,.43+i*.18)));}
   if(b===2)sizes.forEach((d,i)=>opacity(d.g,ramp(p,.02+i*.1,.21+i*.1)));
   if(b===3)checks.forEach((q,i)=>opacity(q,ramp(p,.03+i*.15,.25+i*.15)));
   if(b===4)guardPanel.highlight(p<.45?0:1);
   if(b===5)forward.move(lerp(900,1710,p),515+155*Math.min(2,Math.floor(p*3)));
   return {oneWorkingBoard:true,vectorBufferIsSeparate:true,exactProductionFrameBytesClaim:false,positionRestored:b>=3,metricsRewound:false};
  };
 }
 function sourceLoopScene(g){
  const L=Array.from({length:6},()=>group(g)),raw=CODE.save_make_call_restore.code.split("\n");
  const first=raw.findIndex(s=>s.trim().startsWith("MakeChanges(currentMove)"));
  const sourceLines=raw.slice(first).map(s=>s.replace(/^        /,""));
  const lineNumbers=sourceLines.map((_,i)=>CODE.save_make_call_restore.startLine+first+i);
  const panel=codePanel(g,90,370,{width:1220,lines:sourceLines,lineNumbers,heading:"ORIGINAL Kernel.cpp / MAKE, CALL, RESTORE",fontSize:22,lineHeight:59});
  const codeTexts=[...panel.g.querySelectorAll("text.code")],numbers=[...panel.g.querySelectorAll("text.code-number")];
  const B=board(g,1435,455,285,"ONE WORKING BOARD"),rootBadge=pill(g,1390,884,"PARENT RECOVERED",C.teal,400);
  [
   "Here is the source beside the motion.",
   "The long names identify the saved values.",
   "A bounded update is one part of search.",
   "Keep the original policies distinct.",
   "Special cases deserve their own inspection.",
   "A score upward. The parent back."
  ].forEach((s,i)=>title(L[i],"THE SOURCE CATCHES UP WITH THE MECHANISM",s));
  const action=tx(g,1390,375,"MakeChanges","mono",C.cyan,{"font-size":29});
  const costs=["generate candidates","manage move vectors","order or search moves","recurse / return"],costDots=[];
  costs.forEach((s,i)=>{const y=410+i*128;pill(L[2],155,y,s,i%2?C.violet:C.cyan,650);costDots.push(glowDot(L[2],860,y+22,i%2?C.violet:C.cyan,7));});
  tx(L[2],1080,650,"Whole-search cost","title",C.ink,{"font-size":55});tx(L[2],1080,735,"extends beyond one update.","body",C.muted,{"font-size":30});
  const leafSource=CODE.magic_entry_leaf.code.split("\n"),leafIndex=leafSource.findIndex(s=>s.includes("return (engineScore - opponentScore)")),leafLine=leafSource[leafIndex].trim();
  const leafCode=codePanel(L[3],120,395,{width:1220,lines:[leafLine],lineNumbers:[CODE.magic_entry_leaf.startLine+leafIndex],heading:"ORIGINAL ORDINARY STATIC LEAF",fontSize:29,lineHeight:60});
  pill(L[3],120,660,"BOUND-BASED CUTOFF",C.teal,620);pill(L[3],120,806,"SELECTIVE TOP FOUR AT DEPTH 6+",C.gold,950);
  tx(L[3],1180,745,"Different reasons","body",C.ink,{"font-size":33});tx(L[3],1180,800,"to stop visiting moves.","body",C.muted,{"font-size":30});
  [
   {x:140,n:"2",t:"ordinary / promotion",c:C.cyan},{x:700,n:"3",t:"en passant",c:C.gold},{x:1260,n:"4",t:"castling",c:C.violet}
  ].forEach(e=>{tx(L[4],e.x,510,e.n,"number",e.c,{"font-size":140});tx(L[4],e.x,600,"squares","small",C.muted,{"font-size":29});tx(L[4],e.x,675,e.t,"mono",e.c,{"font-size":26});});
  pill(L[4],140,825,"LATER RAII GUARD / A DIFFERENT IMPLEMENTATION",C.teal,1450);
  tx(L[4],140,980,"The ordinary manual return just shown is not a universal special-case proof.","small",C.muted,{"font-size":25});
  const finalRecord=stateInspector(L[5],850,395,{width:900,keys:["c6","e5","whiteMask","blackMask","evaluation"],heading:"THE PARENT POSITION / RECOVERED",rowHeight:65});
  const finalBoard=board(L[5],150,420,450,"BACK AT THE PARENT");finalBoard.reset(S.root.fen);
  tx(L[5],850,920,"Returned score: r / next sibling ready","mono",C.teal,{"font-size":29});
  footer(g,"Original source / selected ordinary trace / leaf +125 is not a complete search result");
  return({b,p})=>{
   beatLayers(L,b,p);
   const showCode=b<2;opacity(panel.g,showCode?1:0);opacity(B.g,showCode?1:0);opacity(action,showCode?1:0);opacity(rootBadge,showCode?ramp(p,.93,.99):0);
   if(showCode){
    let i=0;
    if(p<.2){B.reset(S.root.fen);B.move("c6","e5",ramp(p,.03,.18),{raise:.2});i=0;action.textContent="MakeChanges";}
    else if(p<.53){B.reset(S.engine.fen);const v=p<.36?ramp(p,.21,.34):1-ramp(p,.37,.51);B.move("d2","d4",v,{raise:.14});i=1;action.textContent="Magic / return r";}
    else if(p<.78){B.reset(S.engine.fen);i=Math.min(5,2+Math.floor((p-.53)/.062));action.textContent="restore globals";}
    else {B.reset(S.root.fen);B.move("c6","e5",1-ramp(p,.79,.94),{raise:.2});i=6;action.textContent="ReturnChanges";}
    panel.highlight(i);
    codeTexts.forEach((n,j)=>opacity(n,b===1||j<=i?1:0));numbers.forEach((n,j)=>opacity(n,b===1||j<=i?1:0));
   }
   if(b===2)costDots.forEach((d,i)=>opacity(d.g,ramp(p,i*.13,i*.13+.25)));
   if(b===3)leafCode.highlight(0);
   if(b===5)finalRecord.update(S.root,{activeKeys:["c6","e5","evaluation"]});
   return {exactSourceExcerpt:true,sourceLineRange:[lineNumbers[0],lineNumbers[lineNumbers.length-1]],originalManualUndo:true,returnedChildValue:"r",selectedLeafOnly:125,parentRestored:b===5||(showCode&&p>=.94),laterRAIIDistinguished:b===4};
  };
 }
 return {siblingScene,memoryScene,sourceLoopScene};
};
