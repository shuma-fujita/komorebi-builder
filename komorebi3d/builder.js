import {beginPerformanceFrame,markPerformance,renderMeasured,finishPerformanceFrame} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@6b6bc3ae4c45468369a8ab9a295b7f381be8f33c/komorebi3d/performance-diagnostics.js';
import {createFrameRateMeter} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@017111601ca5a63ab19f97de1f2d9236aa9612ed/engine/graphics/renderer/FrameRateMeter.js';
import {createFrameRateIndicator} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@6b6bc3ae4c45468369a8ab9a295b7f381be8f33c/komorebi3d/frame-rate-indicator.js';
import {createMapLogoController} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@6b6bc3ae4c45468369a8ab9a295b7f381be8f33c/komorebi3d/maps/map-logo-controller.js';
import {adaptiveNearPlane} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@017111601ca5a63ab19f97de1f2d9236aa9612ed/engine/graphics/renderer/AdaptiveNearPlane.js';
import {createRenderer} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@017111601ca5a63ab19f97de1f2d9236aa9612ed/engine/graphics/renderer/RendererFactory.js';
import {createMeshGeometry,createMeshRenderSnapshot} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@017111601ca5a63ab19f97de1f2d9236aa9612ed/engine/graphics/renderer/MeshRenderSnapshot.js';
import {loadMap,TEST_TILE_ID,FREE_TILE_ID} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@6b6bc3ae4c45468369a8ab9a295b7f381be8f33c/komorebi3d/maps/map-loader.js';
import {createMapCoordinates} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@6b6bc3ae4c45468369a8ab9a295b7f381be8f33c/komorebi3d/maps/map-coordinates.js?v=wgs84-grid-20261210';
import {mapCameraRenderPose} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@6b6bc3ae4c45468369a8ab9a295b7f381be8f33c/komorebi3d/maps/map-render-pose.js';
import {createMapMotion} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@6b6bc3ae4c45468369a8ab9a295b7f381be8f33c/komorebi3d/maps/map-motion.js';
import {uenoOpeningPose} from './builder-opening-view.js';
import {createMapFilenameIndicator} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@6b6bc3ae4c45468369a8ab9a295b7f381be8f33c/komorebi3d/maps/map-filename-indicator.js';
import {createMapBuildSteps} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@6b6bc3ae4c45468369a8ab9a295b7f381be8f33c/komorebi3d/maps/map-builder.js?v=editor-tabs-20261219';
import {mount as mountEditor,oauthLoginResume} from './editor-plugin-host.js?v=logo-name-fallback-pinfix-20261220';
import {worldPreview,getBuildingOccupants,getBuildingFacadeDecision} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@6b6bc3ae4c45468369a8ab9a295b7f381be8f33c/komorebi3d/maps/editor-world-access.js';
import {createMapFacadeTextureLayer} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@6b6bc3ae4c45468369a8ab9a295b7f381be8f33c/komorebi3d/maps/map-facade-textures.js?v=startup-direct-20261207';
import {createLogoWorkQueue} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@6b6bc3ae4c45468369a8ab9a295b7f381be8f33c/komorebi3d/maps/logo-work-queue.js';
import {selectMapBuilding} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@6b6bc3ae4c45468369a8ab9a295b7f381be8f33c/komorebi3d/maps/map-building-selection.js';
import {updateMapElement} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@6b6bc3ae4c45468369a8ab9a295b7f381be8f33c/komorebi3d/maps/map-building-update.js';
import {restoreBuilderSettings,saveBuilderSettings} from './builder-settings.js?v=unified-test-settings-20261210';
import {InvisibleTouchAdapter,mountGameScrollGuard} from './builder-touch.js?v=ground-back-v1';
import {InputManager} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@017111601ca5a63ab19f97de1f2d9236aa9612ed/engine/controller/input/InputManager.js';
import {mountTestControlsPanel,createGameView,mountRuntimeStatusPanel} from './dev-panel-components.js?v=tenant-modes-mock-20261217';
import {mountDefaultPanelLayoutEditor} from './dev-panel-layout.js';
import {mountLocalStorageManager} from './local-storage-panel.js?v=logo-name-fallback-pinfix-20261220';
const $=id=>document.getElementById(id),host=$('play-surface'),view=createGameView(document.querySelector('.landscape-game'));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const defaults={worldId:'matsudo',renderMode:'B',screens:{A:{map:'old',engine:'A'},B:{map:'new',engine:'A'}},mapVisible:false,labelDebugVisible:false,tenantFacades:'off'};
let state=restoreBuilderSettings(defaults),resume=oauthLoginResume,editorScreen=null;
let editorModeBefore=null;
const defaultPose={x:0,z:0,distance:160,yaw:0,pitch:Math.atan(.65),altitude:0};
const poseState={...defaultPose};
let mapMotion=null;
function resetMapMotion(){
 const [gridX,gridY]=state.worldId==='free'?[-6,-4]:[0,0];
 const coordinates=createMapCoordinates({id:gridX+'_'+gridY,gridX,gridY,sizeM:2000});
 mapMotion=createMapMotion(coordinates,{x:poseState.x,z:poseState.z,height:poseState.altitude},p=>({x:clamp(p.x,-1000,1000),z:clamp(p.z,-1000,1000),height:clamp(p.height,0,500)}));
}
function moveWorldPose(commands,dt){
 const {yaw,pitch}=poseState,forward=commands.moveY*Math.cos(pitch);
 const next=mapMotion.move({east:(commands.moveX*Math.cos(yaw)+forward*Math.sin(yaw))*80*dt,south:(-commands.moveX*Math.sin(yaw)+forward*Math.cos(yaw))*80*dt,up:Math.sin(pitch)*commands.moveY*80*dt});
 poseState.x=next.x;poseState.z=next.z;poseState.altitude=next.height;
}
let freeOpening=null,freeOpeningApplied=false;
const adapter=new InvisibleTouchAdapter(view.movePad,view.cameraPad),input=new InputManager(adapter);
mountGameScrollGuard(view);
function resetWorldPose(){
 Object.assign(poseState,defaultPose);adapter.resetZoom();freeOpeningApplied=false;
 if(state.worldId==='free'&&freeOpening){Object.assign(poseState,freeOpening);freeOpeningApplied=true;}
 resetMapMotion();
}
function applyFreeOpening(map){
 if(map.tile?.id!==FREE_TILE_ID)return;
 const opening=uenoOpeningPose(map,createMapCoordinates(map.tile));
 if(opening)freeOpening=opening;
 if(state.worldId!=='free'||freeOpeningApplied||!opening)return;
 Object.assign(poseState,opening);adapter.zoomFactor=opening.distance/160;freeOpeningApplied=true;resetMapMotion();
}
const subscribers=new Set(),statusFields={};
const api={getState:()=>({...state,status:statusFields}),subscribe:fn=>{subscribers.add(fn);return ()=>subscribers.delete(fn);}};
function publish(id,value){statusFields[id]=value;for(const fn of subscribers)fn({type:'status',id,value});}
function report(screen,s){publish(screen==='A'?'ea':'eb','画面'+screen+'：'+s);}
function notify(){for(const fn of subscribers)fn({type:'state'});}
function isVisible(screen){return state.renderMode==='compare'||state.renderMode===screen;}
const screens={};
const editorConnection=mountEditor({
 surface:host,view,createMeshGeometry,worldPreview,isVisible,getCameraPointerCount:()=>adapter.cameraPointers.size,
 getViewport:side=>screens[side]?.getViewport(),
 pickBuilding:(side,...args)=>screens[side]?.pickBuilding(...args),
 getBuildingOccupants:(side,feature)=>screens[side]?.getBuildingOccupants(feature),
 getBuildingFacadeDecision:(side,feature)=>screens[side]?.getBuildingFacadeDecision(feature),
 getElementState:(side,type,id)=>screens[side]?.getElementState(type,id),
 applyElementChange,
 captureGameState:side=>screens[side]?.captureGameState(),
 preloadLogo:id=>['A','B'].map(side=>screens[side].preloadEditorLogo(id)).every(Boolean),
 getDebugAnchors:()=>state.labelDebugVisible,
 getTenantFacades:()=>state.tenantFacades,
 onEditing:(open,details,side)=>onEdit(side,open),
 canDetach:()=>Object.values(screens).every(s=>!s.busy)
});
const editorPreview=editorConnection.preview;
function onEdit(screen,open){
 if(open){
  if(editorScreen)return;
  editorScreen=screen;editorModeBefore=state.renderMode;input.pause();
  state.renderMode='compare';notify();sync();
 }else if(editorScreen===screen){
  editorScreen=null;state.renderMode=editorModeBefore||'B';editorModeBefore=null;notify();if(!document.hidden)input.resume();sync();
 }
}
const controls=document.querySelector('#test-ops-panel');
function makeScreen(screen){
const panel=$('panel-'+screen.toLowerCase());
const filenameIndicator=createMapFilenameIndicator(panel);
const frameRate=createFrameRateMeter(createFrameRateIndicator(panel).setFps);
let canvas=screen==='A'?view.canvasA:view.canvasB,renderer,facades,frame=0,ready=false,busy=false;
let activeSource=null,activeTile=null,activeBackend=null,activeTenantFacades=null,previewInitializing=null;
let loadFailed=false,loadController=null;
function desiredConfig(){return {map:state.screens[screen].map,tile:state.worldId==='free'?FREE_TILE_ID:TEST_TILE_ID,tenantFacades:state.tenantFacades};}
function isCurrentMap(){const c=desiredConfig();return activeSource===c.map&&activeTile===c.tile&&activeTenantFacades===c.tenantFacades;}
function cancelStaleLoad(){if(!isCurrentMap()){loadController?.abort();canvas.style.visibility='hidden';}}

function captureGameState(){
 return {world:'builder',screen,source:activeSource,tile:activeTile,backend:'A',renderMode:editorModeBefore||state.renderMode,...poseState};
}
function restoreLogin(){
 if(!resume||resume.game?.world!=='builder'||(resume.game.screen||'A')!==screen||resume.editor?.mapSource!==activeSource||!lastMapPose)return;
 const saved=resume;
 if(editorConnection.restore(screen,saved.editor,saved.game.gesture)){if(['A','B','compare'].includes(saved.game.renderMode))editorModeBefore=saved.game.renderMode;resume=null;status('OSMログイン前の編集状態を復元しました');}
}
const deferredReviewKeys=new Map();
function getElementState(type,id){
 const element=world?.sourceMap.elements.find(e=>e.type===type&&String(e.id)===String(id));
 if(!element)return null;
 return {tags:{...element.tags},baseTags:{...(world.sourceMap.reviewStorageOriginalTags?.get(type+'/'+id)??element.tags)},version:element.version??null};
}
function applyChange(request){
 if((request.source!=null&&activeSource!==request.source)||(request.tileId!=null&&activeTile!==request.tileId))return {applied:false,reason:'地図が異なります'};
 if(!world?.ready){if(busy)deferredReviewKeys.set(request.type+'/'+request.id,request);return {applied:false,reason:'地図生成完了後に反映します'};}
 const {type,id}=request,key=type+'/'+id,current=getElementState(type,id);
 if(!current)return {applied:false,reason:'対象要素が地図にありません'};
 const next=request.resolve(current);
 if('applied' in next)return next;
 const result=updateMapElement(world,{type,id,version:next.version,tags:next.tags},createMeshGeometry);
 if(result.applied){
  const originals=world.sourceMap.reviewStorageOriginalTags;
  if(originals&&!originals.has(key))originals.set(key,current.baseTags);
  logos.invalidate();logos.publishBatch({genericLogoCandidates:result.genericLogoCandidates,mapFeatures:[]});
 }
 return result;
}
// Saved draft nodes enter the same World building rebuild path as existing tag edits.
function syncSavedDrafts(){
 if(!world?.sourceMap)return;
 const prefix='komorebi:floor-node-drafts:v1:'+activeSource+':';
 const wanted=new Map();
 for(let i=0;i<localStorage.length;i++){
  const key=localStorage.key(i);if(!key?.startsWith(prefix))continue;
  const owner=key.slice(prefix.length),feature=world.sourceMap.elements.find(e=>e.tags?.building&&e.type+':'+e.id===owner);
  if(!feature)continue;
  let records;try{records=JSON.parse(localStorage.getItem(key));}catch{continue;}
  if(!Array.isArray(records))continue;
  for(const d of records){
   if(!d?.draftNode||d.createAttempt?.officialId||!Array.isArray(d.draftPoint)||d.draftPoint.length!==2||!d.draftPoint.every(Number.isFinite)||!d.tags)continue;
   if(d.tileId!=null&&String(d.tileId)!==String(world.sourceMap.tile?.id))continue;
   const geo=Number.isFinite(d.geo?.lat)&&Number.isFinite(d.geo?.lon)?d.geo:world.coordinates.osmAt(...d.draftPoint);
   if(!Number.isFinite(geo.lat)||!Number.isFinite(geo.lon))continue;
   const identity=owner+'/'+d.osmId;
   let hash=0;for(const c of identity)hash=(Math.imul(hash,31)+c.charCodeAt(0))>>>0;
   let id=-(10000000000+hash);while([...wanted.values()].some(e=>e.id===id))id--;
   wanted.set(identity,{type:'node',id,lat:geo.lat,lon:geo.lon,tags:{...d.tags},komorebiDraft:identity,komorebiOwner:owner});
  }
 }
 const previous=world.sourceMap.elements.filter(e=>e.komorebiDraft);
 if(!world.ready){world.sourceMap.elements=world.sourceMap.elements.filter(e=>!e.komorebiDraft).concat([...wanted.values()]);return;}
 const affected=new Set([...previous,...wanted.values()].map(e=>e.komorebiOwner));
 for(const owner of affected){
  const old=previous.filter(e=>e.komorebiOwner===owner),next=[...wanted.values()].filter(e=>e.komorebiOwner===owner);
  if(JSON.stringify(old)===JSON.stringify(next))continue;
  const [type,id]=owner.split(':');
  const building=world.sourceMap.elements.find(e=>e.type===type&&String(e.id)===id);
  if(!building)continue;
  const original=world.sourceMap;
  const staged=Object.defineProperties({},Object.getOwnPropertyDescriptors(original));
  staged.elements=original.elements.filter(e=>e.komorebiOwner!==owner).concat(next);
  world.sourceMap=staged;
  try{
   const result=updateMapElement(world,{type,id,tags:building.tags,version:building.version},createMeshGeometry);
   if(!result.applied){world.sourceMap=original;console.warn('Saved draft building update skipped',owner,result.reason);continue;}
   logos.invalidate();logos.publishBatch({genericLogoCandidates:result.genericLogoCandidates,mapFeatures:[]});
  }catch(error){world.sourceMap=original;console.warn('Saved draft update failed',error);}
 }
}
function getViewport(){
 if(!ready||!world||!lastMapPose||!isCurrentMap())return null;
 return {identity:world,source:activeSource,tileId:activeTile,ready:true,canvas,camera:lastMapPose,focus:{x:poseState.x,y:poseState.altitude,z:poseState.z}};
}
let world=null,lastMapPose=null;
const currentPreview=()=>editorPreview.comparison?.[screen==='A'?'before':'after']||null;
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
const status=s=>report(screen,s);
const logos=createMapLogoController({getWorld:()=>world,getFacades:()=>facades,getFocus:()=>poseState,createMeshGeometry,status});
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
 if(busy||editorScreen||previewInitializing)return;busy=true;ready=false;loadFailed=false;
 const controller=new AbortController();loadController=controller;
 const checkCurrent=()=>{if(controller.signal.aborted||!isCurrentMap())throw new DOMException('Map request superseded','AbortError');};
 try{
  facades?.dispose();renderer?.dispose();renderer=null;uploadedCandidates=new Set();
  canvas=view.replaceCanvas(screen);canvas.style.visibility='';
  world=null;lastMapPose=null;deferredReviewKeys.clear();filenameIndicator.setFilename('');
  const source=activeSource=config.map;activeTile=config.tile;activeBackend='A';activeTenantFacades=config.tenantFacades;
  logos.start();
  renderer=await createRenderer('A',{profile:'mesh',settings:{background:{color:'#c0d6c5'},fog:{enabled:true,mode:'linear',color:'#c0d6c5',start:1000,end:2200}}});
  await renderer.initialize({canvas});checkCurrent();facades=createMapFacadeTextureLayer(renderer,{workQueue});
  ready=true;checkCurrent();
  const map=await loadMap({source,tileId:activeTile,onLog:status,signal:controller.signal});checkCurrent();
  applyFreeOpening(map);
  canvas.style.visibility='';
  filenameIndicator.setFilename(map.tileFilename);
  world={tenantFacades:config.tenantFacades,sourceMap:map,coordinates:createMapCoordinates(map.tile),ready:false,meshes:[],texturedFaces:[],buildingSlices:new Map(),liveMeshes:new Map(),genericReady:new Map(),genericPending:new Map(),genericFallbacks:new Map(),genericLogoPriority:{centers:new Map()},mapFeatures:[],labels:[]};
  syncSavedDrafts();
  const steps=createMapBuildSteps(map,{tenantFacades:config.tenantFacades,halfSize:1000,timeBatched:true,splitPreparation:true});
  let control,started=performance.now(),index=0;
  for(;;){
   checkCurrent();
   const result=steps.next(control);control=undefined;
   if(result.done){world.ready=true;logos.invalidate();world.mapFeatures=result.value.mapFeatures;world.labels=result.value.labels;for(const request of deferredReviewKeys.values()){try{applyChange(request);}catch(error){console.warn('Deferred element update failed',error);}}deferredReviewKeys.clear();syncSavedDrafts();status('地図生成完了: '+result.value.counts.buildings+' 建物');break;}
   const step=result.value;
   if(step.type==='batch'){
    const offset=world.meshes.length;
    for(const mesh of step.batch.meshes){const id='map:'+index++;world.meshes.push(mesh.positions.length?createMeshGeometry({id,positions:mesh.positions,normals:mesh.normals,colors:mesh.colors,side:mesh.side,backOpacity:mesh.backOpacity}):null);}
    for(const slice of step.batch.buildingSlices||[])world.buildingSlices.set(slice.osmKey,{...slice,meshIndex:offset+slice.meshIndex});
    world.texturedFaces.push(...(step.batch.texturedFaces||[]));
    world.mapFeatures.push(...(step.batch.mapFeatures||[]));
    logos.publishBatch(step.batch);
    world.labels.push(...(step.batch.labels||[]));status('地図生成 '+step.processed+' / '+step.total);
   }
   if(step.type==='feature'&&performance.now()-started>=6){control={flush:true,playerX:poseState.x,playerZ:poseState.z};}
   if(step.type==='batch'||step.type==='preparation'||performance.now()-started>=6){await yieldFrame();started=performance.now();}
  }
 }catch(error){ready=false;if(error.name==='AbortError'){activeSource=null;activeTile=null;world=null;lastMapPose=null;loadFailed=false;}else{loadFailed=true;status('読み込み失敗: '+error.message);console.error(error);}}
 finally{loadController=null;busy=false;sync();}
}
function render(now){
 if(document.hidden||!ready||!renderer||!isVisible(screen)||(!editorScreen&&!isCurrentMap())){frameRate.reset();return;}
 const sample=beginPerformanceFrame(renderer,()=>({app:'Builder',screen,ready:Boolean(world?.ready),source:activeSource,tile:activeTile,focus:{...poseState},editor:Boolean(editorScreen),pixels:[canvas.width,canvas.height]}));
 let completed=false;
 try{
  const preview=currentPreview();
  const pose=preview?editorConnection.getScene(screen,canvas.clientWidth,canvas.clientHeight).camera:mapCameraRenderPose(world?.coordinates,camera(),poseState.x,poseState.z);
  try{if(!editorScreen)logos.refresh();}catch(error){console.warn('Optional logo update failed',error);}
  const active=preview||world;
  if(sample){sample.context.camera=pose;sample.context.lighting=renderer.getLighting();markPerformance(sample,'setupMs');}
  const visible=preview?()=>true:visibleGeometry(pose,canvas.clientWidth/Math.max(1,canvas.clientHeight));
  const items=active?[...active.meshes,...active.liveMeshes.values()].filter(g=>g&&visible(g)).map(g=>drawItem(g,g.id)):[];
  if(sample){sample.totalMeshes=(active?.meshes.length??0)+(active?.liveMeshes.size??0);sample.visibleMeshes=items.length;sample.excludedMeshes=sample.totalMeshes-items.length;markPerformance(sample,'visibilityMs');}
  const width=Math.round(canvas.clientWidth*(window.devicePixelRatio||1)),height=Math.round(canvas.clientHeight*(window.devicePixelRatio||1));if(width!==canvas._builderWidth||height!==canvas._builderHeight){renderer.resize();canvas._builderWidth=width;canvas._builderHeight=height;}const snapshot=createMeshRenderSnapshot({frameId:++frame,camera:pose,objects:items});if(sample)markPerformance(sample,'snapshotMs');const surfaces=facades.prepare(active?.texturedFaces||[]);if(sample)markPerformance(sample,'facadeMs');renderMeasured(renderer,snapshot,surfaces,sample);facades.releaseRetired();releaseRemovedGeometry();if(sample)markPerformance(sample,'cleanupMs');
  if(!editorScreen)lastMapPose=pose;
  if(sample)markPerformance(sample,'labelsMs');
  frameRate.frame(now);completed=true;
 }catch(error){frameRate.reset();ready=false;loadFailed=true;status('描画失敗: '+error.message);console.error(error);}finally{finishPerformanceFrame(renderer,sample,completed);}
}

