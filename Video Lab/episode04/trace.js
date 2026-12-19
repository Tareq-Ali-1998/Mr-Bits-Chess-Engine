(function episodeTrace() {
  "use strict";
  // Leaf values are illustrative, on White's centipawn scale throughout the tree.
  const leafValues = {A1:30,A2:50,B1:10,B2:-80,C1:60,C2:45};
  const chapters = [
    ["01_choice","Who gets to choose?"],
    ["02_reply","Follow both replies"],
    ["03_bound","Carry a floor into the next branch"],
    ["04_cut","The reply that closes a branch"],
    ["05_winner","Verify the choice"],
    ["06_order","Change the visit order"],
    ["07_kernel","Inside Magic"],
    ["08_limits","Which branches did we keep?"]
  ];
  const captions = [
    [
      ["Can White choose before seeing every reply?","A reply can settle a decision while another reply is still hidden."],
      ["Give White three choices.","A, B and C each lead to two replies for Black."],
      ["Read every score from White’s side.","A centipawn is one hundredth of a pawn unit."],
      ["Six replies would give a complete picture.","How many must White actually examine?"]
    ],[
      ["Start with move A.","White chooses the move. Black chooses its reply."],
      ["Turn over Black’s first reply.","One response gives White +30 centipawns."],
      ["The other reply gives White +50.","Black can choose the less favorable result for White."],
      ["Move A is worth +30 in this tree.","Both replies have been examined."]
    ],[
      ["Carry the result back to White.","The parent can now compare fresh candidates with move A."],
      ["White can already secure +30.","Alpha records the strongest lower bound discovered here."],
      ["Open move B with that floor in hand.","Black again gets to choose between two replies."],
      ["B still has no useful upper bound.","The replies determine how high B can finish."]
    ],[
      ["B’s first reply gives White +10.","Black can choose this reply even while the second stays hidden."],
      ["That puts a ceiling on B.","An additional reply can only maintain or lower Black’s minimum."],
      ["The ceiling has fallen below the floor.","Continue searching at White’s parent. Leave B’s other reply unread."],
      ["Return the upper bound.","White keeps A available and moves on to C."]
    ],[
      ["C’s first reply gives White +60.","The ceiling is above +30, so Black’s next reply still matters."],
      ["The second reply lowers C to +45.","Both replies are now known."],
      ["White chooses move C.","C can secure +45. A secures +30. B can reach at most +10."],
      ["Check the unopened reply afterward.","A separate exhaustive calculation can reveal the hidden score."]
    ],[
      ["Rewind and visit C first.","The choices and scores stay fixed as the visit order changes."],
      ["C immediately establishes a +45 floor.","It takes two replies to establish C’s exact value."],
      ["A and B now close after one reply each.","The better early floor changes how much work remains."],
      ["Three visit orders, one winning move.","Count leaf evaluations on this six-leaf tree."]
    ],[
      ["The kernel scores from the engine’s side.","The teaching tree used White as the engine."],
      ["Follow one candidate through Magic.","The parent restores the position before inspecting the returned score."],
      ["Tighten the bound, then test the window.","MAX raises alpha. MIN lowers beta."],
      ["Try the queen capture last.","After Nf3xe5, Black searches three selected legal moves to depth two."]
    ],[
      ["Move the queen capture to the front.","The same three selected moves, depth and scoring code are used for both runs."],
      ["At depth six, the original kernel limits width.","A four-ply search orders candidates before the main loop."],
      ["The guarantee depends on the candidate tree.","A move discarded by the width limit may contain the best continuation."],
      ["White can choose C with one reply unopened.","The bound from the visited reply is enough."]
    ]
  ];

  function event(at, kind, key, value) { return {at,kind,key,value}; }
  const go = (at, key) => event(at,"focus",key);
  const read = (at, key) => event(at,"read",key);
  const exact = (at, key, value) => event(at,"score",key,value);
  const bound = (at, key, value) => event(at,"upper",key,value);
  const alpha = (at, value) => event(at,"alpha","",value);
  const beta = (at, value) => event(at,"beta","",value);
  const skip = (at, key) => event(at,"skip",key);
  const reset = (at, order) => event(at,"reset","",order);
  const win = (at) => event(at,"winner","C",45);
  const events = [
    [[],[],[],[]],
    [[go(.18,"A")], [read(.30,"A1"),beta(.30,30)], [read(.30,"A2")], [exact(.46,"A",30)]],
    [[go(0,"A"),go(.48,"ROOT"),beta(.48,null)], [alpha(.40,30)], [go(.30,"B")], []],
    [[read(.30,"B1"),beta(.30,10)], [bound(.30,"B",10)], [beta(.22,10),skip(.42,"B2")], [go(.46,"ROOT"),beta(.46,null)]],
    [[go(.05,"C"),read(.30,"C1"),beta(.30,60)], [read(.30,"C2"),beta(.30,45),exact(.5,"C",45),alpha(.77,45)],
     [alpha(.52,45),win(.52),beta(.52,null)], [event(.48,"reference","B2",-80)]],
    [[reset(0,["C","A","B"])], [go(0,"C"),read(.16,"C1"),read(.38,"C2"),exact(.50,"C",45),alpha(.56,45)],
     [read(.15,"A1"),bound(.22,"A",30),skip(.36,"A2"),read(.55,"B1"),bound(.62,"B",10),skip(.74,"B2"),win(.85)],
     [reset(0,["B","A","C"]),read(.08,"B1"),read(.18,"B2"),exact(.20,"B",-80),alpha(.21,-80),read(.31,"A1"),read(.42,"A2"),exact(.44,"A",30),alpha(.45,30),read(.58,"C1"),read(.68,"C2"),exact(.73,"C",45),alpha(.77,45),win(.80)]],
    [[],[],[],[]],
    [[],[],[],[reset(0,["A","B","C"]),read(0,"A1"),read(0,"A2"),exact(0,"A",30),read(0,"B1"),bound(0,"B",10),skip(0,"B2"),read(0,"C1"),read(0,"C2"),exact(0,"C",45),alpha(0,45),win(0)]]
  ];

  function initialState(order=["A","B","C"]) {
    return {order,visited:[],skipped:[],scores:{},alpha:null,beta:null,focus:"ROOT",winner:null,reference:false,lastEvent:null};
  }

  function apply(state, e) {
    switch(e.kind) {
      case "reset": return initialState(e.value);
      case "focus": state.focus=e.key; break;
      case "read": state.visited.push(e.key); state.focus=e.key;break;
      case "upper": case "score": state.scores[e.key]={value:e.value,upper:e.kind==="upper"};state.focus=e.key;break;
      case "alpha": state.alpha=e.value;break;
      case "beta": state.beta=e.value;break;
      case "skip": state.skipped.push(e.key);break;
      case "winner": state.winner=e.key;state.focus="ROOT";break;
      case "reference": state.reference=true;break;
    }
    return state;
  }

  function sample(chapter,beat,p) {
    let state=initialState();
    for(let i=0;i<=chapter;i++) {
      for(let j=0;j<(i===chapter?beat+1:4);j++) {
        for(const e of events[i][j]) {
          if(i===chapter && j===beat && e.at>p) break;
          state=apply(state,e);
          if(i===chapter && j===beat && ["read","skip","score","upper","winner","reference","focus"].includes(e.kind)) state.lastEvent=e;
        }
      }
    }
    return state;
  }
  window.Episode04Trace={chapters,captions,leafValues,sample};
})();

