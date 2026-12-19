(function drawMoveDesk() {
  "use strict";
  const C={ink:"#f1f6ff",soft:"#c3d1e7",muted:"#a4b7d1",dim:"#8499b7",line:"#344960",cyan:"#6dddf7",mint:"#68e6bf",violet:"#c0afff",gold:"#ffd184",rose:"#ff9da8",deep:"#101b2d"};
  const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
  const f=n=>Number(n).toFixed(2), clamp=n=>Math.min(1,Math.max(0,n));
  function ease(p,start,end){const t=clamp((p-start)/(end-start));return t*t*(3-2*t);}
  const mix=(a,b,t)=>a+(b-a)*t;
  const g=(html,attrs="")=>'<g '+attrs+'>'+html+'</g>';
  const alpha=(s,t)=>g(s,'opacity="'+f(t)+'"');
  const rect=(x,y,w,h,fill,stroke="none",r=0,sw=1)=>'<rect x="'+f(x)+'" y="'+f(y)+'" width="'+f(w)+'" height="'+f(h)+'" rx="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>';
  const line=(x,y,x2,y2,col,sw=1,attrs="")=>'<line x1="'+f(x)+'" y1="'+f(y)+'" x2="'+f(x2)+'" y2="'+f(y2)+'" stroke="'+col+'" stroke-width="'+sw+'" '+attrs+'/>';
  const circle=(x,y,r,fill,stroke="none",sw=1)=>'<circle cx="'+f(x)+'" cy="'+f(y)+'" r="'+f(r)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>';
  function text(x,y,value,size=25,color=C.ink,opts={}) {
    return '<text x="'+f(x)+'" y="'+f(y)+'" font-size="'+size+'" font-weight="'+(opts.w||510)+'" letter-spacing="'+(opts.s||0)+'" text-anchor="'+(opts.a||"start")+'" fill="'+color+'" '+(opts.m?'class="mono"':'')+'>'+esc(value)+'</text>';
  }
  const label=(x,y,value,color=C.muted,size=17,anchor="start")=>text(x,y,value,size,color,{w:660,s:1.7,a:anchor});
  const signed=n=>n===0?"0":n>0?"+"+n:"−"+Math.abs(n);
  const number=n=>n.toLocaleString("en-US");
  const S=66,BX=150,BY=334;
  const FILES="abcdefgh";
  function squareAt(s) {return [BX+(FILES.indexOf(s[0])+.5)*S,BY+(8-Number(s[1])+.5)*S];}
  function position(fen) {
    const pos={};
    fen.split(" ")[0].split("/").forEach((row,r)=>{
      let file=0;
      for(const ch of row) {
        if(/[1-8]/.test(ch))file+=Number(ch);
        else {pos[FILES[file]+(8-r)]=ch;file++;}
      }
    });
    return pos;
  }
  function play(pos,uci) {
    const next={...pos},from=uci.slice(0,2),to=uci.slice(2,4);
    next[to]=next[from];delete next[from];return next;
  }
  function piece(ch,x,y,scale=1) {
    if(!ch)return "";
    const side=ch===ch.toUpperCase()?"white":"black",h=S*.89*scale,w=h*60/70;
    return '<use href="#'+side+'-'+ch.toUpperCase()+'" x="'+f(x-w/2)+'" y="'+f(y-h/2-1)+'" width="'+f(w)+'" height="'+f(h)+'"/>';
  }
  function arrow(uci,progress,color,opacity=1) {
    if(progress<=0)return "";
    const [x,y]=squareAt(uci.slice(0,2)),[tx,ty]=squareAt(uci.slice(2,4));
    const dx=tx-x,dy=ty-y,l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l;
    const ax=x+ux*16,ay=y+uy*16,bx=tx-ux*18,by=ty-uy*18;
    if(Math.min(Math.abs(dx),Math.abs(dy))===S&&Math.max(Math.abs(dx),Math.abs(dy))===2*S){
      // The elbow makes the knight's two-and-one displacement visible on the grid.
      const elbowX=Math.abs(dx)>Math.abs(dy)?tx:x,elbowY=Math.abs(dx)>Math.abs(dy)?y:ty;
      const first=Math.hypot(elbowX-x,elbowY-y),second=Math.hypot(tx-elbowX,ty-elbowY);
      const sx=x+(elbowX-x)/first*17,sy=y+(elbowY-y)/first*17;
      const fx=tx-(tx-elbowX)/second*18,fy=ty-(ty-elbowY)/second*18;
      const d1=first-17,d2=second-18,d=(d1+d2)*progress;
      const u=d<=d1?clamp(d/d1):clamp((d-d1)/d2);
      const ex=d<=d1?mix(sx,elbowX,u):mix(elbowX,fx,u),ey=d<=d1?mix(sy,elbowY,u):mix(elbowY,fy,u);
      const path='M'+f(sx)+' '+f(sy)+(d>d1?' L'+f(elbowX)+' '+f(elbowY):'')+' L'+f(ex)+' '+f(ey);
      const du=d<=d1?(elbowX-x)/first:(tx-elbowX)/second,dv=d<=d1?(elbowY-y)/first:(ty-elbowY)/second;
      const head='M'+f(ex-9*du-6*dv)+' '+f(ey-9*dv+6*du)+' L'+f(ex)+' '+f(ey)+' L'+f(ex-9*du+6*dv)+' '+f(ey-9*dv-6*du);
      return alpha('<path d="'+path+'" fill="none" stroke="#162436" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><path d="'+path+'" fill="none" stroke="'+color+'" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>'+(progress>.24?'<path d="'+head+'" fill="none" stroke="'+color+'" stroke-width="3.5" stroke-linejoin="round"/>':''),opacity);
    }
    const ex=mix(ax,bx,progress),ey=mix(ay,by,progress);
    const head=progress>.22?'<path d="M'+f(ex-11*ux-7*uy)+' '+f(ey-11*uy+7*ux)+' L'+f(ex)+' '+f(ey)+' L'+f(ex-11*ux+7*uy)+' '+f(ey-11*uy-7*ux)+'" fill="none" stroke="'+color+'" stroke-linejoin="round" stroke-linecap="round" stroke-width="4"/>':"";
    return alpha(line(ax,ay,ex,ey,"#131e31",7,'stroke-linecap="round"')+line(ax,ay,ex,ey,color,3,'stroke-linecap="round"')+head,opacity);
  }
  function board(fen,view,p) {
    const pos=(view.played||[]).reduce(play,position(fen));
    const base=rect(72,237,682,688,"url(#paper)",C.line,22)+label(110,282,view.title||"BLACK TO MOVE",C.cyan,17)
      +text(716,282,view.stamp||"5…",23,C.muted,{a:"end",m:true,w:700})+line(110,303,716,303,C.line);
    let squares=rect(BX-7,BY-7,S*8+14,S*8+14,"#101b2d","#58708a",6);
    const highlights=view.highlights||[],tracks=view.arrows||[],move=view.move;
    const from=move&&move.uci.slice(0,2),to=move&&move.uci.slice(2,4);
    const t=move?clamp(move.t):0;
    for(let r=0;r<8;r++)for(let c=0;c<8;c++) {
      const sq=FILES[c]+(8-r),x=BX+c*S,y=BY+r*S;
      squares+=rect(x,y,S,S,(c+r)%2?"#597585":"#c9d9db");
      for(const h of highlights)if(h.s===sq && h.v>0){
        squares+=alpha(rect(x+2,y+2,S-4,S-4,h.c,"none",3),h.v*.28)+alpha(rect(x+3,y+3,S-6,S-6,"none",h.c,3,3),h.v);
        squares+=alpha(circle(x+S-8,y+8,3.7,h.c),h.v);
      }
      if(c===0)squares+=text(BX-21,y+S*.59,8-r,18,C.muted,{a:"middle",m:true});
      if(r===7)squares+=text(x+S/2,BY+8*S+28,FILES[c],18,C.muted,{a:"middle",m:true});
    }
    let men="";
    for(const [square,ch] of Object.entries(pos)){
      if(square===from)continue;
      const [x,y]=squareAt(square);
      if(square===to && t>0)men+=alpha(piece(ch,x,y),1-ease(t,.51,.98));
      else men+=piece(ch,x,y);
    }
    let routes=tracks.map(h=>arrow(h.uci,h.v,h.c,h.opacity??1)).join("");
    if(move){
      const [sx,sy]=squareAt(from),[ex,ey]=squareAt(to);
      const x=mix(sx,ex,t),y=mix(sy,ey,t)-Math.sin(t*Math.PI)*12;
      men+=piece(pos[from],x,y,1+.055*Math.sin(t*Math.PI));
    }
    return base+squares+men+routes;
  }
  const rightBase=(title,side="")=>rect(790,237,1058,688,"url(#paper)",C.line,22)+label(835,282,title,C.violet,17)+text(1805,282,side,20,C.muted,{a:"end",m:true,w:600})+line(835,303,1804,303,C.line);
  function point(x,y,name,color=C.mint){return circle(x,y,5,color)+(name?label(x+17,y+6,name,color,17):"");}
  function row(y,entry,rank,score,opts={}) {
    const x=opts.x||839,w=opts.w||956,h=opts.h||73,tint=entry.color||C.cyan;
    let s=rect(x,y,w,h,"url(#slip)",opts.active?tint:C.line,10,opts.active?2:1)
      +rect(x+2,y+11,4,h-22,tint,"none",2)
      +text(x+28,y+h/2+9,rank,26,C.dim,{m:true,w:700})
      +piece(entry.piece,x+109,y+h/2, .74)
      +text(x+154,y+h/2+11,entry.san,35,C.ink,{w:680})
      +text(x+368,y+h/2+8,opts.detail||entry.description,24,C.soft,{w:490})
      +text(x+w-29,y+h/2+10,score==null?"· · ·":score,29,score==null?C.dim:tint,{a:"end",w:690,m:true});
    return alpha(s,opts.opacity??1);
  }
  function boardCue(xs) {return xs.map(([s,c,v=1])=>({s,c,v}));}
  function arrowCue(uci,c,v=1,opacity=1) {return {uci,c,v,opacity};}
  window.E5Draw={C,f,esc,clamp,ease,mix,g,alpha,rect,line,circle,text,label,signed,number,board,rightBase,point,row,boardCue,arrowCue,piece};
})();
