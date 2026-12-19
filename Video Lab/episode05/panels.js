(function buildScenes(){
  "use strict";
  const {C,f,clamp,ease,mix,g,alpha,rect,line,circle,text,label,signed,number,board,rightBase,point,row,boardCue,arrowCue,piece}=window.E5Draw;
  const {fen,count,rows,work}=window.E5Case;
  const byId=Object.fromEntries(rows.map(e=>[e.uci,{...e,color:C[e.accent]}]));
  const pawn=byId.d6e5,knight=byId.c6e5,bishop=byId.g4d1,nf=byId.g8f6,d5=byId.d6d5;
  const ids=["01_queue","02_score","03_order","04_probe","05_price","06_choice"];
  const titles=["Two ways to take a knight","The price of a capture","Put the cards in order","Give White a reply","Count the work","When to pay for the preview"];
  const hints=[
    [["Which capture would you look at first?","Black to move after 5. Nxe5. Find the white knight on e5."],["What will be left on e5?","Trace each possible capture from the same starting position."],["Look past the knight.","Follow Black’s bishop along the open diagonal."],["Who gets the first look?","The search takes its candidates from an ordered list."]],
    [["Read the move card.","The board holds the two pieces that the packed move identifies."],["Put a price on the exchange.","The original sorter compares the pieces involved in an ordinary capture."],["Read two squares from one table.","A piece’s destination and starting square can carry different values."],["Now price the other capture.","The two pieces taking on e5 get different priorities."]],
    [["Where does the queen capture land?","Apply the same arithmetic to the bishop on g4."],["Give unlike moves a common key.","The original kernel also assigns priorities to quiet and special moves."],["What if two cards have the same priority?","A second number on each card settles the order."],["The board has stayed still.","Each candidate now has a place in the queue."]],
    [["Give White a turn.","The original kernel begins the preview in cheap order."],["Which reply would White choose?","Black is the engine. A smaller position score is better for White."],["Rewind to the same starting position.","Each candidate gets its own trial from the same board."],["Whose turn is being ordered?","The new list uses the values returned by the preview search."]],
    [["How much did the preview see?","Replay all 41 legal Black candidates as one list."],["What changed with two plies?","Read the measured scores from Black’s side."],["Look two plies farther.","The same knight capture changes position in the queue."],["Count the leaves the sorter visited.","Both measurements start with the same 41 legal Black moves."]],
    [["How much search remains?","Inside the original recursive search, the policy depends on remaining depth."],["Give the queue a two-ply preview.","Four or five plies of remaining depth trigger a shallow trial."],["Draw a line after fourth place.","At a remaining depth of six, the preview looks four plies ahead."],["What happens if Black takes the queen?","All three lists ranked Bxd1 first. Follow the legal continuation."]]
  ];
  const V=(title="BLACK TO MOVE",stamp="5…")=>({title,stamp,highlights:[],arrows:[]});
  function showRoute(view,e,t=1,draw=true){
    view.highlights.push(...boardCue([[e.uci.slice(0,2),e.color,t],[e.uci.slice(2),e.color,t]]));
    if(draw)view.arrows.push(arrowCue(e.uci,e.color,t));
  }
  const cue=(p,a,b)=>ease(p,a,b);
  function rule(x,y,a,b,v,color=C.gold){return alpha(text(x,y,a,28,C.soft)+text(x,y+55,b,42,color,{w:690,m:true}),v);}
  function card(x,y,w,h,head,main,foot,color=C.cyan,v=1){
    return alpha(rect(x,y,w,h,"#14273d",color,11,1.5)+label(x+23,y+37,head,color,16)+text(x+22,y+h*.57+8,main,40,C.ink,{w:695,m:true})+text(x+23,y+h-23,foot,22,C.soft),v);
  }
  function note(y,words,color=C.soft){return point(850,y-7,"",color)+text(872,y,words,24,color,{w:510});}
  function miniSquare(x,y,s,e,c){
    return rect(x,y,119,117,"#254054",c,10,2.5)+piece(e,x+59.5,y+47,1.03)+text(x+59.5,y+98,s,24,C.ink,{a:"middle",m:true,w:650});
  }
  function candidates(view,b,p){
    let s=rightBase(b===3?"CANDIDATE LIST":"LINES OF ATTACK",b===3?"one board · one list":"Black’s fifth move");
    if(b===0||b===1){
      const n=b===0?cue(p,.14,.32):1,a=b===0?cue(p,.43,.60):1;
      view.highlights.push(...boardCue([["e5",C.mint,1]]));
      showRoute(view,knight,n);showRoute(view,pawn,a);
      if(b===1){
        // Branch portraits show hypothetical occupiers without mutating the source position.
        s+=label(840,364,"AFTER A PAWN CAPTURE",C.gold)+alpha(miniSquare(840,397,"e5","p",C.gold),cue(p,.12,.28))
          +alpha(text(990,445,"A pawn stays on e5.",33,C.ink,{w:620})+text(990,492,"White can now attack the pawn.",24,C.soft),cue(p,.16,.32))
          +line(840,566,1798,566,C.line)+label(840,620,"AFTER A KNIGHT CAPTURE",C.cyan)
          +alpha(miniSquare(840,653,"e5","n",C.cyan),cue(p,.43,.58))
          +alpha(text(990,701,"A knight stays on e5.",33,C.ink,{w:620})+text(990,748,"White can now attack the knight.",24,C.soft),cue(p,.47,.64));
      }else{
        s+=label(840,365,"TARGET",C.mint)+miniSquare(840,398,"e5","N",C.mint)+text(999,449,"The white knight",38,C.ink,{w:670})+text(999,496,"One target. Two black attackers.",27,C.soft)
          +alpha(row(584,knight,"A",null,{detail:"from c6 to e5",active:true}),n)
          +alpha(row(684,pawn,"B",null,{detail:"from d6 to e5",active:true}),a);
      }
      s+=note(859,b===0?"The arrows are choices Black can consider.":"Each alternative starts from the board at left.",C.muted);
    }else if(b===2){
      const route=cue(p,.05,.41),target=cue(p,.36,.53);
      view.highlights.push(...boardCue([["g4",C.rose,1],["f3",C.rose,cue(p,.14,.25)],["e2",C.rose,cue(p,.21,.34)],["d1",C.rose,target]]));
      view.arrows.push(arrowCue(bishop.uci,C.rose,route));
      s+=text(839,396,"Four squares on one diagonal",37,C.ink,{w:650});
      const squares=["g4","f3","e2","d1"],men=["b",null,null,"Q"];
      squares.forEach((sq,i)=>{
        const a=i===0?1:cue(p,.03+i*.095,.18+i*.095),x=850+i*237;
        if(i>0)s+=alpha(line(x-98,524,x-14,524,C.rose,2,'stroke-dasharray="7 6"'),a);
        s+=alpha(miniSquare(x,466,sq,men[i],i===3?C.gold:C.rose),a);
      });
      s+=alpha(row(681,bishop,"C",null,{detail:"Bishop takes the queen",active:true}),target)
        +note(858,"White’s last knight move opened this diagonal.",C.muted);
    }else{
      [knight,pawn,bishop].forEach((e,i)=>{const v=cue(p,.06+i*.105,.28+i*.105);s+=row(409+i*94,e,["A","B","C"][i],null,{opacity:v,detail:e.uci.slice(0,2)+" → "+e.uci.slice(2)});});
      s+=label(840,365,"THREE FEATURED CANDIDATES",C.soft)+alpha(text(841,769,"41",55,C.ink,{w:700,m:true})+text(935,768,"legal Black moves in this position",28,C.soft),cue(p,.58,.78))
        +note(858,"The search can use what it learns from the first move.",C.muted);
    }
    return s;
  }
  function scoring(view,b,p){
    const e=b===3?knight:pawn;showRoute(view,e,1,false);
    let s=rightBase("CHEAP ORDERING KEY","read-only board");
    if(b===0){
      s+=label(840,369,"PACKED MOVE",C.gold)+text(838,438,"d6 → e5",51,C.ink,{m:true,w:700})
        +label(1800,426,"CODE 2266",C.dim,17,"end");
      const cells=[["SOURCE","d6","black pawn",C.gold],["DESTINATION","e5","white knight",C.cyan],["TYPE","0","ordinary move",C.mint]];
      cells.forEach(([head,main,fine,col],i)=>{s+=card(840+i*324,503,299,182,head,main,fine,col,cue(p,.09+i*.12,.27+i*.12));});
      s+=alpha(note(808,"An occupied destination identifies an ordinary capture.",C.soft),cue(p,.61,.83));
    }else if(b===1){
      s+=card(840,371,421,168,"VICTIM","300","White knight",C.cyan,cue(p,.01,.19))+card(1313,371,480,168,"ATTACKER","100","Black pawn",C.gold,cue(p,.105,.28));
      s+=alpha(text(840,641,"2 × (300 − 100)",54,C.ink,{w:700,m:true}),cue(p,.27,.47))
        +alpha(text(840,770,"= +400",71,C.gold,{w:720,m:true})+label(1196,766,"CAPTURE PRIORITY",C.gold),cue(p,.68,.78))
        +note(866,"Priority points guide the order of trial.",C.muted);
    }else if(b===2){
      s+=text(839,382,"Black pawn · square table",36,C.ink,{w:640});
      s+=card(840,427,423,154,"DESTINATION   /   e5",signed(pawn.destinationTable),"table value",C.cyan,cue(p,.23,.40));
      s+=card(1313,427,480,154,"SOURCE   /   d6",String(pawn.sourceTable),"table value",C.gold,cue(p,.43,.59));
      s+=alpha(text(841,686,"20 − 0 = +20",51,C.ink,{w:680,m:true}),cue(p,.55,.71))
        +alpha(text(841,787,"400 + 20 = 420",51,C.gold,{w:700,m:true}),cue(p,.70,.87))
        +label(842,859,"CAPTURE TERM  +  SQUARE CHANGE",C.muted);
    }else{
      s+=label(840,367,"SAME VICTIM   /   TWO KEYS",C.soft);
      s+=row(409,pawn,"B",signed(pawn.cheapKey),{detail:"400 + 20"});
      const z=cue(p,.22,.38);
      s+=alpha(row(520,knight,"A",p>.59?signed(knight.cheapKey):null,{detail:p>.5?"0 + 10":"2 × (300 − 300)",active:true}),z);
      s+=alpha(rule(841,720,"Knight’s square change","20 − 10 = +10",1,C.cyan),cue(p,.44,.63))
        +note(864,"These numbers belong to the sorting cards.",C.muted);
    }
    return s;
  }
  function cheapOrder(view,b,p){
    let s=rightBase(b===2?"TIE ON THE FIRST KEY":"CHEAP ORDERING KEY","original C++ kernel");
    if(b===0){
      showRoute(view,bishop,cue(p,.01,.21));
      s+=label(840,370,"BISHOP TAKES QUEEN",C.rose)
        +alpha(text(839,457,"2 × (900 − 300)",53,C.ink,{w:690,m:true}),cue(p,.03,.26))
        +alpha(text(839,564,"+1200",67,C.rose,{w:720,m:true})+text(1158,556,"capture term",29,C.soft),cue(p,.37,.48))
        +alpha(text(839,657,"−15",47,C.soft,{w:670,m:true})+text(1043,649,"square change",29,C.soft),cue(p,.47,.62))
        +alpha(row(728,bishop,"01",signed(bishop.cheapKey),{active:true,detail:"First of 41 by cheap key"}),cue(p,.61,.8));
    }else if(b===1){
      showRoute(view,nf,cue(p,.04,.26),false);
      s+=row(364,nf,"03",signed(nf.cheapKey),{detail:"Empty f6 · square change"})
        +label(840,507,"SPECIAL MOVE RULES  /  OTHER POSITIONS",C.violet,17)
        +card(840,548,445,193,"QUEEN PROMOTION","+1000","fixed priority",C.gold,cue(p,.40,.55))
        +card(1320,548,475,193,"KINGSIDE CASTLE","+175","fixed priority",C.mint,cue(p,.61,.77));
      s+=note(861,"All three rules produce comparable sorting keys.",C.muted);
    }else if(b===2){
      const tie=[byId.g8h6,byId.d8f6,knight];
      s+=label(838,365,"THREE OF THE MOVES TIED AT +10",C.soft);
      s+=label(1800,365,"PACKED CODE",C.muted,16,"end");
      const resolved=cue(p,.51,.73);
      tie.forEach((e,i)=>{const y=412+mix([2,0,1][i],i,resolved)*95;
        s+=row(y,e,resolved>.95?String(e.cheapRank).padStart(2,"0"):"·",p>.48?String(e.packed):null,{detail:"priority   +10",active:e===knight});});
      s+=alpha(text(841,787,"3760  >  2712  >  2258",38,C.cyan,{m:true,w:670}),resolved)
        +note(866,"Equal priority: the larger packed integer goes first.",C.muted);
    }else{
      const selected=[bishop,pawn,nf,knight];
      s+=label(840,355,"FOUR EXCERPTS FROM THE SORTED LIST",C.soft);
      selected.forEach((e,i)=>{const rise=cue(p,.015+i*.064,.23+i*.064);s+=row(385+i*81+14*(1-rise),e,String(e.cheapRank).padStart(2,"0"),signed(e.cheapKey),{h:67,detail:e.description,opacity:rise});});
      s+=alpha(text(840,791,"O(m log m)",35,C.cyan,{m:true,w:690})+text(1088,789,"time",24,C.soft)+text(1250,791,"O(m)",35,C.mint,{m:true,w:690})+text(1394,789,"extra pairs",24,C.soft),cue(p,.24,.54))
        +note(865,"m = the number of candidate moves.",C.muted);
    }
    return s;
  }
  function chips(x,y,steps,current){
    return steps.map((word,i)=>{
      const dx=x+i*230,col=i===current?C.violet:C.dim;
      return rect(dx,y,206,49,i===current?"#2b284b":"#142236",i===current?C.violet:C.line,7)
        +label(dx+103,y+31,word,col,15,"middle")+(i===steps.length-1?"":line(dx+206,y+25,dx+230,y+25,C.line,2));
    }).join("");
  }
  function probe(view,b,p){
    let s=rightBase("SHALLOW SEARCH","two-ply preview");
    if(b===0){
      const commit=cue(p,.17,.35);
      view.move={uci:bishop.uci,t:commit};showRoute(view,bishop,.65*(1-commit),false);
      view.title=commit>.95?"WHITE TO REPLY":"BLACK TO MOVE";view.stamp=commit>.95?"6.":"5…";
      s+=label(840,366,"START IN CHEAP ORDER",C.muted)
        +row(402,bishop,"01",signed(bishop.cheapKey),{detail:"cheap priority",active:true})
        +chips(840,551,["MAKE MOVE","WHITE REPLY","SCORE","RESTORE"],commit<.7?0:1)
        +alpha(text(839,726,"1 black move + 1 white reply",40,C.ink,{w:640}),cue(p,.48,.67))
        +alpha(note(848,"The candidate itself counts as the first ply.",C.muted),cue(p,.59,.79));
    }else if(b===1){
      view.played=[bishop.uci];view.title="WHITE TO REPLY";view.stamp="6.";
      const t=cue(p,.23,.52);
      view.move={uci:"e5c6",t};view.highlights=boardCue([["e5",C.cyan,1-t*.5],["c6",C.cyan,1]]);
      if(t>.95){view.title="AFTER WHITE’S REPLY";view.stamp="6. Nxc6";}
      const replyA={piece:"N",san:"Nxc6",color:C.cyan,description:"White knight takes on c6"};
      const replyB={piece:"B",san:"Bxf7+",color:C.gold,description:"White bishop gives check"};
      s+=label(839,373,"TWO OF WHITE’S REPLIES   /   BLACK-POV SCORE",C.soft)
        +row(418,replyA,"A",p>.28?"+415 cp":null,{active:t>.6})
        +row(515,replyB,"B",p>.28?"+615 cp":null)
        +alpha(text(840,717,"White takes the smaller value.",38,C.cyan,{w:640}),cue(p,.28,.51))
        +alpha(note(853,"At this horizon, 100 centipawns equal one pawn unit.",C.muted),cue(p,.63,.86));
    }else if(b===2){
      const replyBack=cue(p,0,.13),back=cue(p,.13,.30),next=cue(p,.51,.73);
      if(replyBack<1){
        view.played=[bishop.uci];view.move={uci:"e5c6",t:1-replyBack};view.title="REWIND WHITE’S REPLY";view.stamp="rewind";
      }else if(back<1){
        view.move={uci:bishop.uci,t:1-back};view.title="RESTORE THE PARENT";view.stamp="rewind";
      }else{
        view.move={uci:pawn.uci,t:next};view.title=next>.94?"WHITE TO REPLY":"BLACK TO MOVE";view.stamp=next>.94?"6.":"5…";
      }
      s+=chips(840,374,["MAKE MOVE","WHITE REPLY","SCORE","RESTORE"],next>.05?0:3);
      const items=["Pieces & square counters","Occupancy masks","Running scores"];
      items.forEach((item,i)=>{
        const yy=505+i*65,a=cue(p,.09+i*.055,.31+i*.055);
        s+=circle(852,yy-8,8,a>.6?C.mint:C.line)+text(882,yy,item,27,C.soft)+alpha(text(1790,yy,"restored",24,C.mint,{a:"end",m:true}),a);
      });
      s+=alpha(text(840,782,"Next candidate: dxe5",36,C.gold,{w:640})+note(855,"The new outer trial starts with the full score range.",C.muted),cue(p,.51,.67));
    }else{
      showRoute(view,bishop,1,false);
      s+=label(840,370,"ENGINE’S TURN   /   BLACK HERE",C.cyan)
        +alpha(text(840,438,"Higher scores first",37,C.ink,{w:650})+text(1793,439,"+415   >   −135   >   −145",30,C.cyan,{m:true,a:"end",w:660}),cue(p,.18,.39))
        +line(840,519,1796,519,C.line)
        +label(840,579,"OPPONENT’S TURN   /   WHITE HERE",C.gold)
        +alpha(text(840,650,"Lower scores first",37,C.ink,{w:650})+text(1793,651,"+415   <   +615",30,C.gold,{m:true,a:"end",w:660}),cue(p,.51,.70))
        +note(853,"Both rows use the engine’s perspective.",C.muted);
    }
    return s;
  }
  function trackRanks(y,phase,p) {
    const stops=[{stage:"CHEAP KEY",rank:8,col:C.dim},{stage:"2 PLIES",rank:3,col:C.violet},{stage:"4 PLIES",rank:2,col:C.cyan}];
    let s=label(839,y-32,"Nxe5    /    POSITION AMONG 41 MOVES",C.soft,16);
    for(let i=0;i<3;i++){
      const x=842+i*331,active=i<=phase,opacity=i===phase?cue(p,.10,.28):active?1:.48,col=stops[i].col;
      const shown=i<phase||(i===phase&&p>.20);
      s+=rect(x,y,278,122,shown?"#1b3046":"#142137",shown?col:C.line,12,shown?1.8:1)
        +label(x+20,y+38,stops[i].stage,shown?C.muted:C.dim,16)
        +alpha(text(x+18,y+99,shown?"#"+stops[i].rank:"—",50,shown?col:C.dim,{w:720,m:true}),shown?Math.max(.15,opacity):1);
      if(i<2)s+=text(x+304,y+78,"→",31,i<phase?C.violet:C.dim,{a:"middle"});
    }
    return s;
  }
  function price(view,b,p){
    let s=rightBase(b<3?"THE KNIGHT’S PLACE IN LINE":"COST OF ORDERING","41 legal root moves");
    showRoute(view,knight,cue(p,.015,.21));view.title="POSITION UNDER TEST";view.stamp="5…";
    if(b===0){
      s+=trackRanks(372,0,p);
      s+=row(549,knight,p>.23?"08":"·",p>.23?"+10":null,{detail:"Cheap priority",active:true})
        +alpha(row(648,pawn,"02","+420",{detail:"Cheap priority"}),cue(p,.37,.52))
        +alpha(note(852,"A cap of four at this point would drop the knight.",C.rose),cue(p,.60,.77));
    }else if(b===1||b===2){
      const deep=b===2,which=deep?"probe4":"probe2";
      const newRank=e=>e[which+"Rank"],newScore=e=>e[which+"Cp"];
      s+=trackRanks(371,b,p);
      const swap=deep?cue(p,.21,.48):0;
      const top=570,dy=95,knightY=top+dy*(1-swap),pawnY=top+dy*swap;
      const knightVisible=deep?p>.18:p>.13,pawnVisible=deep?p>.51:p>.46;
      s+=label(840,544,"TWO CAPTURES ON e5   /   PREVIEW SCORE FOR BLACK",C.muted,16);
      s+=row(pawnY,pawn,pawnVisible?String(newRank(pawn)).padStart(2,"0"):"·",pawnVisible?signed(newScore(pawn))+" cp":null,{detail:"Pawn takes knight"})
        +row(knightY,knight,knightVisible?String(newRank(knight)).padStart(2,"0"):"·",p>(deep?.36:.30)?signed(newScore(knight))+" cp":null,{detail:"Knight takes knight",active:true});
      s+=alpha(note(852,deep?"Four plies put the knight capture ahead of the pawn capture.":"Ten centipawns separate these two replies to 5. Nxe5.",deep?C.cyan:C.muted),cue(p,.64,.85));
    }else{
      view.highlights=[];view.arrows=[];
      const short=work.probe2.leaves,long=work.probe4.leaves,a=cue(p,.19,.34),c=cue(p,.46,.63);
      s+=label(840,371,"EVALUATED LEAVES   /   SAME HORIZONTAL SCALE",C.muted,16);
      function measure(y,name,value,col,reveal){
        return label(840,y,name,col,17)+alpha(text(1794,y+5,number(value),39,col,{a:"end",m:true,w:680}),reveal)
          +rect(842,y+29,948,23,"#0d1628",C.line,4)+rect(842,y+29,948*value/long*reveal,23,col,"none",4);
      }
      s+=measure(447,"2-PLY PREVIEW",short,C.violet,a)+measure(612,"4-PLY PREVIEW",long,C.cyan,c)
        +alpha(text(840,778,"≈95× as many evaluated leaves",36,C.ink,{w:640}),cue(p,.61,.82))
        +note(861,"Timing the complete search would include the work afterward.",C.muted);
    }
    return s;
  }
  function policy(view,b,p) {
    let s=rightBase(b===3?"LEGAL CONTINUATION":"ORIGINAL RECURSIVE SEARCH",b===3?"orthodox chess":"Magic(depth, …)");
    if(b===0||b===1){
      const lines=[["1 ply","Generator order","all candidates",C.cyan],["2–3 plies","Cheap key","all candidates",C.gold],["4–5 plies","2-ply preview","all candidates",C.violet]];
      s+=label(840,374,"DEPTH LEFT",C.muted)+label(1130,374,"ORDERING RULE",C.muted)+label(1790,374,"RETAIN",C.muted,17,"end");
      lines.forEach(([lev,rule,ret,col],i)=>{
        if(i===2&&b===0)return;
        const active=b===0?i===0?p<.55:p>.53:i===2;
        const v=b===0?i===0?cue(p,.04,.25):cue(p,.52,.71):i===2?cue(p,.04,.27):1;
        const yy=414+i*103;
        s+=alpha(rect(840,yy,959,80,active?"#1c324a":"#142338",active?col:C.line,10)+text(861,yy+51,lev,30,col,{m:true,w:650})
        +text(1130,yy+51,rule,30,C.ink,{w:630})+text(1775,yy+49,ret,23,C.soft,{a:"end"}),v);
      });
      s+=note(856,b===0?"One ply is one move by one side.":"Ordering changes who gets tried first.",C.muted);
    }else if(b===2){
      s+=label(840,361,"4-PLY PREVIEW ORDER ON THIS BOARD",C.muted);
      const selection=[bishop,knight,pawn,d5,byId.g8h6];
      selection.forEach((e,i)=>{
        const v=cue(p,.022+i*.016,.22+i*.016);
        s+=row(387+i*78,e,String(i+1).padStart(2,"0"),signed(e.probe4Cp)+" cp",{h:65,active:e===knight,opacity:(i===4?1-.70*cue(p,.36,.57):1)*v});
      });
      const cut=cue(p,.37,.56);
      s+=alpha(line(833,692,1802,692,C.rose,3,'stroke-dasharray="12 8"')+label(1803,832,"KEEP AT MOST FOUR",C.rose,18,"end"),cut)
        +alpha(note(864,"At depth six, Nxe5 remains available to the deeper search.",C.cyan),cue(p,.61,.84));
      showRoute(view,knight,cue(p,.53,.74));
    }else{
      const u=["g4d1","c4f7","e8e7","c3d5"],san=["Bxd1","Bxf7+","Ke7","Nd5#"];
      const made=[cue(p,.025,.14),cue(p,.29,.41),cue(p,.48,.61),cue(p,.66,.78)];
      const moving=made.findIndex(a=>a<1),done=moving<0?4:moving;
      view.played=u.slice(0,done);view.highlights=[];view.arrows=[];
      if(moving>=0){
        view.move={uci:u[moving],t:made[moving]};
        view.highlights=boardCue([[u[moving].slice(0,2),[C.rose,C.gold,C.violet,C.cyan][moving],1],[u[moving].slice(2),[C.rose,C.gold,C.violet,C.cyan][moving],.85]]);
      }
      if(done===4)view.highlights=boardCue([["e7",C.rose,1],["d5",C.cyan,1],["e5",C.muted,.65]]);
      view.title=["BLACK TO MOVE","WHITE TO MOVE","BLACK IN CHECK","WHITE TO MOVE","BLACK IS CHECKMATED"][done];
      view.stamp=["5…","6.","6…","7.","7. Nd5#"][done];
      const reasons=["Queen captured","Check","Only legal reply","Checkmate"];
      const colors=[C.rose,C.gold,C.violet,C.cyan];
      for(let i=0;i<4;i++){
        if(made[i]<=0)continue;
        const yy=375+i*100,a=made[i],c=colors[i];
        s+=alpha(rect(840,yy,956,80,i===Math.min(done,3)?"#1e344a":"#15253a",i===Math.min(done,3)?c:C.line,10)
          +text(864,yy+51,["5…","6.","6…","7."][i],27,C.dim,{m:true})
          +text(1002,yy+54,san[i],37,c,{w:680,m:true})+text(1272,yy+52,reasons[i],27,C.soft),a);
      }
      const mate=cue(p,.80,.91);
      s+=alpha(text(840,830,"Black won the queen. White wins by mate.",36,C.ink,{w:650})
        +text(840,879,"Legal replies: 0",23,C.cyan,{w:650})
        +text(1103,879,"Original generator candidates: 32",23,C.muted,{w:510}),mate);
    }
    return s;
  }
  function scenes(i,b,p){
    const view=V(),[heading,sub]=hints[i][b];
    const panels=[candidates,scoring,cheapOrder,probe,price,policy];
    const panel=panels[i](view,b,p);
    const foot=i===0?"LEGAL POSITION   /   1. e4 e5  2. Nf3 d6  3. Bc4 Bg4  4. Nc3 Nc6  5. Nxe5":
      i<3?"ORIGINAL KERNEL.CPP   /   SIMPLE MOVE ORDERING":i===3?"ORIGINAL KERNEL.CPP   /   SHALLOW MOVE ORDERING":
      i===4?"NATIVE KERNEL TRACE   /   ONE POSITION   /   BLACK IS THE ENGINE":b===3?"LEGAL BOARD REPLAY   /   SEPARATE FROM THE KERNEL’S SHALLOW SCORE":"ORIGINAL KERNEL.CPP   /   POLICY INSIDE MAGIC";
    return {heading,sub,board:board(fen,view,p),panel,foot,mode:i===5&&b===3?"legal-replay":i===4?"measured":"source",shown:{played:view.played||[],move:view.move||null}};
  }
  window.E5Panels={ids,titles,scenes};
})();
