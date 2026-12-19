(() => {
  "use strict";
  const {C,ease,clamp,mix,f,box,line,dot,group,type,eyebrow,mono,piece,board,panel,branch}=E7;
  const {left,title,cell,record,caption,lane}=E7Clock;
  const ids=["01_clock","02_iteration","03_forecast","04_answer"];
  const titles=["A move before the flag","Two completed answers","Can another pass fit?","What survives the clock"];
  const fen="r2qkbnr/ppp2ppp/2np4/4N3/2B1P1b1/2N5/PPPP1PPP/R1BQK2R b KQkq - 0 5";
  const bishop="g4d1",knight="c6e5";
  const view=(heading="AFTER 5. Nxe5",caption="Black to play.")=>({fen,played:[],marks:[],beams:[],title:heading,turn:"Black to move",caption});
  function path(v,uci,color,t=1){
    const from=uci.slice(0,2),to=uci.slice(2);
    v.marks.push([from,color,t],[to,color,t]);
    v.beams.push([from,to,color,t,uci===knight]);
  }
  function move(v,uci,t){
    if(t<=0)return;
    if(t>=1){v.played.push(uci);v.turn="White to move";}
    else v.move={uci,t};
  }
  function candidates(y,number,count,a=1){
    let s="";
    for(let i=0;i<count;i++){
      const x=914+(i%14)*33,yy=y+Math.floor(i/14)*34;
      s+=box(x,yy,18,18,i<number?C.teal:"#435367","none",4);
    }
    return group(s,a);
  }
  function routeTag(y,symbol,san,note,from,to,col,a){
    return group(box(905,y,898,92,"#182d42",C.line,9)+piece(symbol,950,y+46,57)
      +mono(1015,y+56,san,33,col)+type(1240,y+55,note,26,C.soft)+mono(1776,y+56,from+" → "+to,23,col,"end"),a);
  }
  function opening(b,p){
    const v=view(),s0=panel("THE WORKER'S DECISION","v3.0");
    let s=s0;
    if(b===0){
      const a=ease(p,.06,.28),n=ease(p,.30,.52);
      path(v,bishop,C.gold,a);path(v,knight,C.cyan,n);
      v.caption="Two captures from the same position.";
      s+=title("Two moves for Black.")
        +routeTag(425,"b","Bxd1","Bishop takes queen","g4","d1",C.gold,a)
        +routeTag(548,"n","Nxe5","Knight takes knight","c6","e5",C.cyan,n)
        +group(line(907,751,1787,751,C.line,7)+line(907,751,907+880*ease(p,.42,.74),751,C.gold,6)
          +line(1787,732,1787,770,C.red,3),ease(p,.45,.62))
        +group(type(909,836,"Time. Which answer can the worker send?",32,C.ink,{w:630}),ease(p,.7,.82));
    }else if(b===1){
      path(v,bishop,C.gold);path(v,knight,C.cyan);
      s+=title("The worker gets a list and a clock.")
        +candidates(444,2,41,ease(p,.10,.39))+group(mono(1581,515,"41",73,C.ink,"middle")+type(1579,562,"legal moves",26,C.soft,{a:"middle"}),ease(p,.20,.45))
        +group(branch(905,651,895,"Two highlighted moves","Each pass starts from this same board.",C.cyan),ease(p,.48,.69))
        +caption(865,"This fixture gives all 41 legal roots to one worker.");
      v.caption="Both highlighted moves belong to the larger list.";
    }else if(b===2){
      s+=title("Finish a pass. Keep its answer.")
        +lane(434,2,["Black move","White reply"],2*ease(p,.05,.44),"Ordinary search horizon")
        +group(branch(903,640,898,"Completed depth 2","Save its best move and score together.",C.teal),ease(p,.39,.58))
        +group(caption(863,"A ply is one move by one side."),ease(p,.53,.77));
      v.caption="The search can return a completed answer from this board.";
    }else{
      s+=title("Start again at the next depth.")
        +lane(427,2,["1","2"],2,"Saved")
        +lane(606,4,["1","2","3","4"],4*ease(p,.16,.79),"Next horizon",C.gold)
        +group(caption(855,"The worker increases ordinary depth in steps of two."),ease(p,.38,.58));
      v.caption="The deeper pass uses the same position and supplied moves.";
    }
    return result(v,s);
  }
  function countsPanel(p){
    const y=516,base=905,width=844;
    const low=ease(p,.04,.22),high=ease(p,.27,.50),total=ease(p,.63,.79);
    return title("Count the work across passes.")
      +group(eyebrow(base,y-64,"DEPTH 2",C.gold)+mono(1792,y-63,"489",34,C.gold,"end")
        +box(base,y-35,width,24,"#102434",C.line,4)+box(base+1,y-34,width*489/15833*low,22,C.gold,"none",3),low)
      +group(eyebrow(base,y+68,"DEPTH 4",C.cyan)+mono(1792,y+69,"15,833",34,C.cyan,"end")
        +box(base,y+95,width,24,"#102434",C.line,4)+box(base+1,y+96,(width-2)*high,22,C.cyan,"none",3),high)
      +group(box(base,715,896,100,"#173844",C.teal,10)+eyebrow(base+23,760,"TOTAL VISITS",C.teal)
        +mono(1764,785,"16,322",48,C.teal,"end"),total)+caption(868,"Both bars use the same node-count scale.");
  }
  function measured(b,p){
    const v=view("NATIVE TEST POSITION"),s0=panel("TWO COMPLETED ITERATIONS","Fixed-depth test");
    let s=s0;
    if(b===0){
      s+=title("Replay the position in C++.")
        +cell(904,439,431,150,"LEGAL ROOT MOVES","41",C.cyan,ease(p,.10,.36),52)
        +cell(1358,439,442,150,"FIXED MAXIMUM","4 plies",C.gold,ease(p,.31,.55),47)
        +group(branch(904,665,896,"Time limit disabled","Complete depth two, then complete depth four.",C.violet),ease(p,.49,.71))
        +caption(856,"Captured from the v3.0 worker.");
      v.caption="A reproducible test from the position after 5. Nxe5.";
    }else if(b===1 || b===2){
      const second=b===2,uci=second?knight:bishop,col=second?C.cyan:C.gold;
      const travel=ease(p,.11,.32);move(v,uci,travel);path(v,uci,col,ease(p,.025,.18));
      v.caption=second?"At four plies Black’s knight takes the knight on e5.":"At two plies Black’s bishop takes the queen on d1.";
      s+=title(second?"Depth four revises the answer.":"Depth two finishes.");
      if(second){
        s+=group(type(904,447,"Earlier pass",23,C.muted)+mono(1125,451,"D2  Bxd1",27,C.muted)
          +mono(1797,450,"+363 cp",29,C.muted,"end"),1-.56*ease(p,.34,.63));
      }
      const y=second?545:444;
      s+=group(box(904,y,896,155,"url(#ribbon)",col,12,2)
        +eyebrow(931,y+43,"COMPLETED  /  DEPTH "+(second?4:2),col)
        +mono(929,y+119,second?"Nxe5":"Bxd1",58,C.ink)
        +group(mono(1763,y+115,second?"+141 cp":"+363 cp",47,col,"end"),ease(p,.30,.51)),ease(p,.18,.34));
      s+=group(type(909,second?768:697,second?"Depth four becomes the saved result.":"Score from Black’s perspective.",28,C.soft),ease(p,.49,.66));
      if(!second)s+=group(caption(853,"489 node visits in this pass."),ease(p,.64,.78));
      else s+=caption(862,"Each score belongs to its own move and horizon.");
    }else{
      path(v,bishop,C.gold);path(v,knight,C.cyan);v.caption="Both iterations used the same 41 legal root moves.";s+=countsPanel(p);
    }
    return result(v,s);
  }
  function result(v,s){
    return {graphic:board(v)+s,state:{fen:v.fen,played:v.played,moving:v.move||null,turn:v.turn}};
  }
  function outcome(b,p){
    const v=view("WORKER RETURN PATH"),s0=panel("PROTOCOL RESULT",b<2?"Controlled deadline test":"Worker response");
    let s=s0;
    if(b===0){
      v.caption="Repeat the same 41-root search with a controlled clock.";
      s+=title("A forecast can miss.")
        +group(branch(903,422,897,"Start the next iteration","An unexpected line of captures can take time.",C.gold),ease(p,.06,.23))
        +group(branch(903,598,897,"Control the worker clock","A test copy lets the run reach a deadline on cue.",C.cyan),ease(p,.53,.74))
        +group(caption(855,"The fixture controls when the deadline is observed.",C.red),ease(p,.66,.8));
    }else if(b===1){
      s+=title("One scored move. Then the deadline.")
        +group(eyebrow(906,422,"DEPTH 2  /  COMPLETE",C.teal,17)+mono(1794,425,"489 nodes",28,C.teal,"end"),ease(p,.02,.14))
        +group(line(905,454,1796,454,C.line,2)+eyebrow(906,495,"DEPTH 4  /  ROOTS SCORED",C.gold,17),ease(p,.17,.3))
        +candidates(526,1,41,ease(p,.21,.35))
        +group(type(1440,578,"1 of 41 scored",30,C.soft,{m:true,w:610}),ease(p,.22,.35))
        +group(eyebrow(906,659,"INTERRUPTED",C.red,17)
          +mono(1793,660,"1,749 nodes",29,C.gold,"end"),ease(p,.36,.51))
        +group(eyebrow(906,716,"VISITS ACROSS BOTH",C.muted,17)+mono(1793,723,"489 + 1,749 = 2,238",34,C.ink,"end"),ease(p,.54,.68))
        +group(caption(849,"Interrupted row: bestMove and score fields are absent.",C.violet),ease(p,.70,.85));
      v.caption="Reporting partial work does not make its candidate a winner.";
    }else if(b===2){
      s+=title("The worker can return two states.")
        +group(branch(903,436,898,"ok","Publish the deepest completed move, score and depth.",C.teal),ease(p,.045,.30))
        +group(branch(903,600,898,"no_completed_depth","bestMove: null       score: null       depth: 0",C.red),ease(p,.37,.62))
        +group(caption(858,"These are worker responses for a nonempty assignment."),ease(p,.67,.83));
      v.caption="A first-pass timeout leaves this worker without a scored move.";
    }else{
      path(v,bishop,C.gold,ease(p,.04,.30));path(v,knight,C.cyan,ease(p,.39,.62));
      s+=title("Which answer reaches the caller?")
        +record(425,2,"Bxd1","+363 cp","If depth four times out",C.gold,ease(p,.04,.30))
        +record(612,4,"Nxe5","+141 cp","If depth four completes",C.cyan,ease(p,.39,.62))
        +group(caption(864,"Next: several workers send their results to Engine UCI.",C.teal),ease(p,.74,.87));
      v.caption="Two recorded outcomes from one board.";
    }
    return result(v,s);
  }
  const headings=[
    ["Which move beats the clock?","Give the worker its moves.","Save an answer at depth two.","Ask the board again."],
    ["Run the same position twice.","The bishop takes the queen.","The knight takes the knight.","Two passes, one work total."],
    ["Is there room for one more depth?","How expensive is the next pass?","One second. Two decisions.","When the worker holds."],
    ["Test the clock on purpose.","Keep the work count.","Read the worker’s answer.","One more depth?"]
  ];
  const feet=["v3.0   /   EVEN-DEPTH ITERATIVE DEEPENING","NATIVE v3.0   /   BLACK PERSPECTIVE   /   ALL 41 ROOT MOVES","ILLUSTRATIVE CLOCK INPUTS   /   NATIVE ADMISSION RULE","DEADLINE POLICY   /   WORKER RESPONSE"];
  function draw(i,b,p){return {...[opening,measured,E7Forecast,outcome][i](b,p),heading:headings[i][b],foot:feet[i]};}
  window.E7Story={ids,titles,draw};
})();
