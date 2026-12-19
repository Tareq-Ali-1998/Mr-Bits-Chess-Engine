(function panels() {
  "use strict";
  const {C,ease,signed,text,label,rectangle,line,circle,layer,icons,pill,boardDiagram}=window.Ep04Drawing;
  const toyBefore="r2qkbnr/ppp2ppp/2np4/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R";
  const nativeAfter="r2qkbnr/ppp2ppp/2np4/4N3/2B1P1b1/2N5/PPPP1PPP/R1BQK2R";
  const head=(y,word,color=C.cyan)=>label(1340,y,word,color,18);
  const at=(y,word,size=30,color=C.ink)=>text(1340,y,word,size,color,{weight:580});
  const big=(y,value,color=C.ink,size=70)=>text(1335,y,value,size,color,{weight:680,mono:true});
  const row=(y,key,val,color=C.ink)=>label(1340,y,key,C.muted,18)+text(1790,y+2,val,31,color,{weight:600,anchor:"end",mono:true});
  const sep=y=>line(1340,y,1790,y,C.line,1.3);
  const paper=(s)=>rectangle(1287,250,561,665,"url(#panel)",C.line,20)+s;
  const foot=(y,strings,color=C.muted)=>strings.map((s,i)=>text(1340,y+i*43,s,25,color,{weight:490})).join("");
  const chip=(x,y,letter,on,tint=C.cyan)=>rectangle(x,y,85,67,on?"url(#decision)":"#122036",on?tint:C.line,12)+text(x+42.5,y+46,letter,35,on?tint:C.muted,{mono:true,weight:750,anchor:"middle"});
  function choiceOrder(y,ids,n=3) {
    return ids.map((id,i)=>chip(1340+i*155,y,id,i<n)+((i<2)?text(1456+i*155,y+45,"→",31,C.dim):"")).join("");
  }
  function ruler(y,alpha,beta,active,interpolate=1) {
    const x=1345,w=438,coord=n=>x+(n+40)/120*w;
    let r=line(x,y,x+w,y,C.line,5);
    for(const n of [-40,0,40,80]) {
      r+=line(coord(n),y-6,coord(n),y+8,C.dim,2)+label(coord(n),y+39,n===0?"0":signed(n),C.dim,15,"middle");
    }
    if(alpha!==null) {
      const dx=coord(alpha);
      r+=line(dx,y-16,dx,y+18,C.cyan,3)+circle(dx,y,7,C.cyan)+text(dx,y+83,"α "+signed(alpha),20,C.cyan,{mono:true,weight:700,anchor:"middle"});
    }
    if(beta!==null) {
      const dx=coord(beta),dy=y-54;
      r+=line(dx,dy+11,dx,y+11,C.gold,3)+circle(dx,y,7,C.gold)+text(dx,dy,"β "+signed(beta),21,C.gold,{mono:true,weight:700,anchor:"middle"});
    }
    if(active && beta!==null && alpha!==null) r+=line(coord(beta),y-7,coord(beta)+(coord(alpha)-coord(beta))*interpolate,y-7,C.pink,4);
    return r;
  }

  function side(s,index,b,p) {
    let content="";
    if(index===0) {
      if(b===0) content=head(317,"ONE QUESTION")+at(425,"Would you switch",42)+at(483,"to another move?",42)+sep(544)+foot(631,["What if Black already","has a strong reply?"])+pill(1337,790,343,"WHITE TO MOVE",C.cyan);
      if(b===1) content=head(317,"TWO TURNS")+icons("white-K",1337,365,79)+at(520,"White chooses a move.",29)+sep(563)+icons("black-K",1337,605,79)+at(764,"Black chooses the reply.",29);
      if(b===2) content=head(317,"SCORE FROM WHITE’S SIDE")+icons("white-P",1329,374,104)+big(581,"+100",C.cyan,94)+at(642,"One pawn unit",37)+sep(702)+row(764,"POSITIVE","White",C.teal)+row(823,"NEGATIVE","Black",C.violet);
      if(b===3) content=head(317,"DEPTH LIMIT")+big(467,"3 × 2",C.ink,78)+at(546,"Moves × replies",30)+sep(626)+big(747,"6",C.violet,85)+at(812,"Possible leaf evaluations",29);
    }
    if(index===1) {
      const read1=s.visited.includes("A1"),read2=s.visited.includes("A2");
      content=head(317,"INSIDE MOVE A")+at(400,"Black’s replies",39)+sep(445)
        +row(530,"A1",read1?"+30":"covered",read1?C.teal:C.dim)+sep(572)
        +row(643,"A2",read2?"+50":"covered",read2?C.teal:C.dim)+sep(693);
      if(b===0) content+=foot(765,["White picked the branch.","Black picks the endpoint."]);
      if(b===1) content+=foot(766,["One known reply puts","a ceiling on move A."]);
      if(b===2) content+=foot(767,["Black prefers the smaller","score on White’s scale."]);
      if(b===3) content+=big(795,s.scores.A?"min = +30":"min (30, 50)",s.scores.A?C.teal:C.muted,55)+head(854,"EXACT AFTER BOTH REPLIES",C.teal);
    }
    if(index===2||index===3 || (index===4&&b<=1)) {
      const alpha=s.alpha,beta=s.beta;
      content=head(318,"THE SEARCH WINDOW")+row(416,"WHITE’S FLOOR  α",alpha===null?"open":signed(alpha),C.cyan)
        +sep(455)+row(525,"BLACK’S CEILING  β",beta===null?"open":signed(beta),C.gold);
      if(index===2&&b===0) content+=foot(641,["Move A can deliver +30.","Carry it to White’s fork."])+pill(1339,790,237,"RETURN FROM A",C.teal);
      else if(index===3&&b<=1) content+=foot(650,b===0?["A is still available.","Black can choose B1."]:["B ≤ +10.","A lower hidden score","can only help Black."],b===1?C.gold:C.muted);
      else if(index===3&&b===3) content+=big(698,"B ≤ +10",C.gold,61)+foot(790,["B’s exact minimum","is still unknown."]);
      else {
        content+=ruler(691,alpha,beta,index===3&&b===2,ease(p,.24,.43));
        const word=index===3&&b===2&&s.skipped.includes("B2")?"CUTOFF  ·  β ≤ α"
          :index===4&&b===0?(beta===null?"TEST MOVE C":"CONTINUE  ·  β > α"):index===4&&b===1?(s.visited.includes("C2")?"BOTH REPLIES KNOWN":"INSPECT SECOND REPLY")
          :b===1?"MARK THE FLOOR":b===2?"TEST MOVE B":"AWAIT NEXT REPLY";
        content+=pill(1338,821,400,word,index===3?C.pink:C.cyan);
      }
    }
    if(index===4&&b>=2 || index===7&&b===3) {
      const verify=index===4&&b===3 && s.reference;
      content=head(318,verify?"FULL-TREE CROSS-CHECK":"AT WHITE’S FORK",verify?C.violet:C.cyan)
        +row(426,"MOVE A","= +30",C.teal)+sep(469)
        +row(534,"MOVE B",verify?"= −80":"≤ +10",verify?C.violet:C.gold)+sep(577)
        +row(642,"MOVE C","= +45",C.teal)+sep(685);
      if(verify) content+=foot(766,["Same choice after","opening all six leaves."],C.violet);
      else content+=big(795,"C  +45",C.teal,68);
    }
    if(index===5) {
      if(b<3) content=head(318,"ROOT VISIT ORDER")+choiceOrder(378,["C","A","B"],b===0?0:b===1?1:3)+sep(508)
        +row(594,"FLOOR  α",s.alpha===null?"open":signed(s.alpha),C.cyan)+sep(647)
        +big(774,String(s.visited.length)+" / 6",C.teal,75)+head(835,"LEAVES EVALUATED",C.teal);
      else {
        content=head(318,"SAME SIX VALUES")+at(395,"Leaves evaluated",38);
        [["A B C",5,C.cyan],["C A B",4,C.teal],["B A C",s.visited.length,C.gold]].forEach(([names,count,tint],i)=>{
          const yy=480+i*107;
          content+=label(1340,yy,names,C.ink,23)+label(1790,yy,count+" / 6",tint,22,"end");
          for(let j=0;j<6;j++)content+=rectangle(1340+73*j,yy+17,63,16,j<count?tint:C.line,"none",4);
        });
        content+=pill(1340,813,399,"WINNER IN ALL ORDERS · C",C.teal);
      }
    }
    return paper(content);
  }

  function opening(p){
    const dissolve=ease(p,.51,.94),boardAlpha=1-dissolve;
    return layer(rectangle(179,289,952,601,"#0e1c31",C.line,17)
      +boardDiagram(toyBefore,220,333,467,[["f3",C.cyan],["g4",C.gold],["d1",C.violet]])
      +label(736,416,"EPISODE 03 POSITION",C.cyan,18)+text(736,493,"White to move",38,C.ink,{weight:650})
      +line(737,536,1079,536,C.line,1.3)+text(736,609,"The knight on f3",27)
      +text(736,654,"blocks the bishop’s",27)+text(736,699,"route to d1.",27)
      +label(736,803,"BEFORE Nf3xe5",C.muted,16),
      `opacity="${boardAlpha.toFixed(3)}" transform="translate(${(dissolve*230).toFixed(2)} ${(dissolve*140).toFixed(2)}) scale(${(1-.33*dissolve).toFixed(3)})"`);
  }
  return window.Ep04Panels={side,opening,toyBefore,nativeAfter};
})();