return {syncSavedDrafts,getBuildingOccupants:feature=>getBuildingOccupants(world,feature).filter(t=>Number(t.id)>=0),getBuildingFacadeDecision:feature=>getBuildingFacadeDecision(world,feature),load,render,resetFrameRate:()=>frameRate.reset(),cancelStaleLoad,applyChange,getElementState,getViewport,captureGameState,restoreLogin,pickBuilding:(x,y,width,height)=>selectMapBuilding(world,lastMapPose,x,y,width,height),ensureEditorRenderer,preloadEditorLogo(id){return ready&&logos.preload(id);},get busy(){return busy||Boolean(previewInitializing);},matches(c){return (ready||busy||loadFailed)&&activeSource===c.map&&activeTile===c.tile&&activeBackend==='A'&&activeTenantFacades===c.tenantFacades;},setVisible(value){if(!value)frameRate.reset();},paint(){const tile=state.worldId==='free'?FREE_TILE_ID:TEST_TILE_ID;const source=state.screens[screen].map;const features=activeTile===tile&&activeSource===source?world?.mapFeatures:null;view.paintMap({screen,worldId:state.worldId,playerX:poseState.x,playerZ:poseState.z,features:features??[],mapSpan:2000});}};
}
Object.assign(screens,{A:makeScreen('A'),B:makeScreen('B')});
window.addEventListener('komorebi:floor-drafts-changed',()=>{for(const screen of Object.values(screens))screen.syncSavedDrafts();});
function applyElementChange(request){
 let result={applied:false,reason:'新2kmの再読み込み時に反映します'};
 for(const screen of Object.values(screens)){const next=screen.applyChange(request);if(next.applied)result=next;}
 return result;
}
window.addEventListener('komorebi:local-storage-deleted',event=>{
 if(event.detail?.key?.startsWith('komorebi:floor-node-drafts:v1:')){for(const screen of Object.values(screens))screen.syncSavedDrafts();editorConnection.clearSelection();return;}
 const osm=event.detail?.osm;if(!osm)return;
 try{editorConnection.notifySavedChange(osm);editorConnection.clearSelection();}catch(error){publish('status','OSM差分の表示更新失敗: '+error.message);}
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
  const config={...state.screens[screen],tenantFacades:state.tenantFacades,tile:state.worldId==='free'?FREE_TILE_ID:TEST_TILE_ID};
  const target=screens[screen];
  if(!target.busy&&!target.matches(config))void target.load(config);
 }
}
function change(fn){if(editorScreen)return;fn();saveBuilderSettings(state);notify();void sync();}
Object.assign(api,{reset(){change(()=>{state=structuredClone(defaults);resetWorldPose();});},setWorld(v){if(!['matsudo','free'].includes(v))return;change(()=>{if(state.worldId!==v){state.worldId=v;resetWorldPose();clearTappedBuildings();}});},setRenderMode(v){change(()=>state.renderMode=v);},setScreenConfig({screen,setting,value}){if(setting==='map')change(()=>state.screens[screen].map=value);},setMapVisible(v){change(()=>{state.mapVisible=Boolean(v);});},setTenantFacades(v){if(editorScreen){notify();return;}if(!['off','logo','all'].includes(v)||state.tenantFacades===v)return;state.tenantFacades=v;clearTappedBuildings();notify();sync();},setLabelDebugVisible(v){change(()=>{state.labelDebugVisible=Boolean(v);});}});
if(resume?.game?.world==='builder'){const g=resume.game,screen=g.screen||'A';state.renderMode=screen;state.worldId=g.tile===FREE_TILE_ID?'free':'matsudo';if(['old','new'].includes(g.source))state.screens[screen].map=g.source;if([g.x,g.z,g.distance].every(Number.isFinite)){poseState.x=g.x;poseState.z=g.z;poseState.distance=clamp(g.distance,15,800);adapter.zoomFactor=poseState.distance/160;for(const key of ['yaw','pitch','altitude'])if(Number.isFinite(g[key]))poseState[key]=g[key];freeOpeningApplied=state.worldId==='free';}}else resume=null;
resetMapMotion();
mountTestControlsPanel(controls,api);mountRuntimeStatusPanel(document.querySelector('[data-panel-id="runtime"]'),api);mountLocalStorageManager(document);mountDefaultPanelLayoutEditor(document);
// Preserve upstream building selection, shared suppression and label editing.
function clearTappedBuildings(){editorConnection.clearSelection();}
let last=performance.now(),lastStatus=0;
function tick(now){requestAnimationFrame(tick);const dt=clamp((now-last)/1000,0,.05);last=now;
 if(!editorScreen){const commands=input.poll(),drag=adapter.takeCameraDrag();poseState.yaw+=drag.x*.0055;poseState.pitch=clamp(poseState.pitch+drag.y*.0055,-.8,1.35);poseState.distance=160*adapter.zoomFactor;moveWorldPose(commands,dt);}
 if(editorScreen)try{editorConnection.frame();}catch(error){console.warn('Editor logo update failed',error);}
 for(const screen of ['A','B'])if(isVisible(screen)){screens[screen].render(now);if(state.mapVisible&&now-lastStatus>250)screens[screen].paint();}
 if(!editorScreen){try{editorConnection.frame();if(resume)screens[resume.game.screen||'A']?.restoreLogin();}catch(error){console.warn('Editor connection failed',error);}}
 if(now-lastStatus>250){lastStatus=now;publish('pos','X '+poseState.x.toFixed(1)+' / Z '+poseState.z.toFixed(1));publish('map-source-status','🗺️ '+(state.worldId==='free'?'フリー（上野）':'松戸'));}
}
publish('status','Builder：固定の簡易描画');publish('input-status','🎮 Engine Input接続');publish('camera-status','📷 右スワイプ・2指ピンチ');publish('renderer-status','🎨 WebGL');document.addEventListener('visibilitychange',()=>{for(const screen of ['A','B'])screens[screen].resetFrameRate();});requestAnimationFrame(tick);void sync();
