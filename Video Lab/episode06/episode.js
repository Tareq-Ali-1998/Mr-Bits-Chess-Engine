(() => {
  "use strict";
  const {C,type,line,eyebrow,box,clamp,escape}=E6;
  const {ids,titles,draw}=E6Story;
  const $=id=>document.getElementById(id),view=$("picture"),selector=$("chapter"),scrub=$("scrub");
  const demo={duration_seconds:256,chapters:ids.map((id,i)=>({id,title:titles[i],start:i*64,duration:64,visual_beats:Array.from({length:4},(_,j)=>({offset:j*16,duration:16}))}))};
  const accents=[C.gold,C.teal,C.violet,C.cyan];
  let timeline,time=0,lastState,playing=false,previousMillis;
  const stamp=s=>Math.floor(s/60)+":"+String(Math.floor(s)%60).padStart(2,"0");
  function authoredTime(actual,marks) {
    let a=0,d=0;
    for(const m of [...marks||[],{actual:1,design:1}]) {
      if(actual<=m.actual)return d+(actual-a)*(m.design-d)/(m.actual-a);
      a=m.actual;d=m.design;
    }
    return 1;
  }
  function setEpisodeData(data=demo){
    if(!(data.duration_seconds>0)||data.chapters.length!==4)throw Error("Four measured episode-six chapters are required.");
    for(let i=0;i<4;i++){
      const ch=data.chapters[i];
      if(ch.id!==ids[i]||ch.visual_beats.length!==4)throw Error("Unexpected Episode 6 chapter or beat count.");
      for(const b of ch.visual_beats){let a=0,d=0;for(const k of b.motion_landmarks||[]){if(!(k.actual>a&&k.actual<1&&k.design>d&&k.design<1))throw Error("Unsorted Episode 6 landmarks.");a=k.actual;d=k.design;}}
    }
    timeline=data;scrub.max=data.duration_seconds;
    selector.innerHTML=data.chapters.map((c,i)=>'<option value="'+i+'">'+(i+1)+' · '+escape(c.title)+'</option>').join("");
    return {chapters:4,duration_seconds:data.duration_seconds};
  }
  function renderAt(input){
    time=Math.min(timeline.duration_seconds,Math.max(0,Number(input)||0));
    let ci=0,bi=0;timeline.chapters.forEach((c,i)=>{if(c.start<=time+1e-8)ci=i;});
    const chapter=timeline.chapters[ci],local=time-chapter.start;
    chapter.visual_beats.forEach((b,i)=>{if(b.offset<=local+1e-8)bi=i;});
    const beat=chapter.visual_beats[bi],actual=clamp((local-beat.offset)/beat.duration),p=authoredTime(actual,beat.motion_landmarks);
    const scene=draw(ci,bi,p),accent=accents[ci];
    const name=eyebrow(143,63,chapter.title.toUpperCase(),C.muted,18);
    let header=line(70,57,121,57,accent,4)+name+type(1848,64,"MR. BITS   /   EPISODE 06",19,C.soft,{a:"end",w:630,m:true,s:1.1})
      +type(68,158,scene.heading,66,C.ink,{w:710,s:-1.9});
    const footer=line(71,963,1850,963,C.line,1)+eyebrow(72,1015,scene.foot,accent,16)
      +type(1848,1015,String(ci+1).padStart(2,"0")+" / 04",20,C.muted,{a:"end",m:true,w:650})
      +box(72,1041,1777,3,"#2a3d52","none",1.5)+box(72,1041,1777*time/timeline.duration_seconds,3,accent,"none",1.5);
    view.innerHTML=header+scene.graphic+footer;
    scrub.value=time;selector.value=ci;$("time").value=stamp(time)+" / "+stamp(timeline.duration_seconds);
    lastState={time,chapterId:chapter.id,chapterIndex:ci,beatIndex:bi,beatProgress:actual,designProgress:p,...scene.state};
    return lastState;
  }
  function frame(now) {
    if(!playing||window.__CAPTURE_MODE__)return;
    if(previousMillis!==null)renderAt(time+(now-previousMillis)/1000);
    previousMillis=now;
    if(time>=timeline.duration_seconds){playing=false;$("play").textContent="Play animation";}else requestAnimationFrame(frame);
  }
  $("play").onclick=()=>{
    if(window.__CAPTURE_MODE__)return;
    if(!playing&&time>=timeline.duration_seconds)renderAt(0);
    playing=!playing;previousMillis=null;$("play").textContent=playing?"Pause":"Play animation";if(playing)requestAnimationFrame(frame);
  };
  scrub.oninput=()=>renderAt(Number(scrub.value));selector.onchange=()=>renderAt(timeline.chapters[Number(selector.value)].start);
  window.setEpisodeData=setEpisodeData;window.renderAt=renderAt;
  window.MrBitsEpisode={version:"episode06-check-and-horizon",getTimeline:()=>timeline,getState:()=>lastState,stageSize:[1920,1080]};
  setEpisodeData(demo);renderAt(0);
})();
