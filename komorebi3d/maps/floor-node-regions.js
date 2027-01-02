import {splitLevel} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@59679127c00d66f6b873b4abf20061c778441920/komorebi3d/maps/osm-level-format.js';
// Display adapter only: all tenant partitioning is supplied by World.
const EPS=1e-6;
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
// World returns convex pieces with consistent winding. Remove internal seams,
// including a long edge meeting several shorter edges (T junctions).
export function regionBoundary(pieces){
 const edges=pieces.flatMap(p=>p.map((a,i)=>({a,b:p[(i+1)%p.length]}))).filter(({a,b})=>Math.hypot(...sub(b,a))>EPS);
 const result=[];
 for(const {a,b} of edges){
  const v=sub(b,a),len=Math.hypot(...v),u=v.map(x=>x/len),cuts=[0,len],opposite=[];
  for(const e of edges){
   const w=sub(e.b,e.a);
   if(dot(w,u)>=0||Math.abs(cross(sub(e.a,a),u))>EPS||Math.abs(cross(sub(e.b,a),u))>EPS)continue;
   const lo=Math.max(0,dot(sub(e.b,a),u)),hi=Math.min(len,dot(sub(e.a,a),u));
   if(hi-lo>EPS){opposite.push([lo,hi]);cuts.push(lo,hi);}
  }
  cuts.sort((x,y)=>x-y);
  for(let i=1;i<cuts.length;i++){
   const lo=cuts[i-1],hi=cuts[i],mid=(lo+hi)/2;
   if(hi-lo<=EPS||opposite.some(([s,e])=>mid>=s-EPS&&mid<=e+EPS))continue;
   result.push([lo,hi].map(t=>[a[0]+u[0]*t,a[1]+u[1]*t]));
  }
 }
 return result;
}
export function createNodeRegionDisplay(buildTenantLayout){
 let previous=null,regions=[];
 return (outline,tenants,level)=>{
  if(level==='ALL'||typeof buildTenantLayout!=='function')return [];
  const input=tenants.filter(t=>t.t==='Node'||t.closed).map(t=>t.t==='Node'?{key:String(t.id),type:'node',point:t.p[0]}:{key:String(t.id),type:'way',polygon:t.p});
  const signature=JSON.stringify([outline,input]);
  if(signature===previous)return regions;
  previous=signature;regions=[];
  if(!input.some(t=>t.type==='node'))return regions;
  const layout=buildTenantLayout(outline,input);
  if(layout.ok)regions=layout.regions.filter(r=>r.type==='node').map(r=>({key:r.key,pieces:r.pieces,boundary:regionBoundary(r.pieces)}));
  return regions;
 };
}

// Assemble the exact displayed boundary into one simple closed Way.
// A disconnected region or a region with a hole cannot be one OSM Way.
export function regionWayPolygon(region){
 const edges=region?.boundary;if(!Array.isArray(edges)||edges.length<3)return null;
 const near=(a,b)=>Math.hypot(...sub(a,b))<=EPS;
 const vertices=[],links=[];
 const key=p=>{let i=vertices.findIndex(q=>near(p,q));if(i<0){i=vertices.length;vertices.push(p.slice())}return i};
 for(const [a,b] of edges){const i=key(a),j=key(b);if(i===j)continue;links.push([i,j])}
 if(links.length<3)return null;
 const outgoing=new Map(),incoming=new Map();
 for(const [i,j] of links){if(outgoing.has(i)||incoming.has(j))return null;outgoing.set(i,j);incoming.set(j,i)}
 const first=links[0][0],visited=new Set(),ring=[];let at=first;
 while(!visited.has(at)){if(!outgoing.has(at))return null;visited.add(at);ring.push(vertices[at]);at=outgoing.get(at)}
 if(at!==first||visited.size!==links.length||ring.length<3)return null;
 // Remove only collinear intermediate vertices, retaining the exact boundary.
 let changed=true;while(changed&&ring.length>3){changed=false;for(let i=0;i<ring.length;i++){const a=ring[(i+ring.length-1)%ring.length],b=ring[i],c=ring[(i+1)%ring.length],u=sub(b,a),v=sub(c,b);if(Math.abs(cross(u,v))<=EPS*Math.max(1,Math.hypot(...u),Math.hypot(...v))&&dot(u,v)>0){ring.splice(i,1);changed=true;break}}}
 return ring;
}

