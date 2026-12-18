// World-coordinate guides derived from fixed vertices, not screen axes.
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const distance=(a,b)=>Math.hypot(...sub(a,b));
const along=(a,u,t)=>[a[0]+u[0]*t,a[1]+u[1]*t];
const unit=(a,b)=>{const v=sub(b,a),n=Math.hypot(...v);return n>1e-8?v.map(x=>x/n):null};
const projectLine=(p,l)=>along(l.a,l.u,dot(sub(p,l.a),l.u));
export function snapOwnEdges(p,points,exclude=-1,closed=false,tolerance=12){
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
