// Isolated OSM-building view for the tenant editor.
// Reuses the same map geometry builder, without moving the helicopter or changing
// the original map meshes. No animation dependencies.
import {BUILDING_PREVIEW_RATIO,buildingPreviewCenterY} from './building-editor-layout.js?v=ratio-centered-20261121';
let previewRevision=0;
// Temporary identities belong to this preview only; never serialize them to OSM.
export function createPreviewIdentityResolver(){
 const ids=new Map();
 return (type,key)=>{
  const identity=type+'/'+String(key);
  if(!ids.has(identity))ids.set(identity,-(ids.size+1));
  return ids.get(identity);
 };
}
// The editor receives operations from its running host, never a second Registry.
export function createBuildingEditorPreviewTools(world,parseIntegerLevel){
 if(!world)throw TypeError('Missing host World preview operations');
 const {placeObjectPoint,DEFAULT_STOREY_HEIGHT_M,estimateBuildingHeight,validBuildingHeight,buildMap,refreshRemoteLogoBuilding,createMapCoordinates}=world;
 for(const fn of [parseIntegerLevel,placeObjectPoint,estimateBuildingHeight,validBuildingHeight,buildMap,refreshRemoteLogoBuilding,createMapCoordinates])if(typeof fn!=='function')throw TypeError('Missing host World preview operation');
 if(!Number.isFinite(DEFAULT_STOREY_HEIGHT_M)||DEFAULT_STOREY_HEIGHT_M<=0)throw TypeError('Missing host World storey height');

// Optional draft tags affect only this isolated preview, never OSM or the map.
function createBuildingEditorPreview(feature,shops,createMeshGeometry,draft=null,floorTenants=null,editorFacadeDecision=null){

 if(!feature||!feature.previewSource||!Array.isArray(feature.bounds))return null;
 const [minX,maxX,minZ,maxZ]=feature.bounds;
 if(![minX,maxX,minZ,maxZ,feature.height].every(Number.isFinite))return null;
 const tile=feature.previewTile;
 const coordinates=createMapCoordinates(tile);
 const temporaryId=createPreviewIdentityResolver();
 // Supply nearby store nodes so the existing facade/tenant matching logic runs.
 let tenantNodes=(shops||[]).filter(s=>s.kind==='poi'&&s.osmType==='node'&&
  (s.draftNode?Array.isArray(s.draftPoint)&&s.draftPoint.every(Number.isFinite):Number.isFinite(s.x)&&Number.isFinite(s.z))).map(s=>({
   type:'node',id:s.draftNode?temporaryId('node',s.osmId):s.osmId,version:s.osmVersion??null,
   ...(s.draftNode?{komorebiDraft:s.osmId}:{}),
   ...coordinates.osmAt(...(s.draftNode?s.draftPoint:[s.x,s.z])),
   tags:{...(s.tags||{})}
 }));
 // Use authoritative tenant geometry for both sides; overlay session-local floor drafts only on After.
 if(Array.isArray(floorTenants)){
  const original=floorTenants.filter(t=>!t.sameBuilding&&(t.type==='node'?Array.isArray(t.point):Array.isArray(t.polygon)));
  const keys=new Set(original.map(t=>t.key));
  const draftShops=new Map((shops||[]).filter(s=>s.draftNode).map(s=>[s.osmId,s]));
  const byKey=new Map(original.map(t=>[t.key,t]));
  const plan=Array.isArray(draft?.floorDraft)?draft.floorDraft:original.map(t=>({id:t.key,t:t.type==='node'?'Node':'Way',p:t.type==='node'?[t.point]:t.polygon,closed:t.type==='way',level:t.level}));
  const elements=[];
  for(const entry of plan){
   const base=byKey.get(entry.id),type=entry.t==='Way'?'way':'node';
   if(!Array.isArray(entry.p)||!entry.p.every(q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite))||!entry.p.length||type==='way'&&(!entry.closed||entry.p.length<3))continue;
   // Converted Nodes need a distinct temporary Way ID, not an existing Way's OSM ID.
   const id=base&&base.type===type?base.id:temporaryId(type,entry.id);
   if(!Number.isFinite(Number(id)))continue;
   const tags=base?{...(draft?.tags&&draft.osmType===base.type&&String(draft.osmId)===String(base.id)?draft.tags:base.tags)}:{...(draftShops.get(entry.id)?.tags||{}),...(entry.tags||{}),level:String(entry.level??'')};
   const pts=entry.p.map(q=>coordinates.osmAt(...q));
   const draftIdentity=String(entry.id).startsWith('draft/')?{komorebiDraft:entry.id}:{};
   elements.push(type==='node'?{type,id,tags,...draftIdentity,...pts[0]}:{type,id,tags,...draftIdentity,geometry:[...pts,pts[0]]});
  }
  const replaced=new Set(elements.map(n=>n.type+'/'+n.id));
  tenantNodes=[...tenantNodes.filter(n=>!keys.has(n.type+'/'+n.id)&&!replaced.has(n.type+'/'+n.id)&&!(Array.isArray(draft?.floorDraft)&&Number(n.id)<0)),...elements];
 }
 // Match by original OSM ID, never by a copied development-server ID.
 let tenantLevelChanged=false;
 if(draft?.tags){
  const target=tenantNodes.find(n=>draft.osmType==='node'&&String(n.id)===String(String(draft.osmId).startsWith('draft/')?temporaryId('node',draft.osmId):draft.osmId));
  if(target){
   tenantLevelChanged=String(target.tags.level??'')!==String(draft.tags.level??'');
   target.tags={...draft.tags};
  }
 }
 const e=feature.previewSource;
 const editingBuilding=!!draft?.tags&&draft.osmType===feature.osmType&&
  String(draft.osmId)===String(feature.osmId);
 const buildingTags={...(editingBuilding?draft.tags:e.tags||{})};
 // Recompute the baseline from KED1 tags, never from the MVT display height.
 const originalHeight=Number(buildingTags.height);
 const originalLevels=Number(buildingTags['building:levels']);
 let previewHeight=validBuildingHeight(originalHeight)?originalHeight:estimateBuildingHeight(Number.isFinite(originalLevels)&&originalLevels>0?originalLevels:null);
 if(editingBuilding){
  const h=Number(buildingTags.height);
  const floors=Number(buildingTags['building:levels']);
  if(validBuildingHeight(h))previewHeight=h;
  else if(Number.isFinite(floors)&&floors>0)previewHeight=estimateBuildingHeight(floors);
 }
 // Preserve missing authoritative height for the same floor policy as the normal map.
 if(buildingTags.height!=null)buildingTags.height=String(previewHeight);
 // A level is zero-based: level=10 requires an 11th floor. For an
 // editor-only draft, grow the isolated building if needed; do not mutate
 // authoritative source geometry or write inferred levels back to OSM.
 if(tenantLevelChanged){
  const numericLevels=tenantNodes.filter(n=>n.tags?.shop==='convenience')
   .flatMap(n=>parseIntegerLevel(n.tags.level,{unsigned:true})||[])
   .filter(v=>v<45);
  const maxLevel=numericLevels.length?Math.max(...numericLevels):-1;
  if(maxLevel>=0){
   const explicitLevels=Number(buildingTags['building:levels']);
   const explicitCount=Number.isSafeInteger(explicitLevels)&&explicitLevels>0?explicitLevels:null;
   const baseCount=explicitCount??Math.max(1,Math.round(previewHeight/DEFAULT_STOREY_HEIGHT_M));
   const floorHeight=explicitCount?previewHeight/explicitCount:DEFAULT_STOREY_HEIGHT_M;
   const count=Math.max(baseCount,maxLevel+1);
   previewHeight=Math.max(previewHeight,count*floorHeight);
   buildingTags.height=String(previewHeight);
   buildingTags['building:levels']=String(count);
  }
 }
 const building={...e,tags:buildingTags};
 const map={tile,elements:[building,...tenantNodes],editorFacadeDecision};
 const result=buildMap(map,{halfSize:Math.max(1000,Math.abs(minX)+30,Math.abs(maxX)+30,Math.abs(minZ)+30,Math.abs(maxZ)+30),
  priorityX:(minX+maxX)/2,priorityZ:(minZ+maxZ)/2});
 // Keep a miniature, independent map world so the regular remote-logo
 // replacement path can cut out the old wall/roof rather than overlay it.
 // No map-global meshes, queues or OSM source elements are mutated.
 const ownerKey=feature.osmType+'/'+feature.osmId;
 const meshes=[],buildingSlices=new Map();
 const revision=++previewRevision;
 for(const batch of result.displayBatches){
  const indices=new Map();
  for(let i=0;i<batch.meshes.length;i++){
   const mesh=batch.meshes[i];
   if(!mesh.positions?.length)continue;
   // Exclude the grassy ground, exactly as the old editor preview did.
   let raised=false;
   for(let j=1;j<mesh.positions.length;j+=3)if(mesh.positions[j]>.15){raised=true;break;}
   if(!raised)continue;
   indices.set(i,meshes.length);
   meshes.push(createMeshGeometry({
    id:'matsudo:editor-building:'+ownerKey+':'+revision+':'+meshes.length,
    positions:mesh.positions,normals:mesh.normals,colors:mesh.colors
   }));
  }
  for(const slice of batch.buildingSlices||[])if(slice.osmKey===ownerKey&&indices.has(slice.meshIndex))
   buildingSlices.set(ownerKey,{meshIndex:indices.get(slice.meshIndex),start:slice.start,end:slice.end});
 }
 if(!meshes.length)return null;
 const rebuilt=result.mapFeatures.find(f=>f.type==='building'&&f.osmType===feature.osmType&&String(f.osmId)===String(feature.osmId));
 if(!rebuilt?.bounds||!Number.isFinite(rebuilt.height))return null;
 const [actualMinX,actualMaxX,actualMinZ,actualMaxZ]=rebuilt.bounds;
 const logoCandidates=[...new Set(result.displayBatches.flatMap(batch=>
  (batch.genericLogoCandidates||[]).filter(candidate=>candidate.osmKey===ownerKey)
   .flatMap(candidate=>candidate.ids||[])))];
 return {geometry:meshes,meshes,liveMeshes:new Map(),buildingSlices,sourceMap:map,
  genericReady:new Map(),ownerKey,logoCandidates,mapFeatures:result.mapFeatures,
  texturedFaces:result.texturedFaces,pose:rebuilt.pose,centerX:(actualMinX+actualMaxX)/2,centerZ:(actualMinZ+actualMaxZ)/2,
  width:Math.max(3,actualMaxX-actualMinX),depth:Math.max(3,actualMaxZ-actualMinZ),height:Math.max(3,rebuilt.height)};
}

