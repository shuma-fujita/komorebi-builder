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
