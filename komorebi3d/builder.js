import {createRenderer} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@aeb84fc88f3e60c9c5a0717815ab2dd5e3a3551e/engine/3d/renderer/RendererFactory.js';
import {createMeshGeometry,createMeshRenderSnapshot} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@aeb84fc88f3e60c9c5a0717815ab2dd5e3a3551e/engine/3d/renderer/MeshRenderSnapshot.js';
import {loadMap} from './maps/map-loader.js';
import {createMapBuildSteps,createLateLogoCandidateIndex} from './maps/map-builder.js';
import {createMapLabels,oauthLoginResume} from './maps/map-labels.js';
import {createBuildingEditorPreview,buildingEditorCamera,applyBuildingEditorPreviewLogos} from './maps/building-editor-preview.js';
import {createMapFacadeTextureLayer,prepareFacadeImageMetadata} from './maps/map-facade-textures.js';
import {createLogoWorkQueue} from './maps/logo-work-queue.js';
import {refreshRemoteLogoBuilding,patchLiveGeofabrikMap} from './maps/map-live-osm-changes.js';
import {enqueueRemoteLogoCandidate,advanceRemoteLogoCandidates,partitionRemoteLogoCandidates} from './maps/remote-logo-queue.js';
import {loadLogoRegistryCatalog,subscribeLogoRegistryEntries,registryImageError} from './maps/logo-registry-source.js';
import {loadWikidataLogo} from './maps/wikidata-logo.js';
import {priorityDistanceSq,comparePriority,shouldReprioritize} from './maps/map-priority.js';
import {saveOsmLoginResume,captureOsmEditorPreviewSource,isOsmEditorPreviewSource} from './maps/osm-login-resume.js';
import {getOsmReviewStorageCheck} from './maps/osm-review-storage-check.js';
import {applyOsmTagChanges} from './maps/osm-pending-changes.js';
const $=id=>document.getElementById(id);
const host=$('surface'),button=$('load');
let canvas=$('map'),renderer,facades,labels,preview=null,edit=null,gesture={},frame=0,ready=false,busy=false;
let resume=oauthLoginResume,activeSource=null,activeTile=null,activeBackend=null;
function captureLogin({environment,state,editor}){
 const game={world:'builder',source:activeSource,tile:activeTile,backend:activeBackend,x,z,distance,gesture};
 const ownerKey=edit?.building?edit.building.osmType+':'+edit.building.osmId:editor.ownerKey;
 const savedEditor={...editor,ownerKey};
 if(!saveOsmLoginResume({environment,state,game,editor:savedEditor}))return false;
 try{
  const preview=captureOsmEditorPreviewSource(edit);
  if(isOsmEditorPreviewSource(preview,ownerKey))saveOsmLoginResume({environment,state,game,editor:{...savedEditor,preview}});
 }catch(error){console.warn('Optional OAuth preview capture failed',error);}
 return true;
}
function restoreLogin(){
 if(!resume||resume.game?.world!=='builder'||resume.editor?.mapSource!==activeSource)return;
 const saved=resume;
 if(labels.restoreEditor(saved.editor)){gesture=saved.game.gesture||{};resume=null;status('OSMログイン前の編集状態を復元しました');}
}
function reviewChanged({review}){
 const type=review.osm.type,id=String(review.osm.id);
 labels?.refreshPendingTags();labels?.refreshPendingTenants();
 if(activeSource!=='new'||activeTile!=='0_0'||!world?.ready)return {applied:false,reason:'新2kmの再読み込み時に反映します'};
 const map=world.sourceMap,key=type+'/'+id;
 const element=map.elements.find(e=>e.type===type&&String(e.id)===id);
 if(!element)return {applied:false,reason:'対象要素が地図にありません'};
 const originals=map.reviewStorageOriginalTags;
 if(!(originals instanceof Map))return {applied:false,reason:'元タグの保管先がありません'};
 const saved=getOsmReviewStorageCheck(type,id);
 if(saved&&!originals.has(key))originals.set(key,{...element.tags});
 const original=originals.get(key);
 if(!saved&&!original)return {applied:true,rebuiltBuildings:0};
 if(saved?.osmVersion!=null&&Number(element.version)>saved.osmVersion)return {applied:false,reason:'地図の方が新しい'};
 const target=saved?applyOsmTagChanges(original||element.tags||{},saved.changes):{...original};
 const current=element.tags||{},changes={};
 for(const name of new Set([...Object.keys(current),...Object.keys(target)]))
  if(current[name]!==target[name])changes[name]=Object.hasOwn(target,name)?target[name]:null;
 const version=saved?.osmVersion??element.version;
 if(!Object.keys(changes).length&&Number(version)===Number(element.version))return {applied:true,rebuiltBuildings:0};
 const result=patchLiveGeofabrikMap(world,{type,id,version,changes},createMeshGeometry);
 if(result.applied){registryDirty=true;labels.reconcileLabels(world.labels);labels.setBuildingFeatures(world.mapFeatures);}
 return result;
}
let world=null,registryDirty=false,previewDone=new Set();
const boundsCache=new WeakMap();
let uploadedCandidates=new Set();
function visibleGeometry(pose,aspect){
 const [ex,ey,ez]=pose.eye,dx=pose.target[0]-ex,dy=pose.target[1]-ey,dz=pose.target[2]-ez;
 const len=Math.hypot(dx,dy,dz);if(!(len>0&&aspect>0))return ()=>true;
 const fx=dx/len,fy=dy/len,fz=dz/len,tangent=Math.tan(pose.fovDegrees*Math.PI/360)*Math.hypot(1,aspect),cos=1/Math.hypot(1,tangent),sin=tangent*cos;
 return geometry=>{
  let b=boundsCache.get(geometry);
  if(!b){const p=geometry.positions,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<p.length;i++){const j=i%3;lo[j]=Math.min(lo[j],p[i]);hi[j]=Math.max(hi[j],p[i]);}b={center:lo.map((v,i)=>(v+hi[i])/2),r:Math.hypot(...hi.map((v,i)=>v-lo[i]))/2};boundsCache.set(geometry,b);}
  const px=b.center[0]-ex,py=b.center[1]-ey,pz=b.center[2]-ez,depth=px*fx+py*fy+pz*fz,margin=b.r+20;
  return depth>=-margin&&depth<=pose.far+margin&&Math.sqrt(Math.max(0,px*px+py*py+pz*pz-depth*depth))*cos-depth*sin<=margin;
 };
}
function releaseRemovedGeometry(){
 const retained=new Set([world,preview].filter(Boolean).flatMap(w=>[...w.meshes,...w.liveMeshes.values()].filter(Boolean)));
 for(const g of uploadedCandidates)if(!retained.has(g))renderer.releaseGeometry(g);
 uploadedCandidates=retained;
}
const wikiFailed=new Set();
const failed=id=>id.startsWith('registry:')?Boolean(registryImageError(id)):wikiFailed.has(id);
function requestWiki(id){if(!id.startsWith('registry:')&&!wikiFailed.has(id))void loadWikidataLogo(id).catch(()=>wikiFailed.add(id));}
function enqueue(candidate,registryOnly=false){
 if(!world)return;
 for(const id of enqueueRemoteLogoCandidate(world,candidate,{registryOnly,isFailed:failed}))requestWiki(id);
}
subscribeLogoRegistryEntries(()=>{registryDirty=true;});
function refreshLogos(){
 if(preview){
  const ids=[];
  for(const id of preview.logoCandidates||[]){
   if(previewDone.has(id))continue;
   if(failed(id)||facades.genericFailure(id)){previewDone.add(id);continue;}
   if(facades.preloadGeneric(id)){previewDone.add(id);ids.push(id);}
  }
  if(ids.length)applyBuildingEditorPreviewLogos(preview,ids,createMeshGeometry);
  return;
 }
 if(!world||edit)return;
 if(registryDirty&&world.ready){
  registryDirty=false;
  const index=createLateLogoCandidateIndex(world.sourceMap,1000);
  for(const candidate of index?.candidates(world.mapFeatures)||[])enqueue(candidate,true);
 }
 const priority=world.genericLogoPriority;
 if(!priority.order||priority.dirty||shouldReprioritize(priority.focusX,priority.focusZ,x,z)){
 priority.focusX=x;priority.focusZ=z;priority.dirty=false;
 priority.order=[...world.genericPending.keys()].map((key,index)=>{
  const c=priority.centers.get(key);
  return {key,index,distanceSq:c?priorityDistanceSq(c.x,c.z,x,z):Infinity};
 }).sort(comparePriority);
 }
 for(const {key} of priority.order){
  let ids=world.genericPending.get(key);if(!ids)continue;
  const rejected=ids.filter(id=>failed(id)||facades.genericFailure(id));
  if(rejected.length){
   ids=advanceRemoteLogoCandidates(ids,rejected,world.genericFallbacks.get(key)||{}).filter(id=>!failed(id)&&!facades.genericFailure(id));
   for(const id of ids)requestWiki(id);
  }
  const {ready,waiting}=partitionRemoteLogoCandidates(ids,id=>facades.preloadGeneric(id));
  if(waiting.length)world.genericPending.set(key,waiting);else world.genericPending.delete(key);
  if(ready.length){
   try{refreshRemoteLogoBuilding(world,key,ready,createMeshGeometry);}
   catch(error){console.warn('Remote logo swap failed',key,error);}
   break;
  }
 }
}
let x=0,z=0,distance=160,drag=null;
const status=s=>{$('status').textContent=s};
const yieldFrame=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
const workQueue=createLogoWorkQueue(work=>requestAnimationFrame(()=>setTimeout(work,0)));
const drawItem=(geometry,id)=>({id,geometry,position:[0,0,0],yaw:0,opacity:1,visible:true});
function camera(){return {eye:[x,distance*.65,z+distance],target:[x,0,z],fovDegrees:45,near:.1,far:2200};}
function refreshPreview(draft=null){previewDone=new Set();preview=edit?.building?createBuildingEditorPreview(edit.building,edit.shops,createMeshGeometry,draft):null;}
function bindCanvas(){
 canvas.addEventListener('pointerdown',e=>{if(edit)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>2)drag.moved=true;if(drag.moved){x=Math.max(-1000,Math.min(1000,x-dx*distance/400));z=Math.max(-1000,Math.min(1000,z-dy*distance/400));drag.x=e.clientX;drag.y=e.clientY;}});
 canvas.addEventListener('pointerup',e=>{if(!drag||drag.id!==e.pointerId)return;if(!drag.moved&&!busy){const hit=labels?.hitTest(e.clientX,e.clientY);if(hit)labels.openHit(hit);else labels?.selectTappedBuildingAt(e.clientX,e.clientY);}drag=null;});
 canvas.addEventListener('pointercancel',()=>{drag=null});
 canvas.addEventListener('wheel',e=>{if(edit)return;e.preventDefault();distance=Math.max(15,Math.min(800,distance*Math.exp(e.deltaY*.001)));},{passive:false});
}
async function load(){
 if(busy||edit)return;busy=true;button.disabled=true;ready=false;
 try{
  labels?.dispose();labels=null;facades?.dispose();renderer?.dispose();renderer=null;uploadedCandidates=new Set();
  const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;bindCanvas();
  world=null;registryDirty=true;preview=null;x=0;z=0;distance=160;
  const source=activeSource=$('source').value;activeTile=$('tile').value;activeBackend=$('backend').value;
  if(resume?.game?.world==='builder'){const g=resume.game;if([g.x,g.z,g.distance].every(Number.isFinite)){x=Math.max(-1000,Math.min(1000,g.x));z=Math.max(-1000,Math.min(1000,g.z));distance=Math.max(15,Math.min(800,g.distance));}}
  renderer=await createRenderer($('backend').value,{profile:'mesh',settings:{background:{color:'#c0d6c5'},fog:{enabled:true,mode:'linear',color:'#c0d6c5',start:1000,end:2200}}});
  await renderer.initialize({canvas});facades=createMapFacadeTextureLayer(renderer,{workQueue});
  labels=createMapLabels(host,{screen:'A',mapSource:source,onEditorStateChange:(open,details)=>{edit=open?details:null;gesture={};refreshPreview();button.disabled=busy||open;},onEditorPreviewGesture:g=>{gesture=g;},onEditorDraftChange:refreshPreview,onOsmLoginRedirect:captureLogin,onReviewStorageChange:reviewChanged,getProductionBaseTags:item=>activeSource==='new'?(world?.sourceMap?.reviewStorageOriginalTags?.get(item.osmType+'/'+item.osmId)??null):null});
  ready=true;if(resume?.editor?.preview)restoreLogin();await prepareFacadeImageMetadata();
  const map=await loadMap({source,tileId:activeTile,onLog:status});
  world={sourceMap:map,ready:false,meshes:[],texturedFaces:[],buildingSlices:new Map(),liveMeshes:new Map(),genericReady:new Map(),genericPending:new Map(),genericFallbacks:new Map(),genericLogoPriority:{centers:new Map()},mapFeatures:[],labels:[]};
  void loadLogoRegistryCatalog().then(()=>{registryDirty=true;}).catch(error=>console.warn('Registry unavailable',error));
  const steps=createMapBuildSteps(map,{halfSize:1000,timeBatched:true,splitPreparation:true});
  let control,started=performance.now(),index=0;
  for(;;){
   const result=steps.next(control);control=undefined;
   if(result.done){world.ready=true;world.mapFeatures=result.value.mapFeatures;world.labels=result.value.labels;labels.setLabels(result.value.labels);labels.setBuildingFeatures(result.value.mapFeatures);status('地図生成完了: '+result.value.counts.buildings+' 建物');restoreLogin();resume=null;break;}
   const step=result.value;
   if(step.type==='batch'){
    const offset=world.meshes.length;
    for(const mesh of step.batch.meshes){const id='map:'+index++;world.meshes.push(mesh.positions.length?createMeshGeometry({id,positions:mesh.positions,normals:mesh.normals,colors:mesh.colors}):null);}
    for(const slice of step.batch.buildingSlices||[])world.buildingSlices.set(slice.osmKey,{...slice,meshIndex:offset+slice.meshIndex});
    world.texturedFaces.push(...(step.batch.texturedFaces||[]));
    for(const candidate of step.batch.genericLogoCandidates||[])enqueue(candidate);labels.appendLabels(step.batch.labels||[]);labels.appendBuildingFeatures(step.batch.mapFeatures||[]);status('地図生成 '+step.processed+' / '+step.total);
   }
   if(step.type==='feature'&&performance.now()-started>=6){control={flush:true,playerX:x,playerZ:z};}
   if(step.type==='batch'||step.type==='preparation'||performance.now()-started>=6){await yieldFrame();started=performance.now();}
  }
 }catch(error){status('読み込み失敗: '+error.message);console.error(error);}
 finally{busy=false;button.disabled=Boolean(edit);}
}
function render(){
 requestAnimationFrame(render);if(!ready||!renderer)return;
 try{
  const pose=preview?{...buildingEditorCamera(preview,canvas.clientWidth/Math.max(1,canvas.clientHeight),gesture),fovDegrees:45,near:.1,far:2200}:camera();
  try{refreshLogos();}catch(error){console.warn('Optional logo update failed',error);}
  const active=preview||world;
  const visible=preview?()=>true:visibleGeometry(pose,canvas.clientWidth/Math.max(1,canvas.clientHeight));
  const items=active?[...active.meshes,...active.liveMeshes.values()].filter(g=>g&&visible(g)).map(g=>drawItem(g,g.id)):[];
  const width=Math.round(canvas.clientWidth*(window.devicePixelRatio||1)),height=Math.round(canvas.clientHeight*(window.devicePixelRatio||1));if(width!==canvas._builderWidth||height!==canvas._builderHeight){renderer.resize();canvas._builderWidth=width;canvas._builderHeight=height;}renderer.render(createMeshRenderSnapshot({frameId:++frame,camera:pose,objects:items}),facades.prepare(active?.texturedFaces||[]));facades.releaseRetired();releaseRemovedGeometry();
  if(!edit)labels?.update(pose,{x,y:distance*.65,z});
 }catch(error){ready=false;status('描画失敗: '+error.message);console.error(error);}
}
document.querySelectorAll('[data-move]').forEach(b=>b.addEventListener('click',()=>{if(edit)return;switch(b.dataset.move){case 'left':x-=20;break;case 'right':x+=20;break;case 'forward':z-=20;break;case 'back':z+=20;break;case 'near':distance/=1.2;break;case 'far':distance*=1.2;break;}x=Math.max(-1000,Math.min(1000,x));z=Math.max(-1000,Math.min(1000,z));distance=Math.max(15,Math.min(800,distance));}));
if(resume?.game?.world==='builder'){
 const g=resume.game;
 for(const [id,value] of [['source',g.source],['tile',g.tile],['backend',g.backend]])if([...$(id).options].some(o=>o.value===value))$(id).value=value;
}else resume=null;
button.addEventListener('click',load);requestAnimationFrame(render);load();