// Apply ONLY logos eligible for this isolated building. The identical
// refreshRemoteLogoBuilding path handles Commons and Registry precedence,
// opaque wall removal, glazing and top-floor roof ownership for both A and B.
function applyBuildingEditorPreviewLogos(preview,ids,createMeshGeometry){
 if(!preview?.sourceMap||!preview.ownerKey||!Array.isArray(ids)||!ids.length)return false;
 const eligible=new Set(preview.logoCandidates||[]);
 const accepted=ids.filter(id=>eligible.has(id));
 if(!accepted.length||!refreshRemoteLogoBuilding(preview,preview.ownerKey,accepted,createMeshGeometry))
  return false;
 preview.geometry=preview.meshes.filter(Boolean).concat([...preview.liveMeshes.values()]);
 return true;
}

// The 3D canvas remains full height under the editor sheet.
// Center the building in the uncovered upper preview at y=ratio/2.
function buildingEditorCamera(preview,aspect,{yaw=0,zoom=1}={},previewRatio=BUILDING_PREVIEW_RATIO){
 const {centerX:x,centerZ:z,width,depth,height}=preview;
 const centerY=buildingPreviewCenterY(previewRatio);
 const visibleRatio=centerY*2;
 const safeAspect=Math.max(.24,Math.min(2,Number.isFinite(aspect)?aspect:1));
 const center=placeObjectPoint(preview.pose,[x,height*.5,z]);
 // Rotate the camera around the vertical axis only. Pitch stays unchanged.
 const angle=Math.atan2(.65,.75)+(Number.isFinite(yaw)?yaw:0);
 const direction=[Math.sin(angle)*Math.hypot(.65,.75),.48,Math.cos(angle)*Math.hypot(.65,.75)];
 const directionLength=Math.hypot(...direction);
 const backward=direction.map(v=>v/directionLength);
 const forward=backward.map(v=>-v);
 const right=[-forward[2],0,forward[0]];
 const rightLength=Math.hypot(...right);
 for(let i=0;i<3;i++)right[i]/=rightLength;
 const up=[
  right[1]*forward[2]-right[2]*forward[1],
  right[2]*forward[0]-right[0]*forward[2],
  right[0]*forward[1]-right[1]*forward[0]
 ];
 const tanHalf=Math.tan(45*Math.PI/360);
 // Fit the full box into the visible top strip for *every* yaw without
 // changing zoom during orbit. The box corners sweep a radius around its
 // vertical center, so their extrema can be solved analytically (no sampling).
 // The shifted camera aims the box center at NDC y=(1-previewRatio).
 // For a corner with forward-depth term b, vertical term u and horizontal r:
 //   horizontal: distance >= b + abs(r)/(aspect*tanHalf)
 //   upper:      distance >= (u + tanHalf*b)/(previewRatio*tanHalf)
 //   lower:      distance >= (-u -(1-2*previewRatio)*tanHalf*b)/
 //                          (previewRatio*tanHalf)
 // Maximize these expressions over all yaw angles and all eight box corners.
 // Vertical horizontal-components are collinear, so use absolute sums;
 // only the left/right fit combines orthogonal radial and tangent terms.
 const radius=Math.hypot(width,depth)/2;
 const elevation=Math.abs(backward[1]);
 const horizontal=Math.sqrt(1-elevation*elevation);
 const halfHeight=height*.5;
 const horizontalSlope=tanHalf*safeAspect;
 const verticalSlope=visibleRatio*tanHalf;
 // Only the near-plane check uses a small depth guard; no visual padding.
 const minDepth=radius*horizontal+halfHeight*elevation+.2;
 const horizontalDistance=radius*Math.hypot(horizontal,1/horizontalSlope)+
  halfHeight*elevation;
 const upperDistance=(radius*Math.abs(tanHalf*horizontal-elevation)+
  halfHeight*(horizontal+tanHalf*elevation))/verticalSlope;
 const bottomCoefficient=(1-2*visibleRatio)*tanHalf;
 const lowerDistance=(radius*Math.abs(elevation-bottomCoefficient*horizontal)+
  halfHeight*Math.abs(horizontal+bottomCoefficient*elevation))/verticalSlope;
 let distance=Math.max(minDepth,horizontalDistance,upperDistance,lowerDistance);
 // Default distance fits all corners; pinch modifies only distance.
 distance/=Math.max(.55,Math.min(3,Number.isFinite(zoom)?zoom:1));
 // Shift the camera's center ray down so the building appears at
 // y=visibleRatio/2 measured from the top of the full canvas.
 const offset=distance*tanHalf*(1-visibleRatio);
 const eye=center.map((v,i)=>v+backward[i]*distance-up[i]*offset);
 const target=center.map((v,i)=>v-up[i]*offset);
 return {eye,target};
}
 return {createBuildingEditorPreview,applyBuildingEditorPreviewLogos,buildingEditorCamera};
}
