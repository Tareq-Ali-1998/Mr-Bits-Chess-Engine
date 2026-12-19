(() => {
  "use strict";
  const {C,clamp,mix,ease,box,line,dot,group,type,eyebrow,mono,piece,board,panel,note,branch}=E6;
  const ids=["01_alarm","02_escape","03_horizon","04_quiet"];
  const titles=["The alarm at depth zero","Move the king or block the line","The quiet move beyond the horizon","Six extra plies"];
  const base="r2qkbnr/ppp2ppp/2np4/4N3/2B1P1b1/2N5/PPPP1PPP/R1BQK2R b KQkq - 0 5";
  const check=["g4d1","c4f7"],escaped=[...check,"e8e7"],checkmated=[...escaped,"c3d5"];
  const block="R6k/6b1/6K1/8/8/8/8/8 b - - 0 1";
  const stale="7k/5K2/6Q1/8/8/8/8/8 b - - 0 1",mate="7k/5KQ1/8/8/8/8/8/8 b - - 0 1";
  const view=(fen,played,title,turn,caption)=>({fen,played,title,turn,caption,marks:[],beams:[]});
  function play(view,uci,p,from,to){
    const a=ease(p,from,to);
    if(a===1)view.played=[...view.played,uci];
    else if(a>0)view.move={uci,t:a};
    return a;
  }
  function mark(v,sq,c,opacity=1){v.marks.push([sq,c,opacity]);}
  function beam(v,from,to,c,p=1,elbow=false){v.beams.push([from,to,c,p,elbow]);}
  function titleLine(y,s,c=C.ink,size=40){return type(903,y,s,size,c,{w:670});}
  function labelCell(x,y,w,h,k,value,col,t=1,big=38){
    return group(box(x,y,w,h,"#15273b",C.line,10)+eyebrow(x+22,y+36,k,col,16)+type(x+21,y+h-23,value,big,C.ink,{w:660,m:true}),t);
  }
  function micro(x,y,sq,ch,col,word="",t=1) {
    return group(box(x,y,99,84,col===C.teal?"#23443f":"#203044",col,7,2)+type(x+9,y+21,sq,16,col,{w:680,m:true})+piece(ch,x+53,y+44,50)+(word?type(x+50,y+74,word,13,col,{a:"middle",w:650}):""),t);
  }
  function node(x,y,col,lit){return group(dot(x,y,15,"#142639",col,3)+dot(x,y,6,col),lit);}
  function ruler(p){
    const y=552,x0=979,x1=1266,x2=1669,k=ease(p,.28,.53),q=ease(p,.54,.77);
    return line(x0,y,x1,y,C.line,5)+line(x1,y,x2,y,C.line,4,"8 12")
      +line(x0,y,mix(x0,x1,k),y,C.cyan,5)+group(line(x1,y,mix(x1,x2,q),y,C.teal,4,"8 12"),q)
      +node(x0,y,C.cyan,1)+node(x1,y,C.gold,Math.max(.35,k))+node(x2,y,C.teal,.24+.76*q)
      +mono(x0,y-39,"1",52,C.cyan,"middle")+mono(x1,y-39,"0",52,C.gold,"middle")
      +type(x0,y+61,"Ordinary ply",22,C.soft,{a:"middle"})+type(x1,y+61,"Depth ends",22,C.gold,{a:"middle"})
      +group(type(x2,y-43,"Quiescence",32,C.teal,{w:680,a:"middle"})+type(x2,y+61,"Examine this board",22,C.soft,{a:"middle"}),q);
  }
  function alarm(b,p){
    let v=view(base,[],"THE EPISODE POSITION","5…","White plays upward on this board."),s=panel("THE HORIZON","v3.0");
    if(b===0){
      const getQueen=play(v,"g4d1",p,.03,.24),checkNow=p>=.42?play(v,"c4f7",p,.42,.67):0;
      v.turn=checkNow===1?"6…":getQueen===1?"6.":"5…";
      v.caption=checkNow===1?"Black to move · the king on e8 is in check.":getQueen===1?"The black bishop has captured the queen on d1.":"The bishop on g4 can take White’s queen on d1.";
      if(checkNow){mark(v,"f7",C.gold,checkNow);mark(v,"e8",C.red,checkNow);beam(v,"f7","e8",C.red,ease(p,.66,.82));}
      s+=eyebrow(904,362,"LAST TWO MOVES",C.muted)+branch(904,404,898,"5… Bxd1","Black’s bishop takes White’s queen.",C.violet,.35+.65*getQueen)
        +branch(904,537,898,"6. Bxf7+","White’s bishop captures beside the king.",C.gold,ease(p,.36,.52))
        +group(type(906,765,"Check.",65,C.red,{w:720})+type(907,819,"Black owes White a legal reply.",32,C.soft),ease(p,.66,.85));
    }else if(b===1){
      v.played=["g4d1"];const a=play(v,"c4f7",p,.19,.41);v.turn=a===1?"6…":"6.";v.caption=a===1?"The ordinary depth is zero. Black must answer the check.":"Before the capture: one ordinary ply remains.";
      mark(v,"f7",C.gold,.8);if(a>.7){mark(v,"e8",C.red,a);beam(v,"f7","e8",C.red,a);}
      s+=titleLine(378,a===1?"Zero ordinary plies left.":"One ordinary ply left.")+ruler(p)
        +group(note(908,784,"On f7 the bishop gives check as the counter reaches zero.",C.gold),ease(p,.49,.75));
    }else if(b===2){
      v.played=check;v.title="BLACK TO MOVE";v.turn="6…";v.caption="Moving an unrelated piece would leave the king in check.";
      mark(v,"e8",C.red);beam(v,"f7","e8",C.red,1);
      s+=titleLine(372,"Count the possible replies.");
      const first=ease(p,.12,.30),second=ease(p,.48,.69);
      for(let i=0;i<37;i++){const x=927+(i%13)*34,y=450+Math.floor(i/13)*34;s+=group(dot(x,y,8,(i===0&&second>.7)?C.teal:C.dim),first*(i===0?1:1-.75*second));}
      s+=labelCell(903,607,427,134,"ORIGINAL GENERATOR","37 candidates",C.violet,first,35)
        +labelCell(1353,607,450,134,"LEGAL REPLIES","1 escape",C.teal,second,35)
        +group(note(908,852,"A legal reply must leave Black’s king safe.",C.teal),second);
    }else{
      v.played=check;v.title="KING SAFETY";v.turn="6…";v.caption="Start the extra search from the board actually reached.";mark(v,"e8",C.red);beam(v,"f7","e8",C.red);
      s+=titleLine(368,"The next call has two questions.");
      s+=group(mono(904,432,"Search(0)",36,C.gold)+type(1160,432,"→",34,C.muted)+mono(1230,432,"Quiescence",36,C.teal),ease(p,.015,.18));
      s+=branch(904,518,898,"Is the side to move in check?","The bishop on f7 attacks the black king.",C.red,ease(p,.20,.41));
      s+=branch(904,649,898,"Which replies are legal?","Generate moves that leave the king safe.",C.teal,ease(p,.47,.65));
      s+=group(note(908,852,"A position with no legal moves already has a result.",C.soft),ease(p,.71,.88));
    }
    return [v,s];
  }
  function escapeScene(b,p){
    let v=view(base,check,"BLACK TO MOVE","6…","Knight e5 guards d7 and f7."),s=panel("THE ESCAPE MAP","Check response");
    if(b===0){
      const a=play(v,"e8e7",p,.53,.73);mark(v,"f7",C.gold);mark(v,"e7",C.teal,ease(p,.34,.50));v.caption=a===1?"6… Ke7 · the king reaches an empty square.":"The black king has five neighboring squares on the board.";
      if(a<1)beam(v,"f7","e8",C.red,1-a);v.turn=a===1?"7.":"6…";
      if(a===1)v.title="WHITE TO MOVE";
      s+=titleLine(363,"One square for the king.");
      const a1=ease(p,0,.16),a2=ease(p,.18,.36),a3=ease(p,.36,.51);
      s+=micro(904,420,"d8","q",C.muted,"occupied",a1)+micro(1013,420,"e8","k",C.red,"check",a1)+micro(1122,420,"f8","b",C.muted,"occupied",a1)
        +micro(904,515,"d7","",C.gold,"attacked",a2)+micro(1013,515,"e7","",C.teal,"safe",a3)+micro(1122,515,"f7","B",C.gold,"guarded",a2);
      s+=group(eyebrow(1285,455,"WHITE KNIGHT ON e5",C.gold)+type(1285,500,"Guards d7 and f7.",31,C.ink,{w:630}),a2)
        +group(eyebrow(1285,573,"BLACK’S ESCAPE",C.teal)+mono(1285,630,"Ke7",50,C.teal),a3)
        +group(note(908,831,"Ke7 captures nothing. It is the only legal move here.",C.teal),ease(p,.70,.83));
    }else if(b===1||b===2){
      v=view(block,[],"FOUR-PIECE POSITION","Black to move","The rook checks along the eighth rank.");
      const isBlock=b===2;
      const a=isBlock?play(v,"g7f8",p,.22,.48):0;
      mark(v,"h8",a===1?C.teal:C.red);mark(v,"a8",C.cyan);
      beam(v,"a8",a>.80?"f8":"h8",C.cyan,isBlock?1:ease(p,.04,.30));
      if(!isBlock){mark(v,"h7",C.gold,ease(p,.30,.47));mark(v,"g7",C.gold,ease(p,.36,.54));beam(v,"g6","h7",C.gold,ease(p,.34,.51));}
      else{mark(v,"f8",C.teal,ease(p,.12,.31));v.turn=a===1?"White to move":"Black to move";v.caption="The bishop on f8 cuts the line between rook and king.";}
      s+=titleLine(368,isBlock?"Place a piece in the line.":"Can the king step away?");
      const start=922,end=1750,yy=505,u=x=>start+(end-start)*x/7;
      for(let i=0;i<8;i++){s+=dot(u(i),yy,7,i===7?C.red:C.dim)+mono(u(i),yy+48,"abcdefgh"[i]+"8",19,C.muted,"middle");}
      const right=isBlock?mix(end,u(5),ease(p,.26,.45)):end;
      s+=line(start,yy,right,yy,C.cyan,4)+piece("R",start,yy-20,68)+piece("k",end,yy-20,68);
      if(isBlock)s+=group(dot(u(5),yy,33,"#1c3d42",C.teal,2)+piece("b",u(5),yy-2,66),a);
      if(!isBlock){
        s+=branch(904,636,898,"g8 lies on the rook’s line.","The white king on g6 covers h7. Black’s bishop occupies g7.",C.gold,ease(p,.32,.54));
        s+=group(note(908,852,"Can another piece answer the check?",C.teal),ease(p,.69,.85));
      }else{
        s+=branch(904,636,898,"… Bf8","The black bishop moves onto the empty square f8.",C.teal,ease(p,.18,.38));
        s+=group(note(908,851,"A block can be the only legal answer to check.",C.teal),ease(p,.59,.77));
      }
    }else{
      v=view(block,["g7f8"],"AFTER THE BISHOP BLOCK","White to move","The rook can capture on f8. The white king covers g7 and h7.");
      const a=play(v,"a8f8",p,.30,.65);mark(v,"f8",C.gold);mark(v,"h8",C.red,a);
      if(a===1){v.turn="Checkmate";beam(v,"f8","h8",C.red,ease(p,.65,.84));}
      s+=titleLine(368,"A quiet defense, then a capture.");
      s+=branch(904,412,898,"… Bf8","A block to an empty square is eligible in check.",C.teal,1)
        +branch(904,539,898,"Rxf8#","White captures the blocking bishop and gives mate.",C.gold,ease(p,.54,.80))
        +group(mono(906,755,"0 legal replies",46,C.red),ease(p,.71,.85))
        +group(note(908,850,"Will a quiet mating move enter the same short search?",C.soft),ease(p,.80,.94));
    }
    return [v,s];
  }
  function horizon(b,p){
    let v=view(base,escaped,"AFTER 6… Ke7","White to move","White’s king on e1 is safe.");
    let s=panel("AT THE SEARCH HORIZON","Black is the engine");
    if(b===0){
      const a=play(v,"c3d5",p,.36,.70);mark(v,"c3",C.cyan,1-a*.62);mark(v,"d5",C.teal,ease(p,.22,.43));
      if(a<.98)beam(v,"c3","d5",C.cyan,ease(p,.32,.53),true);
      if(a===1){v.turn="Checkmate";mark(v,"e7",C.red,ease(p,.68,.80));beam(v,"d5","e7",C.red,ease(p,.68,.82),true);}
      v.caption="The second white knight stays on e5.";
      s+=titleLine(368,"Try the other white knight.")
        +group(eyebrow(904,458,"FROM",C.cyan)+mono(904,553,"c3",74,C.cyan),ease(p,.04,.22))
        +group(type(1090,550,"→",70,C.dim)+eyebrow(1280,458,"TO",C.teal)+mono(1280,553,"d5",74,C.teal),ease(p,.35,.65))
        +group(branch(904,640,898,"7. Nd5#","A knight lands on an empty square. Black is checkmated.",C.red),ease(p,.69,.83))
        +group(note(908,849,"Destination occupied before the move? No.",C.soft),ease(p,.79,.90));
    }else if(b===1){
      const a=1-ease(p,.02,.22);
      if(a>0)v.move={uci:"c3d5",t:a};
      v.caption="Rewind to the decision before White’s knight moves.";
      s+=titleLine(367,"Start with a static reading.")
        +labelCell(903,427,426,139,"HANDCRAFTED SCORE","50%",C.gold,ease(p,.24,.44),53)
        +labelCell(1352,427,450,139,"SMALL NEURAL SCORE","50%",C.violet,ease(p,.34,.53),53)
        +group(line(1116,576,1116,615,C.gold)+line(1116,615,1352,615,C.gold)+line(1577,576,1577,615,C.violet)+line(1352,615,1577,615,C.violet)+line(1352,615,1352,647,C.teal),ease(p,.48,.68))
        +group(box(1060,650,584,95,"url(#ribbon)",C.teal,12)+type(1352,712,"Stand pat",43,C.teal,{a:"middle",w:680}),ease(p,.60,.74))
        +group(note(908,851,"Outside check, this is the baseline for the tactical search.",C.muted),ease(p,.72,.92));
    }else if(b===2){
      mark(v,"d5",C.violet,ease(p,.56,.72));beam(v,"c3","d5",C.violet,ease(p,.56,.72),true);
      v.caption="Nd5# gives check, but neither captures nor promotes.";
      s+=titleLine(367,"Which moves pass the filter?");
      const all=ease(p,.10,.36),subset=ease(p,.36,.55),quiet=ease(p,.52,.69);
      for(let i=0;i<39;i++){const x=920+(i%13)*36,y=432+Math.floor(i/13)*39;s+=group(box(x,y,19,19,i<4&&subset>.35?C.teal:"#748ba1","none",5),all*(i<4?1:1-.68*subset));}
      s+=group(mono(1450,491,"39",66,C.ink)+type(1548,488,"legal moves",29,C.soft),all)
        +group(line(907,587,1798,587,C.line,1),all)
        +group(type(905,655,"4 captures",38,C.teal,{w:670})+type(1380,655,"35 quiet moves",37,C.violet,{w:670}),subset)
        +group(type(906,714,"No promotions here",24,C.soft)+mono(1381,714,"Nd5# is here",27,C.violet),quiet)
        +group(note(908,854,"One regular ply can consider all 39 legal moves.",C.cyan),ease(p,.76,.88));
    }else{
      mark(v,"c3",C.cyan);mark(v,"d5",C.teal,ease(p,.52,.73));beam(v,"c3","d5",C.teal,ease(p,.54,.76),true);
      v.caption="The two searches started from this exact position.";
      s+=titleLine(367,"One more ordinary ply.")+eyebrow(904,424,"NATIVE v3.0 SEARCH    /    BLACK PERSPECTIVE",C.soft,17)
        +group(box(904,466,897,122,"#1d3443",C.cyan,10)+eyebrow(929,503,"ORDINARY DEPTH 0",C.cyan,17)
          +mono(929,560,"+363 cp",47,C.cyan)+type(1396,552,"Black advantage",30,C.soft),ease(p,.20,.42))
        +group(box(904,616,897,145,"#332c40",C.red,10)+eyebrow(929,654,"ORDINARY DEPTH 1",C.red,17)
          +type(929,719,"White mates in one",44,C.ink,{w:680})+mono(1578,715,"Nd5#",35,C.red),ease(p,.54,.74))
        +group(note(908,853,"A terminal mate score takes precedence over material.",C.soft),ease(p,.75,.89));
    }
    return [v,s];
  }
  function cap(b,p){
    let v=view(base,check,"CHECKED POSITION","Black to move","The cap is checked after terminal positions are recognized.");
    let s=panel("THE EXTENSION LIMIT","v3.0");
    if(b===0){
      mark(v,"e8",C.red);beam(v,"f7","e8",C.red);
      s+=titleLine(365,"A limit along each line.")+eyebrow(906,432,"EXTRA PLIES AVAILABLE AT THE HORIZON",C.soft,17);
      for(let i=0;i<6;i++){
        const t=ease(p,.04+i*.032,.19+i*.030),x=907+i*145;
        s+=group(box(x,473,115,88,"#1f3944",C.teal,9)+mono(x+57,531,String(i+1),40,C.teal,"middle"),t);
      }
      s+=branch(904,627,898,"Budget spent, legal moves remain","Read the board statically, including positions still in check.",C.gold,ease(p,.41,.65))
        +group(note(908,853,"Checked cap hits are recorded in qCheckCapHits.",C.gold),ease(p,.68,.88));
    }else if(b===1||b===2){
      const second=b===2;
      // These are separate test positions with Black to move in both.
      v=view(second?mate:stale,[],second?"SEPARATE TEST   /   QUEEN g7":"TEST POSITION   /   QUEEN g6","Black to move","The extra search budget is already zero.");
      mark(v,"h8",second?C.red:C.teal,second?ease(p,.21,.43):ease(p,.16,.37));
      ["g8","h7","g7"].forEach((sq,i)=>mark(v,sq,C.gold,ease(p,.05+i*.05,.24+i*.05)));
      if(second)beam(v,"g7","h8",C.red,ease(p,.25,.45));
      else {beam(v,"f7","g8",C.gold,ease(p,.11,.28));beam(v,"g6","h7",C.gold,ease(p,.18,.33));}
      s+=titleLine(367,second?"Change the queen’s square.":"Has Black any legal move?");
      s+=labelCell(904,430,424,133,"LEGAL REPLIES","0",C.gold,ease(p,.02,.22),57)
        +labelCell(1352,430,448,133,"KING IN CHECK?",second?"Yes":"No",second?C.red:C.teal,ease(p,.22,.44),50)
        +group(branch(904,626,897,second?"Checkmate":"Stalemate",second?"Zero legal moves with the king in check.":"No legal move and a safe king. Return a draw.",second?C.red:C.teal),ease(p,.49,.66))
        +group(note(908,853,second?"Static evaluations across these two tests: 0.":"Return score: 0, even with the extra white queen.",second?C.red:C.teal),ease(p,second?.82:.64,second?.92:.83));
    }else{
      v=view(base,check,"BACK TO THE GAME","Black to move","Two quiet moves enter different parts of the search.");
      const k=play(v,"e8e7",p,.15,.33);
      if(k===1){v.turn="White to move";const n=play(v,"c3d5",p,.41,.59);if(n===1){v.turn="Checkmate";beam(v,"d5","e7",C.red,ease(p,.60,.78),true);}}
      mark(v,"e7",C.teal,ease(p,.05,.25));mark(v,"d5",C.violet,ease(p,.38,.55));
      s+=titleLine(365,"Two moves onto empty squares.")
        +branch(904,430,898,"… Ke7   ·   escape check","Eligible in quiescence with budget remaining.",C.teal,ease(p,.08,.32))
        +branch(904,575,898,"Nd5#   ·   give mate","Eligible with one more ordinary ply from White’s position.",C.violet,ease(p,.36,.58))
        +group(type(907,815,"The search horizon changes what gets seen.",33,C.ink,{w:650}),ease(p,.70,.87));
    }
    return [v,s];
  }
  const headings=[
    ["Freeze at the bishop check.","When the counter reaches zero.","Can Black ignore the check?","Depth zero hands the board on."],
    ["Find one safe square.","A second kind of escape.","Can a bishop stop a rook?","What happens after the block?"],
    ["Find White’s quiet finish.","Take the knight move back.","Four captures, thirty-five quiet moves.","What did the kernel return?"],
    ["How far can the search continue?","No moves and a safe king.","No moves and a checked king.","The only legal reply."]
  ];
  const context=["AFTER 5. Nxe5   /   5… Bxd1  6. Bxf7+","CHECK EVASIONS   /   MOVE THE KING OR INTERPOSE","AFTER 6… Ke7   /   WHITE TO MOVE","QUIESCENCE   /   CHECK FOR TERMINAL POSITIONS FIRST"];
  function draw(i,b,p) {
    const [v,s]=[alarm,escapeScene,horizon,cap][i](b,p);
    return {graphic:board(v)+s,heading:headings[i][b],foot:context[i],state:{fen:v.fen,played:v.played,moving:v.move||null,turn:v.turn}};
  }
  window.E6Story={ids,titles,draw};
})();
