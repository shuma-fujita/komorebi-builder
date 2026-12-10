import {adaptiveNearPlane} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@eb2f457a74f4acaffd9c5f206d93c488b442bfc8/engine/graphics/renderer/AdaptiveNearPlane.js';
import {createRenderer} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@eb2f457a74f4acaffd9c5f206d93c488b442bfc8/engine/graphics/renderer/RendererFactory.js';
import {createMeshGeometry,createMeshRenderSnapshot} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@eb2f457a74f4acaffd9c5f206d93c488b442bfc8/engine/graphics/renderer/MeshRenderSnapshot.js';
import {loadMap,TEST_TILE_ID,FREE_TILE_ID} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@599da90021c7259e06038f5be90a84e8899525eb/komorebi3d/maps/map-loader.js';
import {createMapCoordinates} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@599da90021c7259e06038f5be90a84e8899525eb/komorebi3d/maps/map-coordinates.js?v=wgs84-grid-20261210';
import {uenoOpeningPose} from './builder-opening-view.js';
import {createMapFilenameIndicator} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@599da90021c7259e06038f5be90a84e8899525eb/komorebi3d/maps/map-filename-indicator.js';
import {createMapBuildSteps,createLateLogoCandidateIndex} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@599da90021c7259e06038f5be90a84e8899525eb/komorebi3d/maps/map-builder.js?v=production-share-3';
import {createMapLabels,oauthLoginResume} from './maps/map-labels.js';
import {createBuildingEditorPreview,buildingEditorCamera,applyBuildingEditorPreviewLogos} from './maps/building-editor-preview.js';
import {createMapFacadeTextureLayer,prepareFacadeImageMetadata} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@599da90021c7259e06038f5be90a84e8899525eb/komorebi3d/maps/map-facade-textures.js?v=startup-direct-20261207';
import {createLogoWorkQueue} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@599da90021c7259e06038f5be90a84e8899525eb/komorebi3d/maps/logo-work-queue.js';
import {refreshRemoteLogoBuilding,patchLiveGeofabrikMap} from './maps/map-live-osm-changes.js';
import {enqueueRemoteLogoCandidate,advanceRemoteLogoCandidates,partitionRemoteLogoCandidates} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@599da90021c7259e06038f5be90a84e8899525eb/komorebi3d/maps/remote-logo-queue.js';
import {loadLogoRegistryCatalog,subscribeLogoRegistryEntries,registryImageError} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@599da90021c7259e06038f5be90a84e8899525eb/komorebi3d/maps/logo-registry-source.js?v=emission-settings-20261208';
import {loadWikidataLogo} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@599da90021c7259e06038f5be90a84e8899525eb/komorebi3d/maps/wikidata-logo.js?v=commons-edge-v1-20261128';
import {priorityDistanceSq,comparePriority,shouldReprioritize} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@599da90021c7259e06038f5be90a84e8899525eb/komorebi3d/maps/map-priority.js';
import {saveOsmLoginResume,captureOsmEditorPreviewSource,isOsmEditorPreviewSource} from './maps/osm-login-resume.js';
import {getOsmReviewStorageCheck} from './maps/osm-review-storage-check.js';
import {applyOsmTagChanges,recordConfirmedOsmTagChanges} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@599da90021c7259e06038f5be90a84e8899525eb/komorebi3d/maps/osm-pending-changes.js?v=osm-base-changes-20261206';
import {restoreBuilderSettings,saveBuilderSettings} from './builder-settings.js?v=unified-test-settings-20261210';
import {InvisibleTouchAdapter,mountGameScrollGuard} from './builder-touch.js';
import {InputManager} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@eb2f457a74f4acaffd9c5f206d93c488b442bfc8/engine/controller/input/InputManager.js';
import {mountTestControlsPanel,createGameView,mountRuntimeStatusPanel} from './dev-panel-components.js?v=builder-minimap-20261210';
import {mountDefaultPanelLayoutEditor} from './dev-panel-layout.js';
import {mountLocalStorageManager} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@599da90021c7259e06038f5be90a84e8899525eb/komorebi3d/local-storage-panel.js';
const $=id=>document.getElementById(id),host=$('play-surface'),view=createGameView(document.querySelector('.landscape-game'));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const defaults={worldId:'matsudo',renderMode:'B',screens:{A:{map:'old',engine:'A'},B:{map:'new',engine:'A'}},mapVisible:false,labelDebugVisible:false};
let state=restoreBuilderSettings(defaults),resume=oauthLoginResume,editorScreen=null,buildingTagHidden=false;
let editorComparison=null,editorGesture={},editorDraftFrame=0,editorDraft=null,pendingDraft=null,editorVersion=0,editorModeBefore=null,editorDetails=null,editorRegistryDirty=false;
const editorReadyLogos=new Set();
const defaultPose={x:0,z:0,distance:160,yaw:0,pitch:Math.atan(.65),altitude:0};
const poseState={...defaultPose};
let freeOpening=null,freeOpeningApplied=false;
const adapter=new InvisibleTouchAdapter(view.movePad,view.cameraPad),input=new InputManager(adapter);
mountGameScrollGuard(view);
function resetWorldPose(){
 Object.assign(poseState,defaultPose);adapter.resetZoom();freeOpeningApplied=false;
 if(state.worldId==='free'&&freeOpening){Object.assign(poseState,freeOpening);freeOpeningApplied=true;}
}
function applyFreeOpening(map){
 if(map.tile?.id!==FREE_TILE_ID)return;
 const opening=uenoOpeningPose(map,createMapCoordinates(map.tile));
 if(opening)freeOpening=opening;
 if(state.worldId!=='free'||freeOpeningApplied||!opening)return;
 Object.assign(poseState,opening);adapter.zoomFactor=opening.distance/160;freeOpeningApplied=true;
}
const subscribers=new Set(),statusFields={};
const api={getState:()=>({...state,status:statusFields}),subscribe:fn=>{subscribers.add(fn);return ()=>subscribers.delete(fn);}};
function publish(id,value){statusFields[id]=value;for(const fn of subscribers)fn({type:'status',id,value});}
function report(screen,s){publish(screen==='A'?'ea':'eb','画面'+screen+'：'+s);}
function notify(){for(const fn of subscribers)fn({type:'state'});}
function isVisible(screen){return state.renderMode==='compare'||state.renderMode===screen;}
function buildEditorPreview(draft=null){
 const p=createBuildingEditorPreview(editorDetails?.building,editorDetails?.shops||[],createMeshGeometry,draft);
 if(p)applyBuildingEditorPreviewLogos(p,[...editorReadyLogos],createMeshGeometry);
 return p;
}
function onEditorDraft(draft){
 if(!editorScreen||!editorComparison)return;
 pendingDraft=draft;
 if(editorDraftFrame)return;
 const version=editorVersion;
 editorDraftFrame=requestAnimationFrame(()=>{
  editorDraftFrame=0;
  if(version!==editorVersion||!editorScreen)return;
  const next=pendingDraft;pendingDraft=null;
  try{const after=buildEditorPreview(next);if(after){editorDraft=next;editorComparison.after=after;}}catch(error){console.warn('Editor draft preview failed',error);}
 });
}
function refreshEditorLogos(){
 if(!editorComparison)return;
 const previews=new Set([editorComparison.before,editorComparison.after]);
 if(editorRegistryDirty){
  editorRegistryDirty=false;
  try{const before=buildEditorPreview(),after=editorDraft?buildEditorPreview(editorDraft):before;if(before&&after)editorComparison={before,after};}catch(error){console.warn('Editor registry refresh failed',error);}
 }
 const current=new Set([editorComparison.before,editorComparison.after]);
 const ids=new Set([...current].flatMap(p=>p?.logoCandidates||[])),newlyReady=[];
 for(const id of ids){
  if(editorReadyLogos.has(id))continue;
  if(['A','B'].map(side=>screens[side].preloadEditorLogo(id)).every(Boolean)){editorReadyLogos.add(id);newlyReady.push(id);}
 }
 if(newlyReady.length)for(const p of current)applyBuildingEditorPreviewLogos(p,newlyReady,createMeshGeometry);
}
subscribeLogoRegistryEntries(()=>{if(editorScreen)editorRegistryDirty=true;});
function onEdit(screen,open,details=null){
 if(open){
  if(editorScreen)return;
  editorScreen=screen;editorDetails=details;editorGesture={};editorDraft=null;pendingDraft=null;editorReadyLogos.clear();editorVersion++;
  editorModeBefore=state.renderMode;input.pause();pointers.clear();
  try{const before=buildEditorPreview();editorComparison=before?{before,after:before}:null;}catch(error){console.warn('Editor preview failed',error);}
  state.renderMode='compare';notify();sync();
 }else if(editorScreen===screen){
  editorVersion++;if(editorDraftFrame)cancelAnimationFrame(editorDraftFrame);editorDraftFrame=0;pendingDraft=null;editorDraft=null;editorDetails=null;editorComparison=null;editorGesture={};editorRegistryDirty=false;editorReadyLogos.clear();
  editorScreen=null;state.renderMode=editorModeBefore||'B';editorModeBefore=null;notify();if(!document.hidden)input.resume();sync();
 }
}
const controls=document.querySelector('#test-ops-panel');
function makeScreen(screen){
const filenameIndicator=createMapFilenameIndicator($('panel-'+screen.toLowerCase()));
let canvas=screen==='A'?view.canvasA:view.canvasB,renderer,facades,labels,edit=null,frame=0,ready=false,busy=false;
let activeSource=null,activeTile=null,activeBackend=null,previewInitializing=null;
let loadFailed=false,loadController=null;
function desiredConfig(){return {map:state.worldId==='free'?'old':state.screens[screen].map,tile:state.worldId==='free'?FREE_TILE_ID:TEST_TILE_ID};}
function isCurrentMap(){const c=desiredConfig();return activeSource===c.map&&activeTile===c.tile;}
function cancelStaleLoad(){if(!isCurrentMap()){loadController?.abort();labels?.setViewportVisible(false);canvas.style.visibility='hidden';}}

function captureLogin({environment,state,editor}){
 const game={world:'builder',screen,source:activeSource,tile:activeTile,backend:'A',renderMode:editorModeBefore||state.renderMode,x:poseState.x,z:poseState.z,distance:poseState.distance,yaw:poseState.yaw,pitch:poseState.pitch,altitude:poseState.altitude,gesture:editorGesture};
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
 if(!resume||resume.game?.world!=='builder'||(resume.game.screen||'A')!==screen||resume.editor?.mapSource!==activeSource)return;
 const saved=resume;
 if(labels.restoreEditor(saved.editor)){editorGesture=saved.game.gesture||{};if(['A','B','compare'].includes(saved.game.renderMode))editorModeBefore=saved.game.renderMode;resume=null;status('OSMログイン前の編集状態を復元しました');}
}
const deferredReviewKeys=new Set();
function reviewChanged({review}){
 const type=review.osm.type,id=String(review.osm.id);
 labels?.refreshPendingTags();labels?.refreshPendingTenants();
 if(activeSource!=='new'||activeTile!=='0_0')return {applied:false,reason:'新2kmの再読み込み時に反映します'};
 if(!world?.ready){if(busy)deferredReviewKeys.add(type+'/'+id);return {applied:false,reason:'地図生成完了後に反映します'};}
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
let world=null,registryDirty=false;
const currentPreview=()=>editorComparison?.[screen==='A'?'before':'after']||null;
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
 const retained=new Set([world,currentPreview()].filter(Boolean).flatMap(w=>[...w.meshes,...w.liveMeshes.values()].filter(Boolean)));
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
 if(!world||editorScreen)return;
 if(registryDirty){
  registryDirty=false;
  world.registryLogoIndex=createLateLogoCandidateIndex(world.sourceMap,1000);
  for(const candidate of world.registryLogoIndex?.candidates(world.mapFeatures)||[])enqueue(candidate,true);
 }
 const priority=world.genericLogoPriority;
 if(!priority.order||priority.dirty||shouldReprioritize(priority.focusX,priority.focusZ,poseState.x,poseState.z)){
 priority.focusX=poseState.x;priority.focusZ=poseState.z;priority.dirty=false;
 priority.order=[...world.genericPending.keys()].map((key,index)=>{
  const c=priority.centers.get(key);
  return {key,index,distanceSq:c?priorityDistanceSq(c.x,c.z,poseState.x,poseState.z):Infinity};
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
   try{const swapped=refreshRemoteLogoBuilding(world,key,ready,createMeshGeometry);if(ready.some(id=>id.startsWith('registry:')))status('Registry '+(swapped?'描画反映':'看板生成対象なし')+': '+key+' '+ready.join(', '));}
   catch(error){console.warn('Remote logo swap failed',key,error);}
   break;
  }
 }
}

const status=s=>report(screen,s);
const yieldFrame=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
const workQueue=createLogoWorkQueue(work=>requestAnimationFrame(()=>setTimeout(work,0)));
const drawItem=(geometry,id)=>({id,geometry,position:[0,0,0],yaw:0,opacity:1,visible:true});
function camera(){const {x,z,distance,yaw,pitch,altitude}=poseState;const pose={eye:[x+Math.sin(yaw)*distance,altitude+Math.tan(pitch)*distance,z+Math.cos(yaw)*distance],target:[x,altitude,z],fovDegrees:45,far:2200};return {...pose,near:adaptiveNearPlane(pose,{referenceHeight:altitude})};}
async function ensureEditorRenderer(){
 if(ready&&renderer&&facades){canvas.style.visibility='';return;}
 if(busy||previewInitializing)return;
 previewInitializing=(async()=>{
  try{
   if(!renderer){canvas=view.replaceCanvas(screen);canvas.style.visibility='';renderer=await createRenderer('A',{profile:'mesh',settings:{background:{color:'#c0d6c5'},fog:{enabled:true,mode:'linear',color:'#c0d6c5',start:1000,end:2200}}});await renderer.initialize({canvas});facades=createMapFacadeTextureLayer(renderer,{workQueue});}
   canvas.style.visibility='';ready=true;
  }catch(error){renderer?.dispose();renderer=null;facades=null;ready=false;status('編集プレビュー初期化失敗: '+error.message);}
 })();
 try{await previewInitializing;}finally{previewInitializing=null;if(!editorScreen)sync();}
}
async function load(config){
 if(busy||edit||previewInitializing)return;busy=true;ready=false;loadFailed=false;
 const controller=new AbortController();loadController=controller;
 const checkCurrent=()=>{if(controller.signal.aborted||!isCurrentMap())throw new DOMException('Map request superseded','AbortError');};
 try{
  labels?.dispose();labels=null;facades?.dispose();renderer?.dispose();renderer=null;uploadedCandidates=new Set();
  canvas=view.replaceCanvas(screen);canvas.style.visibility='';
  world=null;deferredReviewKeys.clear();registryDirty=true;filenameIndicator.setFilename('');
  const source=activeSource=config.map;activeTile=config.tile;activeBackend='A';
  void loadLogoRegistryCatalog().then(catalog=>{registryDirty=true;status(catalog?'Registry 紐付け取得: '+Object.keys(catalog.mappings.logos).length+' / 店舗 '+Object.keys(catalog.mappings.stores).length:'Registry 取得失敗（公開JSON・索引を確認）');}).catch(error=>status('Registry 取得失敗: '+error.message));
  renderer=await createRenderer('A',{profile:'mesh',settings:{background:{color:'#c0d6c5'},fog:{enabled:true,mode:'linear',color:'#c0d6c5',start:1000,end:2200}}});
  await renderer.initialize({canvas});checkCurrent();facades=createMapFacadeTextureLayer(renderer,{workQueue});
  labels=createMapLabels(host,{screen,mapSource:source,onEditorStateChange:(open,details)=>{edit=open?details:null;onEdit(screen,open,details);},onEditorPreviewGesture:g=>{editorGesture={...editorGesture,...g};},onEditorDraftChange:onEditorDraft,onOsmLoginRedirect:captureLogin,onReviewStorageChange:syncReviewStorage,onConfirmedOsmTagSave:confirmedOsmSaved,getProductionBaseTags:item=>activeSource==='new'?(world?.sourceMap?.reviewStorageOriginalTags?.get(item.osmType+'/'+item.osmId)??null):null});
  labels.setDebugAnchors(state.labelDebugVisible);
  labels.setTagHidden(buildingTagHidden);
  labels.setViewportVisible(isVisible(screen));labels.setPreviewActive(Boolean(editorScreen));
  ready=true;if(resume?.editor?.preview)restoreLogin();await prepareFacadeImageMetadata();checkCurrent();
  const map=await loadMap({source,tileId:activeTile,onLog:status,signal:controller.signal});checkCurrent();
  applyFreeOpening(map);
  canvas.style.visibility='';
  filenameIndicator.setFilename(map.tileFilename);
  world={sourceMap:map,ready:false,meshes:[],texturedFaces:[],buildingSlices:new Map(),liveMeshes:new Map(),genericReady:new Map(),genericPending:new Map(),genericFallbacks:new Map(),genericLogoPriority:{centers:new Map()},mapFeatures:[],labels:[]};
  const steps=createMapBuildSteps(map,{halfSize:1000,timeBatched:true,splitPreparation:true});
  let control,started=performance.now(),index=0;
  for(;;){
   checkCurrent();
   const result=steps.next(control);control=undefined;
   if(result.done){world.ready=true;registryDirty=true;world.mapFeatures=result.value.mapFeatures;world.labels=result.value.labels;labels.reconcileLabels(result.value.labels);for(const key of deferredReviewKeys){const [type,id]=key.split('/');try{reviewChanged({review:{osm:{type,id}}});}catch(error){console.warn('Deferred OSM display update failed',error);}}deferredReviewKeys.clear();status('地図生成完了: '+result.value.counts.buildings+' 建物');restoreLogin();break;}
   const step=result.value;
   if(step.type==='batch'){
    const offset=world.meshes.length;
    for(const mesh of step.batch.meshes){const id='map:'+index++;world.meshes.push(mesh.positions.length?createMeshGeometry({id,positions:mesh.positions,normals:mesh.normals,colors:mesh.colors}):null);}
    for(const slice of step.batch.buildingSlices||[])world.buildingSlices.set(slice.osmKey,{...slice,meshIndex:offset+slice.meshIndex});
    world.texturedFaces.push(...(step.batch.texturedFaces||[]));
    world.mapFeatures.push(...(step.batch.mapFeatures||[]));
    for(const candidate of step.batch.genericLogoCandidates||[])enqueue(candidate);
    for(const candidate of world.registryLogoIndex?.candidates(step.batch.mapFeatures)||[])enqueue(candidate,true);
    labels.appendLabels(step.batch.labels||[]);labels.appendBuildingFeatures(step.batch.mapFeatures||[]);status('地図生成 '+step.processed+' / '+step.total);
   }
   if(step.type==='feature'&&performance.now()-started>=6){control={flush:true,playerX:poseState.x,playerZ:poseState.z};}
   if(step.type==='batch'||step.type==='preparation'||performance.now()-started>=6){await yieldFrame();started=performance.now();}
  }
 }catch(error){ready=false;if(error.name==='AbortError'){activeSource=null;activeTile=null;world=null;loadFailed=false;}else{loadFailed=true;status('読み込み失敗: '+error.message);console.error(error);}}
 finally{loadController=null;busy=false;sync();}
}
function render(){
 if(!ready||!renderer||!isVisible(screen)||(!editorScreen&&!isCurrentMap()))return;
 try{
  const preview=currentPreview();
  const shared=editorComparison?{...editorComparison.before,height:Math.max(editorComparison.before.height,editorComparison.after.height)}:null;
  const pose=preview?{...buildingEditorCamera(shared,canvas.clientWidth/Math.max(1,canvas.clientHeight),editorGesture),fovDegrees:45,near:.1,far:2200}:camera();
  try{refreshLogos();}catch(error){console.warn('Optional logo update failed',error);}
  const active=preview||world;
  const visible=preview?()=>true:visibleGeometry(pose,canvas.clientWidth/Math.max(1,canvas.clientHeight));
  const items=active?[...active.meshes,...active.liveMeshes.values()].filter(g=>g&&visible(g)).map(g=>drawItem(g,g.id)):[];
  const width=Math.round(canvas.clientWidth*(window.devicePixelRatio||1)),height=Math.round(canvas.clientHeight*(window.devicePixelRatio||1));if(width!==canvas._builderWidth||height!==canvas._builderHeight){renderer.resize();canvas._builderWidth=width;canvas._builderHeight=height;}renderer.render(createMeshRenderSnapshot({frameId:++frame,camera:pose,objects:items}),facades.prepare(active?.texturedFaces||[]));facades.releaseRetired();releaseRemovedGeometry();
  if(!editorScreen)labels?.update(pose,{x:poseState.x,y:poseState.altitude,z:poseState.z});
 }catch(error){ready=false;loadFailed=true;status('描画失敗: '+error.message);console.error(error);}
}

return {load,render,cancelStaleLoad,reviewChanged,ensureEditorRenderer,preloadEditorLogo(id){if(!facades||!ready)return false;if(failed(id)||facades.genericFailure(id))return false;return facades.preloadGeneric(id);},get busy(){return busy||Boolean(previewInitializing);},matches(c){return (ready||busy||loadFailed)&&activeSource===c.map&&activeTile===c.tile&&activeBackend==='A';},setVisible(value){labels?.setViewportVisible(value&&(Boolean(editorScreen)||isCurrentMap()));labels?.setPreviewActive(Boolean(editorScreen));},hit(x,y){return ready&&!edit?labels?.hitTest(x,y):null;},pane(x,y){return ready&&!edit?labels?.scrollPaneAt(x,y):null;},openHit(hit){return labels?.openHit(hit);},select(x,y){return ready&&!edit&&Boolean(labels?.selectTappedBuildingAt(x,y));},isTagHidden(){return labels?.isTagHidden()??buildingTagHidden;},setTagHidden(v){labels?.setTagHidden(v);},clearTappedBuilding(){labels?.clearTappedBuilding();},debug(v){labels?.setDebugAnchors(v);},paint(){const tile=state.worldId==='free'?FREE_TILE_ID:TEST_TILE_ID;const source=state.worldId==='free'?'old':state.screens[screen].map;const features=activeTile===tile&&activeSource===source?world?.mapFeatures:null;view.paintMap({screen,worldId:state.worldId,playerX:poseState.x,playerZ:poseState.z,features:features??[],mapSpan:2000});}};
}
const screens={A:makeScreen('A'),B:makeScreen('B')};
function syncReviewStorage(change){
 let result={applied:false,reason:'新2kmの再読み込み時に反映します'},error=null;
 for(const screen of Object.values(screens)){
  try{const next=screen.reviewChanged(change);if(next.applied)result=next;}
  catch(e){error=e;console.warn('OSM display synchronization failed',e);}
 }
 if(error)throw error;
 return result;
}
function confirmedOsmSaved(value){
 const onWarning=message=>publish('status',message);
 const result=recordConfirmedOsmTagChanges(value,{onWarning});
 try{syncReviewStorage({kind:'save',review:{osm:{type:result.entry.type,id:result.entry.id}}});}
 catch(error){onWarning('OSM差分の3D反映失敗。次回地図読み込み時に反映します: '+error.message);}
 window.dispatchEvent(new CustomEvent('komorebi:local-storage-mutated'));
 return result;
}
window.addEventListener('komorebi:local-storage-deleted',event=>{
 const osm=event.detail?.osm;if(!osm)return;
 try{syncReviewStorage({kind:'release',review:{osm}});}catch(error){publish('status','OSM差分の表示更新失敗: '+error.message);}
});
// Layout is synchronous; each screen owns its in-flight load. A stale request
// finishes on its own screen, then the latest desired configuration is applied.
function paintVisibleMaps(){if(state.mapVisible)for(const side of ['A','B'])if(isVisible(side))screens[side].paint();}
function sync(){
 view.setRenderMode(state.renderMode);
 view.setMapVisible(state.mapVisible);
 paintVisibleMaps();
 for(const screen of ['A','B'])screens[screen].setVisible(isVisible(screen));
 if(editorScreen){for(const screen of ['A','B'])void screens[screen].ensureEditorRenderer();return;}
 for(const target of Object.values(screens))target.cancelStaleLoad();
 for(const screen of ['A','B']){
  if(!isVisible(screen))continue;
  const config={...state.screens[screen],tile:state.worldId==='free'?FREE_TILE_ID:TEST_TILE_ID};
  if(state.worldId==='free')config.map='old';
  const target=screens[screen];
  if(!target.busy&&!target.matches(config))void target.load(config);
 }
}
function change(fn){if(editorScreen)return;fn();saveBuilderSettings(state);notify();void sync();}
Object.assign(api,{reset(){change(()=>{state=structuredClone(defaults);resetWorldPose();for(const s of Object.values(screens))s.debug(state.labelDebugVisible);});},setWorld(v){if(!['matsudo','free'].includes(v))return;change(()=>{if(state.worldId!==v){state.worldId=v;resetWorldPose();clearTappedBuildings();}});},setRenderMode(v){change(()=>state.renderMode=v);},setScreenConfig({screen,setting,value}){if(setting==='map')change(()=>state.screens[screen].map=value);},setMapVisible(v){change(()=>{state.mapVisible=Boolean(v);});},setLabelDebugVisible(v){change(()=>{state.labelDebugVisible=Boolean(v);for(const s of Object.values(screens))s.debug(state.labelDebugVisible);});}});
if(resume?.game?.world==='builder'){const g=resume.game,screen=g.screen||'A';state.renderMode=screen;state.worldId=g.tile===FREE_TILE_ID?'free':'matsudo';if(['old','new'].includes(g.source))state.screens[screen].map=g.source;if([g.x,g.z,g.distance].every(Number.isFinite)){poseState.x=g.x;poseState.z=g.z;poseState.distance=clamp(g.distance,15,800);adapter.zoomFactor=poseState.distance/160;for(const key of ['yaw','pitch','altitude'])if(Number.isFinite(g[key]))poseState[key]=g[key];freeOpeningApplied=state.worldId==='free';}}else resume=null;
mountTestControlsPanel(controls,api);mountRuntimeStatusPanel(document.querySelector('[data-panel-id="runtime"]'),api);mountLocalStorageManager(document);mountDefaultPanelLayoutEditor(document);
// Preserve upstream building selection, shared suppression and label editing.
function setBuildingTagHidden(value){
 buildingTagHidden=Boolean(value);
 for(const screen of Object.values(screens))screen.setTagHidden(buildingTagHidden);
}
function clearTappedBuildings(){for(const screen of Object.values(screens))screen.clearTappedBuilding();}
function findLabelHit(x,y){
 for(const side of ['A','B'])if(isVisible(side)){
  const hit=screens[side].hit(x,y);if(hit)return {side,hit};
 }
 return null;
}
function tenantPaneAt(x,y){return ['A','B'].some(side=>isVisible(side)&&screens[side].pane(x,y));}
const pointers=new Map();
for(const zone of [view.movePad,view.cameraPad]){
 zone.addEventListener('pointerdown',e=>{
  if(editorScreen||(!e.isPrimary&&e.pointerType!=='touch')||e.button!==0)return;
  const label=findLabelHit(e.clientX,e.clientY);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,label,maxDistance:0,blocked:tenantPaneAt(e.clientX,e.clientY)});
  if(pointers.size>1)for(const p of pointers.values())p.label=null;
  if(zone===view.cameraPad&&adapter.cameraPointers.size>1){
   clearTappedBuildings();for(const p of pointers.values())p.blocked=true;
  }
 });
 zone.addEventListener('pointermove',e=>{
  const p=pointers.get(e.pointerId);if(!p)return;
  p.maxDistance=Math.max(p.maxDistance,Math.hypot(e.clientX-p.x,e.clientY-p.y));
  if(p.maxDistance>8){p.blocked=true;if(zone===view.cameraPad&&!p.cameraCleared){p.cameraCleared=true;clearTappedBuildings();}}
 });
 zone.addEventListener('pointerup',e=>{
  const p=pointers.get(e.pointerId);pointers.delete(e.pointerId);
  if(!p||p.blocked||editorScreen||Math.max(p.maxDistance,Math.hypot(e.clientX-p.x,e.clientY-p.y))>8)return;
  const current=findLabelHit(e.clientX,e.clientY);
  if(p.label){if(!pointers.size&&current?.side===p.label.side&&current.hit===p.label.hit)screens[current.side].openHit(current.hit);return;}
  if(current||tenantPaneAt(e.clientX,e.clientY))return;
  for(const side of ['A','B'])if(isVisible(side)&&screens[side].select(e.clientX,e.clientY)){
   const hidden=screens[side].isTagHidden();setBuildingTagHidden(hidden);
   if(!hidden)for(const other of ['A','B'])if(other!==side)screens[other].clearTappedBuilding();
   return;
  }
  setBuildingTagHidden(true);
 });
 for(const event of ['pointercancel','lostpointercapture'])zone.addEventListener(event,e=>pointers.delete(e.pointerId));
}
let last=performance.now(),lastStatus=0;
function tick(now){requestAnimationFrame(tick);const dt=clamp((now-last)/1000,0,.05);last=now;
 if(!editorScreen){const commands=input.poll(),drag=adapter.takeCameraDrag();poseState.yaw+=drag.x*.0055;poseState.pitch=clamp(poseState.pitch+drag.y*.0055,-.8,1.35);poseState.distance=160*adapter.zoomFactor;const {yaw,pitch}=poseState,forward=commands.moveY*Math.cos(pitch);poseState.x=clamp(poseState.x+(commands.moveX*Math.cos(yaw)+forward*Math.sin(yaw))*80*dt,-1000,1000);poseState.z=clamp(poseState.z+(-commands.moveX*Math.sin(yaw)+forward*Math.cos(yaw))*80*dt,-1000,1000);poseState.altitude=clamp(poseState.altitude+Math.sin(pitch)*commands.moveY*80*dt,0,500);}
 if(editorScreen)try{refreshEditorLogos();}catch(error){console.warn('Editor logo update failed',error);}
 for(const screen of ['A','B'])if(isVisible(screen)){screens[screen].render();if(state.mapVisible&&now-lastStatus>250)screens[screen].paint();}
 if(now-lastStatus>250){lastStatus=now;publish('pos','X '+poseState.x.toFixed(1)+' / Z '+poseState.z.toFixed(1));publish('fps','FPS '+Math.round(1/Math.max(.001,dt)));publish('map-source-status','🗺️ '+(state.worldId==='free'?'フリー（上野）':'松戸'));}
}
publish('status','Builder：固定の簡易描画');publish('input-status','🎮 Engine Input接続');publish('camera-status','📷 右スワイプ・2指ピンチ');publish('renderer-status','🎨 WebGL');requestAnimationFrame(tick);void sync();
