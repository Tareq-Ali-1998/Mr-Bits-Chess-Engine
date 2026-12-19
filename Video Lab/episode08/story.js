(() => {
  "use strict";
  const {C,ease,clamp,mix,box,line,dot,group,type,eyebrow,mono,piece,board,panel,branch}=E8;
  const {fen,history,san_by_uci:san,workers,decision}=E8Trace;
  const ids=["01_root","02_pipes","03_clock","04_choice"];
  const titles=["One game, thirty-two choices","Inside the pipes","Equal shares, unequal work","One move goes back"];
  const best=[...workers].sort((a,b)=>b.best_score-a.best_score||b.best_move.localeCompare(a.best_move));
  const gold=C.gold,green=C.teal,blue=C.cyan,lav=C.violet;
  const signed=n=>n>0?"+"+n:String(n);
  const time=s=>(s/1000).toFixed(2)+" s";
  const frame=(heading,graphic,foot,detail={})=>({heading,graphic,foot,state:{game:E8Trace.game,ply:E8Trace.ply,...detail}});
  const tag=(x,y,txt,c,width=155)=>box(x,y,width,46,"#142539",c,9,1.6)+mono(x+width/2,y+31,txt,21,c,"middle");
  const backdrop=(x,y,w,h)=>box(x,y,w,h,"url(#panel)",C.line,18);
  const boardView=(caption="White to play after 8…O-O-O.")=>({fen,title:E8Trace.game+"   /   MOVE 9",turn:"White to move",caption,played:[],beams:[],marks:[]});
  function showMove(view,uci,c,p){
    if(p<=0)return;
    const a=uci.slice(0,2),b=uci.slice(2,4);
    view.marks.push([a,c,p],[b,c,p]);
    view.beams.push([a,b,c,p,uci==="f3g5"]);
  }
  function moveCard(x,y,uci,role,c,p){
    const ch={e2b5:"B",f1e1:"R",f3g5:"N"}[uci];
    return group(box(x,y,891,134,"#192c41",c,12,1.6)+piece(ch,x+59,y+65,83)
      +type(x+115,y+56,role,32,C.ink,{w:680})+mono(x+115,y+99,uci.slice(0,2)+"  →  "+uci.slice(2),25,c)
      +type(x+847,y+83,san[uci],39,c,{a:"end",m:true,w:730}),p);
  }
  function roots(b,p){
    const v=boardView();
    if(b===0){
      const a=ease(p,.18,.40),r=ease(p,.51,.76);
      showMove(v,"e2b5",gold,a);showMove(v,"f1e1",green,r);
      let g=board(v)+panel("A RECORDED KERNEL DECISION","v3.0");
      g+=type(908,390,"32",105,C.ink,{w:740,m:true})+type(1082,375,"legal first moves",40,C.soft,{w:580});
      g+=moveCard(907,430,"e2b5","The bishop can leave e2",gold,.25+.75*a)+moveCard(907,595,"f1e1","The rook can slide left",green,.25+.75*r);
      g+=type(909,847,"How do both lines get time to develop?",32,C.soft);
      return frame("Which first move gets the clock?",g,"RECORDED GAME  /  WHITE TO PLAY",{bishop:a,rook:r});
    }
    if(b===1){
      const g=deal(p);
      return frame("Deal the legal moves",g,"ROUND-ROBIN ASSIGNMENT  /  ONE ROOT PER CARD");
    }
    showMove(v,"e2b5",gold,1);showMove(v,"f1e1",green,1);
    let g=board(v)+panel("THE FOUR DOUBLE ASSIGNMENTS","Recorded");
    workers.slice(1,5).forEach((r,i)=>{
      const y=324+i*125,c=i===3?green:C.line;
      g+=box(908,y,891,98,i===3?"#163b44":"#17273d",c,11,1.8)
        +eyebrow(933,y+57,"WORKER "+String(r.worker).padStart(2,"0"),i===3?green:C.soft,19)
        +tag(1175,y+25,r.root_moves[0],i===3?gold:C.muted,222)
        +tag(1447,y+25,r.root_moves[1],i===3?green:C.muted,223);
    });
    g+=group(type(911,882,"Follow worker 05 into the process.",29,green,{w:630}),ease(p,.42,.74));
    return frame("Follow worker five",g,"24 SINGLE ASSIGNMENTS   +   4 DOUBLE ASSIGNMENTS   =   32 ROOTS");
  }
  function deal(p){
    let g=backdrop(69,210,1782,734)+eyebrow(107,258,"ROOT ASSIGNMENTS",blue)
      +type(1804,259,"32 moves  /  28 available workers",23,C.soft,{a:"end",m:true});
    const prefix=clamp((p-.02)/.89)*32, grouped=workers.map(()=>[]);
    const deals=[];
    for(let i=0;i<32;i++){
      const w=(i+1)%28,seq=grouped[w].length;
      grouped[w].push(i);deals.push({w,seq,uci:workers[w].root_moves[seq]});
    }
    workers.forEach((r,i)=>{
      const x=105+(i%7)*247,y=300+Math.floor(i/7)*133,received=grouped[i].filter(k=>prefix>=k+.99).length;
      const c=r.worker===5?green:received>1?gold:C.line;
      g+=box(x,y,226,112,received?"#1a3043":"#132134",c,10,received>1?2.4:1.3)
        +eyebrow(x+14,y+28,"WORKER "+String(r.worker).padStart(2,"0"),received?C.soft:C.dim,14);
      for(let n=0;n<received;n++)g+=mono(x+14+105*n,y+78,r.root_moves[n],26,r.worker===5?(n?green:gold):C.ink);
      if(!received)g+=line(x+15,y+74,x+63,y+74,C.line,2);
    });
    if(prefix<32){
      const k=Math.floor(prefix),t=ease(prefix-k,0,1),i=deals[k].w;
      const x=mix(310,105+(i%7)*247+16+105*deals[k].seq,t),y=mix(885,300+Math.floor(i/7)*133+66,t);
      g+=group(box(x-6,y-31,99,48,"#284651",green,7,2)+mono(x+42,y+2,deals[k].uci,22,green,"middle"),Math.min(1,(1-t)*6));
    }
    g+=eyebrow(110,889,"DEALT",C.muted,16)+mono(205,892,Math.floor(prefix)+"/32",31,green)
      +type(1804,889,"One shuffled lap, then four more cards.",24,C.soft,{a:"end"});
    return g;
  }
  function pipe(x1,x2,y,c,label,t){
    const dx=Math.sign(x2-x1);
    let g=line(x1,y,x2,y,c,4)+line(x2,y,x2-dx*14,y-8,c,4)+line(x2,y,x2-dx*14,y+8,c,4)
      +type((x1+x2)/2,y-21,label,21,c,{a:"middle",m:true,w:650});
    if(t>=0&&t<=1){
      const x=mix(x1+dx*30,x2-dx*30,t);
      g+=dot(x,y,16,c)+dot(x,y,7,"#11253a");
    }
    return g;
  }
  function pipes(b,p){
    if(b===1){
      const v=boardView("The worker replays all 16 previous plies.");
      showMove(v,"e2b5",gold,ease(p,.5,.75));showMove(v,"f1e1",green,ease(p,.62,.86));
      let g=board(v)+panel("STDIN  /  SELECTED REQUEST FIELDS","Worker 05");
      const rows=[["type","search"],["previousMoves",history.length+" plies"],["engineColor","White"],["allowedEngineTimeInSeconds",decision.allowed_seconds+" s"],["movesForThisThread","[ e2b5, f1e1 ]"]];
      rows.forEach(([a,b],i)=>{
        const y=335+i*94,show=.36+.64*ease(p,i*.085,i*.085+.2);
        g+=group(line(909,y+49,1799,y+49,C.line,1)+mono(914,y+12,a,23,C.soft)+mono(1782,y+12,b,29,i===4?green:blue,"end"),show);
      });
      g+=type(912,871,"One newline ends the message.",26,C.muted);
      return frame("Send one request",g,"ONE BOARD REBUILT FROM THE GAME HISTORY",{replayedPlies:16});
    }
    let g=backdrop(69,210,1782,734)+eyebrow(107,258,b===0?"NEW GAME  /  THE POOL WARMS UP":"THE RESPONSE TAKES THE OTHER PIPE",blue);
    const lx=111,rx=1235,top=377,lh=339,rh=339;
    g+=box(lx,top,523,lh,"#1a3043",blue,15,2)+box(rx,top,568,rh,"#243144",green,15,2)+
       eyebrow(lx+33,top+51,"PARENT PROCESS",blue)+type(lx+33,top+109,"Engine UCI.exe",45,C.ink,{w:700})+
       eyebrow(rx+33,top+51,"CHILD PROCESS  /  05",green)+type(rx+33,top+109,"Kernel-v3.0.exe",43,C.ink,{w:700});
    g+=box(lx+33,top+161,454,96,"#122539",b===2?gold:C.line,10,1.6)
      +dot(lx+65,top+209,8,b===2?gold:blue)+type(lx+90,top+218,b===2?"Reader thread":"Worker pool",29,b===2?gold:C.soft,{w:620});
    g+=box(rx+34,top+161,500,96,"#172a3c",C.line,10)+dot(rx+64,top+209,8,green)
      +type(rx+90,top+218,b===2?"Result ready":"Private search state",29,green,{w:620});
    const out=b===0?ease(p,.42,.77):-1,reply=b===2?ease(p,.16,.58):-1;
    g+=pipe(650,1219,506,blue,"stdin  →  request",out)+pipe(1219,650,650,green,"stdout  ←  result",reply);
    g+=b===0?group(tag(140,802,"ucinewgame",blue,291)+line(447,824,566,824,C.line,2)+tag(575,802,"hello / ready",green,276)+type(916,835,"The same process can serve the next turn.",27,C.soft),.28+.72*ease(p,0,.31)):
      group(tag(145,799,"status  ok",green,237)+tag(416,799,"bestMove  f1e1",gold,327)+tag(776,799,"score  43",green,225),ease(p,.22,.64));
    return frame(b===0?"Two one-way pipes":"Bring the answer home",g,b===0?"WINDOWS PROCESS POOL  /  TWO DIRECTIONS PER CHILD":"SEARCH IN THE CHILD PROCESS  /  LISTEN IN THE PARENT");
  }
  function clock(b,p){
    if(b===2){
      let g=backdrop(69,210,1782,734)+eyebrow(108,260,"REPLY CHECKS  /  ILLUSTRATIVE REQUEST NUMBERS",lav);
      const rows=[["01","Right number?","Request 42","Reply 41","Older reply",C.red],["02","Right number?","Request 42","Reply 42","Matched",green],["03","Move in the bucket?","e2b5, f1e1","f1e1","Accepted",green]];
      rows.forEach(([n,q,left,right,result,c],i)=>{
        const y=324+i*155,t=ease(p,i*.23,i*.23+.24);
        g+=group(box(109,y,1690,120,"#192d42",i===2?c:C.line,13,1.5)
          +mono(140,y+72,n,23,C.dim)+type(218,y+76,q,30,C.ink,{w:650})
          +tag(739,y+37,left,blue,252)+tag(1052,y+37,right,C.soft,225)
          +type(1737,y+77,result,31,c,{a:"end",w:660}),.27+.73*t);
      });
      g+=type(111,879,"The coordinator also requires an integer score and an OK status.",27,C.soft);
      return frame("Match the reply",g,"REQUEST ID AND WORKER ASSIGNMENT PROTECT THE COMPARISON");
    }
    let g=backdrop(69,210,1782,734);
    if(b===0){
      g+=eyebrow(109,259,"RECORDED SEARCH TIMES",blue);
      [workers[4],workers[0]].forEach((r,i)=>{
        const y=345+i*220,c=i?gold:green,t=ease(p,i?.52:.12,i?.82:.44);
        g+=eyebrow(123,y,"WORKER "+String(r.worker).padStart(2,"0"),c)+mono(121,y+55,r.root_moves.join("   "),32,C.ink)
          +type(1800,y+46,time(r.search_ms),49,c,{a:"end",m:true,w:690})
          +box(123,y+80,1660,21,"#102035","none",7)
          +box(123,y+80,1660*r.search_ms/decision.t_kernel_ms*t,21,c,"none",7)
          +type(124,y+149,r.root_moves.length+(i?" legal root":" legal roots")+"   ·   finished depth "+r.depth,27,C.soft);
      });
      g+=line(125,803,1780,803,C.line,1)+type(124,871,"A single first move can open the larger search.",33,C.ink,{w:580});
      return frame("One move took longer than two",g,"WORKER SEARCH TIME  /  RECORDED IN MILLISECONDS");
    }
    const t=ease(p,.01,.79);
    g+=eyebrow(109,257,"28 SEARCH DURATIONS  /  COMMON SCALE",blue)+mono(1799,273,time(decision.t_kernel_ms),48,green,"end");
    workers.forEach((r,i)=>{
      const x=118+Math.floor(i/14)*851,y=347+(i%14)*34,c=r.worker===1?gold:r.worker===5?green:blue;
      g+=mono(x,y+3,String(r.worker).padStart(2,"0"),18,C.muted)+box(x+59,y-9,604,12,"#112033","none",4)
        +box(x+59,y-9,604*Math.min(t,r.search_ms/decision.t_kernel_ms),12,c,"none",4)
        +mono(x+760,y+4,time(r.search_ms),19,c,"end");
    });
    g+=line(110,838,1794,838,C.line,1)+type(111,888,"The pool clock measures elapsed time once.",28,C.soft)
      +type(1797,888,"Bars compare durations; starts aligned for scale.",22,C.muted,{a:"end"});
    return frame("One wall clock",g,"ENGINE UCI  /  MEASURED POOL INTERVAL",{poolMs:decision.t_kernel_ms});
  }
  function finish(b,p){
    const v=boardView();
    if(b===0){
      showMove(v,"f3g5",gold,ease(p,.03,.29));showMove(v,"f1e1",green,ease(p,.37,.62));
      let g=board(v)+panel("HIGHEST RETURNED SCORES","White perspective");
      g+=eyebrow(930,347,"MOVE",C.muted,16)+eyebrow(1262,347,"WORKER",C.muted,16)+eyebrow(1464,347,"DEPTH",C.muted,16)+eyebrow(1683,347,"SCORE",C.muted,16);
      best.slice(0,4).forEach((r,i)=>{
        const y=385+99*i,c=i===0?green:i===1?gold:C.soft;
        const t=i===0?ease(p,.38,.65):ease(p,.05,.26);
        g+=group(box(914,y,870,80,i===0?"#193c42":"#17293c",i===0?green:C.line,9)
          +type(937,y+53,r.san,36,c,{w:680,m:true})+mono(1300,y+51,r.worker,28,C.soft,"middle")
          +mono(1498,y+51,r.depth,28,C.soft,"middle")+mono(1746,y+54,signed(r.best_score),39,c,"end"),.22+.78*t);
      });
      g+=type(915,874,"One pawn is 100 centipawns.",25,C.muted);
      return frame("Read the scores",g,"BEST OF THE 28 USABLE WORKER ANSWERS");
    }
    if(b===1){
      const t=ease(p,.42,.85);
      if(t<1)v.move={uci:"f1e1",t};else {v.played=["f1e1"];v.turn="Black to move";}
      v.caption="White’s ninth move brings the rook to e1.";v.marks.push(["f1",gold,1],["e1",green,1]);
      let g=board(v)+panel("UCI  /  OUTGOING LINE","Mr. Bits → bot");
      g+=type(910,430,"One answer for the bot.",44,C.ink,{w:660})
        +box(907,506,891,155,"#102637",green,15,2)+mono(950,602,"bestmove",53,C.soft)
        +group(mono(1303,602,"f1e1",61,green),.24+.76*ease(p,.24,.60))
        +type(912,786,"32 legal moves  →  28 replies  →  1 move",32,C.soft)
        +mono(914,862,"9. Re1",30,green);
      return frame("Send bestmove",g,"ARCHIVED UCI OUTPUT  /  BESTMOVE F1E1",{bestMove:"f1e1",travel:t});
    }
    v.played=["f1e1"];v.turn="Black to move";v.caption="What can the static position alone tell an evaluator?";
    let g=board(v)+panel("NEXT  /  THE NEURAL EVALUATOR","");
    const inputs=[[991,475],[991,550],[991,625],[991,700]],hidden=[[1275,485],[1275,588],[1275,685]],out=[1590,587];
    inputs.forEach((a,i)=>hidden.forEach((h,j)=>{const t=ease(p,.13+(i+j)*.025,.44+(i+j)*.025);g+=line(a[0],a[1],mix(a[0],h[0],t),mix(a[1],h[1],t),C.line,3);}));
    hidden.forEach((h,i)=>{const t=ease(p,.48+i*.035,.73+i*.035);g+=line(h[0],h[1],mix(h[0],out[0],t),mix(h[1],out[1],t),green,3);});
    inputs.forEach(a=>g+=dot(...a,11,blue));hidden.forEach(h=>g+=dot(...h,17,lav));
    g+=dot(...out,31,"#183b42",green,2)+type(out[0],out[1]+10,"?",28,green,{a:"middle",w:740})
      +type(990,401,"Position",29,blue,{a:"middle",w:620})+type(1590,401,"Evaluation",29,green,{a:"middle",w:620})
      +type(912,855,"How does a board become one number?",33,C.ink,{w:620});
    return frame("From a board to a number",g,"NEXT IN THE SERIES  /  THE SMALL NEURAL NETWORK");
  }
  const draw=(chapter,beat,p)=>[roots,pipes,clock,finish][chapter](beat,p);
  window.E8Story={ids,titles,draw};
})();
