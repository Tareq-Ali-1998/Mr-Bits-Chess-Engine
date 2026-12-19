(function playEpisode() {
  "use strict";
  const {C,safe,f,clamp,ease,signed,text,label,rectangle,line,circle,layer,tree}=window.Ep04Drawing;
  const {chapters,captions,sample}=window.Episode04Trace;
  const {side,opening}=window.Ep04Panels;
  const {kernel,native,width}=window.Ep04Source;
  const picture=document.getElementById("picture");
  const scrub=document.getElementById("scrub"),select=document.getElementById("chapter"),time=document.getElementById("time");
  const guide=[
    ["Can White decide with a reply still hidden?","Follow a choice from White’s side."],
    ["Give White three choices.","Each move A, B or C gives Black two replies."],
    ["Use one scale for the entire tree.","Higher values favor White. Lower values favor Black."],
    ["How many leaves must White open?","Six endpoints are available in this teaching tree."]
  ];
  const neutral={
    "1.1":["What can Black’s first reply establish?","Follow one leaf score back toward the fork."],
    "1.2":["Who gets to choose between these endings?","Both reply scores use White’s perspective."],
    "1.3":["Put a value on the entire move.","The smaller of these two replies is Black’s choice."],
    "2.0":["Return to White’s choice.","The first move supplies a known alternative."],
    "2.1":["Mark White’s floor.","This marker carries information from the parent."],
    "3.0":["Turn over the first reply under B.","Keep White’s established floor in view."],
    "3.1":["What can Black guarantee here?","A second reply could strengthen Black’s choice."],
    "3.2":["Compare the ceiling with the floor.","The current branch and the parent answer different questions."],
    "3.3":["What can White write next to B?","Carry only what the visited reply established."],
    "4.0":["Open move C.","Compare the first reply with White’s floor."],
    "4.1":["Check Black’s remaining reply.","A complete set of replies can settle C’s value."],
    "4.2":["Which move should White choose?","Compare the three branches using what the search has learned."],
    "4.3":["Turn over the last card to check.","Open the skipped leaf in a separate full-tree calculation."],
    "5.1":["Visit C before its competitors.","This return establishes White’s first floor for this pass."],
    "5.2":["Now test A and B.","Carry the floor from C into both of the remaining branches."],
    "6.3":["Run the original kernel on the board.","Use a single position to compare two search orders."],
    "7.0":["Change the order and run the kernel again.","Hold the board, selected moves, depth and scoring code fixed."]
  };
  function copy(index,beat,p) {
    const base=index===0?guide[beat]:(neutral[index+"."+beat]||captions[index][beat]);
    if(index===6&&beat===3 && p<.22) return ["How does the root record a score?","Its move record includes whether the result improved the incoming bound."];
    return base;
  }
  function timeLabel(t) {
    const n=Math.floor(Math.max(0,t));
    return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
  }
  function designTime(actual,marks) {
    let a0=0,d0=0;
    for(const m of [...(marks||[]),{actual:1,design:1}]) {
      if(actual<=m.actual) return d0+(m.design-d0)*(actual-a0)/(m.actual-a0);
      a0=m.actual;d0=m.design;
    }
    return 1;
  }
  let data,metadata,currentTime=0,playing=false,clock=0;
  const placeholder={
    chapters:chapters.map(([id,title],i)=>({id,title,start:i*70,duration:70,visual_beats:[0,1,2,3].map(j=>({offset:j*17.5,duration:17.5}))})),
    duration_seconds:560
  };
  function setEpisodeData(input) {
    data=input||placeholder;
    for(const [index,c] of data.chapters.entries()) {
      if(c.id!==chapters[index][0]||c.visual_beats.length!==4) throw Error("Episode 4 requires its measured eight-chapter, four-beat storyboard");
      for(const b of c.visual_beats) {
        let a=0,d=0;
        for(const m of b.motion_landmarks||[]) {
          if(!(m.actual>a&&m.actual<1&&m.design>d&&m.design<1)) throw Error("Unordered beat motion landmarks");
          a=m.actual;d=m.design;
        }
      }
    }
    scrub.max=data.duration_seconds;
    select.innerHTML=data.chapters.map((c,i)=>`<option value="${i}">${i+1} · ${safe(c.title)}</option>`).join("");
    return {chapters:data.chapters.length,duration_seconds:data.duration_seconds};
  }
  function renderAt(input) {
    const t=Math.max(0,Math.min(Number(input)||0,data.duration_seconds));
    let index=0;
    data.chapters.forEach((c,j)=>{if(c.start<=t+1e-8)index=j;});
    const chapter=data.chapters[index],local=t-chapter.start;
    let b=0;
    chapter.visual_beats.forEach((beat,j)=>{if(beat.offset<=local+1e-8)b=j;});
    const beat=chapter.visual_beats[b],actual=clamp((local-beat.offset)/beat.duration),p=designTime(actual,beat.motion_landmarks);
    const isNative=(index===6&&b===3&&p>=.22)||(index===7&&b===0);
    const isKernel=index===6&&b<3, limits=index===7&&(b===1||b===2),flag=index===6&&b===3&&p<.22;
    const s=sample(index,b,p);
    const lines=copy(index,b,p);
    const progress=t/data.duration_seconds;
    const nativeColor=isNative?C.violet:C.cyan;
    let frame=line(73,58,124,58,nativeColor,4)+label(141,64,chapter.title.toUpperCase(),C.muted,17)
      +text(1845,66,"MR. BITS",23,C.ink,{anchor:"end",weight:780,spacing:3})
      +text(70,155,lines[0],55,C.ink,{weight:720,spacing:-1.7})
      +text(73,211,lines[1],29,C.muted);
    if(isNative||flag) frame+=native(index===7,p);
    else if(isKernel)frame+=kernel(b,p);
    else if(limits)frame+=width(b,p);
    else {
      let tableau=tree(s,index,b,p);
      if(index===0&&b===0) {
        const mix=ease(p,.51,.94);
        tableau=layer(tableau,`opacity="${f(mix)}" transform="translate(${f(26*(1-mix))} 0)"`)+opening(p);
      }
      frame+=tableau+side(s,index,b,p);
    }
    let bottom=index===6||index===7&&b<3?"ORIGINAL KERNEL.CPP":"ILLUSTRATIVE TREE  /  WHITE’S PERSPECTIVE";
    if(isNative) bottom="MEASURED KERNEL TRACE  /  BLACK’S PERSPECTIVE";
    if(index===0&&b===0&&p<.7)bottom="POSITION FROM EPISODE 03  /  WHITE TO MOVE";
    if(index===4&&b===3)bottom="EXHAUSTIVE CHECK  /  SEPARATE FROM THE FIVE-LEAF SEARCH";
    frame+=line(73,960,1847,960,C.line,1)+label(74,1009,bottom,nativeColor,17)
      +label(1847,1009,String(index+1).padStart(2,"0")+" / 08",C.muted,16,"end")
      +line(73,1043,1847,1043,C.line,2)+line(73,1043,73+1774*progress,1043,nativeColor,3);
    picture.innerHTML=frame;
    currentTime=t;scrub.value=t;select.value=index;time.value=timeLabel(t)+" / "+timeLabel(data.duration_seconds);
    metadata={time:t,chapterId:chapter.id,chapterIndex:index,beatIndex:b,beatProgress:actual,designProgress:p,
      mode:isNative?"native":isKernel||flag||limits?"source":"teaching",
      leafVisits:isNative||isKernel||flag||limits?null:s.visited.slice(),
      skipped:isNative||isKernel||flag||limits?null:s.skipped.slice(),
      displayedReferenceLeaf:index===4&&b===3&&s.reference,
      nativeLeafCount:isNative?(index===7?(p>=.49?43:null):(p>=.76?109:null)):null,
      nativeSelectedScore:isNative&&p>=(index===7?.83:.90)?415:null
    };
    return metadata;
  }
  window.setEpisodeData=setEpisodeData;window.renderAt=renderAt;
  window.MrBitsEpisode={version:"episode04-alpha-beta",getTimeline:()=>data,getState:()=>metadata,stageSize:[1920,1080]};
  function tick(now) {
    if(!playing || window.__CAPTURE_MODE__)return;
    if(clock) renderAt(Math.min(data.duration_seconds,currentTime+(now-clock)/1000));
    clock=now;
    if(currentTime>=data.duration_seconds){playing=false;document.getElementById("play").textContent="Play animation";}
    else requestAnimationFrame(tick);
  }
  document.getElementById("play").onclick=()=>{
    if(window.__CAPTURE_MODE__)return;
    if(!playing&&currentTime>=data.duration_seconds) renderAt(0);
    playing=!playing;clock=0;document.getElementById("play").textContent=playing?"Pause":"Play animation";if(playing)requestAnimationFrame(tick);
  };
  scrub.oninput=()=>renderAt(Number(scrub.value));select.onchange=()=>renderAt(data.chapters[Number(select.value)].start);
  setEpisodeData(placeholder);renderAt(0);
})();
