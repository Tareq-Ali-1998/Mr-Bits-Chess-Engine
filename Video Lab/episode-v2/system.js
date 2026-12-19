"use strict";
// V2 architecture and closing chapters: six continuous causal beats each.
// The scene clock is supplied by the renderer; no audio, network or wall time.
window.MrBitsV2System = api => {
 const {C,el,set,group,tx,line,box,title,arrow,pill,glowDot,board,F,clamp,ramp,lerp,opacity,flowingEdge,tree,beatLayers,poseBlend}=api;
 const phase=(p,k=2.4,offset=0)=>(p*k+offset)%1;
 function process(g,x,y,w,h,label,main,color=C.cyan,sub=""){
  const q=group(g);
  box(q,x,y,w,h,"url(#glass)",color,15).setAttribute("stroke-opacity",.45);
  line(q,x+20,y+20,x+68,y+20,color,3);
  tx(q,x+22,y+56,label,"eyebrow",color,{"font-size":15});
  tx(q,x+21,y+108,main,"sans",C.ink,{"font-size":29,"font-weight":700});
  if(sub)tx(q,x+22,y+148,sub,"small",C.muted,{"font-size":19});
  return q;
 }
 function duplex(g,x1,x2,y,out="result",back="request"){
  arrow(g,x1,y-22,x2,y-22,C.cyan,2.7,{opacity:.65});
  arrow(g,x2,y+22,x1,y+22,C.violet,2.7,{opacity:.65});
  if(out)tx(g,(x1+x2)/2,y-42,out,"mono",C.cyan,{"font-size":15,"text-anchor":"middle"});
  if(back)tx(g,(x1+x2)/2,y+54,back,"mono",C.violet,{"font-size":15,"text-anchor":"middle"});
  const a=glowDot(g,x1,y-22,C.cyan),b=glowDot(g,x2,y+22,C.violet);
  return p=>{a.move(lerp(x1,x2,phase(p)),y-22);b.move(lerp(x2,x1,phase(p,2.4,.46)),y+22);};
 }
 function mechanism(g,x,y,label,color){
  const q=group(g);el("circle",{cx:x,cy:y,r:47,fill:color,opacity:.055},q);
  el("circle",{cx:x,cy:y,r:30,fill:"none",stroke:color,"stroke-width":2,"stroke-dasharray":"40 10"},q);
  tx(q,x,y+81,label,"eyebrow",color,{"font-size":15,"text-anchor":"middle"});
  const d=glowDot(q,x+30,y,color,4);
  return {g:q,update(p){const a=p*Math.PI*2;d.move(x+30*Math.cos(a),y+30*Math.sin(a));}};
 }
 function systemScene(g){
  const layers=Array.from({length:6},()=>group(g)),B=board(g,120,420,410,"CUSTOM KERNEL");
  const poses=[{x:120,y:423,scale:.99},{x:120,y:520,scale:.72},{x:115,y:455,scale:.85},{x:100,y:460,scale:.36},{x:100,y:460,scale:.36},{x:740,y:375,scale:1.04}];
  [
   "One search unit. A wider system.",
   "Search, support and observation.",
   "A ready worker can answer again.",
   "Each process owns its position.",
   "A limit is not a speedup promise.",
   "The same work. In every worker."
  ].forEach((s,i)=>title(layers[i],"THE SEARCH BECOMES AN APPLICATION",s));

  const controller=process(layers[0],735,486,310,195,"C++ U C I","Coordinate work",C.cyan,"position · clock · result");
  const bridge=process(layers[0],1185,486,285,195,"UPSTREAM BRIDGE","lichess-bot",C.teal,"platform communication");
  const platform=process(layers[0],1620,486,235,195,"PLATFORM","Lichess",C.violet,"games · opponents");
  const links=[duplex(layers[0],557,710,585),duplex(layers[0],1065,1160,585,"UCI","UCI"),duplex(layers[0],1495,1595,585,"API","API")];
  tx(layers[0],738,823,"The custom engine sits inside the application.","body",C.muted,{"font-size":29});
  tx(layers[0],740,885,"The upstream bridge handles the platform connection.","small",C.teal);

  const control=process(layers[1],740,414,350,230,"C++ U C I","Coordinate root work",C.cyan,"assignments · deadlines");
  const support=process(layers[1],1340,370,450,180,"CONFIGURED SUPPORT","Stockfish",C.gold,"a separate chess engine");
  const db=process(layers[1],1210,747,270,165,"LOCAL RECORDS","SQLite",C.teal);
  const dash=process(layers[1],1585,747,270,165,"BROWSER VIEW","Dashboard",C.violet);
  const supportFlow=flowingEdge(layers[1],1110,497,1310,465,C.gold),eventFlow=flowingEdge(layers[1],1085,624,1200,820,C.teal);
  arrow(layers[1],1500,822,1560,822,C.teal,3);const event=glowDot(layers[1],1500,822,C.teal);
  const searchLink=duplex(layers[1],460,715,650,"result","request");
  tx(layers[1],740,984,"Different components. Distinct responsibilities.","small",C.muted,{"font-size":22});

  const ready=process(layers[2],1020,400,700,245,"PERSISTENT PROCESS","Ready -> search -> ready",C.cyan,"the process and prepared tables stay available");
  const req=flowingEdge(layers[2],990,510,500,630,C.cyan),res=flowingEdge(layers[2],500,700,990,582,C.teal);
  const requestTag=tx(layers[2],1060,730,"REQUEST 01","mono",C.cyan,{"font-size":33});
  const table=group(layers[2]);for(let i=0;i<7;i++)line(table,1055,790+i*24,1600-i*22,790+i*24,C.violet,i===0?4:2,{opacity:.55});
  tx(layers[2],1056,990,"PREPARED TABLES REMAIN READY","eyebrow",C.violet,{"font-size":16});

  const coordinator=process(layers[3],750,350,420,135,"COORDINATOR","Root assignments",C.cyan);
  const workers=[],fan=[],workerBoards=[];
  [100,545,990,1435].forEach((x,i)=>{
   const w=group(layers[3]);box(w,x,555,345,356,"url(#glass)",i%2?C.violet:C.cyan,15).setAttribute("stroke-opacity",.4);
   tx(w,x+23,599,"WORKER "+(i+1),"eyebrow",i%2?C.violet:C.cyan,{"font-size":17});
   tx(w,x+23,638,"ROOT BUCKET "+String.fromCharCode(65+i),"mono",C.muted,{"font-size":18});
   const wb=board(w,x+105,688,136,"");wb.setFen([F.hero,F.captured,F.reply,F.defend][i]);workerBoards.push(wb);
   tx(w,x+172,886,"own board + search state","small",C.teal,{"font-size":18,"text-anchor":"middle"});
   workers.push(w);fan.push(flowingEdge(layers[3],825+i*89,493,x+172,540,i%2?C.violet:C.cyan));
  });
  pill(layers[3],712,967,"SEPARATE ADDRESS SPACES",C.teal,500);

  tx(layers[4],150,420,"CONFIGURED CAPACITY","eyebrow",C.cyan);
  tx(layers[4],138,585,"28","number",C.cyan,{"font-size":160});
  const slots=[];for(let i=0;i<28;i++)slots.push(el("rect",{x:152+(i%7)*76,y:655+Math.floor(i/7)*69,width:48,height:44,rx:9,fill:i<4?C.teal:C.pale,stroke:i<4?C.teal:C.line,"stroke-opacity":.7},layers[4]));
  tx(layers[4],947,454,"READY WORKERS / ROOT MOVES","eyebrow",C.muted,{"font-size":17});
  tx(layers[4],939,573,"min(28, 4, 9)","number",C.ink,{"font-size":80});
  tx(layers[4],947,660,"4 workers assigned","body",C.teal,{"font-size":40});
  const branchBars=[];[.87,.49,.73,.60].forEach((length,i)=>{
   const y=733+i*53;tx(layers[4],945,y+13,"W"+(i+1),"mono",C.muted,{"font-size":18});
   line(layers[4],1000,y,1720,y,C.pale,8,{"stroke-linecap":"round"});
   branchBars.push(line(layers[4],1000,y,1000+720*length,y,i%2?C.violet:C.cyan,8,{"stroke-linecap":"round"}));
  });
  tx(layers[4],945,986,"ILLUSTRATIVE ALLOCATION · BRANCH WORK IS UNEVEN","eyebrow",C.muted,{"font-size":14});

  const mechanisms=[
   {x:370,y:442,t:"COMPACT MOVE",c:C.cyan},{x:1500,y:442,t:"PREPARED GEOMETRY",c:C.violet},
   {x:370,y:805,t:"MAKE / RESTORE",c:C.teal},{x:1500,y:805,t:"SCORE / BOUNDS",c:C.gold}
  ].map(e=>({...e,m:mechanism(layers[5],e.x,e.y,e.t,e.c),edge:flowingEdge(layers[5],e.x,e.y,e.x<900?700:1210,600,e.c)}));
  tx(layers[5],960,990,"A sound, efficient search unit — wherever it runs.","small",C.teal,{"font-size":25,"text-anchor":"middle"});

  return ({b,p,cp})=>{
   beatLayers(layers,b,p);poseBlend(B,poses,b,p);
   opacity(B.g,b===3||b===4?0:1);
   B.reset(F.hero);
   if(b===0){B.move("f3","d4",ramp(p,.16,.50));links.forEach(f=>f(p));opacity(controller,ramp(p,.02,.15));opacity(bridge,ramp(p,.08,.23));opacity(platform,ramp(p,.17,.35));}
   if(b===1){searchLink(p);supportFlow.update(phase(p,2,.1));eventFlow.update(phase(p,2,.45));event.move(lerp(1500,1560,phase(p,3)),822);opacity(support,ramp(p,.06,.24));opacity(db,ramp(p,.25,.43));opacity(dash,ramp(p,.38,.56));}
   if(b===2){const cycle=phase(p,2);req.update(clamp(cycle*2));res.update(clamp((cycle-.46)*2));requestTag.textContent=p<.5?"REQUEST 01 -> RESULT 01":"REQUEST 02 -> RESULT 02";B.move("f3","d4",cycle<.5?ramp(cycle,.08,.36):1-ramp(cycle,.55,.88));}
   if(b===3){workers.forEach((w,i)=>opacity(w,ramp(p,.02+i*.045,.17+i*.045)));fan.forEach((e,i)=>e.update(phase(p,2.2,i*.18)));}
   if(b===4){slots.forEach((s,i)=>opacity(s,i<4?ramp(p,.03+i*.05,.2+i*.05):.32));branchBars.forEach((bar,i)=>set(bar,{"stroke-dasharray":String(850*ramp(p,.13+i*.04,.7+i*.04))+" 1000"}));}
   if(b===5){mechanisms.forEach((m,i)=>{m.m.update(phase(p,1.3,i*.13));m.edge.update(phase(p,2,i*.21));});B.move("f3","d4",p<.53?ramp(p,.12,.43):1-ramp(p,.6,.91));}
   return {architecture:"current persistent-process design",independentBoards:true,configuredWorkerLimit:28,illustrativeAvailableWorkers:b===4?4:null,illustrativeRootMoves:b===4?9:null,linearSpeedupClaim:false,heroMove:1837};
  };
 }
 function nextScene(g){
  const layers=Array.from({length:6},()=>group(g)),B=board(g,220,365,450,"THE SAME Nf3 x d4");
  const poses=[{x:210,y:365,scale:1.03},{x:125,y:435,scale:.90},{x:135,y:395,scale:.95},{x:100,y:490,scale:.55},{x:120,y:480,scale:.52},{x:180,y:365,scale:1.02}];
  [
   "One capture. Connected mechanisms.",
   "Different views. One working position.",
   "Change it. Explore it. Bring it back.",
   "A foundation for later experiments.",
   "The next questions get larger.",
   "Inside the decision."
  ].forEach((s,i)=>title(layers[i],"MR. BITS / THE MECHANISMS MAKE THE CHOICE",s));
  tx(layers[0],1050,440,"0x072D","number",C.cyan,{"font-size":112});
  tx(layers[0],1055,509,"1837 · f3xd4","mono",C.muted,{"font-size":29});
  const ribbon=group(layers[0]);"0000011100101101".split("").forEach((v,i)=>{const x=1055+(i%8)*82,y=595+Math.floor(i/8)*100;box(ribbon,x,y,66,72,v==="1"?C.cyan:"url(#glass)",C.line,7);tx(ribbon,x+33,y+49,v,"mono",v==="1"?C.navy:C.muted,{"font-size":32,"text-anchor":"middle"});});
  const tokenToBoard=flowingEdge(layers[0],1030,520,715,600,C.cyan);
  tx(layers[0],1055,912,"One move. One precise return path.","small",C.teal);

  const pipeline=[],pipelineEdges=[];
  [{x:790,t:"GRID",c:C.cyan},{x:1085,t:"MASKS",c:C.violet},{x:1380,t:"GEOMETRY",c:C.gold},{x:1675,t:"GATE",c:C.teal}].forEach((e,i)=>{
   const q=mechanism(layers[1],e.x,556,e.t,e.c);pipeline.push(q);
   if(i)pipelineEdges.push(flowingEdge(layers[1],e.x-245,556,e.x-49,556,e.c));
  });
  const firstPipeline=flowingEdge(layers[1],555,630,740,556,C.cyan);
  tx(layers[1],790,818,"identify -> locate -> generate -> filter","mono",C.ink,{"font-size":29});
  tx(layers[1],790,892,"The position determines the available paths.","small",C.muted);

  const decisionTree=tree(layers[2],{x:925,y:355,width:820,levels:4,branches:2,dy:154});
  tx(layers[2],1065,950,"estimate -> choice -> bound","mono",C.teal,{"font-size":29});
  const estimate=glowDot(layers[2],1335,815,C.teal,8),returnEdge=flowingEdge(layers[2],1335,815,1335,355,C.teal);

  const foundation=process(layers[3],635,390,500,185,"ORIGINAL CUSTOM CORE","Represent / search / restore",C.cyan);
  const legal=process(layers[3],1290,430,500,185,"LATER SEARCH REFINEMENTS","Legal + tactical search",C.violet);
  const neural=process(layers[3],1290,733,500,185,"LATER TRAINED EVALUATION","Neural experiments",C.teal);
  const later1=flowingEdge(layers[3],1158,480,1260,510,C.violet),later2=flowingEdge(layers[3],1158,555,1260,811,C.teal);
  tx(layers[3],125,903,"ORIGINAL FOUNDATION","eyebrow",C.cyan,{"font-size":17});
  tx(layers[3],635,982,"Later additions build around the original search.","small",C.muted,{"font-size":23});

  const workerNodes=[],workerLinks=[];
  [725,1060,1395].forEach((x,i)=>{
   workerNodes.push(process(layers[4],x,390,280,185,"WORKER "+(i+1),"own search state",i%2?C.violet:C.cyan));
   workerLinks.push(flowingEdge(layers[4],555,620,x+140,595,i%2?C.violet:C.cyan));
  });
  const learned=process(layers[4],1060,735,615,185,"LEARNED EVALUATION","An estimate, still used by search",C.teal);
  const learnFlow=flowingEdge(layers[4],1000,835,760,735,C.teal);
  tx(layers[4],725,660,"DIVIDE ROOT WORK / GATHER COMPLETED ANSWERS","eyebrow",C.muted,{"font-size":15});
  line(layers[4],725,990,1775,990,C.gold,2);const clockDot=glowDot(layers[4],725,990,C.gold,6);

  tx(layers[5],920,460,"Mr. Bits.","hero",C.ink,{"font-size":130});
  tx(layers[5],930,550,"SMALL REPRESENTATIONS","eyebrow",C.cyan,{"font-size":21});
  tx(layers[5],930,603,"REVERSIBLE WORK","eyebrow",C.teal,{"font-size":21});
  tx(layers[5],930,656,"EFFORT THAT SERVES THE DECISION","eyebrow",C.violet,{"font-size":19});
  const next=group(layers[5]);pill(next,930,770,"NEXT CANDIDATE READY",C.teal,550);
  const endMark=group(layers[5],{transform:"translate(940 885)"});for(let i=0;i<16;i++)el("rect",{x:i*24,y:0,width:16,height:26,rx:3,fill:((1837>>i)&1)?C.cyan:C.pale},endMark);
  tx(layers[5],930,969,"INSIDE THE DECISION","mono",C.muted,{"font-size":21,"letter-spacing":5});
  let last=-1;
  return ({b,p,cp})=>{
   beatLayers(layers,b,p);poseBlend(B,poses,b,p);B.reset(F.hero);
   if(last!==b){B.clearOverlay();if(b===0||b===2||b===5){B.highlight("f3",C.cyan,.23);B.highlight("d4",C.teal,.22);B.path("f3","d4");}last=b;}
   if(b===0){B.move("f3","d4",ramp(p,.15,.64));tokenToBoard.update(phase(p,2));opacity(ribbon,ramp(p,.15,.4));}
   if(b===1){pipeline.forEach((q,i)=>q.update(phase(p,1.1,i*.18)));pipelineEdges.forEach((e,i)=>e.update(phase(p,2.2,i*.15)));firstPipeline.update(phase(p,2.2));}
   if(b===2){const m=p<.5?ramp(p,.08,.37):1-ramp(p,.53,.88);B.move("f3","d4",m);decisionTree.update(ramp(p,.02,.8));returnEdge.update(ramp(p,.45,.95));estimate.move(1335,lerp(815,355,ramp(p,.45,.95)));}
   if(b===3){opacity(legal,ramp(p,.1,.29));opacity(neural,ramp(p,.32,.51));later1.update(phase(p,2,.1));later2.update(phase(p,2,.53));}
   if(b===4){workerLinks.forEach((e,i)=>e.update(phase(p,2.4,i*.22)));learnFlow.update(phase(p,2.4,.55));clockDot.move(lerp(725,1775,p),990);opacity(learned,ramp(p,.35,.55));}
   if(b===5){const m=1-ramp(p,.10,.52);B.move("f3","d4",m);opacity(next,ramp(p,.54,.73));opacity(endMark,ramp(p,.58,.82));}
   return {heroMove:1837,heroHex:"0x072D",originalAndLaterDistinguished:true,closingParentRestored:b===5&&p>=.52,noOriginStory:true,closingHoldSeconds:"measured utterance tail only"};
  };
 }
 return {systemScene,nextScene};
};
