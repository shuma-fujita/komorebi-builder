import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../komorebi3d/maps/floor-edge-snap.js',import.meta.url),'utf8');
const {snapOwnEdges,snapFloorPoint}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
for(const angle of [0,.37,1.1]){
 const c=Math.cos(angle),s=Math.sin(angle),rot=([x,y])=>[x*c-y*s+30,x*s+y*c-20];
 const points=[[0,0],[100,0],[100,60],[0,60]].map(rot),target=points[3];
 points[3]=rot([5,55]);
 const hit=snapOwnEdges(points[3],points,3,true,12);
 assert.ok(hit&&hit.guides.length===2);
 assert.ok(Math.hypot(hit.point[0]-target[0],hit.point[1]-target[1])<1e-8);
 for(const l of hit.guides)assert.ok(Math.abs((target[0]-l.a[0])*l.u[1]-(target[1]-l.a[1])*l.u[0])<1e-8);
 assert.equal(snapOwnEdges(rot([-80,-80]),points,3,true,12),null);
 const open=points.slice(0,3),newHit=snapOwnEdges(rot([5,55]),open,-1,false,12);
 assert.ok(newHit&&Math.hypot(newHit.point[0]-target[0],newHit.point[1]-target[1])<1e-8);
}
console.log('Rotated rectangle edge snap PASS');

for(const angle of [0,.37,1.1]){
 const c=Math.cos(angle),s=Math.sin(angle),rot=([x,y])=>[x*c-y*s+30,x*s+y*c-20];
 const outline=[[0,0],[100,0],[100,100],[0,100]].map(rot);
 const points=[[20,20],[80,20],[80,95],[20,95]].map(rot);
 const close=(a,b)=>assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-7,JSON.stringify({a,b}));
 const hit=snapFloorPoint(rot([22,97]),{outline,points,exclude:3,closed:true,externalTolerance:8,ownTolerance:12});
 close(hit.point,rot([20,100]));assert.equal(hit.guides.length,2);
 const corner=snapFloorPoint(rot([3,97]),{outline,points,exclude:3,closed:true});
 close(corner.point,rot([0,100]));
 const node=snapFloorPoint(rot([50,97]),{outline});
 close(node.point,rot([50,100]));assert.equal(node.guides.length,1);
 const outside=snapFloorPoint(rot([50,103]),{outline});
 close(outside.point,rot([50,100]));
 const other=snapFloorPoint(rot([48,51]),{outline,others:[{p:[rot([50,50])],closed:false}]});
 close(other.point,rot([50,50]));
 const far=snapFloorPoint(rot([45,45]),{outline});close(far.point,rot([45,45]));assert.equal(far.guides.length,0);
}
console.log('Building outline priority and combined guide snap PASS');
