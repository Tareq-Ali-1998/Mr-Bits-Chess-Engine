(() => {
  "use strict";
  const {C,f,ease,clamp,mix,box,line,dot,group,type,eyebrow,mono}=E7;
  const left=()=>box(69,208,744,737,"url(#panel)",C.line,18);
  const title=(value)=>type(903,365,value,38,C.ink,{w:660,s:-.55});
  function cell(x,y,w,h,head,value,c,alpha=1,size=45) {
    return group(box(x,y,w,h,"#142638",C.line,9)+eyebrow(x+21,y+31,head,c,16)
      +mono(x+21,y+h-24,value,size,c),alpha);
  }
  function record(y,depth,move,score,caption,color,alpha=1) {
    return group(box(902,y,901,117,"#152b3b",color,10,1.8)+box(904,y+12,5,93,color,"none",2)
      +eyebrow(928,y+35,"DEPTH "+depth,color,18)+mono(929,y+86,move,37,C.ink)
      +type(1171,y+82,caption,22,C.soft)+mono(1774,y+78,score,32,color,"end"),alpha);
  }
  function caption(y,value,c=C.muted){return dot(911,y-7,4,c)+type(929,y,value,21,c);}
  function dial(elapsed,limit=1000,legend="ILLUSTRATIVE WORKER BUDGET") {
    const cx=441,cy=543,r=194;
    const ang=k=>(135+270*k)*Math.PI/180;
    const point=(k,rad)=>[cx+Math.cos(ang(k))*rad,cy+Math.sin(ang(k))*rad];
    function arc(stop,color,width){
      if(stop<=0)return "";
      const a=point(0,r),b=point(stop,r);
      return '<path d="M'+f(a[0])+' '+f(a[1])+' A'+r+' '+r+' 0 '+(stop>2/3?1:0)+' 1 '+f(b[0])+' '+f(b[1])+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round"/>';
    }
    const fraction=clamp(elapsed/limit),warning=fraction>=.8?C.gold:C.cyan;
    let s=left()+eyebrow(110,255,legend,C.cyan,17)+arc(1,"#2c4557",14)+arc(fraction,warning,14);
    for(let i=0;i<=20;i++) {
      const a=point(i/20,r+16),b=point(i/20,r+((i%5===0)?32:24));
      s+=line(...a,...b,i===16?C.gold:C.dim,i===16?4:2);
    }
    const needle=point(fraction,r),p80=point(.8,r+45);
    s+=dot(...needle,8,warning)+type(p80[0]+14,p80[1]+6,"80%",18,C.gold,{m:true,w:650});
    s+=eyebrow(386,490,"ELAPSED",C.muted,17)
      +mono(cx,566,Math.round(elapsed)+" ms",58,C.ink,"middle")
      +type(cx,614,"of "+limit.toLocaleString("en-US")+" ms",27,C.soft,{a:"middle",m:true})
      +line(145,767,735,767,C.line,1)+eyebrow(153,825,"TIME LEFT",C.muted,17)
      +mono(727,844,Math.max(0,Math.round(limit-elapsed))+" ms",49,C.teal,"end");
    return s;
  }
  function bar(y,name,amount,max,color,anim=1) {
    const w=858;
    return eyebrow(904,y,name,color,17)+mono(1797,y+1,Math.round(amount)+" ms",25,C.ink,"end")
      +box(905,y+19,w,22,"#112032",C.line,4)+box(906,y+20,Math.max(0,(w-2)*Math.min(1,amount/max)*anim),20,color,"none",3);
  }
  function lane(y,depth,names,done,tag,accent=C.teal) {
    let s=eyebrow(906,y,"DEPTH "+depth,C.soft)+type(1798,y,tag,20,accent,{a:"end",m:true,w:600});
    const count=names.length, width=884/count;
    names.forEach((name,i)=>{
      const fill=clamp(done-i),x=905+i*width;
      s+=box(x,y+17,width-12,71,"#112132",C.line,7);
      if(fill>0)s+=box(x+2,y+20,(width-16)*fill,65,fill>.99?"#244c4c":"#41423c","none",5);
      s+=mono(x+(width-12)/2,y+64,name,25,fill>.99?accent:C.soft,"middle");
    });
    return s;
  }
  window.E7Clock={left,title,cell,record,caption,dial,bar,lane};
})();
