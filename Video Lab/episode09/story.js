/* All diagrams use the seek position supplied by the measured voice timeline. */
(() => {
  "use strict";
  const {C,clamp,mix,ease,box,line,dot,group,type,eyebrow,mono,piece,board,panel,branch}=E9;
  const ids=["01_teacher","02_features","03_networks","04_ranking"];
  const titles=["A price on this position","How a board becomes numbers","Two ways to estimate","A score becomes a choice"];
  const fen="7r/1p3k2/p1bPR3/5p2/2B2P1p/8/PP4P1/3K4 b - -";
  const head=[
    ["Black to move. Which way?","A board with a paper trail","Read it from White’s side","One training example"],
    ["Give each piece a place","A position has more than pieces","The last nine switches","Only the lit switches contribute"],
    ["Inside the small network","A route through the large network","Three estimates of one board","What held-out positions tell us"],
    ["Make it. Score it. Restore it.","Both networks pick the other move","Move order changes what search sees first","From a score to a played move"]
  ];
  const foot=[
    ["THE QUESTION  /  Which move gives White less?","SOURCE  /  First row of the local Lichess evaluation archive","CENTIPAWNS  /  A signed White-perspective scale","TARGET  /  Score of the first line in the selected search"],
    ["ENCODER  /  White rook on e6","FEATURES  /  Board, turn and historical rights","CONTRACT  /  768 + 1 + 4 + 9 = 782","INFERENCE  /  Sparse inputs, dense hidden activations"],
    ["SMALL  /  216,961 learned parameters","LARGE  /  17,858,049 learned parameters","NATIVE C++  /  Static evaluation using the exported weights","TEST SET  /  499,321 positions from the same release"],
    ["SEARCH  /  Each child starts from the same parent","PAIRWISE CHECK  /  Two of the 25 legal moves on this board","EXPERIMENT  /  Measure retention and search time separately","NEXT  /  Replay a recorded engine decision"]
  ];
  const tint=(body,p,at)=>group(body,.25+.75*ease(p,at,Math.min(.99,at+.13)));
  const hit=(name,color,p,at)=>[name,color,.2+.8*ease(p,at,at+.12)];
  const root=(options={})=>board({fen,title:"ARCHIVE POSITION  /  01",turn:"Black to move",caption:"White’s pawn is two squares from promotion.",...options});
  const leftPanel=(kicker,side="")=>box(69,208,744,737,"url(#panel)",C.line,18)+eyebrow(111,257,kicker,C.cyan)+mono(771,257,side,19,C.muted,"end")+line(111,281,771,281,C.line,1);
  function label(x,y,t,sub,col=C.ink){return type(x,y,t,33,col,{w:680})+type(x,y+39,sub,22,C.soft);}
  function chip(x,y,w,t,c,on=1){return group(box(x,y,w,55,"#1a2c40",c,9,1.5)+mono(x+w/2,y+36,t,24,c,"middle"),on);}
  function ruler(x,y,w,lo,hi,values){
    const scale=v=>x+(v-lo)/(hi-lo)*w;
    let out=line(x,y,x+w,y,C.dim,2);
    for(let v=Math.ceil(lo/50)*50;v<=hi;v+=50)out+=line(scale(v),y-6,scale(v),y+9,v===0?C.ink:C.dim,v===0?3:1)+mono(scale(v),y+36,v>0?"+"+v:String(v),18,C.muted,"middle");
    for(const [v,name,c,t,lane] of values){const xx=scale(v),yy=y-55-lane*48;out+=group(line(xx,yy+8,xx,y,c,2)+dot(xx,y,6,c)+mono(xx,yy,name,25,c,"middle"),t);}
    return out;
  }
  function features(pane,p){
    const parts=[[12,"piece planes"],[1,"turn"],[4,"castling rights"],[9,"en passant"]];
    let out="";
    const active=(pane===1)?2:3;
    for(let i=0;i<4;i++){const y=332+i*91,c=[C.cyan,C.teal,C.gold,C.violet][i];
      out+=tint(box(907,y,887,73,"#172b40",i<=active?c:C.line,9,1.25)+mono(934,y+47,["768","+ 1","+ 4","+ 9"][i],32,c)+type(1088,y+45,parts[i][1],29,C.ink,{w:650})+type(1765,y+44,["12 × 64","Black → 0","–   –   –   –","none | a … h"][i],23,C.soft,{a:"end",m:true}),p,i===0?0:i===1?.2:i===2?.49:.72);
    }return out;
  }
  function cells(x,y,size,squares,color,p){
    let o="";for(let row=0;row<8;row++)for(let col=0;col<8;col++){const key="abcdefgh"[col]+(8-row),lit=squares.includes(key),a=lit?ease(p,.12,.47):0;
      o+=box(x+col*size,y+row*size,size-3,size-3,lit&&a>.04?color:(row+col)%2?"#294251":"#345263","none",2);
      if(lit)o+=group(box(x+col*size+4,y+row*size+4,size-11,size-11,"none","#ffffff",2,2),a);
    }return o;
  }
  function circuitry(x,y,w,h,widths,colors,p){
    const layerCount=widths.length,nodes=widths.map((width,i)=>Array.from({length:Math.min(6,width)},(_,j)=>[x+65+(w-130)*i/(layerCount-1),y+h/2+((j+.5)/Math.min(6,width)-.5)*h*.79]));
    let out="";for(let i=1;i<nodes.length;i++)for(const [j,a] of nodes[i-1].entries())for(const [k,b] of nodes[i].entries()){const hue=colors[i],active=(j*5+k*7)%5===0,t=clamp(p*(layerCount-.15)-(i-1));out+=line(a[0],a[1],b[0],b[1],"#30495d",1);if(active&&t>0)out+=group(line(a[0],a[1],mix(a[0],b[0],t),mix(a[1],b[1],t),hue,2.7),.9);}
    nodes.forEach((layer,i)=>layer.forEach(([a,b])=>{out+=dot(a,b,8,"#182e41",colors[i],2);out+=group(dot(a,b,3.4,colors[i]),.3+.7*ease(p,(i+.1)/(layerCount+1),(i+.5)/(layerCount+1)));}));return out;
  }
  function teacherScene(b,p){
    let l,r;
    if(b===0){
      l=root({marks:[hit("d6",C.gold,p,0),hit("d8",C.teal,p,.45)],beams:[["f7","g7",C.violet,ease(p,0,.30)],["h8","d8",C.teal,ease(p,.34,.66)]]});
      r=panel("THE TWO CANDIDATES","2 of 25 legal moves")+label(914,365,"Black can move the king","The white pawn is heading toward d8.")+
        tint(branch(911,432,880,"Kg7  ·  King from f7 to g7","Step the king one square to its right.",C.violet),p,.12)+
        tint(branch(911,572,880,"Rd8  ·  Rook from h8 to d8","Place the rook directly on the promotion square.",C.teal),p,.42)+
        type(916,825,"Which move gives White the smaller advantage?",29,C.gold,{w:650});
    }else if(b===1){
      l=root({marks:[hit("f7",C.violet,p,.05),hit("h8",C.teal,p,.24)]});
      r=panel("LICHESS ARCHIVE","record 1")+eyebrow(917,347,"THE SAVED POSITION",C.cyan)+
        mono(917,402,"7r/1p3k2/p1bPR3/5p2/",34,C.ink)+mono(917,454,"2B2P1p/8/PP4P1/3K4",34,C.ink)+mono(917,503,"b  –  –",30,C.muted)+
        line(915,549,1790,549,C.line,1)+eyebrow(917,614,"THE SAVED ENGINE SEARCH",C.teal)+
        tint(chip(916,651,306,"Depth 46",C.teal)+chip(1248,651,471,"4,189,972 knodes",C.cyan),p,.40)+type(917,814,"First recorded line starts f7 → g7.",29,C.soft);
    }else if(b===2){
      l=root({marks:[hit("f7",C.violet,p,0),hit("g7",C.violet,p,.18)],beams:[["f7","g7",C.violet,ease(p,.02,.30)]],caption:"First move in Black’s top recorded line: Kg7."});
      r=panel("THE TEACHER’S VIEW","centipawns")+label(915,378,"Positive favors White","The sign convention survives a change of turn.")+
        ruler(968,599,748,-100,150,[[69,"+69",C.gold,ease(p,.37,.65),0]])+
        type(968,730,"Black advantage",24,C.soft)+type(1716,730,"White advantage",24,C.soft,{a:"end"})+mono(1360,825,"+69 cp  =  +0.69 pawns",35,C.gold,"middle");
    }else{
      l=root({marks:[hit("d6",C.gold,p,0)],caption:"One board, one signed training target."});
      r=panel("FROM ARCHIVE TO EXAMPLE","teacher label")+label(916,361,"Select the deepest analysis","A tie on depth is broken by the reported search work.")+
        tint(branch(914,436,872,"Keep eligible search labels","Depth 20–80  ·  at least one million searched nodes",C.teal),p,.04)+
        tint(branch(914,560,872,"Take the first line’s centipawn score","Mate labels are excluded from this release.",C.cyan),p,.22)+
        tint(box(914,728,872,101,"#27384a",C.gold,8)+type(942,791,"Target for this board",30,C.ink)+mono(1750,793,"+0.69 pawns",37,C.gold,"end"),p,.47);
    }return l+r;
  }
  function featureScene(b,p){
    let l,r;
    if(b===0){
      l=root({marks:[hit("e6",C.gold,p,0)],caption:"The white rook stands on e6."});
      r=panel("FEATURE 212","zero-based index")+label(914,360,"One board for white rooks","A one marks the square the rook occupies.")+
        cells(937,472,39,["e6"],C.gold,p)+line(1128,568,1242,568,C.gold,2)+line(1242,568,1262,586,C.gold,2)+mono(1271,599,"e6",32,C.gold)+piece("R",1547,585,122)+
        type(1550,708,"White rook",27,C.ink,{a:"middle",w:650})+type(1550,756,"1 of 12 planes",21,C.soft,{a:"middle"});
    }else if(b===1){
      l=leftPanel("ONE PLANE PER COLOR AND PIECE","12 × 64");for(let j=0;j<12;j++){const col=j%6,row=Math.floor(j/6),x=129+col*103,y=370+row*217,color=row?C.violet:C.cyan;
        l+=group(box(x,y,88,117,"#1b3045",color,8)+piece(row?"pnbrqk"[col]:"PNBRQK"[col],x+44,y+59,68)+mono(x+44,y+154,["P","N","B","R","Q","K"][col],21,color,"middle"),.30+.70*ease(p,.02+col*.037,.28+col*.037));}
      l+=mono(438,823,"6 types  ×  2 colors",31,C.cyan,"middle");
      r=panel("PACK THE INPUTS","782 features")+features(1,p);
    }else if(b===2){
      l=root({caption:"No en-passant target is recorded on this board."});
      r=panel("EN PASSANT","9 choices")+label(914,365,"Record a file, or select none","The nine choices share exactly one active switch.");
      const labels=["none","a","b","c","d","e","f","g","h"];labels.forEach((s,i)=>{const k=i%5,j=Math.floor(i/5);r+=chip(924+k*164,480+j*82,140,s,i===0?C.gold:C.dim,i===0?.38+.62*ease(p,.03,.30):.72);});
      r+=tint(mono(1352,789,"768 + 1 + 4 + 9 = 782",40,C.teal,"middle"),p,.40);
    }else{
      l=root({marks:["h8","b7","f7","a6","c6","d6","e6","f5","c4","f4","h4","a2","b2","g2","d1"].map((sq,j)=>hit(sq,C.gold,p,.03+j*.025)),caption:"15 pieces, Black to move, no rights, no EP target."});
      r=panel("SPARSE FIRST LAYER","one hidden unit")+label(915,369,"Sixteen active inputs","Fifteen piece-square entries and the “none” flag.");
      for(let i=0;i<16;i++){const x=936+(i%8)*99,y=483+Math.floor(i/8)*80,t=.15+.85*ease(p,.04+i*.020,.13+i*.021);r+=group(box(x,y,77,52,i===15?"#403444":"#20414b",i===15?C.gold:C.teal,7)+mono(x+38,y+36,i===15?"EP":"1",23,i===15?C.gold:C.teal,"middle"),t);}
      r+=tint(box(922,722,860,98,"#1b3045",C.teal,8)+mono(1352,783,"bias + 16 weight rows",37,C.teal,"middle"),p,.47);
    }return l+r;
  }
  function networkScene(b,p){
    let l,r;
    if(b===0){
      l=leftPanel("THE SMALL MODEL","216,961 parameters")+circuitry(114,371,650,348,[782,256,64,1],[C.cyan,C.teal,C.gold,C.violet],p);
      [782,256,64,1].forEach((v,i)=>{l+=mono(179+i*173.3,773,v,31,[C.cyan,C.teal,C.gold,C.violet][i],"middle");});l+=type(439,853,"Circles illustrate a sample of each layer.",21,C.muted,{a:"middle"});
      r=panel("THE GATE","ReLU")+label(915,365,"Keep the positive part","A unit combines weighted inputs, then applies this rule.")+
        line(1013,657,1685,657,C.dim,2)+line(1350,495,1350,767,C.dim,2)+line(1035,657,1350,657,C.teal,6)+line(1350,657,1654,502,C.teal,6);
      const t=ease(p,.25,.81),xx=mix(1083,1600,t);r+=dot(xx,657-Math.max(xx-1350,0)*.51,10,C.gold)+mono(1350,845,"output = max(0, input)",32,C.teal,"middle");
    }else if(b===1){
      l=leftPanel("THE LARGE MODEL","17,858,049 parameters")+eyebrow(124,369,"WORKING WIDTH",C.gold)+mono(124,447,"1,024 units",57,C.gold);
      for(let j=0;j<8;j++){let x=125+j%4*157,y=525+Math.floor(j/4)*86;l+=chip(x,y,132,"B"+(j+1),C.violet,.27+.73*ease(p,j*.032,j*.032+.23));}
      l+=type(126,779,"Then 256 units → one pawn score.",29,C.soft);
      r=panel("ONE RESIDUAL BLOCK","repeated eight times")+label(914,363,"Keep a path for the incoming signal","The block learns a correction to add before its final gate.");
      const x1=1008,x2=1659,y=640;r+=line(x1,y,x2,y,C.dim,3)+line(x1,y,x1,512,C.violet,3)+line(x1,512,x2,512,C.violet,3)+line(x2,512,x2,y,C.violet,3)+box(1133,599,350,78,"#1c3042",C.teal,8)+mono(1308,648,"two linear layers",27,C.teal,"middle")+dot(x2,y,26,"#22394c",C.gold,2)+mono(x2,y+10,"+",30,C.gold,"middle")+line(x2+26,y,1757,y,C.gold,3)+mono(1716,708,"ReLU",23,C.gold,"middle")+type(1326,483,"Carry the input forward",23,C.violet,{a:"middle"});
      const tt=ease(p,.24,.65);r+=dot(mix(x1,x2,tt),512,7,C.gold)+mono(1350,832,"ReLU(input + correction)",34,C.ink,"middle");
    }else if(b===2){
      l=root({marks:[hit("d6",C.gold,p,0)],caption:"Native C++ predictions for this exact position."});
      r=panel("THE SAME POSITION","White-perspective cp")+label(916,365,"Which estimate lands closer?","Each point uses the same scale and sign.")+
        ruler(977,652,728,-50,200,[[69,"Teacher  +69",C.gold,1,2],[13.533,"Small  +14",C.teal,ease(p,.05,.30),0],[166.662,"Large  +167",C.violet,ease(p,.46,.72),1]])+
        type(928,806,"Absolute miss",27,C.soft)+mono(1168,807,"55.47 cp",31,C.teal)+mono(1473,807,"97.66 cp",31,C.violet);
    }else{
      l=leftPanel("THE PREPARED RELEASE","10,000,000 boards")+label(124,367,"Where the examples went","Each distinct prepared position has one assignment.");
      const counts=[["Train","9,001,091",C.teal],["Validation","499,588",C.cyan],["Test","499,321",C.gold]];
      counts.forEach(([name,n,c],i)=>{l+=tint(box(120,455+i*109,638,80,"#182d40",c,8)+type(145,505+i*109,name,31,C.soft)+mono(728,505+i*109,n,35,c,"end"),p,.02+i*.095);});
      r=panel("HELD-OUT MEAN ABSOLUTE ERROR","lower is closer")+eyebrow(918,352,"AVERAGE DISTANCE FROM THE TEACHER",C.muted);
      const series=[["Always zero",168.39,C.dim],["Small",117.47,C.teal],["Large",90.82,C.violet]];
      series.forEach(([s,v,c],j)=>{const y=419+109*j,w=v/180*462;r+=type(921,y+31,s,27,C.ink)+box(1085,y,467,41,"#22364a","none",4)+box(1085,y,w*ease(p,.01+j*.08,.35+j*.08),41,c,"none",4)+mono(1770,y+32,v.toFixed(2)+" cp",32,c,"end");});
      r+=type(919,824,"A difference in position error alone cannot rank moves.",25,C.soft);
    }return l+r;
  }
  function rankingScene(b,p){
    let l,r;
    if(b===0){
      // Three disjoint segments of a single reversible board trace.
      const king=p<.56,t=king?(p<.30?ease(p,0,.3):1-ease(p,.33,.55)):ease(p,.60,.86);
      l=root({turn:t>.995?"White to move":"Black move trace",move:{uci:king?"f7g7":"h8d8",t},caption:king?"Child A  ·  king from f7 to g7":"Child B  ·  rook from h8 to d8"});
      r=panel("EVALUATE EACH CHILD","scores in cp")+label(918,363,"One parent, two separate trials","The child’s side-to-move flag flips to White.")+
        tint(branch(916,446,877,"After Kg7","Small   +69.40 cp             Large   +289.70 cp",C.violet),p,.12)+
        tint(branch(916,583,877,"After Rd8","Small   +22.37 cp             Large     +88.85 cp",C.teal),p,.55)+mono(1350,839,"make  →  score  →  restore",31,C.gold,"middle");
    }else if(b===1){
      l=root({marks:[hit("g7",C.violet,p,.44),hit("d8",C.teal,p,.05)],beams:[["h8","d8",C.teal,ease(p,.02,.28)],["f7","g7",C.violet,ease(p,.41,.65)]],caption:"Both are legal moves for Black. Lower favors Black."});
      r=panel("TWO MOVES COMPARED","White-perspective cp")+mono(920,373,"After",25,C.muted)+mono(1270,373,"Kg7",30,C.violet,"middle")+mono(1545,373,"Rd8",30,C.teal,"middle")+mono(1760,373,"Choice",24,C.muted,"end");
      [["Small","+69.40","+22.37","Rd8",C.teal],["Large","+289.70","+88.85","Rd8",C.teal],["Depth 46","+69","+163","Kg7",C.violet]].forEach(([n,a,d,choice,c],i)=>{let y=412+i*104;r+=tint(box(913,y,878,83,"#1b2e40",i===2?C.gold:C.line,8)+type(938,y+52,n,28,C.ink)+mono(1270,y+52,a,29,C.soft,"middle")+mono(1545,y+52,d,29,C.soft,"middle")+mono(1760,y+52,choice,31,c,"end"),p,i===2?.42:.02+i*.09);});
      r+=type(919,830,"Search scores come from two lines of the parent analysis.",24,C.soft);
    }else if(b===2){
      l=leftPanel("MOVE ORDER","both candidates retained")+label(125,367,"Rook first. King still waiting.","A later comparison can change the choice.");
      l+=line(241,543,241,739,C.line,3)+dot(241,550,8,C.teal)+dot(241,718,8,C.violet)+chip(286,517,348,"1   Rd8",C.teal)+chip(286,686,348,"2   Kg7",C.violet,.36+.64*ease(p,.03,.32));
      r=panel("HARD PRUNING","illustrative two-move cut")+label(916,364,"Keep the rook move alone","The king branch becomes unreachable in this comparison.");
      const drop=ease(p,.40,.67);r+=chip(920,476,353,"1   Rd8",C.teal)+group(chip(920,606,353,"2   Kg7",C.violet),1-drop*.75)+group(line(933,633,1261,633,C.red,4),drop)+
        tint(type(1332,645,"Discarded",29,C.red,{w:650}),p,.46)+type(918,823,"Measure best-move retention and time at equal budgets.",25,C.soft);
    }else{
      l=root({marks:[hit("f7",C.violet,p,.03),hit("h8",C.teal,p,.17)],caption:"The engine’s search turns position scores into a decision."});
      r=panel("THE FINALE","recorded replay")+label(916,365,"Follow one actual decision","Match the board, the worker’s answer, and the move returned.");
      ["Position received","Search and compare","Move returned"].forEach((n,i)=>{r+=tint(box(920,443+i*111,862,79,"#1b3044",[C.cyan,C.violet,C.gold][i],9)+dot(962,483+i*111,7,[C.cyan,C.violet,C.gold][i])+type(994,492+i*111,n,31,C.ink,{w:650}),p,i*.145+.03);});
    }return l+r;
  }
  function draw(ci,bi,p){return {heading:head[ci][bi],graphic:[teacherScene,featureScene,networkScene,rankingScene][ci](bi,p),foot:foot[ci][bi],state:{figure:["archive","features","networks","ordering"][ci],rootFen:fen,productionPlaceholder:false}};}
  window.E9Story={ids,titles,draw};
})();
