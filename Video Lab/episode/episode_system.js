"use strict";
// Supplemental chapter scenes. Their only clock is the supplied beat progress.
window.MrBitsSystemScenes = api => {
 const {C,el,group,tx,line,box,title,arrow,curve,pill,glowDot,board,F,clamp,ease,ramp,lerp,opacity,set}=api;
 function card(g,x,y,w,h,eyebrow,main,color=C.blue,sub=null){
  const q=group(g);box(q,x,y,w,h,C.paper,C.line,12);
  line(q,x+22,y+23,x+w-22,y+23,color,3);
  tx(q,x+25,y+61,eyebrow,"eyebrow",color,{"font-size":15});
  tx(q,x+24,y+112,main,"sans",C.ink,{"font-size":29,"font-weight":600});
  if(sub)tx(q,x+25,y+151,sub,"small",C.muted,{"font-size":19});
  return q;
 }
 function duplex(g,x1,x2,y,labelOut,labelBack){
  arrow(g,x1,y-20,x2,y-20,C.blue,3);
  arrow(g,x2,y+22,x1,y+22,C.teal,3);
  if(labelOut)tx(g,(x1+x2)/2,y-38,labelOut,"mono",C.blue,{"font-size":15,"text-anchor":"middle"});
  if(labelBack)tx(g,(x1+x2)/2,y+52,labelBack,"mono",C.teal,{"font-size":15,"text-anchor":"middle"});
  const out=glowDot(g,x1,y-20,C.blue),back=glowDot(g,x2,y+22,C.teal);
  return p=>{const t=(p*2.7)%1;set(out,{cx:lerp(x1,x2,t)});set(back,{cx:lerp(x2,x1,(t+.48)%1)});};
 }
 function flow(g,a,b,color=C.blue,phase=0){
  const path=curve(g,a.x,a.y,b.x,b.y,color,2.4,{"stroke-opacity":.7});
  const dot=glowDot(g,a.x,a.y,color),middle=(a.y+b.y)/2;
  return p=>{const t=(p*2.1+phase)%1,u=1-t;
   set(dot,{cx:u*u*u*a.x+3*u*u*t*a.x+3*u*t*t*b.x+t*t*t*b.x,
            cy:u*u*u*a.y+3*u*u*t*middle+3*u*t*t*middle+t*t*t*b.y});
   opacity(path,ramp(p,0,.2));opacity(dot,ramp(p,0,.12));
  };
 }
 function systemScene(g,b){
  if(b===0){
   title(g,"11 / THE WIDER SYSTEM","One search unit. A wider system.","Each component has a distinct responsibility.");
   const B=board(g,142,443,360,"CUSTOM C++ KERNEL");
   B.setFen(F.hero);
   const controller=card(g,742,510,290,185,"C++ UCI CONTROLLER","Coordinate work",C.blue,"position · clock · move");
   const bridge=card(g,1185,510,265,185,"UPSTREAM BRIDGE","lichess-bot",C.teal,"platform communication");
   const platform=card(g,1585,510,255,185,"CHESS PLATFORM","Lichess",C.ink,"games · opponents");
   const kernelLink=duplex(g,527,720,601,"result","request");
   const bridgeLink=duplex(g,1054,1164,601,"UCI","UCI");
   const platformLink=duplex(g,1470,1565,601,"API","API");
   tx(g,742,823,"A search engine inside an application.","title",C.ink,{"font-size":55});
   tx(g,745,885,"The platform bridge is upstream work; the custom engine is the focus here.","small",C.muted,{"font-size":22});
   return p=>{opacity(controller,ramp(p,.1,.3));opacity(bridge,ramp(p,.28,.48));opacity(platform,ramp(p,.44,.64));kernelLink(p);bridgeLink(p);platformLink(p);return{architecture:true,workersAreProcesses:true,upstreamBridgeCredited:true};};
  }
  if(b===1){
   title(g,"11 / DISTINCT RESPONSIBILITIES","Search. Support. Observe.","One controller connects the parts without making them the same thing.");
   const B=board(g,150,482,300,"CUSTOM KERNEL");B.setFen(F.hero);
   const controller=card(g,716,472,360,240,"C++ UCI CONTROLLER","Coordinate root work",C.blue,"deadlines · assignments");
   const support=card(g,1330,395,450,180,"CONFIGURED ENGINE SUPPORT","Stockfish",C.brass,"separate chess engine");
   const database=card(g,1200,727,275,165,"LOCAL RECORDS","SQLite",C.teal);
   const dashboard=card(g,1570,727,270,165,"BROWSER VIEW","Dashboard",C.ink);
   const kernelFlow=duplex(g,478,692,594,"result","request");
   const supportOut=flow(g,{x:1096,y:535},{x:1308,y:475},C.brass,.2);
   const supportBack=flow(g,{x:1308,y:510},{x:1096,y:574},C.brass,.65);
   const logFlow=flow(g,{x:1065,y:681},{x:1210,y:809},C.teal,.4);
   arrow(g,1495,811,1550,811,C.teal,3);const event=glowDot(g,1495,811,C.teal);
   tx(g,715,942,"Search information becomes something observable.","small",C.muted,{"font-size":22});
   return p=>{opacity(controller,ramp(p,0,.17));opacity(support,ramp(p,.08,.28));opacity(database,ramp(p,.35,.55));opacity(dashboard,ramp(p,.5,.7));kernelFlow(p);supportOut(p);supportBack(p);logFlow(p);set(event,{cx:lerp(1495,1550,(p*3)%1)});return{stockfishSeparate:true,localDatabase:true,dashboard:true,isBenchmark:false};};
  }
  if(b===2){
   title(g,"11 / THE CURRENT WORKER ARCHITECTURE","Independent processes.","Requests pass through pipes. Each worker owns its own changing position.");
   const controller=group(g);box(controller,758,368,404,120,C.ink,C.ink,12);
   tx(controller,960,419,"C++ UCI CONTROLLER","eyebrow",C.paper,{"font-size":18,"text-anchor":"middle"});
   tx(controller,960,455,"root work → assignments","mono","#B7C7D5",{"font-size":21,"text-anchor":"middle"});
   const workers=[],flows=[],boards=[];
   const xs=[130,550,970,1390],fens=[F.start,F.hero,F.captured,F.hero];
   xs.forEach((x,i)=>{
    flows.push(flow(g,{x:865+i*64,y:494},{x:x+165,y:575},i%2?C.teal:C.blue,i*.19));
    const w=group(g);box(w,x,579,335,313,C.paper,C.line,12);
    tx(w,x+21,620,`WORKER ${i+1}`,"eyebrow",C.blue,{"font-size":17});
    tx(w,x+21,654,`ROOT ASSIGNMENT ${String.fromCharCode(65+i)}`,"mono",C.muted,{"font-size":15});
    const B=board(w,x+111,688,126,"");B.setFen(fens[i]);
    tx(w,x+167,863,"own board + search state","small",C.teal,{"font-size":18,"text-anchor":"middle"});
    workers.push(w);boards.push(B);
   });
   pill(g,715,926,"SEPARATE ADDRESS SPACES",C.teal,490);
   return p=>{workers.forEach((w,i)=>opacity(w,ramp(p,.03+i*.1,.2+i*.1)));flows.forEach(f=>f(p));return{workerPanels:4,illustrativeAssignment:true,independentBoards:true,sharedMutableBoard:false};};
  }
  title(g,"11 / CONFIGURATION IS NOT A SPEEDUP CLAIM","More workers. More coordination.","An illustrative allocation: availability and root candidates still limit assignments.");
  const cap=group(g);box(cap,140,405,455,428,C.paper,C.line,14);
  tx(cap,180,462,"CONFIGURED UPPER LIMIT","eyebrow",C.blue,{"font-size":18});
  tx(cap,173,664,"28","number",C.blue,{"font-size":180});
  tx(cap,182,731,"independent workers","body",C.ink,{"font-size":28});
  tx(cap,183,780,"not a promised speed multiplier","small",C.muted,{"font-size":20});
  const stats=[{x:751,n:"4",label:"AVAILABLE WORKERS",c:C.teal},{x:1110,n:"9",label:"ROOT CANDIDATES",c:C.brass},{x:1470,n:"4",label:"ASSIGNED WORKERS",c:C.blue}];
  stats.forEach(s=>{tx(g,s.x,456,s.label,"eyebrow",s.c,{"font-size":16});tx(g,s.x,578,s.n,"number",s.c,{"font-size":106});});
  const dots=[];for(let i=0;i<28;i++)dots.push(el("rect",{x:752+(i%14)*73,y:640+Math.floor(i/14)*74,width:48,height:48,rx:9,fill:i<4?C.teal:C.pale,stroke:i<4?C.teal:C.line},g));
  tx(g,751,833,"Assigned ≤ configured limit, available workers and root moves","small",C.muted,{"font-size":23});
  const labels=["COORDINATION","DEADLINES","UNEVEN BRANCHES"];
  labels.forEach((s,i)=>pill(g,751+i*350,904,s,i===0?C.blue:i===1?C.brass:C.teal,i===2?355:310));
  return p=>{opacity(cap,ramp(p,0,.18));dots.forEach((d,i)=>opacity(d,ramp(p,.08+Math.min(i,13)*.02,.22+Math.min(i,13)*.02)));return{configuredWorkerLimit:28,illustrativeAvailableWorkers:4,illustrativeRootMoves:9,illustrativeAssignments:4,linearSpeedupClaim:false};};
 }
 function nextScene(g,b){
  if(b===0){
   title(g,"12 / A FOUNDATION TO BUILD ON","The foundation, and what follows.","Later search and neural experiments are another chapter in the project.");
   const B=board(g,167,467,315,"ORIGINAL CUSTOM ENGINE");B.setFen(F.start);
   line(g,600,604,1770,604,C.line,4);arrow(g,600,604,1770,604,C.blue,3);
   const dot=glowDot(g,625,604,C.blue);
   const original=group(g);pill(original,139,870,"2022–2023 · ORIGINAL CORE",C.ink,410);
   const search=card(g,815,393,430,175,"LATER SEARCH REFINEMENTS","Legal + tactical search",C.teal,"built around the core idea");
   const neural=card(g,1332,670,455,175,"LATER TRAINED EVALUATION","Neural experiments",C.blue,"another way to estimate a position");
   line(g,1030,575,1030,604,C.teal,3);line(g,1559,604,1559,660,C.blue,3);
   tx(g,813,924,"Original foundation → later experiments → the next questions","small",C.muted,{"font-size":22});
   return p=>{opacity(original,ramp(p,0,.16));opacity(search,ramp(p,.13,.36));opacity(neural,ramp(p,.4,.65));set(dot,{cx:lerp(625,1755,ramp(p,.1,.88))});return{originalCoreDistinguished:true,laterSearchAndNeuralExperiments:true};};
  }
  if(b===1){
   title(g,"12 / THE SAME QUESTION","A position. A choice.","The mechanisms return to the board they were built to serve.");
   const B=board(g,752,417,424,"ONE BOARD. MANY FUTURES.");
   const from=B.highlight("e2",C.teal,.25),to=B.highlight("e4",C.blue,.25),path=B.path("e2","e4",C.blue);
   const entries=[{x:125,y:441,w:405,t:"COMPACT REPRESENTATIONS",s:"bits + masks",c:C.blue},{x:125,y:686,w:405,t:"PREPARED WORK",s:"reuse the geometry",c:C.brass},{x:1360,y:441,w:420,t:"REVERSIBLE CHANGES",s:"make · explore · restore",c:C.teal},{x:1360,y:686,w:420,t:"ORDERED SEARCH",s:"bounds + a finite horizon",c:C.blue}];
   const cards=entries.map(e=>card(g,e.x,e.y,e.w,165,e.t,e.s,e.c));
   const dots=entries.map(e=>glowDot(g,e.x<700?e.x+e.w+28:e.x-28,e.y+82,e.c));
   tx(g,960,951,"Useful work, repeated carefully.","small",C.teal,{"font-size":24,"text-anchor":"middle"});
   return p=>{B.reset(F.start);const m=p<.48?ramp(p,.08,.36):1-ramp(p,.48,.83);B.move("e2","e4",m);
    entries.forEach((e,i)=>{const a=ramp(p,.02+i*.055,.2+i*.055);opacity(cards[i],a*(1-.5*ramp(p,.72,.98)));const f=ramp(p,.15,.8);set(dots[i],{cx:lerp(e.x<700?e.x+e.w+28:e.x-28,e.x<700?725:1203,f),cy:lerp(e.y+82,630,f)});opacity(dots[i],a*(1-ramp(p,.85,1)));});
    opacity(path,.8*(1-ramp(p,.63,.94)));opacity(from,.25);opacity(to,.25*(1-ramp(p,.7,.95)));return{closingBoard:m<.001?"parent":m>.999?"e2e4":"moving",reversibleState:true};};
  }
  const motif=group(g,{transform:"translate(906 337)"});
  for(let i=0;i<16;i++)el("rect",{x:(i%4)*27,y:Math.floor(i/4)*27,width:17,height:17,rx:2,fill:((0x0926>>i)&1)?C.blue:C.ink,opacity:((0x0926>>i)&1)?1:.18},motif);
  const name=tx(g,960,588,"Mr. Bits.","headline",C.ink,{"font-size":150,"text-anchor":"middle"});
  tx(g,960,673,"ONE BOARD. MANY FUTURES.","eyebrow",C.teal,{"font-size":23,"letter-spacing":5,"text-anchor":"middle"});
  line(g,575,730,1345,730,C.line,2);
  tx(g,960,790,"NEXT: FROM ONE WORKER TO MANY","eyebrow",C.blue,{"font-size":18,"text-anchor":"middle"});
  tx(g,960,860,"Custom C++ engine · Upstream lichess-bot bridge · Stockfish support","small",C.muted,{"font-size":20,"text-anchor":"middle"});
  tx(g,960,903,"English narration · ElevenLabs F5","small",C.muted,{"font-size":18,"text-anchor":"middle"});
  return p=>{opacity(motif,.85+.15*ease(p));opacity(name,ramp(p,0,.13));return{closingHold:true,encodedMove:2342,finalWordsMustFinish:true};};
 }
 return {systemScene,nextScene};
};
