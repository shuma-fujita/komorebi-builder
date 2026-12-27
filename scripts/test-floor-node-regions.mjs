import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const levelUrl='data:text/javascript;base64,'+readFileSync('.world-ci/komorebi3d/maps/osm-level-format.js').toString('base64');
const load=async p=>import('data:text/javascript;base64,'+Buffer.from(readFileSync(p,'utf8').replace(/https:\/\/cdn\.jsdelivr\.net\/gh\/shuma-fujita\/komorebi-world@[a-f0-9]{40}\/komorebi3d\/maps\/osm-level-format\.js/,levelUrl)).toString('base64'));
const {buildTenantLayout}=await load('.world-ci/komorebi3d/objects/buildings/tenant-layout.js');
const {regionBoundary,createNodeRegionDisplay,regionWayPolygon,findWayNodePoint,regionLabelPoint}=await load('komorebi3d/maps/floor-node-regions.js');
const perimeter=edges=>edges.reduce((s,[a,b])=>s+Math.hypot(a[0]-b[0],a[1]-b[1]),0);
const pieces=[[[0,0],[2,0],[2,2],[0,2]],[[2,0],[3,0],[3,1],[2,1]],[[2,1],[3,1],[3,2],[2,2]]];
assert.ok(Math.abs(perimeter(regionBoundary(pieces))-10)<1e-6);
const outline=[[0,0],[100,0],[100,60],[0,60]],tenants=[{id:'a',t:'Node',p:[[25,30]]},{id:'b',t:'Node',p:[[75,30]]}];
const display=createNodeRegionDisplay(buildTenantLayout),regions=display(outline,tenants,'2');
assert.equal(regions.length,2);
for(const region of regions)assert.ok(Math.abs(perimeter(region.boundary)-220)<1e-6);
assert.equal(display(outline,tenants,'ALL').length,0);
const moved=[tenants[0],{...tenants[1],p:[[55,30]]}];
assert.notDeepEqual(display(outline,moved,'2'),regions);
const mixed=[{id:'w',t:'Way',level:'2',closed:true,p:[[0,0],[40,0],[40,60],[0,60]]},{id:'n',t:'Node',p:[[70,30]]}];
const mixedRegions=display(outline,mixed,'2');assert.equal(mixedRegions.length,1);assert.equal(mixedRegions[0].key,'n');assert.ok(Math.abs(perimeter(mixedRegions[0].boundary)-240)<1e-6);
assert.deepEqual(display(outline,[{id:'x',t:'Node',p:[[150,30]]}],'2'),[]);
console.log('World tenant layout / display boundary PASS');

const polygon=regionWayPolygon({boundary:regionBoundary(pieces)});assert.equal(polygon.length,4);assert.ok(Math.abs(perimeter(regionBoundary([polygon]))-10)<1e-6);
for(const region of regions){const ring=regionWayPolygon(region);assert.ok(ring);assert.ok(Math.abs(perimeter(regionBoundary([ring]))-perimeter(region.boundary))<1e-6)}
const disconnected=[[[0,0],[1,0],[1,1],[0,1]],[[3,0],[4,0],[4,1],[3,1]]];assert.equal(regionWayPolygon({boundary:regionBoundary(disconnected)}),null);
const hole=[[[0,0],[3,0],[3,1],[0,1]],[[0,2],[3,2],[3,3],[0,3]],[[0,1],[1,1],[1,2],[0,2]],[[2,1],[3,1],[3,2],[2,2]]];assert.equal(regionWayPolygon({boundary:regionBoundary(hole)}),null);
console.log('Exact displayed region to Way PASS');

const converted=tenants.map(t=>t.id==='a'?{...t,t:'Way',level:'2',closed:true,p:[[0,0],[50,0],[50,60],[0,60]]}:t);
const restored=findWayNodePoint(buildTenantLayout,outline,converted,'a');assert.ok(restored&&restored.score>0.999999);assert.ok(Math.abs(restored.point[0]-25)<1e-5);
const offCenter=[{id:'w',t:'Way',level:'2',closed:true,p:[[0,0],[40,0],[40,60],[0,60]]},{id:'n',t:'Node',p:[[65,30]]}];const fitted=findWayNodePoint(buildTenantLayout,outline,offCenter,'w');assert.ok(fitted&&fitted.score>0.9999);assert.ok(Math.abs(fitted.point[0]-15)<.01);
const concave=[[0,0],[60,0],[60,20],[20,20],[20,60],[0,60]];const single=findWayNodePoint(buildTenantLayout,concave,[{id:'w',t:'Way',level:'2',closed:true,p:concave}],'w');assert.ok(single&&single.score>0.999999);
assert.equal(findWayNodePoint(buildTenantLayout,outline,[{...converted[0],level:'1;2'},converted[1]],'a'),null);
// The x coordinate determines the split, but several y coordinates give the
// same exact region. Prefer the area center rather than the first exact fit.
const equalFits=[{id:'w',t:'Way',level:'2',closed:true,p:[[0,0],[30,0],[30,60],[0,60]]},{id:'n',t:'Node',p:[[40,15]]}];
const centered=findWayNodePoint(buildTenantLayout,outline,equalFits,'w');
assert.ok(centered&&centered.score>1-1e-9);
assert.ok(Math.abs(centered.point[0]-20)<1e-5);
assert.ok(Math.abs(centered.point[1]-30)<.01);
console.log('Way to Node inverse fit PASS');

// Labels follow area, not Node position or polygon vertex density.
assert.deepEqual(regionLabelPoint([[[0,0],[2,0],[10,0],[10,6],[0,6]]]),[5,3]);
const labelLayout=buildTenantLayout(outline,[{key:'a',type:'node',point:[10,5]},{key:'b',type:'node',point:[70,5]}]);
const anchor=regionLabelPoint(labelLayout.regions.find(r=>r.key==='a').pieces);
assert.ok(Math.hypot(anchor[0]-20,anchor[1]-30)<1e-6);
const elbow=regionLabelPoint([concave]);assert.ok(elbow&&elbow[0]>0&&elbow[1]>0&&elbow[0]<60&&elbow[1]<60&&(elbow[0]<20||elbow[1]<20));
console.log('Region label anchor PASS');
