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
