import {updateMapElement} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@551065b7cad6f345fe15d651ca4977abac8d043c/komorebi3d/maps/map-building-update.js';
// Compatibility for older Builder callers. New callers supply complete tags directly.
export function patchLiveGeofabrikMap(world,entry,createMeshGeometry){
 if(!world?.ready||!world.sourceMap)return {applied:false,reason:'map-not-ready'};
 const source=world.sourceMap.elements.find(e=>e.type===entry.type&&String(e.id)===String(entry.id));
 if(!source)return {applied:false,reason:'not-in-tile'};
 const tags={...source.tags};
 for(const [key,value] of Object.entries(entry.changes)){if(value===null)delete tags[key];else tags[key]=value;}
 const result=updateMapElement(world,{type:entry.type,id:entry.id,version:entry.version,tags},createMeshGeometry);
 return result.applied?{applied:true,rebuiltBuildings:result.buildingKeys.length}:result;
}
export {refreshRemoteLogoBuilding,refreshGenericWikidataBuilding} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@551065b7cad6f345fe15d651ca4977abac8d043c/komorebi3d/maps/remote-logo-geometry.js';
