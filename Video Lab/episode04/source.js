(function sourceViews(){
  "use strict";
  const {C,text,label,rectangle,line,ease,pill,icons,layer,boardDiagram}=window.Ep04Drawing;
  const panel=(x,y,w,h,color=C.line)=>rectangle(x,y,w,h,"url(#panel)",color,17);
  const code=(x,y,value,size=29,color=C.ink)=>text(x,y,value,size,color,{mono:true,weight:540});
  const sub=(x,y,value,color=C.muted,size=27)=>text(x,y,value,size,color);
  const show=(at,p,content)=>p>=at?layer(content,`opacity="${(.62+.38*ease(p,at,at+.045)).toFixed(3)}"`):"";
  function codeRows(rows,active,x=111,y=430,w=1022,step=76) {
    return rows.map(([number,word],i)=>{
      const yy=y+i*step,focus=i===active;
      return (focus?rectangle(x-12,yy-39,w,58,C.cyan+"12",C.cyan+"88",9):"")
        +label(x+5,yy,number,focus?C.cyan:C.dim,17)+code(x+94,yy,word,26,focus?C.ink:C.muted);
    }).join("");
  }
  function kernel(b,p) {
    let left=panel(72,251,1090,659)+label(112,315,"Kernel.cpp   /   Magic",C.cyan,23);
    let right=panel(1197,251,652,659)+label(1242,316,"RECURSIVE SEARCH",C.violet,19);
    if(b===0) {
      left+=label(113,409,"ORDINARY DEPTH LIMIT",C.muted)
        +code(113,514,"return (engineScore - opponentScore);",34,C.ink)+line(113,579,1112,579,C.line)
        +label(113,677,"ENGINE’S EVALUATION",C.teal)+label(665,677,"OPPONENT’S EVALUATION",C.violet)
        +text(113,761,"engineScore",43,C.teal,{mono:true,weight:600})+text(559,761,"−",50,C.ink)+text(666,761,"opponentScore",43,C.violet,{mono:true,weight:600});
      right+=icons("white-K",1239,382,87)+text(1356,444,"Engine to move",39,C.ink,{weight:670})
        +sub(1241,537,"Raise the engine’s score.",C.teal)+line(1241,600,1799,600,C.line)
        +icons("black-K",1239,641,87)+text(1356,705,"Opponent to move",37,C.ink,{weight:670})
        +sub(1241,795,"Lower the engine’s score.",C.violet);
    }
    if(b===1) {
      const steps=["SAVE PARENT","APPLY MOVE","SEARCH CHILD","RESTORE PARENT"],active=p<.19?0:p<.37?1:p<.70?2:3;
      left+=label(115,394,"CALL ORDER",C.muted);
      const rows=[["2604–12","Save cells, masks and both scores"],["2613","MakeChanges(currentMove);"],["2614","Magic(depth - 1, !turn, …, alpha, beta);"],["2615–19","Restore snapshots and call ReturnChanges"]];
      left+=codeRows(rows,active,108,480,1010,88);
      left+=label(114,854,"SOURCE SEQUENCE · SHORTENED",C.dim,17);
      right+=label(1240,400,"WORKING POSITION",C.muted);
      steps.forEach((v,i)=>{
        const yy=443+i*92,clr=i===active?C.teal:i<active?C.violet:C.dim;
        right+=rectangle(1240,yy,548,64,i===active?C.teal+"15":"#101e34",clr+"90",9)+label(1265,yy+40,String(i+1).padStart(2,"0"),clr,19)
          +text(1340,yy+42,v,25,clr,{weight:680});
      });
    }
    if(b===2) {
      const active=p<.24?0:p<.5?1:p<.69?2:3;
      left+=codeRows([["2623","alpha = max(alpha, correspondingScore);"],["2627","beta = min(beta, correspondingScore);"],["2630","if (beta <= alpha) {"],["2632","    break;"]],active,110,459,1004,97);
      left+=sub(117,851,"The break exits this node’s remaining sibling loop.",C.muted,26);
      right+=label(1241,432,"ENGINE’S TURN",C.cyan)+text(1240,513,"Raise alpha",48,C.cyan,{weight:680})
        +line(1240,562,1800,562,C.line)+label(1241,630,"OPPONENT’S TURN",C.gold)+text(1240,711,"Lower beta",48,C.gold,{weight:680})
        +pill(1241,799,550,"BREAK WHEN β ≤ α",p>=.69?C.pink:C.dim);
    }
    return left+right;
  }
  function orderLines(second,p) {
    const first=["Nc6xe5","d6xe5","Bxd1"],target=["Bxd1","Nc6xe5","d6xe5"];
    const t=second?ease(p,.09,.17):0;
    return first.map((move,i)=>{
      const at=second?0:[.44,.52,.63][i];
      if(p<at)return "";
      const pos=i+(target.indexOf(move)-i)*t, yy=435+pos*79;
      const col=move==="Bxd1"?C.gold:C.muted;
      return rectangle(820,yy,592,62,move==="Bxd1"?"url(#gold-backing)":"#101f36",col+"90",9)
        +label(846,yy+41,"0"+(Math.round(pos)+1),col,17)
        +code(923,yy+43,move,33,col)
        +text(1380,yy+41,move==="Bxd1"?"queen capture":i===0?"knight capture":"pawn capture",20,col,{anchor:"end"});
    }).join("");
  }
  function native(second,p) {
    if(!second&&p<.22) {
      return panel(72,251,1777,659)+label(125,337,"Kernel.cpp   /   root move records",C.cyan,23)
        +sub(125,464,"For each root move, record the returned score and whether it improved the incoming bound.",C.ink,31)
        +code(125,613,"correspondingScore > alphaBeforeThisMove",41,C.cyan)
        +sub(125,720,"Comparison when the engine is maximizing.",C.muted,28);
    }
    let a=panel(72,251,679,659)+label(120,309,"POSITION AFTER WHITE’S Nf3xe5",C.cyan)
      +boardDiagram(window.Ep04Panels.nativeAfter,155,365,475,[["g4",C.gold],["d1",C.gold],["e5",C.cyan]],["g4","d1",second?1:ease(p,.54,.63)]);
    a+=panel(777,251,1071,659)+label(820,315,"ORIGINAL C++   /   MEASURED RUN",C.violet,18);
    if(second||p>=.30)a+=pill(820,352,266,"BLACK ENGINE",C.violet);
    if(second||p>=.37)a+=pill(1105,352,144,"2 PLIES",C.cyan)+pill(1265,352,296,"3 ROOT CANDIDATES",C.muted);
    a+=orderLines(second,p);
    a+=label(1470,450,"LEAVES",C.muted)+text(1468,556,second?(p>=.49?"43":"—"):(p>=.76?"109":"—"),88,second?C.teal:C.cyan,{mono:true,weight:700});
    if(second)a+=label(1472,585,"PREVIOUS RUN  109",C.muted,16);
    if(second&&p>=.62)a+=label(1472,625,"2 CUTOFFS",C.pink,18);
    a+=line(820,709,1799,709,C.line,1.5);
    if(p>=(second?.83:.90)) {
      a+=label(820,765,"SELECTED MOVE",C.gold)+code(822,844,"Bxd1",53,C.gold)
        +label(1285,765,"BLACK ENGINE’S SCORE",C.teal)+code(1285,844,"+415 cp",58,C.teal);
    } else {a+=label(820,806,"SELECTED MOVE",C.dim)+code(1090,813,"—",38,C.dim);}
    return a;
  }
  function width(b,p) {
    if(b===1) {
      let a=panel(72,251,1776,659)+label(126,319,"ORIGINAL Magic   /   6 PLIES REMAINING",C.cyan,20)
        +code(125,418,"SortTheMovesAccordingToIterativeDeepening(4, turn, allPossibleMoves);",30)
        +sub(126,485,"Example of a ranked list with more than four candidates",C.muted,25);
      for(let j=0;j<7;j++){
        const x=126+j*243,removed=j>3&&p>=.56;
        const color=removed?C.pink:j<4?C.teal:C.violet, shift=removed?26*ease(p,.56,.75):0;
        a+=rectangle(x,543+shift,204,116,removed?"#211c30":"#132a3f",color,14,removed?'stroke-dasharray="7 8"':"")
          +label(x+102,578+shift,"RANK",color,16,"middle")+text(x+102,633+shift,j+1,43,color,{anchor:"middle",mono:true,weight:700});
        if(removed)a+=line(x+31,646+shift,x+170,563+shift,C.pink,3.4);
      }
      a+=line(126,743,1777,743,C.line)+code(126,824,"while (allPossibleMoves.size() > 4)   pop_back()",33,p>=.56?C.gold:C.muted);
      return a;
    }
    let a=panel(72,251,859,659)+panel(957,251,891,659)
      +label(117,320,"A BOUND INSIDE THE SEARCH",C.cyan,19)+label(1005,320,"A WIDTH LIMIT BEFORE SEARCH",C.gold,19)
      +text(117,431,"A reply closes B.",48,C.ink,{weight:650})+text(1005,431,"A move is dropped.",48,C.ink,{weight:650})
      +code(117,551,"β ≤ α",65,C.cyan)+code(1005,551,"rank > 4",60,C.gold)
      +line(117,626,883,626,C.line)+line(1005,626,1797,626,C.line)
      +sub(117,704,"A searched reply supplies evidence.",C.muted,29)+sub(117,768,"A stays ahead of B.",C.teal,29)
      +sub(1005,704,"At most four enter the main loop.",C.muted,29)+sub(1005,768,"A deeper result may differ.",C.gold,29);
    return a;
  }
  window.Ep04Source={kernel,native,width};
})();
