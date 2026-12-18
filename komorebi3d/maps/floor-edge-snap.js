// World-coordinate guides derived from fixed vertices, not screen axes.
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const distance=(a,b)=>Math.hypot(...sub(a,b));
const along=(a,u,t)=>[a[0]+u[0]*t,a[1]+u[1]*t];
const unit=(a,b)=>{const v=sub(b,a),n=Math.hypot(...v);return n>1e-8?v.map(x=>x/n):null};
const projectLine=(p,l)=>along(l.a,l.u,dot(sub(p,l.a),l.u));
function ownLines(points,exclude=-1,closed=false){
 const n=points.length,edges=[],lines=[];
 const add=(a,u)=>{if(!u)return;if(lines.some(l=>Math.abs(cross(l.u,u))<1e-8&&Math.abs(cross(sub(a,l.a),l.u))<1e-7))return;lines.push({a,u});};
 for(let i=0;i<(closed?n:n-1);i++){
  const j=(i+1)%n;if(i===exclude||j===exclude)continue;
  const u=unit(points[i],points[j]);if(u){edges.push({i,j,u});add(points[i],u);}
 }
 // A rectangle's missing corner is the intersection of parallels to its
 // unaffected edges, through the two fixed neighbours of the moving corner.
 const neighbours=exclude>=0?[exclude-1,exclude+1].map(i=>closed?(i+n)%n:i).filter(i=>i>=0&&i<n&&i!==exclude):[0,n-1].filter(i=>i>=0);
 for(const i of neighbours)for(const e of edges){
  add(points[i],e.u);add(points[i],[-e.u[1],e.u[0]]);
 }
 return lines;
}
export function snapOwnEdges(p,points,exclude=-1,closed=false,tolerance=12){
 const lines=ownLines(points,exclude,closed);
 let best=null;
 for(let i=0;i<lines.length;i++)for(let j=i+1;j<lines.length;j++){
  const a=lines[i],b=lines[j],den=cross(a.u,b.u);
  if(Math.abs(den)<0.15)continue;
  const q=along(a.a,a.u,cross(sub(b.a,a.a),b.u)/den),d=distance(p,q);
  if(d<=tolerance&&(!best||d<best.d))best={point:q,guides:[a,b],d};
 }
 if(best)return best;
 for(const l of lines){const q=projectLine(p,l),d=distance(p,q);if(d<=tolerance&&(!best||d<best.d))best={point:q,guides:[l],d};}
 return best;
}

// External geometry always wins over self guides. A compatible intersection
// can refine an edge hit, but must remain on the finite external segment.
export function snapFloorPoint(p,{outline=[],others=[],points=[],exclude=-1,closed=false,externalTolerance=8,ownTolerance=12}={}){
 const lines=ownLines(points,exclude,closed);
 const compatible=q=>lines.filter(l=>Math.abs(cross(sub(q,l.a),l.u))<1e-7).slice(0,2);
 function vertexHit(shapes){
  let best=null;
  for(const shape of shapes)for(const q of shape.p){
   const d=distance(p,q);
   if(d<=externalTolerance&&(!best||d<best.d))best={point:[...q],guides:compatible(q),d};
  }
  return best;
 }
 function edgeHit(shapes){
  let best=null;
  for(const shape of shapes)for(let i=0;i<(shape.closed?shape.p.length:shape.p.length-1);i++){
   const a=shape.p[i],b=shape.p[(i+1)%shape.p.length],u=unit(a,b);
   if(!u)continue;
   const len=distance(a,b),t=Math.max(0,Math.min(len,dot(sub(p,a),u))),q=along(a,u,t),d=distance(p,q);
   if(d<=externalTolerance&&(!best||d<best.d))best={point:q,d,a,u,len};
  }
  if(!best)return null;
  const {a,u,len}=best,edge={a,u};
  let joint=null;
  for(const l of lines){
   const den=cross(u,l.u);if(Math.abs(den)<.15)continue;
   const t=cross(sub(l.a,a),l.u)/den;if(t<0||t>len)continue;
   const q=along(a,u,t),d=distance(p,q);
   if(d<=externalTolerance&&(!joint||d<joint.d))joint={point:q,d,guides:[edge,l]};
  }
  return joint||{point:best.point,d:best.d,guides:[edge,...compatible(best.point).filter(l=>Math.abs(cross(l.u,u))>=.15).slice(0,1)]};
 }
 const building=[{p:outline,closed:true}];
 return vertexHit(building)||edgeHit(building)||vertexHit(others)||edgeHit(others)||snapOwnEdges(p,points,exclude,closed,ownTolerance)||{point:p,guides:[]};
}
