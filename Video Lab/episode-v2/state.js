"use strict";
// Original causal state/evaluation sequences. The public clock is the only input.
window.MrBitsV2State = api => {
const {C,el,set,group,tx,line,box,title,pill,board,F,clamp,ramp,lerp,opacity,flowingEdge,glowDot,tree,beatLayers,poseBlend,piece}=api;
const sq=name=>({r:8-Number(name[1]),c:name.charCodeAt(0)-97});
const center=(pose,size,name)=>{const a=sq(name);return{x:pose.x+(a.c+.5)*size/8*pose.scale,y:pose.y+(a.r+.5)*size/8*pose.scale};};
const currentPose=(poses,b,p)=>{const a=poses[Math.max(0,b-1)],z=poses[b],q=ramp(p,0,.2);return{x:lerp(a.x,z.x,q),y:lerp(a.y,z.y,q),scale:lerp(a.scale,z.scale,q)};};
function valueToken(parent,text,color,width=108){const g=group(parent);box(g,-width/2,-25,width,50,color,color,8).setAttribute("fill-opacity",.15);tx(g,0,9,text,"mono",color,{"font-size":25,"text-anchor":"middle"});return g;}
function fly(token,a,b,p,lift=80){set(token,{transform:`translate(${lerp(a.x,b.x,p)} ${lerp(a.y,b.y,p)-lift*Math.sin(Math.PI*p)})`});}
function ghostPiece(parent,type,white){const g=group(parent),inner=group(g,{transform:"translate(-30 -34)"});piece(type,white,inner);return g;}
function moveGhost(node,a,b,p,scale=.65,lift=100){set(node,{transform:`translate(${lerp(a.x,b.x,p)} ${lerp(a.y,b.y,p)-lift*Math.sin(Math.PI*p)}) scale(${scale})`});}
function highlightPair(B){B.clearOverlay();B.highlight("f3",C.violet,.26);B.highlight("d4",C.cyan,.28);}

function restoreScene(g){
 const layers=Array.from({length:6},()=>group(g));
 const headlines=["Remember the way back.","Commit a reversible change.","The child asks the next question.","Restore globals. Then restore cells.","The same parent, ready again.","Small changes. A live return path."];
 headlines.forEach((s,i)=>title(layers[i],"THE ORIGINAL MAKE / SEARCH / RESTORE LOOP",s));
 const B=board(g,160,420,470,"ONE MUTABLE POSITION");
 const poses=[{x:160,y:420,scale:1.04},{x:185,y:410,scale:1.04},{x:150,y:440,scale:.9},{x:160,y:435,scale:.96},{x:160,y:435,scale:.96},{x:140,y:485,scale:.74}];
 const rail=group(g),rows=[],rowY=[414,553,692];
 tx(rail,950,372,"THE EDGE'S RETURN RECORD","eyebrow",C.teal,{"font-size":17});
 [{label:"DESTINATION DATA",color:C.gold},{label:"CALLER'S MASK COPIES",color:C.cyan},{label:"CALLER'S SCORE COPIES",color:C.teal}].forEach((e,i)=>{
  const q=group(rail);box(q,950,rowY[i],825,112,"url(#glass)",e.color,12).setAttribute("stroke-opacity",.45);tx(q,979,rowY[i]+30,e.label,"eyebrow",e.color,{"font-size":15});rows.push(q);
 });
 const cachedPawn=ghostPiece(rows[0],"P",false);set(cachedPawn,{transform:"translate(1012 485) scale(.64)"});
 tx(rows[0],1060,485,"black pawn on d4","mono",C.gold,{"font-size":25});tx(rows[0],1060,510,"movement counter: 2","small",C.muted,{"font-size":20});
 tx(rows[1],980,615,"W  0xBFE7201000000000","mono",C.cyan,{"font-size":20});tx(rows[1],980,646,"B  0x000000080008F3FF","mono",C.violet,{"font-size":20});
 tx(rows[2],980,757,"engine = E","mono",C.cyan,{"font-size":27});tx(rows[2],1395,757,"opponent = O","mono",C.violet,{"font-size":27});
 const links=[flowingEdge(g,770,565,930,477,C.gold),flowingEdge(g,770,655,930,615,C.cyan),flowingEdge(g,770,755,930,754,C.teal)];
 const capturedToken=ghostPiece(g,"P",false),counterToken=valueToken(g,"count 2",C.gold,150);
 const stateReadout=tx(g,955,862,"SAVE BEFORE OVERWRITE","mono",C.teal,{"font-size":22});
 const cycle=["saved","made","child","globals","cells","parent"].map((s,i)=>pill(layers[4],940+(i%3)*280,420+Math.floor(i/3)*86,s,i===5?C.teal:C.cyan,245));
 const ready=pill(layers[4],985,683,"PARENT STATE MATCHES",C.teal,705);
 tx(layers[4],985,793,"The captured pawn is back.","body",C.ink,{"font-size":29});
 tx(layers[4],985,848,"Masks, counters and scores agree.","small",C.muted,{"font-size":24});
 const nextLabel=tx(layers[4],985,925,"Next candidate: Nb1–c3","mono",C.cyan,{"font-size":26});
 const descent=tree(layers[2],{x:975,y:435,width:780,levels:4,branches:2,dy:135});
 tx(layers[2],1000,375,"Magic(depth − 1, other side, …)","mono",C.cyan,{"font-size":25});
 pill(layers[2],1030,925,"…Ng8–f6 · another return record",C.violet,695);
 const globalsBack=group(layers[3]);
 const step1=tx(globalsBack,960,892,"1  restore the masks and E, O","mono",C.teal,{"font-size":24});
 const step2=tx(globalsBack,960,941,"2  ReturnChanges: cells + counters","mono",C.cyan,{"font-size":24});
 const minis=group(layers[5]),configs=[
  {x:130,fen:F.hero,from:"f3",to:"d4",n:2,label:"ORDINARY CAPTURE"},
  {x:745,fen:F.ep,from:"e5",to:"d6",capture:"d5",n:3,label:"EN PASSANT"},
  {x:1360,fen:F.castle,from:"e1",to:"g1",rook:["h1","f1"],n:4,label:"CASTLING"}
 ];
 const miniBoards=configs.map(e=>{tx(minis,e.x+150,377,e.label,"eyebrow",C.cyan,{"font-size":16,"text-anchor":"middle"});const bb=board(minis,e.x,418,300,"");bb.caption.textContent="";bb.reset(e.fen);bb.highlight(e.from,C.violet,.25);bb.highlight(e.to,C.cyan,.25);if(e.capture)bb.highlight(e.capture,C.rose,.3);if(e.rook){bb.highlight("h1",C.violet,.25);bb.highlight("f1",C.cyan,.25);}tx(minis,e.x+150,810,`${e.n} TOUCHED SQUARES`,"mono",C.ink,{"font-size":23,"text-anchor":"middle"});return bb;});
 const stack=group(layers[5]),stackBoxes=[];
 for(let i=0;i<5;i++){const x=130+i*355;box(stack,x,874,325,62,"url(#glass)",C.line,7);tx(stack,x+17,913,`depth ${6-i} · undo + moves`,"mono",C.cyan,{"font-size":18});stackBoxes.push(stack.lastChild);}
 tx(stack,130,986,"Memory follows the active path and live lists; it is not zero.","small",C.muted,{"font-size":24});
 let last=-1;
 return({b,p})=>{
  beatLayers(layers,b,p);poseBlend(B,poses,b,p);const pose=currentPose(poses,b,p);
  opacity(B.g,b===5?0:1);opacity(rail,b===0||b===1||b===3?1:0);links.forEach((e,i)=>{
   const active=b===0?ramp(p,.07+i*.13,.47+i*.13):b===3?1-ramp(p,.03+i*.05,.29+i*.05):0;
   opacity(e.path,b===0||b===3?.5:0);e.update(active);
  });
  rows.forEach((q,i)=>opacity(q,b===0?ramp(p,.02+i*.12,.3+i*.12):1));
  opacity(stateReadout,b===0||b===1?1:0);
  stateReadout.textContent=b===3?(p<.42?"GLOBALS FIRST · CELLS NEXT":"ReturnChanges RESTORES THE BOARD"):b===1?"MAKE CHANGES · f3 × d4":"SAVE BEFORE OVERWRITE";
  opacity(capturedToken,b===1&&p>.52&&p<.92?1:b===3&&p>.42&&p<.86?1:0);
  opacity(counterToken,b===3&&p>.42&&p<.87?1:0);
  if(b===0){B.reset(F.hero);}
  if(b===1){const move=ramp(p,.12,.76);B.reset(F.hero);B.move("f3","d4",move,{raise:1.25});moveGhost(capturedToken,center(pose,470,"d4"),{x:1012,y:485},ramp(p,.52,.87),.7,100);}
  if(b===2){B.reset(F.captured);B.move("g8","f6",ramp(p,.16,.72),{raise:.18});descent.update(p);}
  if(b===3){
   const rewind=ramp(p,.42,.86);B.reset(F.hero);B.move("f3","d4",1-rewind,{raise:1.25});
   const pawn=B.pieces().find(q=>q.r===4&&q.c===3&&q.type==="P");if(pawn)opacity(pawn.node,p>=.86?1:0);
   moveGhost(capturedToken,{x:1012,y:485},center(pose,470,"d4"),rewind,.7,100);
   fly(counterToken,{x:1240,y:510},{x:center(pose,470,"d4").x,y:center(pose,470,"d4").y+38},rewind,55);
   opacity(step1,.3+.7*ramp(p,.04,.32));opacity(step2,.3+.7*ramp(p,.43,.83));
  }
  if(b===4){B.reset(F.hero);B.move("b1","c3",ramp(p,.65,.95),{raise:.2});cycle.forEach((q,i)=>opacity(q,ramp(p,i*.035,i*.035+.19)));opacity(ready,ramp(p,.08,.28));opacity(nextLabel,ramp(p,.55,.72));}
  if(b===5){configs.forEach((e,i)=>{miniBoards[i].reset(e.fen);miniBoards[i].move(e.from,e.to,ramp(p,.08+i*.08,.55+i*.08),{capture:e.capture,rook:e.rook,raise:e.from==="f3"?1.25:.12});});opacity(stack,ramp(p,.5,.75));opacity(minis,1-.28*ramp(p,.55,.9));}
  if(last!==b){highlightPair(B);last=b;}
  return{undoProtocol:"saved caller masks/scores + ReturnChanges cells/counters",parentRestored:b===0||(b===3&&p>=.86)||(b===4&&p<=.65),parentIntegrityBeforeNextCandidate:b===4,childReply:b===2?"g8f6":null,fullBoardCopiedPerChild:false,touchedSquares:b===5?[2,3,4]:[2],stateActionsAreOriginal:true};
 };
}

function scoreScene(g){
 const layers=Array.from({length:6},()=>group(g)),titles=["Keep two running totals.","Move the square contribution.","The captured pawn leaves its total.","Two totals. One static difference.","Undo the bookkeeping as well.","An estimate enters the search."];
 titles.forEach((s,i)=>title(layers[i],"THE SAME CAPTURE · WHITE ENGINE EXAMPLE",s));
 const B=board(g,140,425,460,"Nf3 × d4"),poses=[{x:140,y:425,scale:.99},{x:100,y:450,scale:.85},{x:100,y:450,scale:.85},{x:100,y:490,scale:.63},{x:140,y:435,scale:.92},{x:130,y:475,scale:.73}];
 const balance=group(g),centers=[{x:1120,y:575,c:C.cyan,label:"ENGINE Δ"},{x:1570,y:575,c:C.violet,label:"OPPONENT Δ"}];
 const values=[];
 centers.forEach(e=>{el("circle",{cx:e.x,cy:e.y,r:114,fill:"url(#glass)",stroke:e.c,"stroke-width":1.7,"stroke-opacity":.55},balance);el("circle",{cx:e.x,cy:e.y,r:126,fill:"none",stroke:e.c,"stroke-width":1,"stroke-opacity":.17},balance);tx(balance,e.x,e.y-158,e.label,"eyebrow",e.c,{"font-size":21,"text-anchor":"middle"});values.push(tx(balance,e.x,e.y+24,"0","number",e.c,{"font-size":73,"text-anchor":"middle"}));tx(balance,e.x,e.y+177,"change in maintained total","small",C.muted,{"font-size":20,"text-anchor":"middle"});});
 tx(layers[0],960,885,"material + piece-square contributions","body",C.muted,{"font-size":29});
 tx(layers[1],960,890,"The knight's material stays counted once.","small",C.muted,{"font-size":26});
 tx(layers[2],960,890,"−100 material −25 square contribution","mono",C.violet,{"font-size":26});
 const old=valueToken(g,"−10",C.rose),fresh=valueToken(g,"+20",C.cyan),pawnMaterial=valueToken(g,"−100",C.rose,125),pawnSquare=valueToken(g,"−25",C.violet);
 const oldCaption=tx(layers[1],960,812,"f3: 10 → d4: 20","mono",C.cyan,{"font-size":31});
 const formula=group(layers[3]);tx(formula,800,467,"engineScore − opponentScore","mono",C.cyan,{"font-size":39});tx(formula,800,568,"Change from this capture:","body",C.muted);tx(formula,800,669,"+10 − (−125)","number",C.ink,{"font-size":70});tx(formula,1110,819,"+135 cp","hero",C.teal,{"font-size":126});tx(formula,800,944,"Exact table delta · the full position evaluation is not shown","small",C.muted,{"font-size":21});
 const restoreArrows=[flowingEdge(layers[4],1120,830,520,655,C.cyan),flowingEdge(layers[4],1570,830,460,655,C.violet)];
 const special=["promotion: material changes","en passant: third square","castling: two moving pieces"].map((s,i)=>pill(layers[4],960,812+i*58,s,i===0?C.gold:i===1?C.violet:C.teal,795));
 const estimateTree=tree(layers[5],{x:1000,y:440,width:730,levels:3,branches:2,dy:170}),estimate=valueToken(layers[5],"estimate",C.cyan,180);
 tx(layers[5],955,930,"Both sides still get choices.","title",C.ink,{"font-size":57});
 let last=-1;
 return({b,p})=>{
  beatLayers(layers,b,p);poseBlend(B,poses,b,p);const pose=currentPose(poses,b,p);
  B.reset(b>=2&&b!==4?F.captured:F.hero);
  if(b===1)B.move("f3","d4",ramp(p,.2,.79),{raise:1.25});
  if(b===4)B.move("f3","d4",1-ramp(p,.08,.69),{raise:1.25});
  if(b===5)B.move("g8","f6",ramp(p,.4,.85),{raise:.14});
  opacity(balance,b<3||b===4?1:0);
  const oldProgress=ramp(p,.06,.42),newProgress=ramp(p,.46,.88),materialProgress=ramp(p,.08,.43),squareProgress=ramp(p,.48,.88);
  const engine=b===0?0:b===1?-Math.round(10*oldProgress)+Math.round(20*newProgress):b===4?Math.round(10*(1-ramp(p,.07,.69))):10;
  const opponent=b<2?0:b===2?-Math.round(100*materialProgress)-Math.round(25*squareProgress):b===4?-Math.round(125*(1-ramp(p,.07,.69))):-125;
  values[0].textContent=engine>0?"+"+engine:String(engine);values[1].textContent=String(opponent);
  opacity(old,b===1&&p>.04&&p<.47?1:0);opacity(fresh,b===1&&p>.44&&p<.94?1:0);
  opacity(pawnMaterial,b===2&&p>.06&&p<.48?1:0);opacity(pawnSquare,b===2&&p>.46&&p<.94?1:0);
  fly(old,center(pose,460,"f3"),centers[0],oldProgress,120);fly(fresh,center(pose,460,"d4"),centers[0],newProgress,145);
  fly(pawnMaterial,center(pose,460,"d4"),centers[1],materialProgress,110);fly(pawnSquare,center(pose,460,"d4"),centers[1],squareProgress,160);
  opacity(oldCaption,.55+.45*ramp(p,.4,.8));
  restoreArrows.forEach((e,i)=>e.update(1-ramp(p,.09+i*.07,.7+i*.07)));
  special.forEach((q,i)=>opacity(q,ramp(p,.68+i*.07,.77+i*.07)));
  if(b===5){estimateTree.update(ramp(p,.05,.79));fly(estimate,{x:630,y:685},{x:1365,y:780},ramp(p,.08,.55),100);opacity(estimate,1-ramp(p,.8,.98));}
  if(last!==b){highlightPair(B);last=b;}
  return{enginePerspective:true,exampleEngineColour:"white",engineDelta:engine,opponentDelta:opponent,captureDifferenceDelta:135,isSearchedPositionScore:false,leafFormula:"engineScore-opponentScore",fullBoardScanAtLeaf:false,undoRestoresScores:b===4&&p>.69};
 };
}
return{restoreScene,scoreScene};
};
