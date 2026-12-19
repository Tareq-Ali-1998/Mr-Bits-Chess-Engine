(() => {
  "use strict";
  const {C,ease,clamp,mix,f,box,line,dot,group,type,eyebrow,mono,board,panel,piece}=E10;
  const G=E10Game, frames=G.frames, gold=C.gold, cyan=C.cyan, teal=C.teal, pink=C.red;
  const ids=["01_game","02_split","03_answer","04_receipt"];
  const titles=["The black king returns","Fifty-one ways to move","The answer comes back","Read the receipt"];
  const center=1352, secondary="#182e42";
  const head=(s,col=cyan)=>type(923,353,s,46,col,{w:680,s:-1});
  const sub=(s,col=C.soft)=>type(925,403,s,25,col);
  function card(y,name,value,c,opacity=1){return group(box(926,y,850,92,secondary,c,12,1.4)
    +type(952,y+55,name,27,C.soft)+mono(1748,y+56,value,30,c,"end"),opacity);}
  function track(y,width,t,col){return box(927,y,width,5,C.line,"none",2)+box(927,y,width*clamp(t),5,col,"none",2);}
  function seal(x,y,s,c,t){return group(box(x,y,214,51,secondary,c,22,1.8)+mono(x+107,y+33,s,22,c,"middle"),t);}
  function recordBoard(ply,title,caption){
    return {fen:frames[ply].fen,marks:[],beams:[],title,caption,turn:ply%2?"Black to move":"White to move"};
  }
  function mark(v,s,c,t=1){v.marks.push([s,c,t]);}
  function beam(v,from,to,c,t=1){v.beams.push([from,to,c,t]);}
  function showMove(v,u,t,c=gold){
    const from=u.slice(0,2),to=u.slice(2,4);v.move={uci:u,t};
    mark(v,from,c,1-.7*t);mark(v,to,c,t);
  }
  function atPly(ply,t,title,caption){
    const v=recordBoard(ply-1,title,caption),u=frames[ply].uci;
    showMove(v,u,t);if(t>=.999)v.turn=ply%2?"Black to move":"White to move";return v;
  }
  const bishop=(caption="White has the move.")=>recordBoard(58,"MOVE 30   /   LIVE POSITION",caption);
  function escapes(v,t){const exits=["c7","c8","d7","e8"];for(let i=0;i<exits.length;i++)mark(v,exits[i],cyan,ease(t,i*.13,i*.13+.38));
    beam(v,"c6","c8",cyan,ease(t,0,.56));beam(v,"c6","e8",cyan,ease(t,.32,.92));}
  function runSheet(selected,p){
    let s="";const moves=[["28.","Bc7+","Kc8"],["29.","Bd6+","Kd8"],["30.","?",""]];
    moves.forEach(([n,w,b],i)=>{const y=512+93*i;s+=line(925,y+28,1774,y+28,C.line,1)+mono(951,y,n,28,C.muted);
      [w,b].forEach((value,k)=>{if(!value)return;const ix=i*2+k,x=1090+325*k,hot=ix===selected;
        s+=group((hot?box(x-17,y-42,242,61,"#214252",teal,8,1.5):"")+mono(x,y,value,36,hot?teal:C.soft),ix<=selected?1:.28);});});
    return s+track(858,846,p,teal);
  }
  function workerGrid(progress,focus=false){
    let s="";for(const w of G.workers){const i=w.id-1,x=926+(i%7)*121,y=443+Math.floor(i/7)*95;
      const d=ease(progress,Math.max(0,i/36-.03),Math.min(1,i/36+.15)),selected=w.id===9;
      const col=selected?gold:teal,fade=focus&&!selected?.46:1;
      s+=group(box(x,y,105,76,selected?"#3b3540":secondary,d>0?col:C.line,8,selected?2.6:1)
        +mono(x+12,y+29,"W"+String(w.id).padStart(2,"0"),20,selected?gold:C.soft)
        +w.roots.map((u,k)=>group(dot(x+22+24*k,y+54,7,col),d)).join(""),fade);
    }return s;
  }
  function scoreLane(y,uci,san,role,c,t){
    return group(box(926,y,850,138,secondary,c,10,1.5)+mono(950,y+52,san,34,c)+mono(1748,y+52,uci,29,C.soft,"end")
      +line(950,y+71,1748,y+71,C.line,1)+type(950,y+112,role,24,C.soft),.23+.77*t);
  }
  function makeGame(b,p){
    let v,s,heading,foot="LICHESS BULLET   ·   08 NOV 2026   ·   MR_BITS VS MOCHI_BOT";
    if(b===0){
      heading="One move before the flag";v=atPly(58,ease(p,.02,.34),"BLACK'S LAST MOVE","The black king returns to d8.");
      s=panel("THE SCORE SHEET","Y1knwbM0")+head("White to move",gold)+sub("Move 30  ·  Mr. Bits vs mochi_bot")
        +runSheet(4,p)+seal(926,779,"BULLET",gold,1)+seal(1162,779,"KERNEL v3.0",cyan,ease(p,.38,.62));
      ["c6","e1","d6"].forEach((sq,i)=>mark(v,sq,[cyan,teal,gold][i],ease(p,.42+i*.08,.62+i*.08)));
    }else if(b===1){
      heading="How the king got here";
      const seq=[55,56,57,58],unit=clamp((p-.09)/.78)*4,j=Math.min(3,Math.floor(unit)),a=ease(unit-j,.06,.88);
      v=atPly(seq[j],a,"REPLAY   /   FINAL APPROACH",["28. Bc7+","28... Kc8","29. Bd6+","29... Kd8"][j]);
      s=panel("FOUR RECORDED HALF MOVES","GAME REPLAY")+head("Two checks, two king moves")+sub("Follow the bishop and the black king.")+runSheet(j,p);
    }else if(b===2){
      heading="Replay the position command";const n=Math.round(58*ease(p,.20,.66));
      v=recordBoard(n,"UCI INPUT   /   RECONSTRUCTED BOARD",n?("After half move "+n+"   ·   "+frames[n].san):"Standard starting position.");
      s=panel("BOT → ENGINE UCI","RECORDED INPUT")+head("position startpos",teal)+sub("moves");
      const first=Math.max(1,n-8),end=Math.min(n,first+8);
      for(let i=first;i<=end;i++){const j=i-first,x=930+280*(j%3),y=453+Math.floor(j/3)*88;
        s+=box(x,y,252,65,secondary,i===n?teal:C.line,7)+mono(x+19,y+42,String(i).padStart(2,"0"),23,C.muted)+mono(x+87,y+44,frames[i].uci,29,i===n?teal:C.soft);}
      s+=track(783,846,n/58,teal)+mono(926,851,n+" / 58 half moves",30,teal);
    }else{
      heading="The clock joins the board";v=bishop("The rook on e7 stands beside the king.");mark(v,"e7",pink,ease(p,.18,.55));mark(v,"d8",pink,ease(p,.29,.58));
      s=panel("GO   /   TIME INPUT","MILLISECONDS")+head("White has 1.42 seconds",gold)
        +sub("Time supplied to the engine for White's clock.")
        +card(468,"White time","1,420 ms",gold,ease(p,.04,.30))+card(584,"Black time","27,820 ms",cyan,ease(p,.17,.43))
        +card(700,"Increment per side","1,000 ms",teal,ease(p,.35,.62));
    }return {v,s,heading,foot};
  }
  function split(b,p){
    let v=bishop(),s,heading;const foot="SQLITE ENGINE TELEMETRY   ·   GAME Y1knwbM0   ·   PLY 59";
    if(b===0){
      heading="Fifty-one ways to move";s=panel("THE ROOT OF THE SEARCH","51 LEGAL MOVES")+head("One dot, one legal move",teal)+sub("A rules replay verifies every assigned first move.");
      const roots=G.workers.flatMap(w=>w.roots);
      roots.forEach((u,i)=>{const x=955+i%9*95,y=474+Math.floor(i/9)*58,a=ease(p,i/105,i/105+.12);
        s+=group(dot(x,y,11,i%9===0?gold:teal),a*.92)+group(mono(x,y+25,u,15,C.soft,"middle"),a);
      });s+=track(857,848,ease(p,.09,.66),teal);
      const active=roots[Math.min(50,Math.floor(ease(p,.25,.86)*50))];mark(v,active.slice(0,2),teal);mark(v,active.slice(2),teal);
    }else if(b===1){
      heading="One assignment per move";s=panel("WORK DISTRIBUTION","28 WORKERS")+head("Who gets which moves?",teal)+sub("Each dot is an assigned first move.")+workerGrid(ease(p,.02,.65))+mono(926,860,"23 × 2 moves   +   5 × 1 move   =   51",30,C.soft);
    }else if(b===2){
      heading="Worker nine gets the bishop";s=panel("WORKER 09","TWO ASSIGNED ROOTS")+head("Same piece, different future",gold)+sub("Both routes begin at d6.")
        +scoreLane(476,"d6b8","Bb8","Empty square on the long diagonal",cyan,ease(p,.10,.67))
        +scoreLane(648,"d6e7","Bxe7","Capture the rook beside Black's king",gold,ease(p,.30,.81));
      mark(v,"d6",gold);beam(v,"d6","b8",cyan,ease(p,.28,.67));beam(v,"d6","e7",gold,ease(p,.59,.91));
    }else{
      heading="Try the empty square";v=bishop("An alternative we can test on the board.");
      const stage=ease(p,0,.27);showMove(v,"d6b8",stage,cyan);
      if(p>=.30){v.move=null;v.played=["d6b8"];showMove(v,"a8b8",ease(p,.35,.69),pink);v.turn=p<.69?"Black to move":"White to move";}
      s=panel("BOARD EXPERIMENT","UNPLAYED LINE")+head("Black has a reply",pink)+sub("Test the empty-square route against the rules.")
        +card(474,"White's alternative","30. Bb8",cyan,ease(p,.01,.27))+card(588,"One legal reply","30... Rxb8",pink,ease(p,.34,.69))
        +group(type(929,807,"The corner rook can take the bishop.",29,C.soft),ease(p,.59,.82));
    }return {v,s,heading,foot};
  }
  function depthList(p){
    let s="";G.worker_nine.depths.forEach((r,i)=>{const x=935+166*i,y=554,col=i===0?gold:teal,a=ease(p,i*.10,i*.10+.22);
      if(i<4)s+=line(x+69,y,x+166,y,C.line,3);
      s+=group(dot(x+66,y,46,secondary,col,2)+mono(x+66,y+11,r.depth,36,col,"middle")+mono(x+66,y+89,r.best_move,26,C.ink,"middle"),.2+.8*a);
    });return s;
  }
  function answer(b,p){
    let v=recordBoard(59,"VERIFIED REPLAY   /   30. Bxe7#","The bishop checks along e7–d8."),s,heading;
    const foot="KERNEL v3.0   ·   WORKER 09   ·   MOVE 30";
    if(b===0){
      heading="The other square gives check";v=bishop("The bishop takes the rook and checks the king.");showMove(v,"d6e7",ease(p,.04,.32),gold);
      v.turn=p>=.32?"Black in check":"White to move";beam(v,"e7","d8",gold,ease(p,.40,.68));mark(v,"d8",pink,ease(p,.40,.68));
      s=panel("TEST THE CAPTURE","30. Bxe7")+head("A one-step diagonal",gold)+sub("No square between bishop and king.")
        +group(piece("B",1110,602,146)+line(1211,604,1478,604,gold,5)+piece("k",1594,602,152),ease(p,.03,.32))
        +mono(1110,737,"e7",38,gold,"middle")+mono(1594,737,"d8",38,pink,"middle")+group(type(center,847,"A piece cannot block this check.",28,C.soft,{a:"middle"}),ease(p,.51,.73));
    }else if(b===1){
      heading="The king cannot take it";mark(v,"d8",pink);mark(v,"e7",gold,ease(p,.01,.28));beam(v,"e1","e7",teal,ease(p,.31,.64));
      s=panel("THE WHITE ROOK","OPEN E-FILE")+head("Look down the file",teal)+sub("Black's king would land on an attacked square.")
        +card(480,"Checking bishop","e7",gold,ease(p,.01,.26))+card(594,"Protecting rook","e1",teal,ease(p,.29,.64))
        +group(type(930,809,"Six ranks apart. One clear line.",30,C.soft),ease(p,.45,.75));
    }else if(b===2){
      heading="The queen shuts the exits";escapes(v,ease(p,.01,.26));mark(v,"e7",teal);mark(v,"d8",pink);
      s=panel("WORKER 09   /   DEPTH HISTORY","FIVE COMPLETED PASSES")+head("No escape squares",cyan)+sub("Queen c6 covers c7, c8, d7 and e8.")
        +eyebrow(927,470,"SEARCH DEPTH",C.muted)+depthList(ease(p,.5,.96))+group(card(747,"First completed depth","2  ·  d6e7",gold),ease(p,.49,.67));
    }else{
      heading="The move leaves the engine";mark(v,"d8",pink);mark(v,"e7",gold);
      s=panel("THE RETURN PATH","ENGINE → BOT → LICHESS")+head("bestmove d6e7",gold)+sub("The same move survives all five passes.")
        +card(455,"Engine clock","1,004.44 ms",cyan,ease(p,.10,.47))+card(568,"Game submission","HTTP 200",teal,ease(p,.48,.70))
        +card(681,"Game finish","1–0   ·   mate",gold,ease(p,.69,.86));
    }return {v,s,heading,foot};
  }
  function receipt(b,p){
    let v=recordBoard(59,"GAME LOG REPLAY   /   FINAL BOARD","Mr. Bits  1–0  mochi_bot"),s,heading;
    let foot="GAME OBSERVATORY   ·   RECONSTRUCTED VIEW OF RECORDED FIELDS";
    if(b===0){
      heading="Find the move again";mark(v,"e7",gold);mark(v,"d8",pink);
      s=panel("MR. BITS   /   GAME OBSERVATORY","LOCAL DASHBOARD")+head("Inside the search",cyan)+sub("Filter by opponent, then open the game.")
        +card(465,"Opponent","mochi_bot",teal,ease(p,.02,.25))+card(578,"Game","Y1knwbM0",cyan,ease(p,.08,.40))
        +card(691,"Ply 59   ·   kernel","d6e7",gold,ease(p,.41,.64));
    }else if(b===1){
      heading="Read worker nine's answer";mark(v,"e7",gold);
      s=panel("INSIDE THE SEARCH   /   PLY 59","RECORDED FIELDS")+head("Worker 9  ·  depth history",teal)
        +sub("Assigned roots   d6b8, d6e7")
        +card(450,"Final completed depth","10",cyan,ease(p,.01,.23))
        +card(562,"d6e7   ·   exact at depth 10","+999,999",gold,ease(p,.32,.64))
        +card(674,"d6b8   ·   upper bound","+1,375",C.muted,ease(p,.58,.81))
        +group(type(926,852,"Scores are shown in the root-candidate table.",23,C.soft),ease(p,.66,.89));
    }else if(b===2){
      heading="Two records tell one story";v.turn="Black checkmated";
      s=panel("EVIDENCE","GAME ID + PLY + MOVE")+head("Y1knwbM0   /   d6e7",cyan)
        +scoreLane(451,"ply 59","SQLite","Worker assignments, depth history and scores",teal,ease(p,.02,.29))
        +scoreLane(613,"1–0","Game logs","Move history, server acknowledgement and result",gold,ease(p,.32,.68))
        +group(type(926,861,"The board at left is replayed from the logs.",24,C.soft),ease(p,.53,.83));
    }else{
      v=bishop("30. Bxe7#   ·   Mr. Bits wins by checkmate.");heading="One piece ends the game";
      const q=ease(p,.06,.22),r=ease(p,.28,.51),bMove=ease(p,.59,.77);
      escapes(v,q*.99);beam(v,"e1","e7",teal,r*.95);showMove(v,"d6e7",bMove,gold);beam(v,"e7","d8",gold,ease(p,.75,.87));
      if(bMove>=.999)v.turn="Checkmate";mark(v,"d8",pink,ease(p,.74,.87));
      s=panel("THE FINAL POSITION","SERIES FINALE")+head("Three white pieces",gold)
        +card(400,"Queen on c6","Four exits covered",cyan,q)+card(506,"Rook on e1","Bishop protected",teal,r)
        +card(612,"Bishop to e7","Checkmate",gold,bMove)
        +group(line(928,764,1773,764,C.line,1)+type(932,852,"Mr. Bits",54,C.ink,{w:730})+mono(1767,849,"1–0",63,gold,"end"),ease(p,.77,.92));
      foot="MR. BITS CHESS ENGINE   ·   ONE GAME, END TO END";
    }return {v,s,heading,foot};
  }
  function draw(ci,bi,p){
    const {v,s,heading,foot}=[makeGame,split,answer,receipt][ci](bi,p);
    return {heading,foot,graphic:board(v)+s,state:{game:G.game_id,ply:59,teachingBoard:v.fen,chapter:ids[ci],heading,worker:9}};
  }
  window.E10Story={ids,titles,draw};
})();
