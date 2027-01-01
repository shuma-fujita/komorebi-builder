import {createWorldView} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@d8002820a0801889e20e101542d3c0b7c7f3fc00/komorebi3d/world-view.js';
import {createFrameRateMeter} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@017111601ca5a63ab19f97de1f2d9236aa9612ed/engine/graphics/renderer/FrameRateMeter.js';
import {createFrameRateIndicator} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@d8002820a0801889e20e101542d3c0b7c7f3fc00/komorebi3d/frame-rate-indicator.js';
import {adaptiveNearPlane} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@017111601ca5a63ab19f97de1f2d9236aa9612ed/engine/graphics/renderer/AdaptiveNearPlane.js';
import {createMeshGeometry} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@017111601ca5a63ab19f97de1f2d9236aa9612ed/engine/graphics/renderer/MeshRenderSnapshot.js';
import {createMapCoordinateFrame} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@d8002820a0801889e20e101542d3c0b7c7f3fc00/komorebi3d/maps/map-coordinates.js?v=wgs84-grid-20261210';
import {createCoverageConstraint} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@d8002820a0801889e20e101542d3c0b7c7f3fc00/komorebi3d/maps/map-coverage.js';
import {createMapMotion} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@d8002820a0801889e20e101542d3c0b7c7f3fc00/komorebi3d/maps/map-motion.js';
import {createMapFilenameIndicator} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@d8002820a0801889e20e101542d3c0b7c7f3fc00/komorebi3d/maps/map-filename-indicator.js';
import {mount as mountEditor,oauthLoginResume,osmProductionOAuthReturn} from './editor-plugin-host.js?v=ked1-diag-b-05bc6db-20270101';
import {loadLogoRegistryCatalog} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@d8002820a0801889e20e101542d3c0b7c7f3fc00/komorebi3d/maps/logo-registry-source.js?v=emission-settings-20261208';
import {worldPreview} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@d8002820a0801889e20e101542d3c0b7c7f3fc00/komorebi3d/maps/editor-world-access.js';
import {restoreBuilderSettings,saveBuilderSettings} from './builder-settings.js?v=unified-test-settings-20261210';
import {InvisibleTouchAdapter,mountGameScrollGuard} from './builder-touch.js?v=ground-back-v1';
import {InputManager} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@017111601ca5a63ab19f97de1f2d9236aa9612ed/engine/controller/input/InputManager.js';
import {mountTestControlsPanel,createGameView,mountRuntimeStatusPanel} from './dev-panel-components.js?v=all-tenants-20261228';
import {mountDefaultPanelLayoutEditor} from './dev-panel-layout.js';
import {mountLocalStorageManager} from './local-storage-panel.js?v=node-cleanup-20261227';
const $=id=>document.getElementById(id),host=$('play-surface'),view=createGameView(document.querySelector('.landscape-game'));
// Capture real touch input before the movement/controller handlers, including missed pad events.
const tapProbe=document.createElement('div');tapProbe.setAttribute('role','status');tapProbe.style.cssText='position:absolute;top:12px;left:50%;transform:translateX(-50%);z-index:1000;padding:8px 12px;max-width:90%;border-radius:8px;background:rgba(10,29,24,.9);color:white;font:600 13px/1.4 system-ui;pointer-events:none;text-align:center';tapProbe.textContent='編集診断：入力待機中';host.appendChild(tapProbe);
host.addEventListener('pointerdown',event=>{tapProbe.textContent='編集診断：タッチ検出 ('+(event.target?.id||event.target?.className||'game')+')';},{capture:true});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const validEditorScreen=screen=>screen==='A'||screen==='B'?screen:'B';
const MAP_ORIGINS={matsudo:{latitude:35.78444,longitude:139.90061},free:{latitude:35.7088,longitude:139.7744}};
const defaults={worldId:'matsudo',renderMode:'B',mapVisible:false,labelDebugVisible:false};
globalThis.komorebiOAuthTrace?.('game-start');
let state=restoreBuilderSettings(defaults),resume=oauthLoginResume,editorScreen=null;
let editorModeBefore=null;
const defaultPose={x:0,z:0,distance:160,yaw:0,pitch:Math.atan(.65),altitude:0};
const poseState={...defaultPose};
let mapMotion=null;
function mapCoverage(){return ['A','B'].filter(isVisible).map(s=>screens[s]?.getMapCoverage()).find(Boolean)??null;}
function resetMapMotion(){
 const coordinates=createMapCoordinateFrame(MAP_ORIGINS[state.worldId]);
 const constraint=createCoverageConstraint(coordinates,p=>mapCoverage()?.(p)??false,()=>mapMotion.snapshot());
 mapMotion=createMapMotion(coordinates,{x:poseState.x,z:poseState.z,height:poseState.altitude},constraint);
}
function moveWorldPose(commands,dt){
 const {yaw,pitch}=poseState,forward=commands.moveY*Math.cos(pitch);
 const next=mapMotion.move({east:(commands.moveX*Math.cos(yaw)+forward*Math.sin(yaw))*80*dt,south:(-commands.moveX*Math.sin(yaw)+forward*Math.cos(yaw))*80*dt,up:Math.sin(pitch)*commands.moveY*80*dt});
 poseState.x=next.x;poseState.z=next.z;poseState.altitude=next.height;
}
const adapter=new InvisibleTouchAdapter(view.movePad,view.cameraPad),input=new InputManager(adapter);
mountGameScrollGuard(view);
function resetWorldPose(){
 Object.assign(poseState,defaultPose);adapter.resetZoom();
 resetMapMotion();
}
const subscribers=new Set(),statusFields={};
const api={getState:()=>({...state,status:statusFields}),subscribe:fn=>{subscribers.add(fn);return ()=>subscribers.delete(fn);}};
function publish(id,value){statusFields[id]=value;for(const fn of subscribers)fn({type:'status',id,value});}
function report(screen,s){publish(screen==='A'?'ea':'eb','画面'+screen+'：'+s);}
function notify(){for(const fn of subscribers)fn({type:'state'});}
function isVisible(screen){return state.renderMode==='compare'||state.renderMode===screen;}
const screens={};
const editorConnection=mountEditor({
 surface:host,view,createMeshGeometry,worldPreview,isVisible,loadLogoRegistryCatalog,independentPreview:true,onPreviewError:(side,error)=>report(side,'編集プレビュー初期化失敗: '+error.message),onPreviewFrame:(side,now)=>screens[side]?.previewFrame(now),getCameraPointerCount:()=>adapter.cameraPointers.size,
 onDiagnostic:detail=>{if(!['down','up','building-hit','building-miss','viewport','pick-debug'].includes(detail.event))return;const side=detail.side??detail.screen??(isVisible('B')?'B':'A');const message=detail.event==='pick-debug'?'建物判定: '+detail.reason+(detail.reason==='no-building-hit'?' ('+detail.x+','+detail.y+' / '+detail.width+'×'+detail.height+')':''):detail.event==='down'?'タッチ開始':detail.event==='up'?(!detail.tracked?'タップ未検出':detail.blocked?'移動操作として判定':detail.distance>8?'移動距離超過':'タップ受信'):detail.event==='building-hit'?'建物選択成功':detail.event==='building-miss'?'建物判定なし':detail.ready?'編集レイヤー準備完了':'編集レイヤー待機中';report(side,'編集診断: '+message);if(detail.event==='viewport')return;let notice=document.getElementById('builder-tap-diagnostic');if(!notice){notice=document.createElement('div');notice.id='builder-tap-diagnostic';notice.setAttribute('role','status');notice.style.cssText='position:absolute;top:12px;left:50%;transform:translateX(-50%);z-index:1000;padding:8px 12px;max-width:90%;border-radius:8px;background:rgba(10,29,24,.9);color:white;font:600 13px/1.4 system-ui;pointer-events:none;text-align:center';host.appendChild(notice);}if(detail.event==='pick-debug'){notice.dataset.pickReason=message;notice.textContent='編集診断：'+message;}else if(detail.event==='building-miss'&&notice.dataset.pickReason){notice.textContent='編集診断：'+notice.dataset.pickReason;}else{if(detail.event==='down'||detail.event==='building-hit')delete notice.dataset.pickReason;notice.textContent='編集診断：'+message;}},
 getViewport:side=>screens[side]?.getViewport(),
 prepareEditingHit:(side,hit,options)=>screens[side]?.prepareEditingHit(hit,options),
 pickBuilding:(side,...args)=>screens[side]?.pickBuilding(...args),
 getBuildingOccupants:(side,feature)=>screens[side]?.getBuildingOccupants(feature),
 getBuildingFacadeDecision:(side,feature)=>screens[side]?.getBuildingFacadeDecision(feature),
 getElementState:(side,type,id)=>screens[side]?.getElementState(type,id),
 applyElementChange,
 captureGameState:side=>screens[side]?.captureGameState(),

 getDebugAnchors:()=>state.labelDebugVisible,
 
 releaseMapForNavigation:()=>{for(const target of Object.values(screens))target.releaseMap();},
 onEditing:(open,details,side)=>onEdit(side,open),
 canDetach:()=>Object.values(screens).every(s=>!s.busy)
});
function onEdit(screen,open){
 if(open){
  if(editorScreen)return;
  editorScreen=screen;editorModeBefore=state.renderMode;input.pause();
  for(const target of Object.values(screens))target.resetFrameRate();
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
 let canvas=screen==='A'?view.canvasA:view.canvasB,worldView=null,busy=false,loadFailed=false,activeWorld=null,releaseRequested=false;
 const deferredReviewKeys=new Map();
 const status=s=>report(screen,s);
 function desiredConfig(){return {worldId:state.worldId};}
 function isCurrentMap(){const c=desiredConfig();return activeWorld===c.worldId;}
 function cancelStaleLoad(){if(!isCurrentMap()){worldView?.dispose();canvas.style.visibility='hidden';if(!busy)releaseMapResources();}}
 function releaseMapResources(){worldView?.dispose();worldView=null;activeWorld=null;loadFailed=false;deferredReviewKeys.clear();}
 function releaseMap(){releaseRequested=true;worldView?.dispose();if(!busy){releaseMapResources();releaseRequested=false;}frameRate.reset();}
 function captureGameState(){return activeWorld?{world:'builder',screen,worldId:activeWorld,backend:'A',renderMode:editorModeBefore||state.renderMode,...poseState}:null;}
 function getElementState(type,id){return worldView?.getElementState(type,id)??null;}
 function applyChange(request){
  if((request.worldId!=null&&activeWorld!==request.worldId))return {applied:false,reason:'地図が異なります'};
  if(!worldView?.ready||busy){if(busy)deferredReviewKeys.set(request.type+'/'+request.id,request);return {applied:false,reason:'地図生成完了後に反映します'};}
  // MVT rebuilds affected geometry from persisted v3 OSM changes in World.
  if(worldView.getMapViewState()?.source==='mvt'){
   worldView.refreshSavedDrafts();
   return {applied:true,pending:true};
  }
  const current=getElementState(request.type,request.id);if(!current)return {applied:false,reason:'対象要素が地図にありません'};
  const next=request.resolve(current);if('applied' in next)return next;
  return worldView.updateElement({type:request.type,id:request.id,version:next.version,tags:next.tags,...(next.position?{position:next.position}:{})});
 }
 function syncSavedDrafts(){worldView?.refreshSavedDrafts?.();}
 async function prepareEditingHit(hit,{signal}={}){
  const instance=worldView;
  const viewport=instance?.getMapViewState();
  if(!viewport||!isCurrentMap())return null;
  if(viewport.source!=='mvt')return hit;
  const item=hit.editItem||hit.owner||hit;
  if(!item.osmType||!item.osmId)throw Error('編集対象のOSM IDがありません');
  try{
   const owner=hit.owner||item;
   if(!owner.osmType||!owner.osmId)throw Error('所属建物のOSM IDがありません');
   const hydrated=await instance.loadBuildingEditingSource(owner.osmType,owner.osmId,{signal,editingTile:hit.editingTile});
   const feature=owner.source;
   if(feature&&hydrated.previewTile&&hydrated.osmSource){
    feature.previewSource=hydrated.osmSource;
    feature.previewTile=hydrated.previewTile;
    feature.previewFloorTenants=hydrated.previewFloorTenants;
   }
   if(signal?.aborted||worldView!==instance||!isCurrentMap())return null;
   if(!instance.getElementState(item.osmType,item.osmId)?.osmSource)throw Error('編集原本を確認できません');
   return hit;
  }catch(error){if(!signal?.aborted)status('編集原本取得失敗: '+error.message);throw error;}
 }
 function getViewport(){
  const snapshot=worldView?.getMapViewState();if(!snapshot||!isCurrentMap())return null;
  return {...snapshot,identity:worldView,canvas,ready:true};
 }
 function camera(){const {x,z,distance,yaw,pitch,altitude}=poseState;const pose={eye:[x+Math.sin(yaw)*distance,altitude+Math.tan(pitch)*distance,z+Math.cos(yaw)*distance],target:[x,altitude,z],fovDegrees:45,far:2200};return {...pose,near:adaptiveNearPlane(pose,{referenceHeight:altitude})};}
 async function load(config){
  if(busy||editorScreen)return;busy=true;loadFailed=false;releaseRequested=false;
  releaseMapResources();canvas=view.replaceCanvas(screen);canvas.style.visibility='';filenameIndicator.setFilename('');
  activeWorld=config.worldId;
  const instance=createWorldView({canvas,appName:'Builder',attachEnvironment:false,onStatus:status});
  worldView=instance;
  try{await instance.load({backend:'A',kind:'mvt',origin:MAP_ORIGINS[config.worldId]});globalThis.komorebiOAuthTrace?.('map-ready');}
  catch(error){instance.dispose();if(isCurrentMap()&&!releaseRequested){loadFailed=true;status('読み込み失敗: '+error.message);console.error(error);}else releaseRequested=true;}
  finally{busy=false;if(releaseRequested){releaseMapResources();releaseRequested=false;}else if(!loadFailed){for(const request of deferredReviewKeys.values()){try{applyChange(request);}catch(error){console.warn('Deferred element update failed',error);}}deferredReviewKeys.clear();syncSavedDrafts();}sync();}
 }
 function render(now){
  if(document.hidden||!worldView||!isVisible(screen)||(!editorScreen&&!isCurrentMap())){frameRate.reset();return;}
  try{if(worldView.render(camera(),{focus:{x:poseState.x,y:poseState.altitude,z:poseState.z}}))frameRate.frame(now);}
  catch(error){frameRate.reset();loadFailed=true;status('描画失敗: '+error.message);console.error(error);worldView.dispose();}
 }
 return {syncSavedDrafts,getBuildingOccupants:feature=>worldView?.getBuildingOccupants(feature),getBuildingFacadeDecision:feature=>worldView?.getBuildingFacadeDecision(feature),load,releaseMap,render,resetFrameRate:()=>frameRate.reset(),cancelStaleLoad,applyChange,getElementState,prepareEditingHit,getViewport,captureGameState,pickBuilding:(...args)=>worldView?.pickBuildingAt(...args),previewFrame:now=>frameRate.frame(now),getMapCoverage:()=>isCurrentMap()?worldView?.getMapCoverage():null,get busy(){return busy;},matches(c){return Boolean(worldView||loadFailed)&&activeWorld===c.worldId;},setVisible(value){if(!value)frameRate.reset();},paint(){const features=isCurrentMap()?worldView?.getMapFeatures():null;view.paintMap({screen,worldId:state.worldId,playerX:poseState.x,playerZ:poseState.z,features:features??[],mapSpan:2000});}};
}
Object.assign(screens,{A:makeScreen('A'),B:makeScreen('B')});
function applyElementChange(request){
 let result={applied:false,reason:'地図の差分反映を待機しています'};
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
 view.setMapVisible(!editorScreen&&state.mapVisible);
 if(!editorScreen)paintVisibleMaps();
 for(const screen of ['A','B'])screens[screen].setVisible(isVisible(screen));
 if(editorScreen||resume)return;
 for(const target of Object.values(screens))target.cancelStaleLoad();
 for(const screen of ['A','B']){
  if(!isVisible(screen))continue;
  const config={worldId:state.worldId};
  const target=screens[screen];
  if(!target.busy&&!target.matches(config))void target.load(config);
 }
}
function change(fn){if(editorScreen)return;fn();saveBuilderSettings(state);notify();void sync();}
Object.assign(api,{reset(){change(()=>{state=structuredClone(defaults);resetWorldPose();});},setWorld(v){if(!['matsudo','free'].includes(v))return;change(()=>{if(state.worldId!==v){state.worldId=v;resetWorldPose();clearTappedBuildings();}});},setRenderMode(v){change(()=>state.renderMode=v);},setMapVisible(v){change(()=>{state.mapVisible=Boolean(v);});},setLabelDebugVisible(v){change(()=>{state.labelDebugVisible=Boolean(v);});}});
if(resume?.game?.world==='builder'){const g=resume.game,screen=validEditorScreen(g.screen);state.renderMode=screen;state.worldId=['matsudo','free'].includes(g.worldId)?g.worldId:(g.tile==='-6_-4'?'free':'matsudo');if([g.x,g.z,g.distance].every(Number.isFinite)){poseState.x=g.x;poseState.z=g.z;poseState.distance=clamp(g.distance,15,800);adapter.zoomFactor=poseState.distance/160;for(const key of ['yaw','pitch','altitude'])if(Number.isFinite(g[key]))poseState[key]=g[key];}}else resume=null;
resetMapMotion();
mountTestControlsPanel(controls,api);mountRuntimeStatusPanel(document.querySelector('[data-panel-id="runtime"]'),api);mountLocalStorageManager(document);mountDefaultPanelLayoutEditor(document);
// Preserve upstream building selection, shared suppression and label editing.
function clearTappedBuildings(){editorConnection.clearSelection();}
let last=performance.now(),lastStatus=0,firstFrameLogged=false;
function tick(now){if(!firstFrameLogged){firstFrameLogged=true;globalThis.komorebiOAuthTrace?.('first-frame');}requestAnimationFrame(tick);const dt=clamp((now-last)/1000,0,.05);last=now;
 if(!editorScreen&&!resume){const commands=input.poll(),drag=adapter.takeCameraDrag();poseState.yaw+=drag.x*.0055;poseState.pitch=clamp(poseState.pitch+drag.y*.0055,-.8,1.35);poseState.distance=160*adapter.zoomFactor;moveWorldPose(commands,dt);}
 if(editorScreen)try{editorConnection.frame();}catch(error){console.warn('Editor logo update failed',error);}
 if(!editorScreen)for(const screen of ['A','B'])if(isVisible(screen)){screens[screen].render(now);if(state.mapVisible&&now-lastStatus>250)screens[screen].paint();}
 if(!editorScreen&&!resume){try{editorConnection.frame();}catch(error){console.warn('Editor connection failed',error);}}
 if(now-lastStatus>250){lastStatus=now;publish('pos','X '+poseState.x.toFixed(1)+' / Z '+poseState.z.toFixed(1));publish('map-source-status','🗺️ '+(state.worldId==='free'?'フリー（上野）':'松戸'));}
}
publish('status','Builder：固定の簡易描画');publish('input-status','🎮 Engine Input接続');publish('camera-status','📷 右スワイプ・2指ピンチ');publish('renderer-status','🎨 WebGL');document.addEventListener('visibilitychange',()=>{for(const screen of ['A','B'])screens[screen].resetFrameRate();});globalThis.komorebiOAuthTrace?.('game-scheduled');requestAnimationFrame(tick);
if(resume){const saved=resume;void osmProductionOAuthReturn.then(()=>{try{globalThis.komorebiOAuthTrace?.('restore-start');if(editorConnection.restoreDetached(validEditorScreen(saved.game.screen),saved.editor,saved.game.gesture)){editorModeBefore=saved.game.renderMode;globalThis.komorebiOAuthTrace?.('restore-ok');}else globalThis.komorebiOAuthTrace?.('restore-failed');}finally{resume=null;if(!editorScreen)sync();}}).catch(()=>{resume=null;sync();});}else void sync();
