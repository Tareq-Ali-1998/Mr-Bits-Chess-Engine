(function runOrderDesk(){
  "use strict";
  const {C,esc,clamp,line,rect,text,label}=window.E5Draw;
  const {ids,titles,scenes}=window.E5Panels;
  const picture=document.querySelector("#picture"),scrub=document.querySelector("#scrub"),select=document.querySelector("#chapter"),time=document.querySelector("#time"),button=document.querySelector("#play");
  const preview={chapters:ids.map((id,i)=>({id,title:titles[i],start:i*72,duration:72,visual_beats:[0,1,2,3].map(j=>({offset:j*18,duration:18}))})),duration_seconds:ids.length*72};
  let data,metadata,current=0,clock=null,playing=false;
  function stamp(t){const n=Math.floor(Math.max(0,t));return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");}
  function designTime(actual,marks){
    let a=0,d=0;
    for(const m of [...(marks||[]),{actual:1,design:1}]){
      if(actual<=m.actual)return d+(actual-a)*(m.design-d)/(m.actual-a);
      a=m.actual;d=m.design;
    }
    return 1;
  }
  function setEpisodeData(input){
    const source=input||preview;
    if(source.chapters.length!==ids.length)throw Error("Episode 05 needs six chapters");
    source.chapters.forEach((ch,i)=>{
      if(ch.id!==ids[i]||ch.visual_beats.length!==4)throw Error("Unexpected Episode 05 storyboard at "+i);
      for(const b of ch.visual_beats){
        let a=0,d=0;
        for(const m of b.motion_landmarks||[]){
          if(!(m.actual>a&&m.actual<1&&m.design>d&&m.design<1))throw Error("Invalid motion landmark");
          a=m.actual;d=m.design;
        }
      }
    });
    data=source;scrub.max=data.duration_seconds;
    select.innerHTML=data.chapters.map((ch,i)=>'<option value="'+i+'">'+(i+1)+' · '+esc(ch.title)+'</option>').join("");
    return {chapters:ids.length,duration_seconds:data.duration_seconds};
  }
  function renderAt(input){
    const t=Math.min(data.duration_seconds,Math.max(0,Number(input)||0));
    let i=0,b=0;
    data.chapters.forEach((ch,j)=>{if(ch.start<=t+1e-8)i=j;});
    const chapter=data.chapters[i],local=t-chapter.start;
    chapter.visual_beats.forEach((beat,j)=>{if(beat.offset<=local+1e-8)b=j;});
    const beat=chapter.visual_beats[b],actual=clamp((local-beat.offset)/beat.duration),p=designTime(actual,beat.motion_landmarks);
    const scene=scenes(i,b,p);
    const accent=[C.cyan,C.gold,C.mint,C.violet,C.rose,C.cyan][i];
    let head=line(74,58,128,58,accent,4)+label(147,64,chapter.title.toUpperCase(),C.muted,17)
      +label(1846,65,"MR. BITS   /   05",C.ink,19,"end")
      +text(70,148,scene.heading,55,C.ink,{w:710,s:-1.4})+text(73,202,scene.sub,28,C.soft);
    const page=String(i+1).padStart(2,"0")+" / 06";
    let foot=line(73,952,1848,952,C.line,1)+label(74,1004,scene.foot,accent,17)+label(1846,1004,page,C.muted,16,"end")
      +rect(73,1034,1774,3,"#283a52","none",1.5)+rect(73,1034,1774*t/data.duration_seconds,3,accent,"none",1.5);
    picture.innerHTML=head+scene.board+scene.panel+foot;
    current=t;scrub.value=t;select.value=i;time.value=stamp(t)+" / "+stamp(data.duration_seconds);
    metadata={time:t,chapterId:chapter.id,chapterIndex:i,beatIndex:b,beatProgress:actual,designProgress:p,mode:scene.mode,shown:scene.shown};
    return metadata;
  }
  window.setEpisodeData=setEpisodeData;window.renderAt=renderAt;
  window.MrBitsEpisode={version:"episode05-move-ordering",getTimeline:()=>data,getState:()=>metadata,stageSize:[1920,1080]};
  function tick(now){
    if(!playing||window.__CAPTURE_MODE__)return;
    if(clock!==null)renderAt(Math.min(data.duration_seconds,current+(now-clock)/1000));
    clock=now;
    if(current>=data.duration_seconds){playing=false;button.textContent="Play animation";}
    else requestAnimationFrame(tick);
  }
  button.onclick=()=>{
    if(window.__CAPTURE_MODE__)return;
    if(!playing&&current>=data.duration_seconds)renderAt(0);
    playing=!playing;clock=null;button.textContent=playing?"Pause":"Play animation";if(playing)requestAnimationFrame(tick);
  };
  scrub.oninput=()=>renderAt(Number(scrub.value));select.onchange=()=>renderAt(data.chapters[Number(select.value)].start);
  setEpisodeData(preview);renderAt(0);
})();
