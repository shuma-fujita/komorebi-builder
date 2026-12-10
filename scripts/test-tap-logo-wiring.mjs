import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync((p.startsWith('objects/')?'.world-ci/':'')+'komorebi3d/'+p,'utf8');
const b=read('builder.js');
for(const [path,pattern] of [
 ['builder.js',/map-facade-textures\.js\?v=startup-direct-20261207/],
 ['objects/buildings/brand-facade.js',/map-facade-textures\.js\?v=startup-direct-20261207/],
 ['objects/buildings/logos/osm-adapter.js',/map-facade-textures\.js\?v=startup-direct-20261207/],
 ['builder.js',/logo-registry-source\.js\?v=emission-settings-20261208/],
 ['builder.js',/map-logo-controller\.js/]
])assert.match(read(path),pattern,path);
assert(b.includes('setBuildingTagHidden(true)'));
assert(b.includes('labels.setTagHidden(buildingTagHidden)'));
assert(b.includes('screens[side].select(e.clientX,e.clientY)'));
assert(b.includes('clearTappedBuildings()'));
assert(!b.includes('if(!ready||busy||edit)return false'));
console.log('Builder tap and module identity checks PASS');

assert(b.includes('logos.start()'));assert(b.includes('logos.publishBatch(step.batch)'));assert(b.includes('logos.refresh()'));assert(!b.includes('function refreshLogos('));
