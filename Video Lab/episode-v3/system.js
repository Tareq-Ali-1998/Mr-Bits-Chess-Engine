"use strict";
// V3's expanded system explanation. Prior cuts are not imported or modified.
// All motion follows the supplied beat clock; no network, audio or random state.
window.MrBitsV3System = api => {
 const {C,el,set,group,tx,line,box,title,arrow,pill,glowDot,board,F,clamp,ramp,lerp,opacity,flowingEdge,beatLayers,poseBlend}=api;
 const cycle=(p,n=2.3,shift=0)=>(p*n+shift)%1;
 const ROOT=F.hero;
 const PAWN_CHILD="r2qkbnr/ppp2ppp/2n5/4p3/2B1P1b1/2N5/PPPP1PPP/R1BQK2R";
 function node(g,x,y,w,h,label,main,color=C.cyan,sub=""){
  const q=group(g);
  box(q,x,y,w,h,"url(#glass)",color,15).setAttribute("stroke-opacity",.45);
  line(q,x+22,y+21,x+73,y+21,color,3);
  tx(q,x+23,y+58,label,"eyebrow",color,{"font-size":15});
  tx(q,x+22,y+110,main,"sans",C.ink,{"font-size":30,"font-weight":700});
  if(sub)tx(q,x+23,y+153,sub,"small",C.muted,{"font-size":20});
  return q;
 }
 function duplex(g,x1,x2,y,out="work",back="result"){
  arrow(g,x1,y-23,x2,y-23,C.cyan,2.7,{opacity:.65});
  arrow(g,x2,y+23,x1,y+23,C.teal,2.7,{opacity:.65});
  if(out)tx(g,(x1+x2)/2,y-43,out,"mono",C.cyan,{"font-size":15,"text-anchor":"middle"});
  if(back)tx(g,(x1+x2)/2,y+56,back,"mono",C.teal,{"font-size":15,"text-anchor":"middle"});
  const a=glowDot(g,x1,y-23,C.cyan),b=glowDot(g,x2,y+23,C.teal);
  return p=>{a.move(lerp(x1,x2,cycle(p)),y-23);b.move(lerp(x2,x1,cycle(p,2.3,.46)),y+23);};
 }
 function packet(g,x,y,label,color=C.cyan,w=215){
  const q=group(g);box(q,-w/2,-25,w,50,C.navy,color,9);
  tx(q,0,8,label,"mono",color,{"font-size":18,"text-anchor":"middle"});
  set(q,{transform:"translate("+x+" "+y+")"});
  return {g:q,move(xx,yy){set(q,{transform:"translate("+xx+" "+yy+")"});}};
 }
 function mask(g,x,y,fen,white,color,size=88){
  const cells=Array(64).fill(false);let r=0,c=0;
  for(const char of fen.split(" ")[0]){
   if(char==="/"){r++;c=0;}
   else if(/[1-8]/.test(char))c+=Number(char);
   else {if((char===char.toUpperCase())===white)cells[r*8+c]=true;c++;}
  }
  const q=group(g),s=size/8;
  cells.forEach((on,i)=>el("rect",{x:x+(i%8)*s,y:y+Math.floor(i/8)*s,width:s-2,height:s-2,rx:1,fill:on?color:C.pale,opacity:on?1:.45},q));
  return q;
 }
 function tableBank(g,x,y,w=270){
  const q=group(g);
  for(let i=3;i>=0;i--)box(q,x+i*7,y-i*8,w,115,"url(#glass)",C.violet,10);
  for(let i=0;i<5;i++)line(q,x+23,y+24+i*17,x+w-24-i*15,y+24+i*17,i===0?C.violet:C.line,i===0?3:2);
  return q;
 }
 function architectureScene(g){
  const layers=Array.from({length:6},()=>group(g)),B=board(g,120,425,390,"BLACK ROOT POSITION");
  const poses=[{x:120,y:425,scale:.98},{x:105,y:510,scale:.63},{x:105,y:515,scale:.65},{x:105,y:515,scale:.65},{x:105,y:465,scale:.66},{x:105,y:485,scale:.62}];
  [
   "One controller. Search executables.",
   "The bridge connects the platform.",
   "Stockfish has a separate role.",
   "Record what the application does.",
   "Root choices become separate work.",
   "A controller coordinates search units."
  ].forEach((s,i)=>title(layers[i],"THE APPLICATION AROUND THE SEARCH",s));
  const c0=node(layers[0],850,405,650,220,"COORDINATOR","Engine UCI.exe",C.cyan,"receive positions / coordinate work");
  const appLink=duplex(layers[0],550,820,580,"position + moves","answer");
  pill(layers[0],117,930,"Kernel.exe",C.teal,405);
  tx(layers[0],850,785,"A running program gives work to another.","body",C.muted,{"font-size":29});
  const bridge=node(layers[1],1010,410,300,190,"UPSTREAM BRIDGE","lichess-bot",C.violet,"platform communication");
  const platform=node(layers[1],1490,410,320,190,"ONLINE PLATFORM","Lichess",C.ink,"games and opponents");
  const controller=node(layers[1],540,410,300,190,"CONTROLLER","Engine UCI.exe",C.cyan);
  const bridgeLinks=[duplex(layers[1],860,990,510,"UCI","UCI"),duplex(layers[1],1330,1470,510,"API","API")];
  tx(layers[1],540,830,"Platform communication and chess calculation have different jobs.","small",C.muted,{"font-size":25});
  node(layers[2],700,382,430,200,"CONTROLLER","Engine UCI.exe",C.cyan,"coordinates configured engines");
  const stock=node(layers[2],1330,665,470,190,"CONFIGURED SUPPORT","Stockfish",C.gold,"a separate chess engine");
  node(layers[2],1330,382,470,190,"CUSTOM SEARCH","Kernel.exe",C.teal,"the work explained in this film");
  const sf1=flowingEdge(layers[2],1160,450,1300,455,C.teal),sf2=flowingEdge(layers[2],1160,520,1300,750,C.gold);
  tx(layers[2],705,980,"Separate components; separate responsibilities.","small",C.muted,{"font-size":24});
  node(layers[3],700,392,420,190,"CONTROLLER","Engine UCI.exe",C.cyan);
  node(layers[3],1220,670,270,180,"LOCAL DATABASE","SQLite",C.teal);
  node(layers[3],1580,670,270,180,"BROWSER VIEW","Dashboard",C.violet);
  const records=flowingEdge(layers[3],1135,545,1205,755,C.teal),read=flowingEdge(layers[3],1510,755,1560,755,C.violet);
  const rows=["game event","move event","search event"].map((s,i)=>packet(layers[3],850,698+i*80,s,i===2?C.teal:C.cyan,225));
  tx(layers[3],700,984,"Observation explains the work; it does not replace the search.","small",C.muted,{"font-size":23});
  const rootMoves=["Bxd1","Nc6xe5","d6xe5"],rootEdges=[],rootTokens=[];
  rootMoves.forEach((m,i)=>{
   const y=390+i*209;
   rootEdges.push(flowingEdge(layers[4],440,640,985,y+65,i===1?C.teal:C.cyan));
   rootTokens.push(packet(layers[4],985,y+65,m,i===1?C.teal:C.cyan,220));
   node(layers[4],1300,y,450,140,"ROOT SUBTREE "+(i+1),"Kernel work",i===1?C.teal:C.violet);
   arrow(layers[4],1115,y+65,1275,y+65,i===1?C.teal:C.cyan,3);
  });
  tx(layers[4],700,984,"Selected legal candidates. No best-move claim.","small",C.muted,{"font-size":23});
  node(layers[5],740,370,470,185,"ONE CONTROLLER","Engine UCI.exe",C.cyan);
  const units=[],unitLinks=[];
  [610,1045,1480].forEach((x,i)=>{
   units.push(node(layers[5],x,740,350,185,"SEARCH UNIT "+(i+1),"Kernel.exe",i%2?C.violet:C.teal,"own changing position"));
   unitLinks.push(flowingEdge(layers[5],855+i*105,580,x+175,714,i%2?C.violet:C.teal));
  });
  return ({b,p})=>{
   beatLayers(layers,b,p);poseBlend(B,poses,b,p);B.reset(ROOT);
   if(b===0){appLink(p);opacity(c0,ramp(p,.02,.2));}
   if(b===1){bridgeLinks.forEach(f=>f(p));opacity(bridge,ramp(p,.08,.28));opacity(platform,ramp(p,.22,.42));}
   if(b===2){sf1.update(cycle(p,2.1));sf2.update(cycle(p,2.1,.46));opacity(stock,ramp(p,.18,.38));}
   if(b===3){records.update(cycle(p,2.1));read.update(cycle(p,2.1,.46));rows.forEach((q,i)=>opacity(q.g,ramp(p,.02+i*.12,.2+i*.12)));}
   if(b===4){rootEdges.forEach((e,i)=>e.update(ramp(p,.03+i*.16,.4+i*.16)));rootTokens.forEach((q,i)=>opacity(q.g,ramp(p,.1+i*.16,.3+i*.16)));}
   if(b===5){unitLinks.forEach((e,i)=>e.update(cycle(p,2.2,i*.22)));units.forEach((q,i)=>opacity(q,ramp(p,.05+i*.1,.23+i*.1)));}
   return {architecture:true,engineColour:"Black",controller:"Engine UCI.exe",workers:"Kernel.exe processes",upstreamCredited:true};
  };
 }
 function workerScene(g){
  const layers=Array.from({length:6},()=>group(g));
  [
   "Divide the root candidates into groups.",
   "A request carries a position and work.",
   "Every process owns its state.",
   "Reuse tables. Pay for their storage.",
   "Available work limits assignments.",
   "Branches do not finish together."
  ].forEach((s,i)=>title(layers[i],"DIVIDE ROOT WORK / PRESERVE INDEPENDENT STATE",s));
  const chosen=["Bxd1","Nc6xe5","d6xe5","Ng8f6","h7h6","a7a6"],candidatePackets=[],buckets=[];
  tx(layers[0],130,360,"SELECTED ROOT CANDIDATES","eyebrow",C.muted,{"font-size":17});
  [785,1135,1485].forEach((x,i)=>{
   const q=group(layers[0]);box(q,x,410,290,490,"url(#glass)",i===1?C.teal:C.cyan,13);
   tx(q,x+145,460,"WORKER "+(i+1),"eyebrow",i===1?C.teal:C.cyan,{"font-size":17,"text-anchor":"middle"});
   tx(q,x+145,512,"BUCKET","mono",C.muted,{"font-size":18,"text-anchor":"middle"});buckets.push(q);
  });
  chosen.forEach((m,i)=>candidatePackets.push(packet(layers[0],330,432+i*82,m,i%3===1?C.teal:C.cyan,225)));
  tx(layers[0],130,985,"A bucket is a group of assigned moves. Examples selected from a larger list.","small",C.muted,{"font-size":24});
  const panels=[[],[],[]],boards=[[],[]],requestEdges=[];
  const positions=[F.queenGrab,F.captured,PAWN_CHILD];
  [150,735,1320].forEach((x,i)=>{
   for(const which of [1,2]){
    const q=group(layers[which]);box(q,x,396,450,581,"url(#glass)",i===1?C.teal:C.violet,15).setAttribute("stroke-opacity",.55);
    tx(q,x+225,448,"Kernel.exe / WORKER "+(i+1),"eyebrow",i===1?C.teal:C.cyan,{"font-size":16,"text-anchor":"middle"});
    const B=board(q,x+119,530,210,"");B.reset(which===1?ROOT:positions[i]);boards[which-1].push(B);
    if(which===1){
     tx(q,x+225,804,chosen[i]+" / "+chosen[i+3],"mono",C.ink,{"font-size":24,"text-anchor":"middle"});
     pill(q,x+60,866,"LOCAL alpha / beta",C.gold,330);
    }else{
     mask(q,x+115,804,positions[i],true,C.cyan,88);mask(q,x+245,804,positions[i],false,C.violet,88);
     tx(q,x+159,785,"White mask","mono",C.cyan,{"font-size":14,"text-anchor":"middle"});
     tx(q,x+289,785,"Black mask","mono",C.violet,{"font-size":14,"text-anchor":"middle"});
     tx(q,x+225,941,"own counters / scores / lists","small",C.teal,{"font-size":20,"text-anchor":"middle"});
    }
    panels[which].push(q);
   }
   requestEdges.push(flowingEdge(layers[1],960,322,x+225,380,i===1?C.teal:C.cyan));
  });
  const banks=[],reads=[];
  [150,735,1320].forEach((x,i)=>{
   box(layers[3],x,405,450,560,"url(#glass)",C.line,15);
   tx(layers[3],x+225,460,"WORKER "+(i+1),"eyebrow",C.cyan,{"font-size":17,"text-anchor":"middle"});
   banks.push(tableBank(layers[3],x+75,550,290));
   node(layers[3],x+75,765,300,135,"REUSE THE TABLES","Search node",C.teal);
   reads.push(flowingEdge(layers[3],x+220,690,x+220,742,C.violet));
  });
  tx(layers[3],960,1010,"Less repeated construction / separate table storage in every process","small",C.muted,{"font-size":23,"text-anchor":"middle"});
  tx(layers[4],150,405,"CONFIGURED LIMIT","eyebrow",C.cyan);
  tx(layers[4],140,552,"28","number",C.cyan,{"font-size":150});
  const slots=[];for(let i=0;i<28;i++)slots.push(el("rect",{x:152+(i%7)*77,y:635+Math.floor(i/7)*75,width:48,height:48,rx:8,fill:i<3?C.teal:i===3?C.gold:C.pale,stroke:i<3?C.teal:i===3?C.gold:C.line},layers[4]));
  tx(layers[4],955,445,"4 READY WORKERS / 3 ROOT MOVES","eyebrow",C.muted,{"font-size":17});
  tx(layers[4],945,594,"min(28, 4, 3)","number",C.ink,{"font-size":76});
  tx(layers[4],955,701,"3 assignments","title",C.teal,{"font-size":68});
  tx(layers[4],955,813,"One ready worker has no separate root move.","small",C.gold,{"font-size":25});
  tx(layers[4],955,970,"ILLUSTRATIVE ALLOCATION","eyebrow",C.muted,{"font-size":16});
  const bars=[],finished=[],returns=[];
  [0,1,2].forEach(i=>{
   const y=423+i*180;
   tx(layers[5],150,y+40,"WORKER "+(i+1),"eyebrow",i===1?C.teal:C.cyan,{"font-size":18});
   line(layers[5],465,y+23,1435,y+23,C.pale,14,{"stroke-linecap":"round"});
   bars.push(line(layers[5],465,y+23,465,y+23,i===1?C.teal:C.cyan,14,{"stroke-linecap":"round"}));
   finished.push(tx(layers[5],1510,y+35,"searching","mono",C.muted,{"font-size":25}));
   returns.push(glowDot(layers[5],1435,y+23,i===1?C.teal:C.cyan,7));
  });
  tx(layers[5],150,1000,"ILLUSTRATIVE SCHEDULE / UNEQUAL BRANCH WORK / COORDINATION STILL REQUIRED","eyebrow",C.muted,{"font-size":16});
  return ({b,p})=>{
   beatLayers(layers,b,p);
   if(b===0)candidatePackets.forEach((q,i)=>{
    const t=ramp(p,.04+i*.105,.25+i*.105),destX=[930,1280,1630][i%3],destY=i<3?605:744;
    q.move(lerp(330,destX,t),lerp(432+i*82,destY,t));
   });
   if(b===1){requestEdges.forEach((e,i)=>e.update(ramp(p,.03+i*.12,.50+i*.12)));panels[1].forEach((q,i)=>opacity(q,ramp(p,.12+i*.1,.32+i*.1)));}
   if(b===2)panels[2].forEach((q,i)=>opacity(q,ramp(p,.01+i*.07,.18+i*.07)));
   if(b===3){banks.forEach((q,i)=>opacity(q,ramp(p,.03+i*.1,.23+i*.1)));reads.forEach((e,i)=>e.update(cycle(p,2.6,i*.2)));}
   if(b===4)slots.forEach((q,i)=>opacity(q,i<4?ramp(p,.03+i*.07,.2+i*.07):.3));
   if(b===5){
    [0.33,.63,.94].forEach((end,i)=>{
     const v=ramp(p,.03,end),y=446+i*180;set(bars[i],{x2:lerp(465,1435,v)});
     finished[i].textContent=p>=end?"completed":"searching";set(finished[i],{fill:p>=end?C.teal:C.muted});
     returns[i].move(lerp(465,1435,v),y);
    });
   }
   return {independentProcessState:true,tableCopiesPerProcess:true,sharedAlphaBeta:false,configuredLimit:28,illustrativeAssignmentCount:b===4?3:null,illustrativeRootMoves:b===4?3:null,illustrativeReadyWorkers:b===4?4:null,linearSpeedupClaim:false};
  };
 }
 function nextScene(g){
  const layers=Array.from({length:6},()=>group(g));
  [
   "A pipe carries a request to a worker.",
   "The process stays ready for more work.",
   "Collect replies without confusing them.",
   "A whole-move deadline shapes the answer.",
   "Record the decision. Test later ideas.",
   "Understand the goal. Then the machinery."
  ].forEach((s,i)=>title(layers[i],"REQUESTS / RESULTS / THE FINAL MOVE",s));
  node(layers[0],130,410,450,220,"CONTROLLER","Engine UCI.exe",C.cyan,"write a structured line");
  node(layers[0],1320,410,450,220,"SEARCH WORKER","Kernel.exe",C.teal,"read / search / reply");
  line(layers[0],610,515,1290,515,C.line,36,{"stroke-linecap":"round"});
  line(layers[0],610,515,1290,515,C.navy,29,{"stroke-linecap":"round"});
  const request=packet(layers[0],660,515,"position + assigned moves",C.cyan,350);
  const inputReady=glowDot(layers[0],1320,515,C.teal,6);
  const newline=tx(layers[0],960,700,"ONE STRUCTURED LINE / END OF REQUEST","eyebrow",C.muted,{"font-size":17,"text-anchor":"middle"});
  tx(layers[0],960,820,"A byte channel connects the programs; the board does not travel through a new file.","small",C.muted,{"font-size":25,"text-anchor":"middle"});

  node(layers[1],130,390,470,215,"CONTROLLER","Engine UCI.exe",C.cyan);
  const worker=node(layers[1],1190,365,610,290,"SAME PERSISTENT PROCESS","Kernel.exe",C.teal,"ready -> search -> ready");
  const persistentLink=duplex(layers[1],635,1150,510,"request","result");
  const requestState=tx(layers[1],135,785,"FIRST ASSIGNMENT","mono",C.cyan,{"font-size":29});
  tableBank(layers[1],1320,745,295);
  tx(layers[1],1467,933,"prepared tables remain available","small",C.violet,{"font-size":24,"text-anchor":"middle"});
  tx(layers[1],135,940,"New work / same process / associated result","small",C.muted,{"font-size":25});

  box(layers[2],130,375,830,605,"url(#glass)",C.cyan,16);
  tx(layers[2],170,435,"Engine UCI.exe / COLLECT RESULTS","eyebrow",C.cyan,{"font-size":18});
  const resultRows=[],resultEdges=[],resultPackets=[];
  [0,1,2].forEach(i=>{
   const y=525+i*164,color=i===1?C.teal:C.violet;
   box(layers[2],185,y-35,700,95,"url(#glass)",C.line,10);
   resultRows.push(tx(layers[2],215,y+24,"worker "+(i+1)+" / waiting","mono",C.muted,{"font-size":25}));
   node(layers[2],1390,y-68,390,135,"WORKER "+(i+1),"Kernel.exe",color);
   resultEdges.push(flowingEdge(layers[2],1360,y,985,y,color));
   resultPackets.push(packet(layers[2],1170,y,"move / score / depth",color,300));
  });
  tx(layers[2],170,1016,"Reader threads wait independently; collected records retain their assignment.","small",C.muted,{"font-size":22});

  const deadlineX=1450,deadline=group(layers[3]);line(deadline,deadlineX,380,deadlineX,944,C.gold,3,{"stroke-dasharray":"10 10"});
  tx(deadline,deadlineX,350,"MOVE DEADLINE","eyebrow",C.gold,{"font-size":17,"text-anchor":"middle"});
  const workLines=[],complete=[];
  [0,1,2].forEach(i=>{
   const y=460+i*175;tx(layers[3],145,y+15,"WORKER "+(i+1),"eyebrow",C.cyan,{"font-size":17});
   line(layers[3],410,y,1780,y,C.pale,10);
   workLines.push(line(layers[3],410,y,410,y,i===2?C.gold:C.teal,10,{"stroke-linecap":"round"}));
   complete.push(tx(layers[3],1520,y+16,"unfinished","mono",C.muted,{"font-size":24}));
  });
  const clock=glowDot(layers[3],410,950,C.gold,7);line(layers[3],410,950,1780,950,C.line,2);
  tx(layers[3],145,1012,"ILLUSTRATIVE TIMING / KEEP COMPLETED WORK DISTINCT FROM UNFINISHED ATTEMPTS","eyebrow",C.muted,{"font-size":15});

  node(layers[4],130,405,470,195,"COMPLETED MOVE","Engine UCI.exe",C.cyan);
  node(layers[4],805,405,400,195,"RECORD THE EVENT","Database",C.teal);
  node(layers[4],1410,405,400,195,"OBSERVE THE RECORDS","Dashboard",C.violet);
  const record=flowingEdge(layers[4],635,500,775,500,C.teal),display=flowingEdge(layers[4],1240,500,1380,500,C.violet);
  node(layers[4],805,770,725,180,"LATER NEURAL EXPERIMENTS","Another estimate to test inside search",C.gold);
  tx(layers[4],140,890,"Original core","eyebrow",C.cyan,{"font-size":20});
  tx(layers[4],140,950,"Later additions","eyebrow",C.gold,{"font-size":20});

  const B=board(layers[5],180,380,475,"THE SAME BLACK-TO-MOVE POSITION");B.reset(ROOT);
  B.highlight("d1",C.gold,.22);B.highlight("e8",C.rose,.22);
  tx(layers[5],940,435,"Mr. Bits.","hero",C.ink,{"font-size":130});
  tx(layers[5],945,555,"GOAL -> STATE -> CONTINUATIONS","eyebrow",C.cyan,{"font-size":21});
  tx(layers[5],945,635,"COMPACT DATA / REVERSIBLE WORK","eyebrow",C.teal,{"font-size":20});
  tx(layers[5],945,715,"COORDINATED SEARCHES / A MOVE","eyebrow",C.violet,{"font-size":20});
  const closing=packet(layers[5],1250,850,"WHAT MAKES A MOVE GOOD?",C.cyan,600);
  return ({b,p})=>{
   beatLayers(layers,b,p);
   if(b===0){
    request.move(lerp(660,1110,ramp(p,.08,.72)),515);
    opacity(request.g,1-ramp(p,.68,.82));
    opacity(inputReady.g,ramp(p,.68,.78));
   }
   if(b===1){persistentLink(p);requestState.textContent=p<.5?"FIRST ASSIGNMENT -> ANSWER":"NEXT ASSIGNMENT -> ANSWER";}
   if(b===2){
    const windows=[[.33,.70],[.08,.40]];
    windows.forEach(([a,z],i)=>{
     const f=ramp(p,a,z);resultEdges[i].update(f);
     resultPackets[i].move(lerp(1230,600,f),525+i*164);opacity(resultPackets[i].g,p>=a&&p<=z?1:0);
     resultRows[i].textContent="worker "+(i+1)+(p>=z?" / result collected":" / waiting");
     set(resultRows[i],{fill:p>=z?C.teal:C.muted});
    });
    resultEdges[2].update(0);opacity(resultPackets[2].g,0);
    resultRows[2].textContent="worker 3 / searching";
    set(resultRows[2],{fill:C.muted});
   }
   if(b===3){
    [0.33,.58,.98].forEach((end,i)=>{
     const now=Math.min(p,.76),f=clamp((now-.02)/(end-.02));
     set(workLines[i],{x2:lerp(410,[900,1300,1740][i],f)});
     complete[i].textContent=now>=end?"completed":p>=.76?"unfinished / excluded":"unfinished";
     set(complete[i],{fill:now>=end?C.teal:C.gold});
    });clock.move(lerp(410,1780,Math.min(p,.76)),950);
   }
   if(b===4){record.update(cycle(p,2.1));display.update(cycle(p,2.1,.43));}
   if(b===5){B.reset(ROOT);opacity(closing.g,ramp(p,.48,.72));}
   return {pipes:true,persistentWorkers:true,resultsMayArriveOutOfOrder:true,readerThreads:true,engineColour:"Black",closingPosition:b===5?ROOT:null,noMeasuredEngineSolveClaim:true,neuralPerformanceClaim:false};
  };
 }
 return {architectureScene,workerScene,workersScene:workerScene,nextScene};
};
