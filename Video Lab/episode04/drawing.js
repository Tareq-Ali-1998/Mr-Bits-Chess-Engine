(function drawings(){
  "use strict";
  const C={ink:"#f0f6ff",muted:"#abbed8",dim:"#7891ae",line:"#3a526e",cyan:"#66ddff",teal:"#65e5c8",gold:"#ffcf72",violet:"#b8a7ff",pink:"#ff869e",navy:"#0d1b30"};
  const safe=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
  const clamp=v=>Math.min(1,Math.max(0,v));
  function ease(p,a=0,b=1){const n=clamp((p-a)/(b-a));return n*n*(3-2*n);}
  const f=v=>Number(v).toFixed(2);
  const signed=n=>n===null?"—":n<0?"−"+Math.abs(n):"+"+n;
  function text(x,y,value,size=28,color=C.ink,opt={}) {
    return `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${opt.weight||500}" text-anchor="${opt.anchor||"start"}" letter-spacing="${opt.spacing||0}"${opt.mono?' class="mono"':""}>${safe(value)}</text>`;
  }
  const label=(x,y,value,color=C.muted,size=19,anchor="start")=>text(x,y,value,size,color,{mono:true,weight:650,spacing:1.6,anchor});
  const rectangle=(x,y,w,h,fill="none",stroke="none",r=12,extra="")=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2" ${extra}/>`;
  const line=(x1,y1,x2,y2,stroke=C.line,width=2,extra="")=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" ${extra}/>`;
  const circle=(x,y,r,color)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
  const layer=(s,attrs)=>`<g ${attrs}>${s}</g>`;
  const icons=(id,x,y,size,color)=>`<use href="#${id}" x="${x}" y="${y}" width="${size}" height="${size}" color="${color}"/>`;

  function edge(a,b,tint,width=3,dashed=false) {
    const m=(a.y+b.y)/2;
    return `<path d="M${a.x} ${a.y} C${a.x} ${m} ${b.x} ${m} ${b.x} ${b.y}" fill="none" stroke="${tint}" stroke-width="${width}" stroke-linecap="round"${dashed?' stroke-dasharray="6 10"':""}/>`;
  }
  function travel(a,b,t,tint) {
    if(t<0||t>1) return "";
    const q=ease(t),n=1-q,m=(a.y+b.y)/2;
    const x=n*n*n*a.x+3*n*n*q*a.x+3*n*q*q*b.x+q*q*q*b.x;
    const y=n*n*n*a.y+3*n*n*q*m+3*n*q*q*m+q*q*q*b.y;
    return circle(f(x),f(y),14,tint+"25")+circle(f(x),f(y),8,tint)+circle(f(x),f(y),3,"#ffffff");
  }
  function pill(x,y,w,title,color) {
    return rectangle(x,y,w,42,color+"13",color+"80",20)+label(x+w/2,y+28,title,color,17,"middle");
  }
  function face(x,y,value,title,tint,seen,cut,fold=1) {
    const w=130,h=103,fill=seen?"url(#decision)":cut?"#161e31":"#152039";
    const outline=seen?tint:cut?C.pink+"99":C.line;
    const card=rectangle(x-w/2,y,w,h,fill,outline,12,cut?'stroke-dasharray="6 7"':"")
      +(!seen?rectangle(x-w/2+3,y+3,w-6,h-6,"url(#unsearched)","none",9):"")
      +label(x,y+29,title,seen?tint:C.muted,17,"middle")
      +text(x,y+80,seen?signed(value):cut?"×":"?",seen?45:37,seen?tint:cut?C.pink:C.dim,{weight:680,mono:true,anchor:"middle"});
    return layer(card,`transform="translate(${x} 0) scale(${f(fold)} 1) translate(${-x} 0)"`);
  }
  function tree(state,chapter,beat,p) {
    const ids=["A","B","C"],positions={A:269,B:658,C:1047};
    const root={x:659,y:380}, childY=522,leafY=695;
    let paths="",cards="",animation="";
    const resolved=state.winner==="C";
    const rootText=resolved?"C · +45":state.alpha===null?"White chooses":"α  "+signed(state.alpha);
    cards+=rectangle(513,305,292,75,"url(#decision)",resolved?C.teal:C.cyan,22)
      +icons("king",535,321,42,C.ink)+text(684,354,rootText,33,resolved?C.teal:C.ink,{weight:700,anchor:"middle"});
    const activeBranch=state.focus==="ROOT"?"":state.focus[0];
    const leafValues=window.Episode04Trace.leafValues;
    for (const key of ids) {
      const x=positions[key], score=state.scores[key];
      const highlighted=key===activeBranch || (resolved&&key==="C");
      const tint=score?.upper?C.gold:score?C.teal:highlighted?C.cyan:C.muted;
      const child={x,y:childY};
      paths+=edge(root,{x,y:childY-4},highlighted?tint:score?C.line:C.line+"aa",highlighted?5:2.5);
      cards+=rectangle(x-120,childY,240,81,highlighted?"url(#decision)":"#142137",highlighted?tint:score?tint+"90":C.line,14);
      if(score) {
        cards+=label(x-91,childY+28,"MOVE "+key,C.muted,16)
          +text(x-91,childY+65,(score.upper?"≤ ":"")+signed(score.value),33,tint,{mono:true,weight:700})
          +label(x+94,childY+60,score.upper?"BOUND":"EXACT",tint,14,"end");
      } else {
        cards+=text(x-86,childY+50,key,42,tint,{mono:true,weight:720})
          +label(x+81,childY+46,"BLACK / MIN",C.muted,15,"end");
      }
      for(let j=1;j<=2;j++) {
        const k=key+j,lx=x+(j===1?-85:85),seen=state.visited.includes(k),reference=k==="B2"&&state.reference;
        const cut=state.skipped.includes(k),tintLeaf=reference?C.violet:state.focus===k?C.cyan:C.teal;
        paths+=edge({x,y:childY+81},{x:lx,y:leafY},cut?C.pink+"75":seen?C.teal+"c0":C.line,seen?3.5:2.4,cut);
        if(cut) {
          const cx=x+(lx-x)*.51,cy=(childY+81+leafY)/2;
          paths+=line(cx-8,cy+13,cx+8,cy-13,C.pink,4)+line(cx+2,cy+13,cx+18,cy-13,C.pink,4);
        }
        const last=state.lastEvent;
        const q=last?.key===k&&["read","reference"].includes(last.kind)?ease(p,last.at,last.at+.10):1;
        const fold=.12+.88*q;
        cards+=face(lx,leafY,leafValues[k],reference?"CHECK "+k:k,tintLeaf,seen||reference,cut&&!reference,fold);
        if (last?.key===k && last.kind==="read") animation+=travel({x:lx,y:leafY},{x,y:childY+81},(p-last.at)/.24,C.cyan);
      }
    }
    if((chapter===2&&beat===0)||(chapter===3&&beat===3)||(chapter===4&&beat===2)) {
      const timing=chapter===2?.48:chapter===3?.46:.52, from=chapter===2?"A":chapter===3?"B":"C";
      animation+=travel({x:positions[from],y:childY},root,(p-(timing-.28))/.28,from==="B"?C.gold:C.teal);
    }
    let bottom=label(115,866,"LEAVES EVALUATED",C.dim,18);
    for(let j=0;j<6;j++) {
      const x=407+92*j;
      bottom+=rectangle(x,842,78,37,state.visited[j]?C.teal+"19":"#132138",state.visited[j]?C.teal+"88":C.line,7);
      if(state.visited[j]) bottom+=label(x+39,868,state.visited[j],C.teal,17,"middle");
    }
    bottom+=text(1190,869,state.visited.length+" / 6",27,C.ink,{weight:650,mono:true,anchor:"end"});
    return label(115,283,"TEACHING TREE",C.cyan,18)
      +label(1190,283,"WHITE’S SCORE · CENTIPAWNS",C.muted,17,"end")
      +paths+cards+animation+line(115,819,1194,819,C.line,1.2)+bottom;
  }
  function boardDiagram(fen,x,y,size,highlights=[],route=null) {
    const cell=size/8;
    const screen=s=>({x:x+(s.charCodeAt(0)-97)*cell,y:y+(8-Number(s[1]))*cell});
    let squares="",pieces="",coordinates="";
    for(let row=0;row<8;row++) for(let col=0;col<8;col++) {
      squares+=rectangle(x+col*cell,y+row*cell,cell+.3,cell+.3,(row+col)%2?"#506785":"#a9bece","none",0);
    }
    for(const [name,color] of highlights) {
      const s=screen(name); squares+=rectangle(s.x+1.5,s.y+1.5,cell-3,cell-3,color+"75",color,3);
    }
    if(route) {
      const a=screen(route[0]),b=screen(route[1]),q=clamp(route[2]);
      squares+=line(a.x+cell/2,a.y+cell/2,a.x+cell/2+(b.x-a.x)*q,a.y+cell/2+(b.y-a.y)*q,C.gold,6);
    }
    fen.split("/").forEach((rank,r)=>{
      let col=0;
      for(const token of rank) {
        if(/[1-8]/.test(token)) {col+=Number(token);continue;}
        pieces+=`<use href="#${token===token.toUpperCase()?"white":"black"}-${token.toUpperCase()}" x="${f(x+col*cell+cell*.065)}" y="${f(y+r*cell-cell*.015)}" width="${f(cell*.87)}" height="${f(cell*1.02)}"/>`;
        col++;
      }
    });
    for(let j=0;j<8;j++) coordinates+=label(x+(j+.5)*cell,y+size+31,"abcdefgh"[j],C.muted,16,"middle")+label(x-19,y+(j+.62)*cell,8-j,C.muted,16,"middle");
    return rectangle(x-9,y-9,size+18,size+18,"#192b41",C.line,6)+squares+pieces+coordinates;
  }
  window.Ep04Drawing={C,safe,f,clamp,ease,signed,text,label,rectangle,line,circle,layer,icons,pill,tree,boardDiagram};
})();
