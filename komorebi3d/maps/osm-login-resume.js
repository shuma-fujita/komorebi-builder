// One-time editor/game state for an OSM OAuth round trip, never for normal reload.
// No OAuth credentials, tokens or user identifiers are stored here.
const KEY='komorebi3d:osm-oauth-editor-resume:v1';
const TTL_MS=30*60*1000;
const getStore=()=>{try{return sessionStorage;}catch(_){return null;}};

export function saveOsmLoginResume({environment,state,game,editor},now=Date.now()){
 const storage=getStore();
 if(!storage||!['test','production'].includes(environment)||
  typeof state!=='string'||!/^[a-zA-Z0-9_-]{16,}$/.test(state)||
  !game||!editor)return false;
 try{
  storage.setItem(KEY,JSON.stringify({version:1,environment,state,createdAt:now,game,editor}));
  return true;
 }catch(_){return false;}
}

export function consumeOsmLoginResume(search,now=Date.now()){
 const storage=getStore();
 if(!storage)return null;
 // A regular reload must not restore, or leave a stale draft for a later visit.
 const params=new URLSearchParams(search||'');
 if(!params.has('code')&&!params.has('error')){
  try{storage.removeItem(KEY);}catch(_){}
  return null;
 }
 let saved;
 try{saved=JSON.parse(storage.getItem(KEY)||'null');}
 catch(_){saved=null;}
 try{storage.removeItem(KEY);}catch(_){}
 if(!saved||saved.version!==1||!['test','production'].includes(saved.environment)||
  typeof saved.state!=='string'||params.get('state')!==saved.state||
  !Number.isFinite(saved.createdAt)||now<saved.createdAt||now-saved.createdAt>TTL_MS||
  !saved.game||!saved.editor)return null;
 return {environment:saved.environment,game:saved.game,editor:saved.editor};
}

// Capture only the geometry/OSM inputs needed by createBuildingEditorPreview.
// Never store GPU buffers, map tile contents, logo image bytes or unrelated POIs.
export function captureOsmEditorPreviewSource(details){
 const feature=details?.building,source=feature?.previewSource;
 if(feature?.type!=='building'||!['way','relation'].includes(feature.osmType)||
  !Array.isArray(feature.bounds)||feature.bounds.length!==4||
  !feature.bounds.every(Number.isFinite)||!Number.isFinite(feature.height)||
  !source||!Array.isArray(source.geometry)||source.geometry.length<4||
  source.geometry.length>3000||!source.tags||typeof source.tags!=='object')return null;
 const geometry=[];
 for(const point of source.geometry){
  if(!Number.isFinite(point.lat)||!Number.isFinite(point.lon))return null;
  geometry.push({lat:point.lat,lon:point.lon});
 }
 const tile=feature.previewTile;
 const previewTile=tile?{id:tile.id,gridX:tile.gridX,gridY:tile.gridY,sizeM:tile.sizeM}:null;
 const shops=[];
 for(const shop of details.shops||[]){
  if(shop?.kind!=='poi'||shop.osmType!=='node'||!Number.isFinite(shop.x)||
   !Number.isFinite(shop.z)||!shop.tags||typeof shop.tags!=='object')continue;
  if(shops.length>=300)return null;
  shops.push({kind:'poi',osmType:'node',osmId:shop.osmId,
   osmVersion:shop.osmVersion??null,x:shop.x,z:shop.z,
   name:shop.name||'',tags:{...shop.tags},outsideFootprint:!!shop.outsideFootprint});
 }
 const snapshot={building:{type:'building',osmType:feature.osmType,
  osmId:feature.osmId,osmVersion:feature.osmVersion??null,
  bounds:[...feature.bounds],height:feature.height,previewTile,
  previewSource:{type:source.type,id:source.id,version:source.version??null,
   tags:{...source.tags},geometry}},shops};
 // Bound the storage footprint even if an unusual OSM object has huge tags.
 try{return JSON.stringify(snapshot).length<=256*1024?snapshot:null;}catch(_){return null;}
}

export function isOsmEditorPreviewSource(snapshot,ownerKey){
 const building=snapshot?.building,source=building?.previewSource;
 return !!building&&typeof ownerKey==='string'&&ownerKey===building.osmType+':'+building.osmId&&
  building.type==='building'&&Array.isArray(building.bounds)&&building.bounds.length===4&&
  building.bounds.every(Number.isFinite)&&Number.isFinite(building.height)&&
  Array.isArray(source?.geometry)&&source.geometry.length>=4&&
  source.geometry.every(p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon))&&
  Array.isArray(snapshot.shops)&&snapshot.shops.length<=300;
}
