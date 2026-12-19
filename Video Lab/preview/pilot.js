"use strict";
// Every visible state comes from one time value. No random or wall-clock effects.
(() => {
const NS="http://www.w3.org/2000/svg",stage=document.getElementById("stage");
const C={ivory:"#F5F1E8",ink:"#14202B",blue:"#2B59FF",teal:"#0B8F83",brass:"#B77918",muted:"#737A7C",line:"#D7D1C6",rose:"#B84B61"};
function el(tag,attrs={},parent=stage,text=null){const n=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,v);if(text!==null)n.textContent=text;parent.appendChild(n);return n;}
function tx(parent,x,y,text,cls="body",fill=C.ink,extra={}){return el("text",{x,y,class:cls,fill,...extra},parent,text);}
const defs=el("defs");
const shadow=el("filter",{id:"boardShadow",x:"-25%",y:"-25%",width:"150%",height:"180%"},defs);
el("feDropShadow",{dx:0,dy:18,stdDeviation:20,"flood-color":C.ink,"flood-opacity":.1},shadow);
const arrow=el("marker",{id:"arrow",viewBox:"0 0 10 10",refX:8,refY:5,markerWidth:7,markerHeight:7,orient:"auto-start-reverse"},defs);
el("path",{d:"M0 0L10 5L0 10Z",fill:C.blue},arrow);
el("rect",{width:1920,height:1080,fill:C.ivory});
for(let x=80;x<1920;x+=80)el("line",{x1:x,y1:130,x2:x,y2:990,stroke:C.ink,"stroke-opacity":.023});
for(let y=190;y<1080;y+=80)el("line",{x1:80,y1:y,x2:1840,y2:y,stroke:C.ink,"stroke-opacity":.023});
el("line",{x1:80,y1:145,x2:1840,y2:145,stroke:C.line});
el("line",{x1:80,y1:1000,x2:1840,y2:1000,stroke:C.line});
const logo=el("g",{transform:"translate(82 62)"});
for(let i=0;i<16;i++)el("rect",{x:(i%4)*9,y:Math.floor(i/4)*9,width:6,height:6,rx:1,fill:((0x0926>>i)&1)?C.blue:C.ink,opacity:((0x0926>>i)&1)?1:.23},logo);
tx(stage,135,92,"MR. BITS","sans",C.ink,{"font-size":31,"font-weight":700,"letter-spacing":4});
tx(stage,80,1043,"MOTION STUDY 01  /  SILENT VISUAL PILOT","eyebrow",C.muted,{"font-size":15,"letter-spacing":2});
tx(stage,1840,1043,"ONE THREAD · ONE BOARD","eyebrow",C.muted,{"font-size":15,"letter-spacing":2,"text-anchor":"end"});
const chapter=tx(stage,1840,90,"THE ENGINE BENEATH THE MOVE","eyebrow",C.muted,{"text-anchor":"end","font-size":17});
const progress=el("line",{x1:80,y1:1000,x2:80,y2:1000,stroke:C.blue,"stroke-width":3});

// Original vector silhouettes: each piece is drawn in a 60×72 local coordinate system.
function piece(type,white,parent){
 const group=el("g",{},parent),fill=white?"#FFFDF8":C.ink,detail=white?C.ink:"#F5F1E8";
 const path=d=>el("path",{d,fill,stroke:C.ink,"stroke-width":2.6,"stroke-linejoin":"round","stroke-linecap":"round"},group);
 if(type==="P"){el("circle",{cx:30,cy:16,r:9,fill,stroke:C.ink,"stroke-width":2.6},group);path("M24 26L21 43L16 53H44L39 43L36 26Z");}
 if(type==="R"){path("M13 8H22V18H27V8H34V18H39V8H48V29L42 34L40 53H20L18 34L13 29Z");el("line",{x1:19,y1:31,x2:42,y2:31,stroke:detail,"stroke-width":2},group);}
 if(type==="N"){path("M17 53L20 39L14 34L20 21L31 12L33 5L39 13L46 20L48 35L41 40L42 53Z");path("M20 22L17 30L26 32L34 27L30 19");el("circle",{cx:35,cy:21,r:1.9,fill:detail},group);}
 if(type==="B"){path("M30 7C15 16 16 30 25 35L20 53H40L35 35C44 30 45 16 30 7Z");el("path",{d:"M25 14L34 25",fill:"none",stroke:detail,"stroke-width":3,"stroke-linecap":"round"},group);}
 if(type==="Q"){path("M14 18L22 30L30 15L38 30L46 18L41 43L42 53H18L19 43Z");for(const[x,y]of[[14,15],[30,12],[46,15]])el("circle",{cx:x,cy:y,r:3.5,fill,stroke:C.ink,"stroke-width":2},group);el("line",{x1:21,y1:42,x2:39,y2:42,stroke:detail,"stroke-width":2},group);}
 if(type==="K"){path("M26 5H34V13H42V20H34V26C45 26 47 34 39 40L41 53H19L21 40C13 34 15 26 26 26V20H18V13H26Z");el("line",{x1:23,y1:39,x2:37,y2:39,stroke:detail,"stroke-width":2},group);}
 path("M14 54H46L49 62H11Z");path("M10 63H50V67H10Z");
 return group;
}
const boardSpace=el("g",{id:"boardSpace"});
el("rect",{x:-25,y:-25,width:578,height:578,rx:16,fill:"#FCF9F3",stroke:"#E2DBCE","stroke-width":1,filter:"url(#boardShadow)"},boardSpace);
for(let r=0;r<8;r++)for(let c=0;c<8;c++)el("rect",{x:c*66,y:r*66,width:66,height:66,fill:(r+c)%2?"#C7BFAF":"#EEE9DF"},boardSpace);
const fromHighlight=el("rect",{x:264,y:396,width:66,height:66,fill:C.teal,opacity:0},boardSpace);
const toHighlight=el("rect",{x:264,y:264,width:66,height:66,fill:C.blue,opacity:0},boardSpace);
const moveArrow=el("path",{d:"M297 417L297 300",stroke:C.blue,"stroke-width":4,opacity:0,"marker-end":"url(#arrow)"},boardSpace);
const pieces=el("g",{},boardSpace),back=["R","N","B","Q","K","B","N","R"];
const initial=[];let movingPawn;
for(let r of[0,1,6,7])for(let c=0;c<8;c++){
 const type=(r===1||r===6)?"P":back[c],white=r>1;
 const p=piece(type,white,pieces);p.setAttribute("transform",`translate(${c*66+3} ${r*66-3}) scale(1 1)`);
 initial.push({r,c,type,white});if(r===6&&c===4)movingPawn=p;
}
for(let c=0;c<8;c++)tx(boardSpace,c*66+33,572,String.fromCharCode(97+c),"mono",C.muted,{"font-size":18,"text-anchor":"middle"});
for(let r=0;r<8;r++)tx(boardSpace,-46,r*66+40,String(8-r),"mono",C.muted,{"font-size":18,"text-anchor":"middle"});
const boardLabel=tx(boardSpace,264,-58,"THE POSITION","eyebrow",C.muted,{"font-size":16,"text-anchor":"middle"});
const moveTag=el("g",{transform:"translate(140 590)"},boardSpace);
el("rect",{width:250,height:45,rx:22,fill:C.ink},moveTag);
const moveTagText=tx(moveTag,125,30,"one position, shared","mono","#FFFDF8",{"font-size":17,"text-anchor":"middle"});

const hero=el("g");
tx(hero,960,270,"MR. BITS  /  C++ CHESS ENGINE","eyebrow",C.blue);
tx(hero,950,410,"One board.","headline");tx(hero,950,540,"Many futures.","headline");
tx(hero,960,634,"A closer look at the decisions","body",C.muted);tx(hero,960,677,"beneath a single move.","body",C.muted);
el("line",{x1:960,y1:738,x2:1130,y2:738,stroke:C.brass,"stroke-width":3},hero);
tx(hero,960,786,"Representation. Reversibility. Search.","small",C.ink);

const growth=el("g",{opacity:0});
tx(growth,960,255,"A MOVE OPENS A FUTURE","eyebrow",C.blue);
tx(growth,954,338,"Then another.","serif",C.ink,{"font-size":79,"letter-spacing":-3});
const treeLines=el("g",{},growth),treeNodes=el("g",{},growth),treeLevels=[];
const rootX=1325,rootY=415;
for(let level=0;level<4;level++){
 const num=3**level,nodes=[];
 for(let i=0;i<num;i++){
  const x=level?980+(i+.5)*(690/num):rootX,y=rootY+level*108;
  let line=null;
  if(level){const prevN=3**(level-1),parentI=Math.floor(i/3),px=level===1?rootX:980+(parentI+.5)*(690/prevN);line=el("path",{d:`M${px} ${y-108}C${px} ${y-58} ${x} ${y-52} ${x} ${y}`,fill:"none",stroke:C.line,"stroke-width":level===3?1.5:2},treeLines);}
  const node=el("circle",{cx:x,cy:y,r:level===0?13:level===3?5:9,fill:i===0?C.blue:"#E7E1D6",stroke:i===0?C.blue:"#BEB8AE","stroke-width":1.5},treeNodes);
  nodes.push({line,node});
 }treeLevels.push(nodes);
}
tx(growth,960,890,"3 choices × 3 replies × 3 continuations","small",C.ink);
tx(growth,960,931,"Illustrative branching · not a measured search tree","small",C.muted,{"font-size":18});

const bits=el("g",{opacity:0});
tx(bits,960,245,"ONE MOVE. TWO BYTES.","eyebrow",C.blue);
tx(bits,955,341,"e2  →  e4","serif",C.ink,{"font-size":92,"letter-spacing":-4});
tx(bits,960,399,"(row 6, col 4)   →   (row 4, col 4)","mono",C.muted,{"font-size":23});
const bitRects=[],bitTexts=[],fields=[{label:"MOVE TAG",data:"0000",color:C.brass},{label:"TO COL",data:"100",color:C.blue},{label:"TO ROW",data:"100",color:C.blue},{label:"FROM COL",data:"100",color:C.teal},{label:"FROM ROW",data:"110",color:C.teal}];
let bitX=960,bitIndex=0;
for(const field of fields){
 const width=field.data.length*41;
 tx(bits,bitX+width/2,479,field.label,"mono",field.color,{"font-size":15,"text-anchor":"middle","letter-spacing":1});
 for(const char of field.data){
  tx(bits,bitX+18,513,String(15-bitIndex),"mono",C.muted,{"font-size":13,"text-anchor":"middle"});
  bitRects.push(el("rect",{x:bitX,y:533,width:36,height:70,rx:5,fill:char==="1"?field.color:"#E7E1D6"},bits));
  bitTexts.push(tx(bits,bitX+18,580,char,"mono",char==="1"?"#FFFDF8":C.muted,{"font-size":32,"font-weight":600,"text-anchor":"middle"}));
  bitX+=41;bitIndex++;
 }
 bitX+=13;
}
tx(bits,960,737,"0x0926","number",C.ink,{"font-size":99});
tx(bits,960,799,"2342 · the same move, encoded","small",C.muted);
tx(bits,960,882,"12 coordinate bits + 4 move-type bits","label",C.ink);
tx(bits,960,925,"Actual Mr. Bits encoding · a8-first board coordinates","small",C.muted,{"font-size":18});

const undo=el("g",{opacity:0});
tx(undo,960,255,"THE MOST IMPORTANT RETURN","eyebrow",C.teal);
const undoTitle=tx(undo,954,356,"Make. Explore.","serif",C.ink,{"font-size":84,"letter-spacing":-3});
tx(undo,954,448,"Come back intact.","serif",C.ink,{"font-size":84,"letter-spacing":-3});
const steps=[];
for(let i=0;i<4;i++){
 const y=550+i*80,g=el("g",{},undo);
 const circle=el("circle",{cx:988,cy:y,r:16,fill:"#E7E1D6"},g);
 const n=tx(g,988,y+6,String(i+1),"mono",C.muted,{"font-size":17,"text-anchor":"middle"});
 const label=tx(g,1030,y+9,["SAVE THE REVERSIBLE STATE","MAKE THE MOVE","EXPLORE THE BRANCH","RESTORE THE PARENT"][i],"label",C.muted,{"font-size":24});
 steps.push({g,circle,n,label});
}
const verified=tx(undo,960,940,"Same board. Ready for the next possibility.","small",C.teal,{"font-size":26,opacity:0});

const end=el("g",{opacity:0});
tx(end,960,268,"ENGINEERING THE SEARCH","eyebrow",C.blue);
tx(end,950,410,"Search more.","headline");tx(end,950,540,"Repeat less.","headline");
tx(end,960,635,"Small representations.","body",C.muted);tx(end,960,682,"Reversible changes.","body",C.muted);tx(end,960,729,"A deeper explanation to follow.","body",C.muted);
el("line",{x1:960,y1:800,x2:1150,y2:800,stroke:C.brass,"stroke-width":3},end);
tx(end,960,849,"Mr. Bits · built in C++","label",C.ink);

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ease=v=>{v=clamp(v);return v*v*(3-2*v);};
const ramp=(t,a,b)=>ease((t-a)/(b-a));
const windowOpacity=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d));
function setOpacity(g,a){g.setAttribute("opacity",a.toFixed(5));}
const boardInitialSignature=initial.map(p=>`${p.white?"W":"B"}${p.type}${p.r}${p.c}`).join("|");
function renderAt(input){
 const t=clamp(Number(input)||0,0,60);
 const entering=ramp(t,0,1.3),endBoard=ramp(t,52,55);
 const boardScale=1.08+endBoard*.025,boardX=170-endBoard*12,boardY=284-endBoard*6;
 boardSpace.setAttribute("transform",`translate(${boardX} ${boardY}) scale(${boardScale})`);
 setOpacity(boardSpace,entering);
 setOpacity(hero,windowOpacity(t,.6,2,8.5,10));
 setOpacity(growth,windowOpacity(t,9,10.5,20.7,22.2));
 setOpacity(bits,windowOpacity(t,21.1,22.7,34,36));
 setOpacity(undo,windowOpacity(t,35,36.8,51,53));
 setOpacity(end,windowOpacity(t,52,54,60,61));
 let pawnRow=6;
 if(t>=24&&t<34)pawnRow=6-2*ramp(t,24,27);
 else if(t>=34&&t<37)pawnRow=4+2*ramp(t,34,37);
 else if(t>=39&&t<45)pawnRow=6-2*ramp(t,39,41);
 else if(t>=45&&t<48)pawnRow=4+2*ramp(t,45,48);
 movingPawn.setAttribute("transform",`translate(267 ${pawnRow*66-3})`);
 const highlight=windowOpacity(t,21.5,23,48,50);
 fromHighlight.setAttribute("opacity",(.24*highlight).toFixed(4));
 toHighlight.setAttribute("opacity",(.27*highlight).toFixed(4));
 moveArrow.setAttribute("opacity",(.7*windowOpacity(t,22,23,25,26)).toFixed(4));
 for(let level=0;level<treeLevels.length;level++){
  const p=ramp(t,10+level*1.6,11.3+level*1.6);
  for(const item of treeLevels[level]){setOpacity(item.node,p);if(item.line)setOpacity(item.line,p);}
 }
 bitRects.forEach((rect,i)=>{const a=ramp(t,25+i*.12,25.8+i*.12);setOpacity(rect,a);setOpacity(bitTexts[i],a);});
 const active=t<39?0:t<41?1:t<45?2:3;
 for(let i=0;i<4;i++){
  const yes=i<=active;steps[i].circle.setAttribute("fill",yes?(i===3?C.teal:C.blue):"#E7E1D6");
  steps[i].n.setAttribute("fill",yes?"#FFFFFF":C.muted);steps[i].label.setAttribute("fill",yes?C.ink:C.muted);
 }
 setOpacity(verified,ramp(t,48,49));
 const child=(t>=27&&t<34)||(t>=41&&t<45),restored=t>=48;
 moveTagText.textContent=child?"e2 → e4  ·  child state":restored?"parent state restored":"one position, shared";
 boardLabel.textContent=t>=35&&t<52?(child?"THE CHILD POSITION":restored?"THE PARENT, EXACTLY":"THE SAME BOARD"):"THE POSITION";
 chapter.textContent=t<9?"01 / THE ENGINE BENEATH THE MOVE":t<21?"02 / POSSIBILITIES MULTIPLY":t<35?"03 / A MOVE IN SIXTEEN BITS":t<52?"04 / MAKE · EXPLORE · RESTORE":"MR. BITS / VISUAL IDENTITY STUDY";
 progress.setAttribute("x2",String(80+1760*t/60));
 const sig=initial.map(p=>`${p.white?"W":"B"}${p.type}${p.r===6&&p.c===4?child?4:6:p.r}${p.c}`).join("|");
 const state={time:t,movingPawnRow:pawnRow,committedChild:child,inTransit:!child&&Math.abs(pawnRow-6)>1e-8,encodedMove:0x0926,bitString:(0x0926).toString(2).padStart(16,"0"),boardSignature:sig,parentSignature:boardInitialSignature,parentRestored:!child&&Math.abs(pawnRow-6)<1e-8};
 window.pilotState=state;return state;
}
window.renderAt=renderAt;
window.pilotDuration=60;
const play=document.getElementById("play"),scrubber=document.getElementById("scrubber"),time=document.getElementById("time");
let playing=false,current=0,last=null;
function ui(t){scrubber.value=t;time.textContent=`00:${String(Math.floor(t)).padStart(2,"0")} / 01:00`;}
play.addEventListener("click",()=>{if(current>=60)current=0;playing=!playing;last=null;play.textContent=playing?"Pause":"Play motion study";});
scrubber.addEventListener("input",()=>{playing=false;last=null;play.textContent="Play motion study";current=Number(scrubber.value);renderAt(current);ui(current);});
function loop(stamp){if(playing){if(last!==null)current=Math.min(60,current+(stamp-last)/1000);last=stamp;renderAt(current);ui(current);if(current>=60){playing=false;play.textContent="Play motion study";}}else last=null;requestAnimationFrame(loop);}
renderAt(0);requestAnimationFrame(loop);
})();
