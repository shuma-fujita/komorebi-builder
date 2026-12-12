import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';

// Use the exact independent Engine revision in CI, without fetching runtime
// CDN URLs or rewriting production source. Unexpected remote imports fail.
const prefix='https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@80115547fc58cc2b94dce17a9f5e1c8474bed803/';
const worldEnginePrefix='https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@396cc0a8b9ed0c19948e972df481989b8d17b975/';
registerHooks({resolve(specifier,context,next){
 if(specifier.startsWith(worldEnginePrefix))return next(pathToFileURL(join(process.cwd(),'.engine-world-ci',specifier.slice(worldEnginePrefix.length))).href,context);
 if(specifier.startsWith(prefix)){
  return next(pathToFileURL(join(process.cwd(),'.engine-ci',specifier.slice(prefix.length))).href,context);
 }
 return next(specifier,context);
}});
const {createMapBuildSteps}=await import('https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@7bebcdc628a6b2f2e27e3b5cda11f3ad8a73f00e/komorebi3d/maps/map-builder.js?v=production-share-3');
const {createMapCoordinates}=await import('https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@7bebcdc628a6b2f2e27e3b5cda11f3ad8a73f00e/komorebi3d/maps/map-coordinates.js?v=wgs84-grid-20261210');
const {createMeshGeometry}=await import('../.engine-ci/engine/graphics/renderer/MeshRenderSnapshot.js');
const {uenoOpeningPose}=await import('../komorebi3d/builder-opening-view.js');
const read=p=>JSON.parse(readFileSync(p,'utf8'));
for(const generation of ['tiles-2km-geofabrik-previous','tiles-2km-geofabrik']){
 const root=join('.world-ci/komorebi3d/maps/data',generation),index=read(join(root,'index.json'));
 for(const tileId of ['0_0','-6_-4']){
  const file=index.tiles[tileId];
  assert.match(file,new RegExp('^tile_'+tileId+'_[0-9]{14}\\.json$'));
  const map=read(join(root,file));
  assert.equal(map.source,'OpenStreetMap contributors');
  assert.equal(map.tile.id,tileId);assert.equal(map.tile.sizeM,2000);
  const [gx,gy]=tileId.split('_').map(Number);
  assert.equal(map.tile.gridX,gx);assert.equal(map.tile.gridY,gy);
  const ids=new Set();
  for(const e of map.elements){const key=e.type+'/'+e.id;assert(!ids.has(key),'Duplicate OSM element '+key);ids.add(key);}
  const coordinates=createMapCoordinates(map.tile);
  if(tileId==='-6_-4'&&generation==='tiles-2km-geofabrik-previous'){
   const opening=uenoOpeningPose(map,coordinates);
   assert(opening,'Ueno Station opening building missing');
   assert.equal(opening.altitude,200);assert(Math.abs(opening.x)<=1000&&Math.abs(opening.z)<=1000);
   const [tx,tz]=coordinates.xy({lat:35.7088,lon:139.7744});
   assert((tx-opening.x)*-Math.sin(opening.yaw)+(tz-opening.z)*-Math.cos(opening.yaw)>0,'Opening must face Ameyoko');
  }
  for(const [x,z] of [[0,0],[-900,900],[900,-900]]){
   const point=coordinates.osmAt(x,z),roundtrip=coordinates.xy(point);
   assert(Math.hypot(roundtrip[0]-x,roundtrip[1]-z)<.01,'Coordinate roundtrip exceeds 1cm');
  }
  const steps=createMapBuildSteps(map,{halfSize:1000,timeBatched:true,splitPreparation:true});
  let count=0,vertices=0,control;
  for(;;){
   const step=steps.next(control);control=undefined;
   if(step.done){
    assert(step.value.counts.buildings>10);assert(step.value.counts.roads>10);
    assert(step.value.labels.length>0);break;
   }
   if(step.value.type==='feature'&&step.value.processed%200===0)control={flush:true,playerX:0,playerZ:0};
   if(step.value.type!=='batch')continue;
   const b=step.value.batch;
   for(const m of b.meshes){if(!m.positions.length)continue;const g=createMeshGeometry({id:'test:'+count++,positions:m.positions,normals:m.normals,colors:m.colors});vertices+=g.vertexCount;}
   for(const s of b.buildingSlices||[]){
    assert(ids.has(s.osmKey));const m=b.meshes[s.meshIndex];assert(m);
    assert(s.start>=0&&s.end>s.start&&s.end<=m.positions.length);
    assert.equal(s.start%9,0);assert.equal(s.end%9,0);
   }
  }
  assert(count>0&&vertices>0);
  console.log(generation+'/'+tileId+': '+count+' meshes, '+vertices+' vertices');
 }
}
