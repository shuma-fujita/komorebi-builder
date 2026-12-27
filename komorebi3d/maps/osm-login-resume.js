// One-time editor/game state for an OSM OAuth round trip, never for normal reload.
// No OAuth credentials, tokens or user identifiers are stored here.
const KEY='komorebi3d:osm-oauth-editor-resume:v1';
const TTL_MS=30*60*1000;
const getStore=()=>{try{return sessionStorage;}catch(_){return null;}};

export function saveOsmLoginResume({environment,state,game,editor},now=Date.now()){
 const storage=getStore();
 if(!storage||environment!=='production'||
  typeof state!=='string'||!/^[a-zA-Z0-9_-]{16,}$/.test(state)||
  !game||!editor)return false;
 try{
  const serialized=JSON.stringify({version:1,environment,state,createdAt:now,game,editor});
  if(serialized.length>512*1024)return false;
  storage.setItem(KEY,serialized);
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
 if(!saved||saved.version!==1||saved.environment!=='production'||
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
  ...(Array.isArray(feature.points)&&feature.points.length<=3000?{points:feature.points,tags:{...feature.tags}}:{}),
  previewSource:{type:source.type,id:source.id,version:source.version??null,
   tags:{...source.tags},geometry}},shops,
  floorTenants:Array.isArray(details.floorTenants)?details.floorTenants:null,
  editorFacadeDecision:details.editorFacadeDecision??null};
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

// Keep unsent floor-node position, identity and tags across a single OAuth round trip.
// Never persist tokens here and never turn a draft into a production node.
export function isOsmDraftNodeResumeItem(item){
 return item?.kind==='poi'&&item.osmType==='node'&&item.draftNode===true&&
  /^draft\/[1-9]\d*(?:-[A-Z]+)?$/.test(String(item.osmId??''))&&!item.createAttempt&&
  Array.isArray(item.draftPoint)&&item.draftPoint.length===2&&item.draftPoint.every(Number.isFinite)&&
  item.tags&&typeof item.tags==='object'&&!Array.isArray(item.tags)&&
  Object.entries(item.tags).every(([key,value])=>!!key&&typeof value==='string');
}
export function captureOsmDraftNodeResumeItem(item){
 if(!isOsmDraftNodeResumeItem(item))return null;
 return {kind:'poi',osmType:'node',osmId:String(item.osmId),draftNode:true,
  draftPoint:[...item.draftPoint],draftName:String(item.draftName||''),name:String(item.name||''),
  tags:{...item.tags}};
}
// Restore only the session-local draft; do not write localStorage or OSM.
export function restoreOsmDraftNodeState(state,snapshot){
 const draft=captureOsmDraftNodeResumeItem(snapshot);
 if(!draft||!state||!Array.isArray(state.items)||!Array.isArray(state.floor)||
  !(state.names instanceof Map))return null;
 const existing=state.items.find(item=>String(item.osmId)===draft.osmId);
 if(existing&&(!existing.draftNode||existing.createAttempt))return null;
 const item=existing||draft;
 if(existing)Object.assign(item,draft);
 else state.items.push(item);
 const floor={id:item.osmId,level:String(item.tags.level??''),t:'Node',
  p:[[...item.draftPoint]],closed:false,n:item.name,color:'#5398df'};
 const index=state.floor.findIndex(entry=>String(entry.id)===item.osmId);
 if(index>=0)state.floor[index]={...state.floor[index],...floor};
 else state.floor.push(floor);
 state.names.set(item.osmId,item.draftName||item.name);
 if(Number.isSafeInteger(state.nextId)&&/^draft\/[1-9]\d*$/.test(item.osmId))state.nextId=Math.max(state.nextId,Number(item.osmId.slice(6))+1);
 return item;
}

// Existing-node OAuth resumes carry WGS84, not a mutable floor-coordinate record.
export function captureOsmNodePositionResume(review){
 const {osm,basePosition,position}=review||{};
 const valid=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
 if(osm?.type!=='node'||!/^[1-9]\d*$/.test(String(osm.id))||!/^[1-9]\d*$/.test(String(osm.version))||!valid(basePosition)||!valid(position)||basePosition.lat===position.lat&&basePosition.lon===position.lon)return null;
 return {id:String(osm.id),version:String(osm.version),basePosition:{lat:basePosition.lat,lon:basePosition.lon},position:{lat:position.lat,lon:position.lon}};
}
export function restoreOsmNodePositionResume(snapshot,source){
 const move=captureOsmNodePositionResume({osm:{type:'node',id:snapshot?.id,version:snapshot?.version},basePosition:snapshot?.basePosition,position:snapshot?.position});
 if(!move||source?.type!=='node'||String(source.id)!==move.id||String(source.version)!==move.version||source.lat!==move.basePosition.lat||source.lon!==move.basePosition.lon||source.visible===false)return null;
 return move;
}
