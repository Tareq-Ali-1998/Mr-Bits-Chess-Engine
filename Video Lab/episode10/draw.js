(() => {
  "use strict";
  const C={ink:"#eef6fd",soft:"#c8d5e4",muted:"#a2b7c9",dim:"#7991aa",line:"#385066",teal:"#6de5cf",cyan:"#89def7",gold:"#ffd18c",red:"#ff9daf",violet:"#c4b5ff",night:"#101d30"};
  const escape=v=>String(v).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
  const f=v=>Number(v).toFixed(2), clamp=v=>Math.max(0,Math.min(1,v)), mix=(a,b,t)=>a+(b-a)*t;
  function ease(t,a,b){const k=clamp((t-a)/(b-a));return k*k*(3-2*k);}
  const box=(x,y,w,h,fill="none",stroke="none",r=0,sw=1)=>'<rect x="'+f(x)+'" y="'+f(y)+'" width="'+f(w)+'" height="'+f(h)+'" rx="'+f(r)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>';
  const line=(x,y,xx,yy,col,sw=2,dash="")=>'<line x1="'+f(x)+'" y1="'+f(y)+'" x2="'+f(xx)+'" y2="'+f(yy)+'" stroke="'+col+'" stroke-width="'+sw+'" stroke-linecap="round"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
  const dot=(x,y,r,fill,stroke="none",sw=1)=>'<circle cx="'+f(x)+'" cy="'+f(y)+'" r="'+f(r)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>';
  const group=(s,t=1)=>t<=0?"":'<g opacity="'+f(clamp(t))+'">'+s+'</g>';
  function type(x,y,s,size,color=C.ink,o={}){
    return '<text x="'+f(x)+'" y="'+f(y)+'" font-size="'+size+'" fill="'+color+'" font-weight="'+(o.w||520)+'" text-anchor="'+(o.a||"start")+'" letter-spacing="'+(o.s||0)+'"'+(o.m?' class="mono"':'')+'>'+escape(s)+'</text>';
  }
  const eyebrow=(x,y,s,c=C.muted,size=18)=>type(x,y,s,size,c,{w:650,s:1.7});
  const mono=(x,y,s,size,c=C.ink,align="start")=>type(x,y,s,size,c,{w:660,a:align,m:true});
  function piece(ch,x,y,h){if(!ch)return "";const id=(ch===ch.toUpperCase()?"white-":"black-")+ch.toUpperCase(),w=h*6/7;return '<use href="#'+id+'" x="'+f(x-w/2)+'" y="'+f(y-h/2)+'" width="'+f(w)+'" height="'+f(h)+'"/>';}
  const files="abcdefgh",unit=69,ox=164,oy=299, boardCache=new Map();
  function square(s){return [ox+(files.indexOf(s[0])+.5)*unit,oy+(8-Number(s[1])+.5)*unit];}
  function decode(fen){const p={};fen.split(" ")[0].split("/").forEach((rank,i)=>{let file=0;for(const ch of rank){if(/\d/.test(ch))file+=Number(ch);else p[files[file++]+(8-i)]=ch;}});return p;}
  function after(pos,move){const out={...pos},from=move.slice(0,2),to=move.slice(2);out[to]=out[from];delete out[from];return out;}
  let grid=box(ox-10,oy-10,8*unit+20,8*unit+20,"#111f30","#546b80",4);
  for(let row=0;row<8;row++)for(let col=0;col<8;col++){
    grid+=box(ox+col*unit,oy+row*unit,unit,unit,(col+row)%2?"#587584":"#cbdbda");
    if(!col)grid+=type(ox-27,oy+unit*(row+.60),8-row,18,C.muted,{a:"middle",m:true});
    if(row===7)grid+=type(ox+unit*(col+.5),oy+8*unit+34,files[col],18,C.muted,{a:"middle",m:true});
  }
  function mark(s,c,t){const [x,y]=square(s),a=unit/2;return group(group(box(x-a+2,y-a+2,unit-4,unit-4,c,"none",3),.29)+box(x-a+3,y-a+3,unit-6,unit-6,"none",c,2,3.6)+dot(x+a-8,y-a+8,3.2,c),t);}
  function beam(from,to,color,t=1,elbow=false){
    if(t<=0)return "";
    const a=square(from),b=square(to),mid=elbow?(Math.abs(a[0]-b[0])>=Math.abs(a[1]-b[1])?[b[0],a[1]]:[a[0],b[1]]):null;
    const chain=mid?[a,mid,b]:[a,b],lens=chain.slice(1).map((p,i)=>Math.hypot(p[0]-chain[i][0],p[1]-chain[i][1]));
    let consumed=0,limit=t*lens.reduce((l,n)=>l+n,0),path="",last=a,ux=0,uy=0;
    for(let i=0;i<lens.length;i++){
      const u=chain[i],v=chain[i+1],ratio=clamp((limit-consumed)/lens[i]);if(ratio<=0)break;
      ux=(v[0]-u[0])/lens[i];uy=(v[1]-u[1])/lens[i];
      const end=[mix(u[0],v[0],ratio),mix(u[1],v[1],ratio)];
      if(i===lens.length-1&&ratio>.99){end[0]-=ux*15;end[1]-=uy*15;}
      path+=(i?"":"M"+f(a[0]+ux*14)+" "+f(a[1]+uy*14))+" L"+f(end[0])+" "+f(end[1]);last=end;consumed+=lens[i];
    }
    const [x,y]=last;
    return '<path d="'+path+'" fill="none" stroke="#173044" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="'+path+'" fill="none" stroke="'+color+'" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>'+(t>.25?'<path d="M'+f(x-10*ux-7*uy)+' '+f(y-10*uy+7*ux)+' L'+f(x)+' '+f(y)+' L'+f(x-10*ux+7*uy)+' '+f(y-10*uy-7*ux)+'" fill="none" stroke="'+color+'" stroke-width="4.2" stroke-linejoin="round"/>':"");
  }
  function board(view){
    const {fen,title,caption}=view;if(!boardCache.has(fen))boardCache.set(fen,decode(fen));
    const pos=(view.played||[]).reduce(after,boardCache.get(fen)),m=view.move,t=m?clamp(m.t):0;
    const from=m?.uci.slice(0,2),to=m?.uci.slice(2), overlay=(view.marks||[]).map(args=>mark(...args)).join("");
    let men="";for(const [s,ch] of Object.entries(pos)){if(s===from)continue;const [x,y]=square(s);men+=group(piece(ch,x,y,unit*.90),s===to?1-ease(t,.47,.98):1);}
    if(m){const a=square(from),b=square(to);men+=piece(pos[from],mix(a[0],b[0],t),mix(a[1],b[1],t)-Math.sin(Math.PI*t)*13,unit*(.90+.045*Math.sin(Math.PI*t)));}
    const arrows=(view.beams||[]).map(a=>beam(...a)).join("");
    return box(69,208,744,737,"url(#panel)",C.line,18)+eyebrow(111,256,title,C.cyan,18)+type(770,256,view.turn||"",20,C.soft,{a:"end",m:true})+grid+overlay+men+arrows+type(439,915,caption,22,C.soft,{a:"middle"});
  }
  function panel(kicker,side=""){
    return box(854,208,997,737,"url(#panel)",C.line,18)+eyebrow(903,257,kicker,C.teal)+type(1804,257,side,19,C.muted,{a:"end",m:true})+line(903,281,1804,281,C.line,1);
  }
  function note(x,y,s,c=C.soft){return dot(x+5,y-7,4,c)+type(x+22,y,s,22,c);}
  function branch(x,y,w,title,detail,c=C.teal,active=1){return group(box(x,y,w,103,"#17293d",c,10,1.4)+box(x+2,y+16,4,71,c,"none",2)+type(x+25,y+42,title,30,C.ink,{w:650})+type(x+25,y+78,detail,23,C.soft),active);}
  window.E10={C,f,escape,clamp,mix,ease,box,line,dot,group,type,eyebrow,mono,piece,square,board,panel,note,branch};
})();
