(() => {
  "use strict";
  const {C,ease,box,line,dot,group,type,eyebrow,mono,panel}=E7;
  const {left,title,cell,caption,dial,bar}=E7Clock;
  function history(p,complete=false){
    const prev=complete?1:ease(p,.27,.43),last=complete?1:ease(p,.43,.62);
    let s=left()+eyebrow(110,255,"TEACHING CLOCK",C.cyan,17)
      +type(110,362,"Two completed iterations",43,C.ink,{w:680,s:-.7})
      +type(111,414,"Elapsed time for each pass",25,C.soft);
    for (const [i,ms,name,tint,alpha] of [[0,20,"Previous",C.violet,prev],[1,80,"Latest",C.gold,last]]) {
      const x=125,y=521+i*135,w=532;
      s+=group(eyebrow(x,y,name.toUpperCase(),tint,17)+mono(740,y+1,ms+" ms",27,C.ink,"end")
        +box(x,y+22,w,28,"#122438",C.line,4)+box(x+1,y+23,w*ms/80*alpha,26,tint,"none",3),alpha);
    }
    return s+line(111,782,766,782,C.line,1)+type(111,848,"Example durations, in milliseconds",24,C.muted);
  }
  function forecast(b,p){
    let s=panel("FORECAST THE NEXT TWO PLIES","Illustrative timing"),l;
    if(b===0){
      l=history(p);s+=title("Can the next pass fit?")
        +cell(904,429,897,132,"WORKER BUDGET","1,000 ms",C.cyan,ease(p,.05,.25),50)
        +group(type(909,670,"What did the last pass cost?",32,C.ink,{w:630}),ease(p,.33,.53))
        +group(type(909,735,"How fast did the work grow?",32,C.ink,{w:630}),ease(p,.56,.76))
        +caption(860,"These clock readings illustrate the admission rule.");
    }else if(b===1){
      l=history(p,true);s+=title("Build the estimate.")
        +group(eyebrow(905,441,"RECENT GROWTH",C.violet)+mono(1795,451,"80 ÷ 20 = 4×",38,C.ink,"end"),ease(p,.08,.28))
        +group(eyebrow(905,537,"NEXT PASS",C.gold)+mono(1795,546,"80 × 4 = 320 ms",38,C.ink,"end"),ease(p,.30,.46))
        +group(eyebrow(905,634,"SAFETY MARGIN",C.cyan)+mono(1795,644,"320 × 1.25 = 400 ms",37,C.ink,"end"),ease(p,.48,.67))
        +group(box(902,718,899,107,"#173743",C.teal,10)+eyebrow(928,762,"INCLUDING RESERVE",C.teal,17)
          +mono(1767,789,"400 + 5 = 405 ms",36,C.teal,"end"),ease(p,.70,.84));
    }else if(b===2){
      const turn=ease(p,.53,.65),spent=Math.round(500+100*turn),second=turn>.99;
      l=dial(spent);s+=title("Compare with the time left.")
        +bar(454,"ESTIMATE + RESERVE",405,550,C.gold,ease(p,.025,.2))
        +bar(585,"REMAINING",1000-spent,550,C.cyan,ease(p,.13,.28));
      const active=turn>0 && !second?.35:1;
      s+=group(box(903,676,898,110,second?"#3b2b33":"#153c3b",second?C.red:C.teal,10)
        +mono(930,747,second?"400 < 405":"500 ≥ 405",42,second?C.red:C.teal)
        +type(1767,746,second?"Hold depth":"Start next pass",32,C.ink,{a:"end",w:650}),ease(p,.29,.43)*active*(second?ease(p,.68,.79):1))
        +caption(864,"Both examples are still below the 80% start limit.");
    }else{
      l=dial(Math.round(600+200*ease(p,.05,.31)));s+=title("Two more clock rules.")
        +cell(903,416,899,143,"SOFT START LIMIT","80% of the budget",C.gold,ease(p,.04,.31),41)
        +group(type(906,614,"At 800 ms elapsed, hold the saved answer.",29,C.soft),ease(p,.26,.44))
        +cell(903,678,899,132,"FIRST GROWTH ESTIMATE","16×",C.violet,ease(p,.52,.78),42)
        +group(caption(867,"Later growth estimates are bounded between 2× and 64×."),ease(p,.80,.91));
    }
    return {graphic:l+s,state:{clockExample:true,beat:b}};
  }
  window.E7Forecast=forecast;
})();
