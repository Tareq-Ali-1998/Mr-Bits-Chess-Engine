// Original Staunton drawings from the preceding episode. Store each once as an SVG symbol.
(() => {
const ns = 'http://www.w3.org/2000/svg';
const defs = document.querySelector('#stage defs');
function el(name, attrs, parent) {
  const node = document.createElementNS(ns, name);
  Object.entries(attrs).forEach(([key,value])=>node.setAttribute(key,value));
  parent.appendChild(node);
  return node;
}
function group(parent){ return el('g',{},parent); }
function line(parent,x1,y1,x2,y2,stroke,width){ return el('line',{x1,y1,x2,y2,stroke,'stroke-width':width},parent); }
for (const [name,low,mid,high] of [
  ['white','#ffffff','#eaf3fa','#a8c1d2'],['black','#66758d','#2d3c54','#0c1628']
]) {
  const g=el('linearGradient',{id:'piece-'+name,x1:'0%',y1:'0%',x2:'100%',y2:'80%'},defs);
  [[0,low],[.42,mid],[1,high]].forEach(([offset,color])=>el('stop',{offset,'stop-color':color},g));
}
function piece(type,white,parent){
 const g=group(parent),fill=`url(#piece-${white?"white":"black"})`,stroke=white?"#37566C":"#A2B0C7",detail=white?"#5B7A90":"#C0CAD9";
 const path=(d,extra={})=>el("path",{d,fill,stroke,"stroke-width":1.65,"stroke-linejoin":"round","stroke-linecap":"round",...extra},g);
 if(type==="P"){el("circle",{cx:30,cy:17,r:8.5,fill,stroke,"stroke-width":1.65},g);path("M24 27Q30 30 36 27L35 34C35 44 38 49 43 54H17C23 47 25 43 25 34Z");path("M22 27Q30 24 38 27L37 32Q30 35 23 32Z");}
 if(type==="R"){path("M13 9H21V18H26V9H34V18H39V9H47V27L42 32L40 49L45 55H15L20 49L18 32L13 27Z");path("M18 29H42L41 35H19Z");line(g,24,38,23,48,detail,1.3);line(g,36,38,37,48,detail,1.3);}
 if(type==="N"){path("M14 54C18 44 24 41 26 35L18 37L10 32L13 25L21 20L26 12L27 5L33 12L39 15C49 25 47 39 43 47L47 55Z");path("M16 28L22 26L29 21L28 16",{fill:"none",stroke:detail,"stroke-width":2});el("circle",{cx:29,cy:22,r:2.1,fill:detail},g);path("M39 22Q45 32 37 44M40 43L36 49",{fill:"none",stroke:detail,"stroke-width":1.5});line(g,13,31,19,32,detail,1.2);}
 if(type==="B"){path("M30 5C26 12 16 17 18 28C19 34 24 37 26 38L23 47L17 55H43L37 47L34 38C40 35 43 31 42 25C41 17 34 12 30 5Z");path("M23 18L34 29",{fill:"none",stroke:detail,"stroke-width":3});path("M22 39Q30 35 38 39L37 44H23Z");}
 if(type==="Q"){path("M12 19L21 29L22 14L30 28L38 14L39 29L48 19L43 38H17Z");[[12,17],[22,12],[30,7],[38,12],[48,17]].forEach(([cx,cy])=>el("circle",{cx,cy,r:3.1,fill,stroke,"stroke-width":1.2},g));path("M18 37Q30 34 42 37L40 42H20Z");path("M23 43H37L35 49L43 55H17L25 49Z");}
 if(type==="K"){path("M27 3H33V10H40V16H33V23H27V16H20V10H27Z");path("M19 24Q22 18 30 24Q39 18 42 25L40 34H20Z");path("M19 33Q30 29 41 33L40 39H20Z");path("M24 40H36L35 48L44 55H16L25 48Z");}
 path("M16 54Q30 51 44 54L47 59Q30 64 13 59Z");path("M13 59Q30 55 47 59L50 65Q30 70 10 65Z");
 el("path",{d:"M16 60Q30 57 43 60",fill:"none",stroke:white?"#FFFFFF":"#8C9BB1","stroke-width":1.3,"stroke-opacity":.85},g);return g;
}

for (const type of 'PRNBQK') for (const white of [true,false]) {
  const id = (white?'white-':'black-')+type;
  const symbol=el('symbol',{id,viewBox:'0 0 60 70'},defs);
  piece(type,white,symbol);
}
})();