// Search with the actual World partitioner, comparing exact convex-piece overlap.
// No hidden copy of the old Way is needed for a later round trip.
const signedArea=p=>p.reduce((s,a,i)=>s+cross(a,p[(i+1)%p.length]),0)/2;
const area=p=>Math.abs(signedArea(p));
function centroid(p){
 let x=0,y=0,s=0;
 for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],v=cross(a,b);s+=v;x+=(a[0]+b[0])*v;y+=(a[1]+b[1])*v}
 return Math.abs(s)>EPS?[x/(3*s),y/(3*s)]:null;
}
function inside(p,ring){
 let yes=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[i],b=ring[j];
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;
 }
 return yes;
}
// Display-only anchor: area centroid of the actual region. If it lies outside
// a concave region, choose an interior scanline midpoint near that centroid.
export function regionLabelPoint(pieces){
 const weighted=pieces.map(p=>({p,c:centroid(p),a:area(p)})).filter(v=>v.c&&v.a>EPS);
 const total=weighted.reduce((s,v)=>s+v.a,0);if(!total)return null;
 const center=weighted.reduce((s,v)=>[s[0]+v.c[0]*v.a/total,s[1]+v.c[1]*v.a/total],[0,0]);
 if(weighted.some(v=>inside(center,v.p)))return center;
 let best=null,dist=Infinity;
 function candidate(p){
  if(!weighted.some(v=>inside(p,v.p)))return;
  const d=Math.hypot(...sub(p,center));if(d<dist){best=p;dist=d}
 }
 for(const {p,c} of weighted){
  candidate(c);
  const ys=[...new Set(p.map(v=>v[1]))].sort((a,b)=>a-b);
  const levels=[center[1],...ys.slice(1).map((y,i)=>(y+ys[i])/2)];
  for(const y of levels){
   const xs=[];
   for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];if((a[1]>y)!==(b[1]>y))xs.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]))}
   xs.sort((a,b)=>a-b);
   for(let i=1;i<xs.length;i+=2)if(xs[i]-xs[i-1]>EPS)candidate([(xs[i]+xs[i-1])/2,y]);
  }
 }
 return best;
}
function overlap(a,b){
 let p=a;const sign=Math.sign(signedArea(b));
 for(let i=0;i<b.length&&p.length;i++){
  const u=b[i],v=sub(b[(i+1)%b.length],u),out=[];
  for(let j=0;j<p.length;j++){
   const x=p[j],y=p[(j+1)%p.length],s=sign*cross(v,sub(x,u)),t=sign*cross(v,sub(y,u));
   if(s>=0)out.push(x);
   if((s>=0)!==(t>=0)){const k=s/(s-t);out.push([x[0]+(y[0]-x[0])*k,x[1]+(y[1]-x[1])*k])}
  }
  p=out;
 }
 return p.length>=3?area(p):0;
}
export function findWayNodePoint(buildTenantLayout,outline,tenants,id){
 if(typeof buildTenantLayout!=='function')return null;
 const target=tenants.find(t=>t.id===id);
 if(target?.t!=='Way'||!target.closed||splitLevel(target.level).length!==1)return null;
 const input=tenants.filter(t=>t.t==='Node'||t.closed).map(t=>t.t==='Node'?{key:String(t.id),type:'node',point:t.p[0]}:{key:String(t.id),type:'way',polygon:t.p});
 const original=buildTenantLayout(outline,input);
 const key=String(id),pieces=original.ok&&original.regions.find(r=>r.key===key)?.pieces;
 if(!pieces?.length)return null;
 const total=pieces.reduce((s,p)=>s+area(p),0);if(total<=EPS)return null;
 const center=pieces.reduce((s,p)=>{const c=centroid(p),w=area(p)/total;return c?[s[0]+c[0]*w,s[1]+c[1]*w]:s},[0,0]);
 const points=pieces.flat(),xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
 let best=null,score=-1,centerDist=Infinity;const seen=new Set();
 function test(p){
  if(!inside(p,target.p)||!pieces.some(q=>q.every((a,i)=>cross(sub(q[(i+1)%q.length],a),sub(p,a))>=-EPS)))return;
  const k=p.map(v=>v.toFixed(7)).join(',');if(seen.has(k))return;seen.add(k);
  const layout=buildTenantLayout(outline,input.map(t=>t.key===key?{key,type:'node',point:p}:t));
  if(!layout.ok)return;
  const result=layout.regions.find(r=>r.key===key)?.pieces;if(!result?.length)return;
  const size=result.reduce((s,q)=>s+area(q),0),intersection=result.reduce((s,q)=>s+pieces.reduce((v,r)=>v+overlap(q,r),0),0);
  const iou=Math.min(1,intersection/Math.max(EPS,total+size-intersection)),d=Math.hypot(...sub(p,center));
  if(iou>score+1e-10||Math.abs(iou-score)<=1e-10&&d<centerDist){best=p.slice();score=iou;centerDist=d}
 }
 test(center);for(const p of pieces){const c=centroid(p);if(c)test(c)}
 // An exact fit only ends the search if it is also at the area centroid.
 const done=()=>score>=1-1e-10&&centerDist<=EPS;
 const axes=original.axes;
 function centerCandidates(){
  if(!best||done())return;
  const p=best.slice();
  for(const axis of axes){const d=dot(sub(center,p),axis);test([p[0]+axis[0]*d,p[1]+axis[1]*d])}
  for(const t of [.25,.5,.75])test([p[0]+(center[0]-p[0])*t,p[1]+(center[1]-p[1])*t]);
 }
 for(let i=0;i<7&&!done();i++)for(let j=0;j<7&&!done();j++)test([x0+(x1-x0)*(i+.5)/7,y0+(y1-y0)*(j+.5)/7]);
 centerCandidates();
 for(let i=0;i<12&&best&&!done();i++){
  const p=best.slice(),dx=(x1-x0)/7/2**i,dy=(y1-y0)/7/2**i;
  for(const x of [-1,0,1])for(const y of [-1,0,1])if(x||y)test([p[0]+x*dx,p[1]+y*dy]);
  centerCandidates();
 }
 return best?{point:best,score}:null;
}
