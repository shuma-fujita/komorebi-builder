import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../komorebi3d/maps/floor-edge-snap.js',import.meta.url),'utf8');
const {snapOwnEdges}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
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
