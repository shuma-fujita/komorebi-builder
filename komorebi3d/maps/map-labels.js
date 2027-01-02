import {splitLevel} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@cabc0049e853e4f6988958fc4a8b050182fadf61/komorebi3d/maps/osm-level-format.js';
import {restoreNodeFloor,rememberNodeFloor,readNodeFloorEdit} from './node-floor-state.js?v=node-cleanup-20261227';
import {createMapCoordinates} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@cabc0049e853e4f6988958fc4a8b050182fadf61/komorebi3d/maps/map-coordinates.js';
import {makeNodeCreatePayload,formatOsmReviewJson,normalizeReviewedNodePosition} from './osm-xml.js?v=xml-review-20261225';
import {mountEditorTabs} from './editor-tabs.js?v=available-tabs-20261219';
import {mountFloorEditor} from './floor-editor.js?v=strict-level-20261228';
import {levelFormatWarning,syncLevelTagRowWarning} from './osm-level-warning.js?v=floor-components-fix-20261219';
import {familyMartBrandQidWarning,syncBrandQidTagRowWarning} from './osm-brand-qid-warning.js?v=familymart-qid-20261201';
// Project building and ground-level POI labels using shared A/B viewport camera information.
import {osmSuccessPageLinks,osmChangesetPageUrl} from './osm-element-page-url.js?v=node-success-links-20261225';
import {attachSheetMotion} from './sheet-motion.js?v=tag-focus-scroll-only-20261121';
import {attachEditorKeyboardLayout,attachNewTagKeyNext} from './editor-keyboard-layout.js?v=tag-key-next-20261122';
import {BUILDING_PREVIEW_RATIO,BUILDING_SHEET_RATIO} from './building-editor-layout.js?v=ratio-centered-20261121';
import {guardSheetScroll} from './sheet-scroll-guard.js?v=floor-scroll-guard-20261219';
import {attachBuildingPreviewGestures} from './building-preview-gestures.js?v=tap-toggle-orbit-20261121';
import {applyBuildingTagEditorTheme} from './building-tag-editor-theme.js?v=osm-production-only-20261219';
import {listOsmChanges} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@cabc0049e853e4f6988958fc4a8b050182fadf61/komorebi3d/maps/osm-pending-changes.js?v=osm-base-changes-20261206';
import {consumeOsmLoginResume,isOsmEditorPreviewSource,captureOsmDraftNodeResumeItem,restoreOsmDraftNodeState,captureOsmNodePositionResume,restoreOsmNodePositionResume} from './osm-login-resume.js?v=osm-level-20261227';
// Consume before finishOsm*Login() can remove error/cancel callback parameters.
export const oauthLoginResume=consumeOsmLoginResume(location.search);
if(new URLSearchParams(location.search).has('state'))globalThis.komorebiOAuthTrace?.(oauthLoginResume?'resume-found':'resume-missing');
import {applyPendingTagVisualStyle,syncPendingTagRows,pendingOsmLabel} from './osm-pending-tag-visual.js?v=separate-send-state-20261226';
import {loadOsmTagOrder,orderOsmTagEntries} from './osm-tag-order.js?v=priority-display-20261121';
import {hasOsmTagChanges,buildOsmTagReview,hasOsmReviewChanges,withNodePositionReview} from './osm-tag-review.js?v=node-cleanup-20261227';
import {readEditorOsmChange,restoreUnifiedBuildingDrafts,saveUnifiedNodeDraft,startUnifiedNodeSend,finishUnifiedNodeSend,releaseUnifiedNodeDraft} from './osm-edit-storage.js?v=confirmed-save-20261227';
import {resolveProductionEditSource} from './osm-confirmed-edit-source.js?v=node-cleanup-20261227';
import {prependOsmReviewStorageCheck} from './osm-review-storage-check.js?v=version-release-20261227';
import {hasOsmProductionToken,consumeOsmProductionAuthError,startOsmProductionLogin,finishOsmProductionLogin} from './osm-production-auth.js?v=oauth-trace-20261226';
import {sendOsmProductionTags,sendOsmProductionNode,readOsmUpdatePreview} from './osm-production-write.js?v=node-cleanup-20261227';
// New node submission requires authenticated production review and a one-time draft.
const ENABLE_NODE_CREATE_SEND=true;
// Matching state makes each callback belong to exactly one environment.
export const osmProductionOAuthReturn=finishOsmProductionLogin();
import {placeObjectPoint} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@cabc0049e853e4f6988958fc4a8b050182fadf61/komorebi3d/maps/object-placement.js';
import {attachLogoMappingEditor} from './logo-mapping-editor.js?v=tag-logo-v3-catalog';

export function createMapLabels(host,{screen=null,mapSource='old',onEditorStateChange=null,onEditorPreviewGesture=null,onEditorDraftChange=null,onReviewStorageChange=null,onConfirmedOsmTagSave=null,getProductionBaseTags=null,getProductionOsmSource=null,onOsmLoginRedirect=null,pickBuilding,getFloorTenants,buildTenantLayout,onFloorTenants=null,onDiagnostic=null,editorContext=null,allowEditing=()=>true,draftBuildings=new Map(),tenantDirectoryCache=null,onBuildingSelected=null,requestOpenHit=null}={}){
 if(typeof pickBuilding!=='function')throw Error('Building selection provider is required');
 const layer=document.createElement('div');
 layer.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:3';
 host.appendChild(layer);
 const viewports=['A','B'].filter(side=>screen===null||side===screen).flatMap(side=>{
  const canvas=host.querySelector('#panel-'+side.toLowerCase()+' > canvas');
  return canvas?[{canvas,screen:side,items:[]}]:[];
 });
 let viewportVisible=true;
 function setViewportVisible(value){
  viewportVisible=Boolean(value);
  if(!viewportVisible){for(const viewport of viewports)if(viewport.summary?.el)viewport.summary.el.style.display='none';debugSvg.replaceChildren();}
 }
 let entries=[];
 let buildings=[];
 const buildingByKey=new Map(),labelByKey=new Map();
 function indexFirst(index,item){
  const key=item.osmType+':'+item.osmId;
  if(!index.has(key))index.set(key,item);
 }
 // Cache OSM tag ordering while showing the map, before opening the editor.
 const tagOrderPromise=loadOsmTagOrder();
 let cachedTagOrderRules=[];
 tagOrderPromise.then(rules=>{cachedTagOrderRules=rules;});
 // Cache saved OSM tag keys outside the animation loop; one record per element.
 let pendingTenantKeys=new Map();
 function refreshPendingTenants(){
  const keys=new Map();
  if(mapSource==='new'){
   try{
    for(const entry of listOsmChanges({onWarning:message=>console.warn(message)}))
     keys.set(entry.type+'/'+entry.id,pendingOsmLabel(entry));
   }catch(error){console.warn('OSMタグ変更の読み取り失敗',error);}
  }
  pendingTenantKeys=keys;
 }
 refreshPendingTenants();
 // A session-only position change is unsent even if a prior PUT is awaiting Geofabrik.
 const tenantIsPending=item=>mapSource==='new'&&
  (item.floorPositionEdit?pendingOsmLabel({osmVersion:null}):pendingTenantKeys.get(item.osmType+'/'+item.osmId)||'');
 // KED1 is authoritative after editor hydration. The MVT selection has no tenant directory.
 function editingName(tags,type,id,kind='施設'){
  for(const key of ['name:ja','name','brand:ja','brand','operator:ja','operator']){
   const value=String(tags?.[key]??'').trim();if(value)return value;
  }
  return kind+'（'+type+':'+id+'）';
 }
 function ked1Directory(feature){
  if(!Array.isArray(feature?.previewFloorTenants))return null;
  return feature.previewFloorTenants.flatMap(t=>{
   const name=editingName(t.tags,t.type,t.id);
   const base={osmType:t.type,osmId:t.id,osmVersion:t.version,name,tags:{...t.tags}};
   if(t.type==='node'&&Array.isArray(t.point))return [{...base,kind:'poi',x:t.point[0],z:t.point[1],y:.9}];
   if(t.type==='way'&&Array.isArray(t.polygon))return [{...base,kind:'tenant-way',polygon:t.polygon,ownerBuildingId:feature.osmId}];
   return [];
  });
 }
 // Keep tenant order stable within a floor; missing/non-numeric levels come last.
 function tenantSortLevel(shop){
  const raw=shop.tags?.level;
  if(raw===undefined||raw===null||String(raw).trim()==='')return null;
  const values=String(raw).split(';').map(value=>value.trim()).filter(value=>/^-?\d+(?:\.\d+)?$/.test(value)).map(Number);
  return values.length?Math.max(...values):null;
 }
 function sortTenantsByLevel(shops){
  return shops.map((shop,index)=>({shop,index,level:tenantSortLevel(shop)}))
   .sort((a,b)=>a.level===null?(b.level===null?a.index-b.index:1):b.level===null?-1:b.level-a.level||a.index-b.index)
   .map(entry=>entry.shop);
 }
 function shopsForFocus(key){
  // Directory lookup is independent of whether the visible tag is currently hidden.
  const owner=buildings.find(b=>b.osmType+':'+b.osmId===key);
  const registered=hydratedTenantsByBuilding.get(key)??(mapSource==='new'?ked1Directory(owner):null);
  return sortTenantsByLevel([...(registered??selectedShops??[]).map(shop=>{const edit=shop.osmType==='node'?readNodeFloorEdit(draftBuildings.get(key),shop.osmId):null;return edit?{...shop,floorPositionEdit:edit}:shop;}),...draftShops(key)]);
 }
 let tappedBuilding=null,lastCamera=null,selectedShops=null;
 // Keep the verified KED1 directory independently of transient MVT feature objects.
 const hydratedTenantsByBuilding=tenantDirectoryCache??new Map();
 // Visible build marker: unlike URL query parameters, this is compiled into deployed JS.
 function showKed1Diagnostic(message){console.debug('[KED1]',message);}

 function saveUnifiedReview(item,value){
  if(!/^draft\/[1-9]\d*-[A-Z]+$/.test(item.osmId))throw Error('仮nodeの識別子が不正です。');
  const {lat,lon}=value.payload.osm.node;
  return saveUnifiedNodeDraft({id:item.osmId,position:{lat,lon},tags:value.tags});
 }
 function floorRecord(d){return {id:d.osmId,level:String(d.tags.level??''),t:'Node',p:[d.draftPoint],closed:false,n:d.name,color:'#5398df'};}
 function draftState(key){let state=draftBuildings.get(key);if(!state){const owner=buildings.find(b=>b.osmType+':'+b.osmId===key);const unified=mapSource==='new'&&owner?.previewTile?restoreUnifiedBuildingDrafts(key,createMapCoordinates(owner.previewTile).xy):[];const items=unified;const names=new Map(items.map(d=>[d.osmId,d.draftName||d.name]));const next=Math.max(0,...items.map(d=>[...(d.draftName||d.name).replace(/^node /,'')].reduce((n,c)=>n*26+Math.max(0,c.charCodeAt(0)-64),0)));state={names,next,items,floor:items.map(floorRecord)};draftBuildings.set(key,state);}return state;}
 function draftName(state,id){if(!state.names.has(id)){let i=state.next++,name='';do{name=String.fromCharCode(65+i%26)+name;i=Math.floor(i/26)-1;}while(i>=0);state.names.set(id,'node '+name);}return state.names.get(id);}
 function allocateBuildingDraftId(key,state){
  const owner=String(key).replace(/^way:/,'');
  if(!/^[1-9]\d*$/.test(owner))throw Error('所属建物IDが不正です。');
  const occupied=new Set([...state.names.keys(),...state.items.map(d=>d.osmId)]);
  for(let i=0;;i++){
   let n=i,suffix='';
   do{suffix=String.fromCharCode(65+n%26)+suffix;n=Math.floor(n/26)-1;}while(n>=0);
   const id='draft/'+owner+'-'+suffix;
   if(occupied.has(id)||localStorage.getItem('komorebi3d:osm-changes:v3:node/'+id)!==null)continue;
   state.names.set(id,'node '+suffix);
   state.next=Math.max(state.next,i+1);
   return id;
  }
 }
 function draftShops(key){if(!key)return [];const state=draftState(key);const existing=new Set((selectedShops||[]).map(s=>String(s.osmId)));return state.items.filter(d=>!d.createAttempt?.officialId&&!existing.has(String(d.osmId)));}
 // Blank space or a second tap clears the selected building and its tenants.
 let tagHidden=false;
 function displayedSelection(){
  if(tagHidden)return {key:null,hitPoint:null};
  return tappedBuilding?{key:tappedBuilding.key,hitPoint:tappedBuilding.hitPoint}:
   {key:null,hitPoint:null};
 }
 function setTagHidden(value){
  tagHidden=Boolean(value);
  if(tagHidden){
   clearTappedBuilding();
   for(const viewport of viewports)
    if(viewport.summary?.el)viewport.summary.el.style.display='none';
   debugSvg.replaceChildren();
  }
 }
 function isTagHidden(){return tagHidden;}

 function setBuildingFeatures(features){
  buildings=features.filter(feature=>feature.type==='building'&&feature.osmId!=null);
  buildingByKey.clear();for(const feature of buildings)indexFirst(buildingByKey,feature);
  tappedBuilding=null;
 }
 let debugAnchors=false;
 const debugSvg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 debugSvg.setAttribute('aria-hidden','true');
 debugSvg.style.cssText='position:absolute;inset:0;width:100%;height:100%;overflow:hidden;pointer-events:none;display:block';
 layer.appendChild(debugSvg);
 function setDebugAnchors(value){
  debugAnchors=Boolean(value);
  // Keep the connector visible; show extra OSM IDs only in debug mode.
 }
 function drawDebugAnchor(item,rect,hostRect,x,y,labelX,labelY){
  const ns='http://www.w3.org/2000/svg',ox=rect.left-hostRect.left,oy=rect.top-hostRect.top;
  const element=(tag,attrs)=>{
   const node=document.createElementNS(ns,tag);
   for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));
   return node;
  };
  const ax=ox+x,ay=oy+y,sx=ox+labelX,sy=oy+labelY;
  debugSvg.appendChild(element('line',{x1:sx,y1:sy,x2:ax,y2:ay,stroke:'#7bead8','stroke-width':1.5}));
  debugSvg.appendChild(element('circle',{cx:ax,cy:ay,r:3.5,fill:'#7bead8',stroke:'rgba(23,40,56,.45)','stroke-width':2}));
  if(!debugAnchors)return;
  const right=ax+85>ox+rect.width;
  const text=element('text',{x:right?ax-8:ax+8,y:Math.max(oy+12,ay-8),'text-anchor':right?'end':'start',fill:'#fff5a8','font-size':10,'font-weight':700,stroke:'#14251d','stroke-width':3,'paint-order':'stroke'});
  text.textContent=(item.kind==='building'?'building':'poi')+' '+item.osmType+'/'+item.osmId;
  debugSvg.appendChild(text);
 }

 // JSON edit/confirm, for production OSM.
 let floorEditor=null;
 let editor=null,editorMotion=null,editorScrollGuard=null,editorPreviewGestures=null,editorKeyboardLayout=null,logoMappingEditor=null,previewActive=false;
 let refreshEditorPending=null,canCloseEditor=()=>true;
 function setPreviewActive(value){
  previewActive=Boolean(value);
  // The OSM label layer is independent from the editor mask (a host child).
  // Hide the entire layer, including previously created neon-tag items,
  // for BOTH A/B viewports while the isolated building preview is active.
  layer.style.display=previewActive?'none':'';
  if(previewActive){
   for(const viewport of viewports)if(viewport.summary?.el)viewport.summary.el.style.display='none';
   debugSvg.replaceChildren();
  }
 }
 let saveDraftEditor=null;
 let editingBuildingKey=null;
 function closeEditor(){
  if(!canCloseEditor())return false;
  saveDraftEditor?.();saveDraftEditor=null;
  refreshEditorPending=null;
  if(!editor)return true;
  floorEditor?.destroy();floorEditor=null;
  editorMotion?.destroy();editorMotion=null;
  editorKeyboardLayout?.destroy();editorKeyboardLayout=null;
  logoMappingEditor?.destroy();logoMappingEditor=null;
  editorScrollGuard?.destroy();editorScrollGuard=null;
  editorPreviewGestures?.destroy();editorPreviewGestures=null;
  editor.remove();editor=null;
  canCloseEditor=()=>true;
  if(editingBuildingKey){const k=editingBuildingKey;showKed1Diagnostic('編集終了 '+k+' / KED1一覧 '+(hydratedTenantsByBuilding.get(k)?.length??'未取得')+'件（建物を再選択して確認）');editingBuildingKey=null;}
  onEditorStateChange?.(false);
  return true;
 }
 function openEditor(item,restore=null){
  if(!allowEditing()||!item.osmType||!item.osmId)return;
  if(!closeEditor())return;
  const newNode=item.draftNode===true;
  const originalOsmSource=newNode?null:structuredClone(getProductionOsmSource?.(item)??restore?.originalOsmSource??null);
  let sessionOsmSource=originalOsmSource;
  const resolveEditSource=()=>{
   const raw=sessionOsmSource;
   if(newNode||mapSource!=='new')return raw;
   try{return resolveProductionEditSource(raw,readEditorOsmChange(item.osmType,String(item.osmId)),item.osmType,item.osmId);}
   catch(error){console.warn('OSM確定情報の読み取り失敗',error);return null;}
  };
  const editingSource=newNode?null:resolveEditSource();
  let resumedPosition=restore?.nodePosition??null;
  if(resumedPosition&&!restoreOsmNodePositionResume(resumedPosition,editingSource))resumedPosition={invalid:true};
  function clearPositionDraft(){
   resumedPosition=null;
   draftBuildings.get(originalOwnerKey)?.nodeEdits?.delete('node/'+String(item.osmId));
   delete item.floorPositionEdit;
  }
  // Keep the verified baseline for this session, even if World absorbs the saved record.
  if(editingSource)sessionOsmSource=structuredClone(editingSource);
  let baseTags=newNode?{}:{...(editingSource?.tags??getProductionBaseTags?.(item)??item.originalTags??item.tags??{})};
  let productionVersion=editingSource?.version??item.osmVersion??null;
  const initial={...(item.tags??baseTags)};
  // Confirmed records contain the exact submitted tags. Do not turn stale
  // scene overlays into additional, unintended changes.
  if(!newNode&&mapSource==='new'&&editingSource){
   try{const saved=readEditorOsmChange(item.osmType,String(item.osmId));
    if(saved?.osmVersion!=null&&Number(editingSource.version)>=saved.osmVersion){for(const key of Object.keys(initial))delete initial[key];Object.assign(initial,baseTags);}
   }catch(error){console.warn('OSM確定情報の読み取り失敗',error);}
  }
  const editTarget={osmType:item.osmType,osmId:item.osmId};
  // The selected building is stable for this editing session, even when
  // the camera focus changes before OAuth navigation.
  const originalOwnerKey=item.kind==='building'?item.osmType+':'+item.osmId:
   (restore?.ownerKey??displayedSelection().key);
  let tagOrderRules=cachedTagOrderRules;
  const mask=document.createElement('div');
  mask.style.cssText='position:absolute;inset:0;z-index:12;display:flex;align-items:flex-end;justify-content:center;padding:0;background:rgba(8,18,25,.18);pointer-events:auto;';
  // Gesture surface covers only the visible upper-half building preview.
  // The bottom sheet retains its native scroll and separate dismissal grip.
  const previewTouch=document.createElement('div');
  previewTouch.setAttribute('role','group');
  previewTouch.setAttribute('aria-label','ビルの3Dプレビュー：タップで自動回転の停止・再開、左右スワイプで水平回転、2本指ピンチで拡大縮小');
  previewTouch.style.cssText='position:absolute;top:0;left:0;right:0;height:'+(BUILDING_PREVIEW_RATIO*100)+'%;z-index:1;touch-action:none;overscroll-behavior:none;user-select:none;-webkit-user-select:none;pointer-events:auto;';
  editorPreviewGestures=attachBuildingPreviewGestures(previewTouch,state=>onEditorPreviewGesture?.(state));
  const form=document.createElement('form');
  form.style.cssText='box-sizing:border-box;width:100%;height:'+(BUILDING_SHEET_RATIO*100)+'%;max-height:'+(BUILDING_SHEET_RATIO*100)+'%;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:0 16px max(18px,env(safe-area-inset-bottom));background:#f8fcfa;color:#18352f;border-radius:18px 18px 0 0;font:14px/1.5 system-ui,-apple-system,sans-serif;box-shadow:0 -10px 35px #06140d66;';
  const handle=document.createElement('div');
  handle.setAttribute('role','button');
  handle.setAttribute('aria-label','上にスワイプで全画面、下にスワイプで半画面または閉じる');
  handle.setAttribute('tabindex','0');
  handle.style.cssText='position:sticky;top:0;z-index:5;box-sizing:border-box;height:36px;margin:0 -16px 6px;padding:0 16px;display:flex;align-items:center;justify-content:center;background:#152c26;border-radius:18px 18px 0 0;touch-action:none;overscroll-behavior:none;cursor:grab;user-select:none;-webkit-user-select:none;';
  const grip=document.createElement('span');
  grip.className='komo-grip';
  grip.style.cssText='display:block;width:44px;height:5px;border-radius:99px;background:#a9b8b0;pointer-events:none;';
  handle.appendChild(grip);
  handle.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();editorMotion?.toggle();}else if(event.key==='Escape'){event.preventDefault();closeEditor();}});
  // Motion controller owns grip dragging, fling velocity and sheet transitions.
  editorMotion=attachSheetMotion(form,handle,closeEditor);
  form.appendChild(handle);
  const title=document.createElement('h3');
  title.textContent=item.name||'OSMの建物';
  const subtitle=document.createElement('p');
  subtitle.className='komo-editor-subtitle';
  subtitle.textContent=item.kind==='building'?'建物（OSMタグ）':'店舗・施設（OSMタグ）';
  const titleWrap=document.createElement('div');
  titleWrap.className='komo-editor-heading';
  titleWrap.append(title,subtitle);
  const header=document.createElement('div');
  header.className='komo-editor-header';
  const closeIcon=document.createElement('button');
  closeIcon.type='button';closeIcon.className='komo-editor-close';
  closeIcon.textContent='×';closeIcon.setAttribute('aria-label','編集画面を閉じる');
  closeIcon.addEventListener('click',closeEditor);
  header.append(titleWrap,closeIcon);
  const decorateStatus=(el)=>{
   el.classList.add('komo-osm-feedback');
   const update=()=>{
    const message=el.textContent.trim();
    const isError=/^(?:読み込み失敗|本番送信失敗|本番登録後の保存エラー|認証開始エラー|認証失敗)/.test(message);
    el.dataset.statusKind=isError?'error':'normal';
   };
   new MutationObserver(update).observe(el,{childList:true,characterData:true,subtree:true});
   update();
  };
  const metadata=document.createElement('p');
  metadata.textContent=newNode?'OSM node/'+item.osmId+' ／ 未登録':'OSM '+item.osmType+'/'+item.osmId+' ／ version: '+(item.osmVersion??'未取得');
  metadata.style.cssText='font-size:11px;color:#587166;margin:4px 0;';
  const rows=document.createElement('div');
  rows.setAttribute('aria-label','OSMタグ一覧');
  const inputStyle='box-sizing:border-box;width:100%;min-width:0;padding:8px;border:1px solid #aabfb5;border-radius:7px;background:white;color:#152b25;font:16px/1.4 system-ui,-apple-system,sans-serif;';
  function addRow(key='',value='',editable=false){
   const row=document.createElement('div');row.className='komo-tag-row';
   const k=document.createElement('input');k.value=key;k.placeholder='タグ名';
   k.setAttribute('aria-label','タグ名');k.style.cssText=inputStyle;
   k.readOnly=!editable||Boolean(key);
   const v=document.createElement('input');v.value=value;v.placeholder='値';
   v.setAttribute('aria-label','タグの値');v.style.cssText=inputStyle;
   v.readOnly=!editable;
   // New key only: the keyboard's Next/Enter advances within this same row.
   if(!k.readOnly)attachNewTagKeyNext(k,v);
   // Existing OSM keys cannot be renamed. Tapping the key focuses its value
   // immediately so a single tap opens the iPhone software keyboard.
   if(key&&editable)k.addEventListener('click',()=>v.focus({preventScroll:true}));
   row.append(k,v);
   rows.appendChild(row);
   syncLevelTagRowWarning(row);
   syncBrandQidTagRowWarning(row);
   row.addEventListener('input',()=>{syncLevelTagRowWarning(row);syncBrandQidTagRowWarning(row);});
  }
  const tagsHeader=document.createElement('p');
  tagsHeader.textContent='タグ';
  tagsHeader.className='komo-caption';
  tagsHeader.style.cssText='font-weight:700;margin:12px 0 4px;';
  const add=document.createElement('button');add.type='button';add.textContent='＋ タグを追加';
  add.className='komo-add-tag';
  add.addEventListener('click',()=>{addRow('','',true);rows.lastElementChild?.firstElementChild?.focus({preventScroll:true});});
  const error=document.createElement('p');
  error.style.cssText='color:#a52f2f;font-size:12px;min-height:1em;';
  const review=document.createElement('div');review.hidden=true;review.className='komo-review';
  const previewTitle=document.createElement('p');previewTitle.textContent='JSON変更内容の確認（OSM未送信）';previewTitle.style.fontWeight='700';
  const json=document.createElement('pre');json.style.cssText='max-height:40vh;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;padding:12px;background:#e8f0eb;border-radius:8px;color:#19352f;font:12px/1.5 ui-monospace,monospace;';
  const productionReviewNotice=document.createElement('p');
  productionReviewNotice.className='komo-status';
  productionReviewNotice.textContent='確認用の下書きです。本番OSMには送信・保存していません。';
  productionReviewNotice.hidden=true;
  const jsonHeader=document.createElement('div');
  jsonHeader.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap';
  const copyJson=document.createElement('button');copyJson.type='button';copyJson.textContent='JSONをコピー';
  copyJson.style.cssText='padding:8px 12px;border:1px solid #76988a;border-radius:8px;color:#a6efff;background:#263c33;font:700 12px system-ui;cursor:pointer';
  const copyStatus=document.createElement('p');copyStatus.setAttribute('role','status');copyStatus.style.cssText='margin:4px 0;font-size:12px;color:#b8cabe';
  let copyTimer;
  const resetCopy=()=>{clearTimeout(copyTimer);copyJson.textContent='JSONをコピー';copyJson.style.background='#263c33';copyJson.style.color='#a6efff';};
  copyJson.addEventListener('click',async()=>{
   if(copyJson.disabled)return;
   resetCopy();
   const value=json.textContent;
   try{
    if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(value);
    else{
     const field=document.createElement('textarea');field.value=value;field.readOnly=true;field.style.cssText='position:fixed;left:0;top:0;opacity:0';document.body.append(field);
     try{field.select();field.setSelectionRange(0,value.length);if(!document.execCommand('copy'))throw Error('コピーできません');}finally{field.remove();}
    }
    copyStatus.textContent='JSONをコピーしました。';copyJson.textContent='✓ コピー済み';copyJson.style.background='#236c56';copyJson.style.color='#fff';copyTimer=setTimeout(resetCopy,2500);
   }catch(error){copyStatus.textContent='コピーできませんでした。JSONを手動で選択してください。';}
  });
  jsonHeader.append(previewTitle,copyJson);
  review.append(jsonHeader,json,copyStatus,productionReviewNotice);

  const controls=document.createElement('div');controls.style.cssText='display:flex;gap:8px;margin-top:12px;';
  const makeButton=(label,primary=false)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='flex:1;padding:11px 5px;border:1px solid #91aca0;border-radius:8px;background:'+(primary?'#236c56':'#fff')+';color:'+(primary?'white':'#163c30')+';font:700 14px system-ui;';return b;};
  // Production registration is available exclusively in production review.
  const productionAuthPane=document.createElement('section');
  productionAuthPane.hidden=true;
  const productionLogin=makeButton('本番OSMにログイン');
  productionLogin.className='komo-action';
  const productionAuthStatus=document.createElement('p');
  productionAuthStatus.setAttribute('role','status');decorateStatus(productionAuthStatus);
  let productionBusy=false,productionSent=false,confirmedChangesetId=null;
  const productionSend=makeButton('本番OSMへ送信',true);
  productionSend.className='komo-action';productionSend.disabled=true;
  const productionStatus=document.createElement('p');
  productionStatus.setAttribute('role','status');productionStatus.setAttribute('aria-live','polite');decorateStatus(productionStatus);
  const syncProductionAuth=()=>{
   productionLogin.textContent=hasOsmProductionToken()?'本番OSMに再ログイン':'本番OSMにログイン';
   productionLogin.disabled=productionBusy||(newNode&&Boolean(item.createAttempt));
   productionAuthStatus.textContent=hasOsmProductionToken()?'本番OSM認証済み':'本番OSM未認証（ログインしてください）';
   const hasChanges=hasOsmReviewChanges(pending);
   const validVersion=/^[1-9]\d*$/.test(String(pending?.osm?.version??''));
   productionSend.disabled=(newNode&&(!ENABLE_NODE_CREATE_SEND||Boolean(item.createAttempt)))||productionBusy||productionSent||!hasOsmProductionToken()||!hasChanges||(!newNode&&(!validVersion||!pending?.updateSnapshot))||typeof onConfirmedOsmTagSave!=='function';
   productionSend.textContent=productionBusy?'送信中…':productionSent?'送信済み':'本番OSMへ送信';
   productionSend.style.opacity=productionSend.disabled?'.5':'1';
   back.disabled=productionBusy;
   for(const button of reviewStorageCheck.section.querySelectorAll('button'))button.disabled=productionBusy;
  };
  productionLogin.addEventListener('click',async()=>{
   productionLogin.disabled=true;
   if(loginBusy)return;loginBusy=true;
   try{await startOsmProductionLogin(redirectSnapshot('production'));}
   catch(e){productionAuthStatus.textContent='認証開始エラー: '+e.message;productionLogin.disabled=false;}finally{loginBusy=false;}
  });
  productionSend.addEventListener('click',async()=>{
   if(productionSend.disabled||activeSource!=='production'||!pending||(newNode&&(!ENABLE_NODE_CREATE_SEND||item.createAttempt)))return;
   const submitted=pending;
   productionBusy=true;productionStatus.textContent='本番OSMへ送信中…';syncProductionAuth();
   try{
    const result=newNode?await sendOsmProductionNode(submitted,{onCreateStart:changesetId=>{const key=originalOwnerKey;if(!key)throw Error('所属建物がありません');saveUnifiedReview(item,submitted);item.createAttempt=startUnifiedNodeSend(item.osmId,changesetId).createAttempt;}}):await sendOsmProductionTags(submitted);
    productionSent=true;
    confirmedChangesetId=result.changesetId;
    if(newNode)item.createAttempt={...item.createAttempt,changesetId:result.changesetId,officialId:result.id};
    if(!newNode)sessionOsmSource=result.confirmedSource??sessionOsmSource;
    productionVersion=result.version;
    baseTags={...result.tags};productionDraft={...baseTags};
    productionReviewNotice.textContent='本番OSMへ登録しました。';
    productionStatus.textContent='本番送信成功！ changeset: '+result.changesetId+' / 新version: '+result.version;
    const resultLink=document.createElement('a');
    resultLink.href=result.elementUrl;resultLink.target='_blank';resultLink.rel='noopener noreferrer';resultLink.textContent='本番OSMで更新された要素を見る';
    productionStatus.append(document.createTextNode('\n'),resultLink);
    const changesetLink=document.createElement('a');
    changesetLink.href=osmChangesetPageUrl(activeSource,result.changesetId);
    changesetLink.target='_blank';changesetLink.rel='noopener noreferrer';
    changesetLink.textContent='本番OSMのchangesetを見る';
    productionStatus.append(document.createTextNode('\n'),changesetLink);
    if(result.closeWarning)productionStatus.append(document.createTextNode('\n変更セット終了時の警告: '+result.closeWarning));
    try{
     const unifiedSaved=newNode?finishUnifiedNodeSend(item.osmId,result.id,result.version):null;
     if(newNode){const key=originalOwnerKey,state=draftState(key);const id=item.osmId;state.items=state.items.filter(d=>d.osmId!==id);state.floor=(state.floor||[]).filter(d=>d.id!==id);saveDraftEditor=null;}
     const saved=unifiedSaved||await onConfirmedOsmTagSave(result);
     if(unifiedSaved)window.dispatchEvent(new CustomEvent('komorebi:local-storage-mutated'));
     if(!saved?.persisted)throw Error('端末保存に失敗しました。');
     else {
      if(result.position)clearPositionDraft();
      productionStatus.append(document.createTextNode('\nGeofabrik反映待ちデータを保存しました。'));
     }
    }catch(error){
     productionStatus.append(document.createTextNode('\n本番登録後の保存エラー: '+String(error.message||error)+'。OSMへの登録自体は成功しています。地図にはGeofabrik更新まで反映されない場合があります。'));
    }
   }catch(error){
    productionStatus.textContent='本番送信失敗: '+String(error.message||error);
    if(error.elementUrl){
     const link=document.createElement('a');link.href=error.elementUrl;link.target='_blank';link.rel='noopener noreferrer';link.textContent='本番OSMの編集履歴を確認する';
     productionStatus.append(document.createTextNode('\n'),link);
    }
   }finally{productionBusy=false;syncProductionAuth();}
  });
  productionAuthPane.append(productionLogin,productionAuthStatus,productionSend,productionStatus);
  review.appendChild(productionAuthPane);

  const confirm=makeButton('変更内容を確認',true),back=makeButton('編集に戻る');
  confirm.className='komo-action';back.className='komo-action komo-action-secondary';
  confirm.hidden=true;
  const activeSource='production';
  let productionDraft=restore?.productionDraft??initial,loginBusy=false;
  canCloseEditor=()=>!productionBusy&&!loginBusy;
  // Only production OSM tags from the NEW Geofabrik map can be pending.
  // An unsaved draft must never acquire this warning.
  function refreshPendingTags(){
   let entry=null;
   if(!newNode&&mapSource==='new'&&activeSource==='production'){
    try{entry=readEditorOsmChange(item.osmType,String(item.osmId));}
    catch(error){console.warn('OSMタグ変更の読み取り失敗',error);}
   }
   syncPendingTagRows(rows,{entry,mapSource,dataSource:activeSource});
  }
  refreshEditorPending=refreshPendingTags;
  const sourceStatus=document.createElement('p');sourceStatus.className='komo-status';
  sourceStatus.setAttribute('role','status');
  const osmPageLink=document.createElement('a');
  osmPageLink.className='komo-osm-element-page-link';
  osmPageLink.target='_blank';osmPageLink.rel='noopener noreferrer';
  osmPageLink.style.cssText='display:inline-flex;align-items:center;min-height:36px;margin:0 0 6px;padding:5px 9px;border:1px solid #76988a;border-radius:8px;color:#a6efff;font:700 13px system-ui;text-decoration:underline;';
  osmPageLink.hidden=true;
  const osmChangesetLink=osmPageLink.cloneNode(false);
  osmChangesetLink.className='komo-osm-changeset-page-link';
  osmChangesetLink.hidden=true;
  const refreshOsmPageLink=()=>{
   const links=osmSuccessPageLinks(activeSource,item,confirmedChangesetId);
   for(const [link,href,title] of [
    [osmPageLink,links.elementUrl,'本番OSMのページを見る ↗'],
    [osmChangesetLink,links.changesetUrl,'本番OSMのchangesetを見る ↗']
   ]){
    link.hidden=!href;
    if(href)link.href=href;
    else link.removeAttribute('href');
    link.textContent=title;
   }
  };
  const captureRows=()=>[...rows.children]
   .filter(row=>row.classList.contains('komo-tag-row')).map(row=>({
    key:String(row.children[0]?.value??''),
    value:String(row.children[1]?.value??'')
   }));
  // The callback fires only after OAuth has created its PKCE state and is
  // about to leave this tab. It never stores credentials or writes OSM.
  function redirectSnapshot(environment){
   return ({state})=>{
    const draftItem=newNode?captureOsmDraftNodeResumeItem({...item,tags:captureDraft()}):null;
    if(newNode&&!draftItem)return false;
    let nodePosition=null;
    if(!newNode&&item.osmType==='node'){
     try{const current=collect();if(current.position){nodePosition=captureOsmNodePositionResume(current);if(!nodePosition)return false;}}catch(error){console.warn('OAuth座標保存不可',error);return false;}
    }
    return onOsmLoginRedirect?.({environment,state,editor:{
    kind:item.kind,osmType:item.osmType,osmId:String(item.osmId),
    // The tagged element itself is needed to reopen the form before the map
    // labels have streamed in. Production baseTags retain their true source.
    item:newNode?draftItem:{kind:item.kind,osmType:item.osmType,osmId:item.osmId,
     osmVersion:productionVersion,name:item.name||'',tags:{...(item.tags||{})},
     originalTags:{...baseTags}},
    originalOsmSource:newNode?null:resolveEditSource(),
    ...(nodePosition?{nodePosition}:{}),
    ownerKey:originalOwnerKey??displayedSelection().key,
    screen,mapSource,activeSource,view:review.hidden?'edit':'review',
    rows:captureRows(),productionDraft:captureDraft(),
    scrollTop:form.scrollTop
   }});
   };
  }
  const captureDraft=()=>{
   const values={};
   for(const row of rows.children){
    if(!row.classList.contains('komo-tag-row'))continue;
    const key=row.children[0]?.value?.trim();
    if(key)values[key]=row.children[1]?.value??'';
   }
   return values;
  };
  if(newNode)saveDraftEditor=()=>{if(!item.createAttempt)item.tags=captureDraft();};
  const isEdited=()=>{
   const reference=baseTags;
   return reference!==null&&hasOsmTagChanges(reference,captureDraft());
  };
  let floorDraft=null;
  function emitPreviewDraft({allowReview=false}={}){
   if(!editor||(!allowReview&&review.hidden===false))return;
   const tags=captureDraft();
   // An unfinished name/value pair must not be applied to the preview.
   // Preserve any previously existing value until the replacement is complete.
   const original=baseTags;
   for(const row of rows.children){
    const key=row.children[0]?.value.trim()||'';
    if(!key)continue;
    if(!(row.children[1]?.value??'').trim()){
     if(Object.prototype.hasOwnProperty.call(original,key))tags[key]=original[key];
     else delete tags[key];
    }
   }
   onEditorDraftChange?.({...editTarget,tags,source:activeSource,...(floorDraft?{floorDraft}: {})});
  }
  // Keep the confirmation action visible even when there are no edits.
  // Confirming without changes is allowed; storage-save then reports that
  // there is no change to persist.
  function updateConfirm(){confirm.hidden=!review.hidden;}
  rows.addEventListener('input',()=>{updateConfirm();emitPreviewDraft();});
  add.addEventListener('click',()=>{updateConfirm();});
  const renderTags=(tags,editable)=>{
   rows.replaceChildren();
   for(const [key,value] of orderOsmTagEntries(tags,tagOrderRules))addRow(key,String(value),editable);
   tagsHeader.textContent='◇ タグ（'+Object.keys(tags).length+'件）';
   add.hidden=!editable;
   updateConfirm();
   refreshPendingTags();
   if(editable)emitPreviewDraft();
  };
  async function setSource(source){
   if(source!=='production'||productionBusy)return;
   refreshOsmPageLink();
   tagOrderRules=cachedTagOrderRules;
   renderTags(productionDraft??baseTags,true);
   sourceStatus.textContent='地図の本番OSMタグを編集・追加できます。変更内容の確認画面から本番OSMに送信できます。';
  }
  function collect(){
   if(newNode){const tags=Object.create(null);for(const {key,value} of captureRows()){const k=key.trim();if(!k&&!value)continue;if(!k||!value.trim()||Object.hasOwn(tags,k))throw Error('タグ名・値の未入力または重複があります。');tags[k]=value;}const owner=buildings.find(b=>b.osmType+':'+b.osmId===originalOwnerKey)||(isOsmEditorPreviewSource(restore?.preview,originalOwnerKey)?restore.preview.building:null);if(!owner?.previewTile||!Array.isArray(item.draftPoint)||!item.draftPoint.every(Number.isFinite))throw Error('仮nodeの座標変換情報がありません。');const payload=makeNodeCreatePayload(createMapCoordinates(owner.previewTile).osmAt(...item.draftPoint),tags);return {osm:{type:'node',operation:'create'},payload,changes:{...tags},tags,originalTags:{}};}
   const osm={type:item.osmType,id:item.osmId,version:productionVersion};
   const originalTags={...baseTags};
   const result={...buildOsmTagReview({
    osm,originalTags,
    rows:[...rows.children].map(row=>({key:row.children[0].value,value:row.children[1].value}))
   }),originalTags};
   if(item.osmType==='node'){
    if(resumedPosition){const move=restoreOsmNodePositionResume(resumedPosition,resolveEditSource());if(!move)throw Error('OAuth復帰時の元node座標・versionが一致しません。');return withNodePositionReview(result,move.basePosition,move.position);}
    const edit=item.floorPositionEdit;
    const saved=mapSource==='new'?readEditorOsmChange('node',String(item.osmId)):null;
    if(edit||saved?.osmVersion===null&&saved.position){
     const source=resolveEditSource();
     if(!source||!Number.isFinite(source.lat)||!Number.isFinite(source.lon))throw Error('元nodeの座標がありません。');
     let position=saved?.position;
     if(edit){
      const owner=buildings.find(b=>b.osmType+':'+b.osmId===originalOwnerKey);
      if(!owner?.previewTile)throw Error('nodeの座標変換情報がありません。');
      position=normalizeReviewedNodePosition(createMapCoordinates(owner.previewTile).osmAt(...edit.current.p[0]));
     }
     return withNodePositionReview(result,{lat:source.lat,lon:source.lon},position);
    }
   }
   return result;
  }
  let pending=null;
  const xmlReviewNotice='送信内容をJSON形式で表示しています。実際の送信にはXML形式を使用し、changesetは送信時に確定します。';
  async function refreshReviewJson(){
   const reviewed=pending;
   if(!reviewed)return;
   copyJson.disabled=true;json.hidden=true;json.textContent='';copyStatus.textContent='';resetCopy();
   delete reviewed.updateSnapshot;
   productionReviewNotice.textContent=newNode?xmlReviewNotice:'地図内の元OSM情報から送信内容を作成しています…';
   syncProductionAuth();
   try{
    const preview=newNode?{payload:reviewed.payload}:readOsmUpdatePreview(reviewed,resolveEditSource());
    if(pending!==reviewed||editor!==mask||review.hidden)return;
    json.textContent=formatOsmReviewJson(preview.payload);
    if(!newNode)reviewed.updateSnapshot=preview.prepared;
    json.hidden=false;copyJson.disabled=false;
    productionReviewNotice.textContent=xmlReviewNotice;
   }catch(error){
    if(pending!==reviewed||editor!==mask||review.hidden)return;
    productionReviewNotice.textContent='送信内容を確認できません。'+String(error.message||error)+' 戻って確認し直してください。';
   }finally{
    if(pending===reviewed&&editor===mask&&!review.hidden)syncProductionAuth();
   }
  }
  // Both save sources now use one per-element storage key.
  // A local review writes osmVersion=null, never a confirmed OSM version.
  const reviewStorageCheck=prependOsmReviewStorageCheck(review,{getReview:()=>pending,...(newNode?{draftNode:true,saveReview:value=>{if(item.createAttempt)throw Error('登録結果の確認が必要です。');const key=originalOwnerKey;if(!key)throw Error('所属建物がありません');const fallback=item.draftName||draftName(draftState(key),item.osmId);const record={...item,draftName:fallback,name:value.tags.name?.trim()||value.tags['name:ja']?.trim()||fallback,tags:{...value.tags},geo: value.payload.osm.node,tileId: buildings.find(b=>b.osmType+':'+b.osmId===key)?.previewTile?.id};saveUnifiedReview(item,value);item.tags=record.tags;item.name=record.name;item.draftName=record.draftName;title.textContent=record.name;window.dispatchEvent(new CustomEvent('komorebi:local-storage-mutated'));const state=draftState(key);state.floor=(state.floor||[]).map(d=>d.id===item.osmId?floorRecord(record):d);window.dispatchEvent(new CustomEvent('komorebi:floor-drafts-changed'));},releaseReview:()=>{if(item.createAttempt)throw Error('登録結果の確認が必要です。');const key=originalOwnerKey;if(!key)throw Error('所属建物がありません');releaseUnifiedNodeDraft(item.osmId);window.dispatchEvent(new CustomEvent('komorebi:local-storage-mutated'));const state=draftState(key);state.items=state.items.filter(d=>d.osmId!==item.osmId);state.floor=(state.floor||[]).filter(d=>d.id!==item.osmId);saveDraftEditor=null;window.dispatchEvent(new CustomEvent('komorebi:floor-drafts-changed'));closeEditor();}}:{}),onChange:change=>{
   if(newNode)return;
   // Both successful local storage actions use the same draft renderer.
   // Keep the opening comparison (A) and the camera gesture unchanged.
   if(activeSource==='production'){
    const tags=change.kind==='release'?change.review.originalTags:change.review.tags;
    if(change.review.position)clearPositionDraft();
    productionDraft={...tags};
    renderTags(productionDraft,true);
    add.hidden=true; // The review sheet is still open.
    pending=collect();
    void refreshReviewJson();
    syncProductionAuth();
    emitPreviewDraft({allowReview:true});
   }
   if(change.review.position)window.dispatchEvent(new CustomEvent('komorebi:local-storage-mutated'));
   return onReviewStorageChange?.(change);
  }});
  reviewStorageCheck.section.hidden=true;
  confirm.addEventListener('click',()=>{
   try{
    pending=collect();error.textContent='';copyStatus.textContent='';resetCopy();

    rows.hidden=true;add.hidden=true;tagsHeader.hidden=true;review.hidden=false;
    sourceStatus.hidden=true;osmPageLink.hidden=true;osmChangesetLink.hidden=true;
    productionReviewNotice.hidden=false;
    productionAuthPane.hidden=false;
    {
     productionSent=false;
     productionReviewNotice.textContent='確認した変更内容を本番OSMに送信できます。まだ送信していません。';
     productionStatus.textContent=!hasOsmReviewChanges(pending)?'変更がありません。':!newNode&&!(/^[1-9]\d*$/.test(String(pending.osm.version??'')))?'OSM versionが取得できていません。':'';
     syncProductionAuth();
     osmProductionOAuthReturn.then(()=>{syncProductionAuth();const authError=consumeOsmProductionAuthError();if(authError)productionAuthStatus.textContent='認証失敗: '+authError;});
    }
    reviewStorageCheck.section.hidden=false;
    reviewStorageCheck.clearStatus();
    controls.replaceChildren(back);
    void refreshReviewJson();
   }catch(e){error.textContent=e.message;}
  });
  back.addEventListener('click',()=>{
   if(productionBusy)return;
   const refreshProduction=activeSource==='production'&&productionSent;
   pending=null;rows.hidden=false;tagsHeader.hidden=false;review.hidden=true;
   sourceStatus.hidden=false;refreshOsmPageLink();
   productionReviewNotice.hidden=true;
   productionAuthPane.hidden=true;
   reviewStorageCheck.section.hidden=true;
   reviewStorageCheck.clearStatus();
   controls.replaceChildren(confirm);
   add.hidden=false;
   updateConfirm();
   if(refreshProduction){
    productionSent=false;
    const officialId=newNode?item.createAttempt?.officialId:item.osmId;
    metadata.textContent='OSM '+item.osmType+'/'+officialId+' ／ version: '+productionVersion;
    if(newNode)sourceStatus.textContent='本番OSMに登録済みです。上のリンクから登録内容を確認できます。';
    renderTags(baseTags,true);
   }
  });
  form.addEventListener('submit',event=>event.preventDefault());
  mask.addEventListener('pointerdown',event=>event.stopPropagation());
  mask.addEventListener('click',event=>{event.stopPropagation();if(event.target===mask)closeEditor();});
  controls.append(confirm);
  metadata.style.color='#9bb5a8';
  metadata.style.margin='5px 0 10px';
  const tagContent=document.createElement('div');
  tagContent.append(osmPageLink,osmChangesetLink,sourceStatus,metadata,tagsHeader,rows,add,review,error,controls);
  form.append(header,tagContent);
  // Independent of OSM draft, review and production submission.
  const logoContent=document.createElement('div');logoContent.hidden=true;form.append(logoContent);
  if(!newNode)logoMappingEditor=attachLogoMappingEditor(logoContent,item);
  let floorRoot=null;
  applyBuildingTagEditorTheme(form);
  applyPendingTagVisualStyle(form); // Same approved yellow design as the mock.
  form.style.zIndex='2';
  mask.append(previewTouch,form);host.appendChild(mask);editor=mask;
  editorKeyboardLayout=attachEditorKeyboardLayout({host,mask,sheet:form});
  editorScrollGuard=guardSheetScroll(mask,form,handle);
  const selectedKey=item.kind==='building'?item.osmType+':'+item.osmId:(restore?.ownerKey??displayedSelection().key);
  editingBuildingKey=selectedKey;
  showKed1Diagnostic('編集開始 '+selectedKey+' / 編集原本を確認中');
  const cachedPreview=restore?.preview;
  const useCached=isOsmEditorPreviewSource(cachedPreview,selectedKey);
  const sourceFeature=buildings.find(b=>b.osmType+':'+b.osmId===selectedKey)||
   (useCached?cachedPreview.building:null);
  // MVT identifies the selected OSM element, but is never the editor's geometry source.
  let selectedFeature=mapSource==='new'?null:sourceFeature;
  if(mapSource==='new'&&sourceFeature?.previewSource&&sourceFeature?.previewTile){
   const project=createMapCoordinates(sourceFeature.previewTile).xy;
   const geometry=sourceFeature.previewSource.geometry||[];
   const points=geometry.map(project).filter(p=>Array.isArray(p)&&p.every(Number.isFinite));
   if(points.length>=3){
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
    // The MVT pose/height/bounds describe display geometry and must not leak into KED1 editing.
    const {pose:_displayPose,height:_displayHeight,bounds:_displayBounds,points:_displayPoints,...original}=sourceFeature;
    selectedFeature={...original,points,bounds:[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)],height:Math.max(3,Number(sourceFeature.previewSource.tags?.height)||3)};
   }
  }
  // Resolve and persist KED1 tenants before any editor consumers snapshot the directory.
  if(mapSource==='new'&&item.kind==='building'&&Array.isArray(sourceFeature?.previewFloorTenants)){
   hydratedTenantsByBuilding.set(selectedKey,ked1Directory(sourceFeature)??[]);
  }
  const selectedShops=useCached?cachedPreview.shops:
   mapSource==='new'&&hydratedTenantsByBuilding.has(selectedKey)?[...hydratedTenantsByBuilding.get(selectedKey),...draftShops(selectedKey)]:
   selectedFeature?shopsForFocus(selectedKey):[];
  const floorEligible=item.kind==='building'&&selectedFeature?.points?.length>=3;
  showKed1Diagnostic('編集 '+selectedKey+' / KED1原本 '+(sourceFeature?.previewSource?'あり':'なし')+' / タイル '+(sourceFeature?.previewTile?'あり':'なし')+' / テナント '+(Array.isArray(sourceFeature?.previewFloorTenants)?sourceFeature.previewFloorTenants.length+'件':'未取得')+' / 平面図 '+(floorEligible?'有効':'無効'));
  let floorTenants=null;
  const details={building:selectedFeature,shops:selectedShops,screen,floorTenants:null,editorFacadeDecision:useCached?cachedPreview.editorFacadeDecision:null};
  function reportFloor(error,stage){
   const message=String(error?.message||error);
   console.warn('Floor editor '+stage,message);
   showKed1Diagnostic('編集 '+selectedKey+' / 平面図 '+stage+' エラー: '+message);
   onDiagnostic?.({event:'floor-editor-error',side:screen,stage,message});
   return message;
  }
  // Preserve authoritative tenant geometry for the initial 3D comparison.
  function readFloorTenants(){
   if(useCached&&Array.isArray(cachedPreview.floorTenants))return cachedPreview.floorTenants;
   if(typeof getFloorTenants!=='function')throw Error('店舗情報の接続がありません');
   const value=mapSource==='new'&&Array.isArray(selectedFeature?.previewFloorTenants)?selectedFeature.previewFloorTenants:getFloorTenants(selectedFeature);
   if(!Array.isArray(value))throw Error('平面図データ未準備');
   return value;
  }
  if(floorEligible){
   try{
    floorTenants=readFloorTenants();details.floorTenants=floorTenants;
    // The floor editor and directory must consume the same resolved KED1 array.
    if(mapSource==='new'&&Array.isArray(floorTenants)){
     hydratedTenantsByBuilding.set(selectedKey,ked1Directory({osmId:selectedFeature.osmId,previewFloorTenants:floorTenants})??[]);
     // Editor entry clears tappedBuilding; resolve from the verified KED1 cache directly.
     details.shops=[...(hydratedTenantsByBuilding.get(selectedKey)??[]),...draftShops(selectedKey)];
    }
   }catch(error){reportFloor(error,'data');}
  }
  if(mapSource==='new'&&item.kind==='building'){
   const inventory=document.createElement('p');
   inventory.setAttribute('role','status');
   inventory.style.cssText='font:600 12px/1.5 system-ui;color:#a3f0df;margin:8px 0';
   const directory=hydratedTenantsByBuilding.get(selectedKey);
   const counts=Array.isArray(floorTenants)?{
    raw:floorTenants.length,named:floorTenants.filter(t=>String(t.tags?.['name:ja']||t.tags?.name||'').trim()).length,
    located:floorTenants.filter(t=>t.type==='node'?Array.isArray(t.point):Array.isArray(t.polygon)).length,
    directory:directory?.length??0
   }:null;
   inventory.textContent=counts?'KED1原本 '+counts.raw+'件 / 名前あり '+counts.named+'件 / 位置あり '+counts.located+'件 / 一覧変換 '+counts.directory+'件':'KED1原本：取得・検証できません';
   showKed1Diagnostic('編集 '+selectedKey+' / '+(counts?'KED1原本 '+counts.raw+'件 / 名前 '+counts.named+'件 / 位置 '+counts.located+'件 / 一覧 '+counts.directory+'件':'KED1取得失敗')+' / 平面図 '+(floorTenants?.length??'なし')+'件');
   onDiagnostic?.({event:'ked1-tenant-counts',side:screen,building:selectedKey,...counts});
   form.append(inventory);
  }
  onEditorStateChange?.(true,details);
  if(selectedFeature)editorPreviewGestures?.startAutoRotate();
  floorRoot=document.createElement('div');floorRoot.hidden=true;form.append(floorRoot);
  function floorStatus(message,retry=false,diagnostic=null){
   floorRoot.replaceChildren();
   const status=document.createElement('p');status.setAttribute('role','status');status.textContent=message;floorRoot.append(status);
   if(diagnostic){
    const box=document.createElement('div');box.style.cssText='border:1px solid #435c4d;border-radius:8px;padding:10px;margin:8px 0;font:12px/1.45 system-ui;overflow-wrap:anywhere';
    const line=(label,value,color='')=>{const row=document.createElement('div');row.style.cssText='display:flex;justify-content:space-between;gap:8px;margin:3px 0';const name=document.createElement('span'),result=document.createElement('span');name.textContent=label;result.textContent=value;result.style.color=color;result.style.textAlign='right';row.append(name,result);box.append(row);};
    line('エラー診断','');
    line('対象',item.osmType+'/'+item.osmId);
    line('環境',[editorContext?.world==='play'?'Play':editorContext?.world==='builder'?'Builder':'不明',screen,mapSource==='new'?'新2km':mapSource==='old'?'旧2km':mapSource].filter(Boolean).join(' / '));
    for(const [key,label] of [['sourceMap','OSM地図データ'],['coordinates','座標変換情報'],['building','建物情報'],['ready','地図生成状態']]){
     const value=diagnostic.checks?.[key];
     const row=document.createElement('div');row.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;margin:3px 0';
     const name=document.createElement('span');name.textContent=label;
     const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','19');svg.setAttribute('height','19');svg.setAttribute('fill','none');svg.setAttribute('stroke',value===true?'#24AE70':value===false?'#DC4545':'#a7b9ae');svg.setAttribute('stroke-width','2');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('role','img');svg.setAttribute('aria-label',value===true?'正常':value===false?'失敗':'未確認');svg.style.flexShrink='0';
     const circle=document.createElementNS(ns,'circle');circle.setAttribute('cx','12');circle.setAttribute('cy','12');circle.setAttribute('r','9');svg.append(circle);
     const mark=document.createElementNS(ns,'path');mark.setAttribute('d',value===true?'m8 12 3 3 5-6':value===false?'m9 9 6 6m0-6-6 6':'M8 12h8');svg.append(mark);row.append(name,svg);box.append(row);
    }
    const cause=document.createElement('div');cause.style.cssText='border-top:1px solid #435c4d;margin-top:6px;padding-top:6px;color:#ee8888;white-space:normal';cause.textContent='原因：'+String(diagnostic.cause||'不明').slice(0,240);box.append(cause);
    line('処理',diagnostic.operation||'不明');floorRoot.append(box);
   }
   if(retry){const button=document.createElement('button');button.type='button';button.textContent='再試行';button.onclick=initFloor;floorRoot.append(button);}
  }
  function initFloor(){
   if(floorEditor||editor!==mask)return;
   if(!floorEligible){floorStatus('建物を選択すると平面図編集を利用できます。');return;}
   floorStatus('平面図を読み込み中…');
   let operation='buildTenantLayout';
   try{
    if(typeof buildTenantLayout!=='function')throw Error('区画計算の接続がありません');
    operation='getBuildingOccupants';
    const tenants=floorTenants??readFloorTenants();
    operation='mountFloorEditor';
    const state=draftState(selectedKey);
    const originalSample=tenants.filter(t=>!t.sameBuilding&&(t.type==='node'?Array.isArray(t.point):Array.isArray(t.polygon))).map(t=>{
     return {id:t.key,level:String(t.level??''),t:t.type==='node'?'Node':'Way',p:t.type==='node'?[t.point]:t.polygon,closed:t.type==='way',n:editingName(t.tags,t.type,t.id),color:'#5398df'};
    });
    const {baseline,current:sample}=restoreNodeFloor(state,originalSample);
    const tags=selectedFeature.tags||{},count=Number(tags['building:levels']),below=Number(tags['building:levels:underground']);
    const floorTabs=new Set(sample.flatMap(t=>splitLevel(t.level)));
    for(let i=0;i<Math.min(100,Number.isFinite(count)&&count>0?Math.ceil(count):1);i++)floorTabs.add(String(i));
    for(let i=1;i<=Math.min(100,Number.isFinite(below)?below:0);i++)floorTabs.add(String(-i));
    floorRoot.replaceChildren();
    floorEditor=mountFloorEditor(floorRoot,{outline:selectedFeature.points,sample,baseline,floorTabs:['ALL',...[...floorTabs].sort((a,b)=>Number(a)-Number(b))],sheetMode:true,buildTenantLayout,allocateDraftId:()=>allocateBuildingDraftId(selectedFeature.osmType+':'+selectedFeature.osmId,state),draftLabel:d=>d.t==='Node'&&String(d.id).startsWith('draft/')?(state.items.find(x=>x.osmId===d.id)?.name||draftName(state,d.id)):d.n,onDraftChange:value=>{floorDraft=value;rememberNodeFloor(state,baseline,value);const previous=new Map(state.items.map(x=>[x.osmId,x]));state.items=value.filter(d=>d.t==='Node'&&String(d.id).startsWith('draft/')).map(d=>{const id=String(d.id);return {...(previous.get(id)||{}),kind:'poi',osmType:'node',osmId:id,draftNode:true,draftPoint:d.p[0],draftName:draftName(state,id),name:previous.get(id)?.name||draftName(state,id),tags:{...(previous.get(id)?.tags||{}),level:String(d.level)}};});emitPreviewDraft({allowReview:true});}});
    if(!floorTenants){floorTenants=tenants;details.floorTenants=tenants;onFloorTenants?.(tenants);}
    floorDraft=sample;emitPreviewDraft({allowReview:true});
   }catch(error){floorEditor?.destroy();floorEditor=null;floorStatus('平面図編集を開始できません：'+reportFloor(error,'initialize'),true,error?.floorDiagnostic??{operation,cause:String(error?.message||error),checks:{}});}
  }
  mountEditorTabs({form,handle,header,panels:{tags:tagContent,floor:floorRoot,logo:logoContent},canSwitch:()=>!productionBusy&&!loginBusy,onSwitch:key=>{if(key==='floor')initFloor();floorEditor?.setVisible(key==='floor');if(key==='tags'&&!review.hidden)syncProductionAuth();}});
  if(restore){
   // Apply the original row list as-is, including incomplete new tag names
   // and empty values. Never auto-confirm or send the restored draft.
   globalThis.komorebiOAuthTrace?.('editor-form-start');
   void (async()=>{
    const source='production';
    await setSource(source);
    if(editor!==mask)return;
    const canEdit=true;
    if(Array.isArray(restore.rows)&&restore.rows.length<=200){
     rows.replaceChildren();
     for(const row of restore.rows){
      if(typeof row?.key!=='string'||typeof row?.value!=='string')continue;
      addRow(row.key,row.value,canEdit);
     }
     updateConfirm();
     if(canEdit)emitPreviewDraft();
    }
    if(restore.view==='review'&&canEdit)confirm.click();
    if(Number.isFinite(restore.scrollTop))form.scrollTop=restore.scrollTop;
    globalThis.komorebiOAuthTrace?.('editor-form-ok');
   })().catch(error=>{globalThis.komorebiOAuthTrace?.('editor-form-failed');console.warn('OAuth編集画面復元失敗',error);});
  }else setSource('production');
 }
 // Add only newly completed feature labels; preserve the existing HTML
 // cards and their OSM editing callbacks between progressive display batches.
 // Actual card DOM is still lazy-created only after entering the viewport.
 function setLabels(labels){
  layer.replaceChildren(debugSvg);
  entries=labels.map(label=>({...label,source:label}));
  labelByKey.clear();for(const entry of entries)if(entry.kind==='building')indexFirst(labelByKey,entry);
  for(const viewport of viewports){viewport.items=entries.map(()=>null);viewport.summary?.el.remove();viewport.summary=null;}
 }
 // Instantiate HTML only when a feature enters the screen, not for every OSM POI.
 function createItem(item,widthLimit,heightLimit){
    const el=document.createElement('div');
    el.style.cssText='position:absolute;display:none;pointer-events:none;cursor:pointer;transform:translateX(-50%);flex-direction:column;align-items:center;white-space:normal;';
    const card=document.createElement('div');
    card.style.cssText='box-sizing:border-box;min-width:0;overflow-wrap:anywhere;overflow-y:auto;padding:7px 11px 8px;border:1px solid rgba(123,234,216,.72);border-radius:10px;background:rgba(23,40,56,.75);box-shadow:0 3px 14px rgba(6,15,29,.22);color:white;font-family:system-ui,-apple-system,sans-serif;text-align:left;';
    const title=document.createElement('div');
    title.style.cssText='max-width:186px;overflow:hidden;text-overflow:ellipsis;color:#fff;font:600 13px/1.4 system-ui,-apple-system,sans-serif;text-shadow:0 1px 2px rgba(0,0,0,.28);';
    title.textContent=item.name;
    card.append(title);
    // Building tag edits should be visible in the 3D directory even if
    // none of the tenant nodes changed.
    if(item.kind==='building'){
     if(tenantIsPending(item)){
      const note=document.createElement('div');
      note.style.cssText='margin:5px 0 2px;padding:4px 6px;border-left:3px solid #ffbd62;background:rgba(255,176,68,.16);border-radius:3px;color:#ffd08a;font:600 10px/1.5 system-ui,-apple-system,sans-serif;white-space:normal;overflow-wrap:anywhere;word-break:normal';
      const line=document.createElement('div');
      line.textContent=tenantIsPending(item);
      note.appendChild(line);
      card.appendChild(note);
     }
    }
    if(['poi','tenant-way'].includes(item.kind)&&item.tags?.level!==undefined){
     const floor=document.createElement('span');floor.textContent=' / level='+item.tags.level;floor.style.cssText='font-size:10px;color:#7bead8';title.appendChild(floor);
    }
    if(item.shopList){
     const count=document.createElement('div');count.style.cssText='font-size:11px;color:#a3f0df;margin:5px 0 4px';
     count.textContent=(mapSource==='new'||hydratedTenantsByBuilding.has(item.osmType+':'+item.osmId))?(Array.isArray(item.source?.previewFloorTenants)||hydratedTenantsByBuilding.has(item.osmType+':'+item.osmId)?'入居施設 '+item.shopList.filter(s=>!s.draftNode).length+'件（KED1登録分 / 原本 '+(item.source?.previewFloorTenants?.length??'取得済み')+'件）':'入居施設：未取得（編集開始後に編集用バイナリから取得）'): '入居施設 '+item.shopList.filter(s=>!s.draftNode).length+'件（OSM登録分）'+(item.shopList.some(s=>s.draftNode)?' ＋仮node '+item.shopList.filter(s=>s.draftNode).length+'件':'');
     card.appendChild(count);
     const pane=document.createElement('div');
     pane.style.cssText='flex:1;min-width:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;scrollbar-width:none;pointer-events:none';
     pane.style.maxHeight=Math.max(30,heightLimit-54)+'px'; // adjusted after row styles are measurable
     pane.dataset.shopPane='true';
     pane.className='komorebi-tenant-pane';
     for(const shop of item.shopList){
      const row=document.createElement('div');
      row.style.cssText='padding:7px 3px;border-top:1px solid #6f908577;font:12px/1.4 system-ui';
      const prefix=shop.tags?.level!==undefined?'[level='+shop.tags.level+'] ':'';
      row.textContent=prefix+shop.name;
      const pending=tenantIsPending(shop);
      const formatWarning=levelFormatWarning(shop.tags?.level);
      const brandQidWarning=familyMartBrandQidWarning(shop.tags);
      if(shop.draftNode||shop.outsideFootprint||pending||formatWarning||brandQidWarning){
       // All warning types share the existing highlighted tenant row.
       row.style.background='rgba(255,176,68,.16)';
       row.style.borderLeft='3px solid #ffbd62';
       row.style.paddingLeft='6px';
       const addWarning=message=>{
        const warning=document.createElement('span');
        warning.style.cssText='display:block;color:#ffd08a;font:600 10px/1.5 system-ui,-apple-system,sans-serif;white-space:normal;overflow-wrap:anywhere;word-break:normal';
        warning.textContent=message;
        row.appendChild(warning);
       };
       if(shop.outsideFootprint)addWarning('⚠ 建物外（外周1m以内・位置要確認）');
       if(shop.draftNode)addWarning('⚠ OSM未送信');
       if(pending&&!shop.draftNode)addWarning(pending);
       if(formatWarning)for(const line of formatWarning.split('\n'))addWarning(line);
       if(brandQidWarning)addWarning('⚠ ブランドQID要確認');
      }
      row.dataset.osmKey=shop.osmType+':'+shop.osmId;
      row._osmItem=shop;pane.appendChild(row);
     }
     // Only an overflowing list accepts native touch/wheel scrolling; short
     // lists remain pointer-transparent and keep the original game hit test.
     pane.addEventListener('click',event=>{
      event.stopPropagation();
      const row=event.target.closest('[data-osm-key]');
      if(row&&pane.contains(row)){const owner=viewports.find(v=>v.summary?.el===el)?.summary;if(owner)(requestOpenHit??openHit)({owner,editItem:row._osmItem,editingTile:tappedBuilding?.editingTile});}
     });
     const wrapper=document.createElement('div');
     wrapper.style.cssText='display:flex;align-items:stretch;gap:6px;min-width:0';
     const rail=document.createElement('div');
     rail.style.cssText='display:none;flex:0 0 12px;flex-direction:column;align-items:center;gap:4px;pointer-events:none;color:#7bead8';
     rail.setAttribute('aria-hidden','true');
     const chevron=up=>{
      const arrow=document.createElement('span');
      arrow.style.cssText='display:block;flex:none;width:7px;height:7px;border-top:2px solid #7bead8;border-left:2px solid #7bead8;transform:rotate('+(up?'45':'225')+'deg);margin:'+(up?'4px 0 0':'0 0 4px')+';opacity:.95';
      return arrow;
     };
     const track=document.createElement('div');
     track.style.cssText='position:relative;flex:1;width:7px;min-height:10px;border-radius:9px;background:rgba(123,234,216,.16);border:1px solid rgba(123,234,216,.6);box-sizing:border-box';
     const thumb=document.createElement('div');
     thumb.style.cssText='position:absolute;top:0;left:0;right:0;height:16px;border-radius:8px;background:#7bead8;box-shadow:0 0 5px rgba(123,234,216,.48)';
     track.appendChild(thumb);
     rail.append(chevron(true),track,chevron(false));
     wrapper.append(pane,rail);
     const scrollbarStyle=document.createElement('style');
     scrollbarStyle.textContent='.komorebi-tenant-pane::-webkit-scrollbar{display:none;width:0;height:0}';
     card.append(scrollbarStyle,wrapper);
     pane.addEventListener('scroll',()=>syncShopPane(el),{passive:true});
     item._pane=pane;
    }
    card.style.width=widthLimit+'px';
    card.style.maxWidth=widthLimit+'px';
    card.style.maxHeight=heightLimit+'px';
    el.append(card);layer.appendChild(el);
    el.setAttribute('role','button');el.tabIndex=0;el.setAttribute('aria-label',item.name+'を編集');
    el.addEventListener('click',event=>{event.stopPropagation();const hit=hitTest(event.clientX,event.clientY);if(hit)(requestOpenHit??openHit)(hit);});
    el.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();const owner=viewports.find(v=>v.summary?.el===el)?.summary;if(owner)(requestOpenHit??openHit)(Object.assign(owner,{editingTile:tappedBuilding?.editingTile}));}});
    // Measure the complete, wrapped label once (not on every animation frame).
    el.style.display='flex';
    el.style.visibility='hidden';
    limitShopPaneHeight(el,heightLimit);
    const width=el.offsetWidth||widthLimit,height=el.offsetHeight||72;
    syncShopPane(el);
    el.style.display='none';
    el.style.visibility='';
    return {...item,el,width,height,widthLimit,heightLimit};
 }
 // Cap the directory at nine one-line tenant rows plus one two-line row.
 // Measure font/spacing from the rendered row rather than fixing a pixel height;
 // longer shop names may wrap to any number of lines and remain scrollable.
 function limitShopPaneHeight(el,heightLimit){
  const pane=el.querySelector('[data-shop-pane]');
  if(!pane)return;
  const row=pane.firstElementChild;
  if(!row){pane.style.maxHeight=Math.max(30,heightLimit-54)+'px';return;}
  const style=getComputedStyle(row);
  const metric=key=>Number.parseFloat(style[key])||0;
  const lineHeight=metric('lineHeight')||16.8;
  const oneLineHeight=lineHeight+metric('paddingTop')+metric('paddingBottom')+
   metric('borderTopWidth')+metric('borderBottomWidth')+metric('marginTop')+metric('marginBottom');
  const tenRowsWithOneExtraLine=10*oneLineHeight+lineHeight;
  pane.style.maxHeight=Math.max(30,Math.min(heightLimit-54,Math.ceil(tenRowsWithOneExtraLine)))+'px';
 }
 // A long list is the only interactive child of the otherwise transparent label.
 // This lets iOS Safari scroll naturally without activating camera/movement pads.
 function syncShopPane(el){
  const pane=el.querySelector('[data-shop-pane]');
  if(!pane)return;
  const rail=pane.nextElementSibling;
  const scrollable=pane.scrollHeight>pane.clientHeight+1;
  pane.style.pointerEvents=scrollable?'auto':'none';
  if(!rail)return;
  rail.style.display=scrollable?'flex':'none';
  if(!scrollable)return;
  const track=rail.children[1],thumb=track.firstElementChild;
  const trackHeight=track.clientHeight;
  const thumbHeight=Math.max(12,Math.min(trackHeight,trackHeight*pane.clientHeight/pane.scrollHeight));
  const maxScroll=Math.max(1,pane.scrollHeight-pane.clientHeight);
  thumb.style.height=thumbHeight+'px';
  thumb.style.transform='translateY('+(Math.max(0,Math.min(1,pane.scrollTop/maxScroll))*Math.max(0,trackHeight-thumbHeight))+'px)';
 }
 // Resolve the visible scrollable tenant list by screen coordinates, independent
 // of WebView pointer hit-testing and the overlay's pointer-events setting.
 function scrollPaneAt(clientX,clientY){
  if(editor||!layer.isConnected)return null;
  for(const viewport of viewports){
   if(!viewport.canvas.isConnected)continue;
   const measured=viewport.summary;
   if(measured?.el.style.display!=='flex')continue;
   const pane=measured.el.querySelector('[data-shop-pane]');
   if(!pane||pane.scrollHeight<=pane.clientHeight+1)continue;
   const rect=pane.getBoundingClientRect();
   if(clientX>=rect.left&&clientX<=rect.right&&clientY>=rect.top&&clientY<=rect.bottom)return pane;
  }
  return null;
 }
 // Pointer-transparent cards keep the existing left/right game controls active.
 // Hit testing is limited to the visible card, not its decorative stem/dot.
 function hitTest(clientX,clientY){
  if(editor||!layer.isConnected)return null;
  for(const viewport of viewports){
   if(!viewport.canvas.isConnected)continue;
   for(const measured of [...viewport.items,viewport.summary]){
    if(!measured||measured.el.style.display!=='flex')continue;
    const card=measured.el.firstElementChild;
    const rect=card.getBoundingClientRect();
    if(clientX>=rect.left&&clientX<=rect.right&&clientY>=rect.top&&clientY<=rect.bottom){
     if(measured.shopList){
      for(const node of card.querySelectorAll('[data-osm-key]')){
       const r=node.getBoundingClientRect();
       if(clientX>=r.left&&clientX<=r.right&&clientY>=r.top&&clientY<=r.bottom){
        if(node.dataset.osmKey){
         const pane=measured.el.querySelector('[data-shop-pane]');
         const bounds=pane?.getBoundingClientRect();
         if(bounds&&(r.bottom<=bounds.top||r.top>=bounds.bottom))continue;
        }
        return {owner:measured,editItem:node._osmItem,editingTile:tappedBuilding?.editingTile};
       }
      }
     }
     return Object.assign(measured,{editingTile:tappedBuilding?.editingTile});
    }
   }
  }
  return null;
 }
 function openHit(measured){
  const owner=measured?.owner||measured;
  if(!owner||editor||!layer.isConnected||tagHidden||tappedBuilding?.key!==owner.osmType+':'+owner.osmId){onDiagnostic?.({event:'edit-rejected',reason:'selection',selected:tappedBuilding?.key,owner:owner?.osmId,hidden:tagHidden});return false;}
  const live=viewports.map(v=>v.summary).find(v=>v?.el.style.display==='flex'&&v.osmType===owner.osmType&&String(v.osmId)===String(owner.osmId));
  if(!live){onDiagnostic?.({event:'edit-rejected',reason:'no-live-label'});return false;}
  const target=measured.editItem;
  const item=target?shopsForFocus(tappedBuilding.key).find(t=>t.osmType===target.osmType&&String(t.osmId)===String(target.osmId)):live;
  if(!item){onDiagnostic?.({event:'edit-rejected',reason:'target-missing',target:target?.osmId});return false;}
  onDiagnostic?.({event:'edit-enter',target:item.osmId,type:item.osmType});
  openEditor(item);
  return Boolean(editor);
 }
 function sizeItem(measured,widthLimit,heightLimit){
  if(measured.widthLimit===widthLimit&&measured.heightLimit===heightLimit)return;
  const card=measured.el.firstElementChild;
  card.style.width=widthLimit+'px';
  card.style.maxWidth=widthLimit+'px';
  card.style.maxHeight=heightLimit+'px';
  const pane=card.querySelector('[data-shop-pane]');
  const wasVisible=measured.el.style.display==='flex';
  measured.el.style.display='flex';
  measured.el.style.visibility='hidden';
  limitShopPaneHeight(measured.el,heightLimit);
  measured.width=measured.el.offsetWidth||widthLimit;
  measured.height=measured.el.offsetHeight||72;
  syncShopPane(measured.el);
  measured.el.style.display=wasVisible?'flex':'none';
  measured.el.style.visibility='';
  measured.widthLimit=widthLimit;measured.heightLimit=heightLimit;
 }
 function replaceCanvas(screen,canvas){
  const viewport=viewports.find(viewport=>viewport.screen===screen);
  if(viewport&&canvas&&host.contains(canvas))viewport.canvas=canvas;
 }
  function update(camera,player){
  const empty={total:entries.length,inRange:0,inView:0,shown:0};
  if(!camera||!layer.isConnected||!viewportVisible)return empty;
  if(editor||previewActive){
   for(const viewport of viewports){if(viewport.summary?.el)viewport.summary.el.style.display='none';}
   debugSvg.replaceChildren();
   return empty;
  }
  lastCamera=camera;
  const [ex,ey,ez]=camera.eye,[tx,ty,tz]=camera.target;
  const px=player?.x??tx,py=player?.y??ty,pz=player?.z??tz;
  let fx=tx-ex,fy=ty-ey,fz=tz-ez,fl=Math.hypot(fx,fy,fz);
  if(!fl)return empty;
  fx/=fl;fy/=fl;fz/=fl;
  const [ax,ay,az]=camera.up??[0,1,0];
  let rx=fy*az-fz*ay,ry=fz*ax-fx*az,rz=fx*ay-fy*ax,rl=Math.hypot(rx,ry,rz);
  if(rl<1e-6){rx=1;ry=0;rz=0;rl=1;}
  rx/=rl;ry/=rl;rz/=rl;
  const ux=ry*fz-rz*fy,uy=rz*fx-rx*fz,uz=rx*fy-ry*fx;
  const tanHalf=Math.tan((camera.fovDegrees??45)*Math.PI/360);
  if(!(tanHalf>0))return empty;
  const {key:selectedKey,hitPoint:selectedHit}=displayedSelection();
  const focusedBuilding=selectedKey===null?null:buildingByKey.get(selectedKey);
  const shops=focusedBuilding?shopsForFocus(selectedKey):[];
  const anchor=focusedBuilding?placeObjectPoint(focusedBuilding.pose,[(focusedBuilding.bounds[0]+focusedBuilding.bounds[1])/2,focusedBuilding.height+.9,(focusedBuilding.bounds[2]+focusedBuilding.bounds[3])/2]):null;
  const original=focusedBuilding?.previewSource;
  const tags=original?.tags??(mapSource==='new'?null:focusedBuilding?.tags);
  const buildingEntry=anchor?{
   kind:'building',name:tags?editingName(tags,focusedBuilding.osmType,focusedBuilding.osmId,'建物'):'建物（原本未取得）',
   osmType:focusedBuilding.osmType,osmId:focusedBuilding.osmId,
   x:anchor[0],z:anchor[2],y:anchor[1],osmVersion:original?.version??focusedBuilding.osmVersion,tags:tags??{},source:focusedBuilding
  }:null;
  // One building directory retains every matched OSM POI in a scrollable viewport.
  const ranked=buildingEntry?[{i:-1,item:{...buildingEntry,shopList:shops}}]:[];
  let inView=0,shown=0;
  const hostRect=host.getBoundingClientRect();
  debugSvg.replaceChildren();
  for(const viewport of viewports){
   const hide=()=>{if(viewport.summary?.el.style.display==='flex')viewport.summary.el.style.display='none';};
   const rect=viewport.canvas.getBoundingClientRect();
   if(rect.width<1||rect.height<1||!ranked.length){hide();continue;}
   // The directory stays near the top center of this game screen.
   // Only the cyan 3D anchor and connecting line move with the camera.
   const widthLimit=Math.max(1,Math.min(210,Math.floor(rect.width-12)));
   const heightLimit=Math.max(1,Math.floor(rect.height-42));
   const topInset=Math.min(28,Math.max(8,Math.floor(rect.height*.06)));
   const {item}=ranked[0];
   const signature=selectedKey+'|name:'+item.name+'|building:'+tenantIsPending(item)+'|KED1:'+(focusedBuilding?.previewFloorTenants?.length??'unloaded')+'|'+
    shops.map(shop=>shop.osmType+':'+shop.osmId+':'+shop.name+':'+
     (shop.tags?.level??'')+':'+(shop.outsideFootprint?'outside':'inside')+':'+
     tenantIsPending(shop)+':'+JSON.stringify(shop.floorPositionEdit??null)).join('|');
   if(viewport.summary?.signature!==signature){
    onDiagnostic?.({event:'ked1-tag-render',side:screen,building:selectedKey,listed:hydratedTenantsByBuilding.get(selectedKey)?.length??null,tag:shops.filter(shop=>!shop.draftNode).length});
    viewport.summary?.el.remove();
    viewport.summary=createItem(item,widthLimit,heightLimit);
    viewport.summary.signature=signature;
   }
   const measured=viewport.summary;
   sizeItem(measured,widthLimit,heightLimit);
   // Preserve the existing 3D anchor selection, including the visible wall/roof
   // fallback for tall buildings whose roof projects above the screen.
   const scale=rect.height/(2*tanHalf);
   let vx=item.x-ex,vy=item.y-ey,vz=item.z-ez;
   let depth=vx*fx+vy*fy+vz*fz;
   let x=depth>.2?rect.width/2+(vx*rx+vy*ry+vz*rz)*scale/depth:NaN;
   let y=depth>.2?rect.height/2-(vx*ux+vy*uy+vz*uz)*scale/depth:NaN;
   if(!(depth>.2&&x>=0&&x<=rect.width&&y>=0&&y<=rect.height)&&selectedHit){
    vx=selectedHit[0]-ex;vy=selectedHit[1]-ey;vz=selectedHit[2]-ez;
    depth=vx*fx+vy*fy+vz*fz;
    if(depth>.2){
     x=rect.width/2+(vx*rx+vy*ry+vz*rz)*scale/depth;
     y=rect.height/2-(vx*ux+vy*uy+vz*uz)*scale/depth;
    }
   }
   if(!(depth>.2&&x>=0&&x<=rect.width&&y>=0&&y<=rect.height)){
    hide();continue;
   }
   inView++;
   if(measured.height+topInset>rect.height||measured.width+8>rect.width){
    hide();continue;
   }
   const el=measured.el;
   const newlyVisible=el.style.display!=='flex';
   const left=rect.left-hostRect.left+rect.width/2;
   const top=rect.top-hostRect.top+topInset;
   // Avoid writing an unchanged DOM position on every animation frame.
   if(measured.fixedLeft!==left||measured.fixedTop!==top){
    el.style.left=left+'px';
    el.style.top=top+'px';
    measured.fixedLeft=left;measured.fixedTop=top;
   }
   if(newlyVisible){
    el.style.display='flex';
    const pane=el.querySelector('[data-shop-pane]');
    if(pane)pane.scrollTop=0;
    // Measure after display:flex; hidden panels report zero clientHeight.
    syncShopPane(el);
   }
   drawDebugAnchor(measured,rect,hostRect,x,y,rect.width/2,topInset+measured.height);
   shown++;
  }
  return {total:entries.length,inRange:ranked.length,inView,shown};
 }
 function selectTappedBuildingAt(clientX,clientY){
  if(editor||!lastCamera||!layer.isConnected){onDiagnostic?.({event:'pick-debug',screen,reason:editor?'editor-open':!lastCamera?'camera-missing':'layer-disconnected'});return false;}
  for(const viewport of viewports){
   if(!viewport.canvas.isConnected)continue;
   const rect=viewport.canvas.getBoundingClientRect();
   if(clientX<rect.left||clientX>rect.right||clientY<rect.top||clientY>rect.bottom)continue;
   const selection=pickBuilding(clientX-rect.left,clientY-rect.top,rect.width,rect.height);
   if(!selection?.building){onDiagnostic?.({event:'pick-debug',screen,reason:'no-building-hit',x:Math.round(clientX-rect.left),y:Math.round(clientY-rect.top),width:Math.round(rect.width),height:Math.round(rect.height),mapSource});return false;}
   if(!tagHidden&&tappedBuilding?.key===selection.key){setTagHidden(true);return true;}
   clearTappedBuilding();
   setBuildingFeatures([selection.building]);
   setLabels([...(selection.label?[selection.label]:[]),...selection.shops]);
   selectedShops=selection.shops;
   tappedBuilding={key:selection.key,hitPoint:selection.hitPoint,editingTile:selection.editingTile};
   showKed1Diagnostic('選択 '+selection.key+' / MVT入居 '+(selection.shops?.length??0)+'件 / KED1 '+(hydratedTenantsByBuilding.has(selection.key)?'一覧 '+hydratedTenantsByBuilding.get(selection.key).length+'件':'未取得')+' / ビルタグ '+shopsForFocus(selection.key).length+'件');
   setTagHidden(false);
   onBuildingSelected?.(selection);
   return true;
  }
  onDiagnostic?.({event:'pick-debug',screen,reason:'canvas-outside',canvasCount:viewports.length});
  return false;
 }
 function clearTappedBuilding(){
  tappedBuilding=null;
  selectedShops=null;setBuildingFeatures([]);setLabels([]);
 }
 // Restore by original OSM identity, independent of lazy label DOM/visibility.
 // The containing building is provided explicitly so a POI can be opened
 // without the player having to re-tap the tag or change camera position.
 function restoreEditor(snapshot){
  if(editor||!snapshot||!['node','way','relation'].includes(snapshot.osmType)||
   snapshot.mapSource!==mapSource)return false;
  if(isOsmEditorPreviewSource(snapshot.preview,snapshot.ownerKey))setBuildingFeatures([snapshot.preview.building]);
  const id=String(snapshot.osmId??'');
  const draft=snapshot.kind==='poi'&&snapshot.osmType==='node'&&
   snapshot.item?.draftNode===true&&snapshot.item.osmType==='node'&&
   String(snapshot.item.osmId)===id&&/^draft\/[1-9]\d*(?:-[A-Z]+)?$/.test(id);
  if(!draft&&!/^[1-9]\d*$/.test(id))return false;
  let item=null;
  if(draft){
   if(!isOsmEditorPreviewSource(snapshot.preview,snapshot.ownerKey))return false;
   // Reinstate an unsent floor node in the building's current in-memory draft.
   // A prior create attempt is never restored as an editable unsent node.
   item=restoreOsmDraftNodeState(draftState(snapshot.ownerKey),snapshot.item);
  }else if(snapshot.kind==='building'){
   const feature=buildings.find(b=>b.osmType===snapshot.osmType&&String(b.osmId)===id);
   if(feature)item={kind:'building',osmType:feature.osmType,osmId:feature.osmId,
    osmVersion:feature.osmVersion,tags:feature.tags||{},name:'建物（'+id+'）'};
  }else if(['poi','tenant-way'].includes(snapshot.kind)){
   const owned=typeof snapshot.ownerKey==='string'?shopsForFocus(snapshot.ownerKey):[];
   item=owned.find(p=>p.osmType===snapshot.osmType&&String(p.osmId)===id)||
    entries.find(p=>['poi','tenant-way'].includes(p.kind)&&p.osmType===snapshot.osmType&&String(p.osmId)===id);
  }
  if(!item&&!draft&&isOsmEditorPreviewSource(snapshot.preview,snapshot.ownerKey)){
   const cached=snapshot.item;
   if(cached&&cached.kind===snapshot.kind&&cached.osmType===snapshot.osmType&&
    String(cached.osmId)===id)item=cached;
  }
  if(!item)return false;
  openEditor(item,snapshot);
  return Boolean(editor);
 }
 function applySelectedBuildingSource(feature){
  const key=feature?.osmType+':'+feature?.osmId;
  if(!feature||!Array.isArray(feature.previewFloorTenants)||tappedBuilding?.key!==key)return false;
  hydratedTenantsByBuilding.set(key,ked1Directory(feature)??[]);
  const listed=hydratedTenantsByBuilding.get(key).length;
  onDiagnostic?.({event:'ked1-directory',side:screen,building:key,original:feature.previewFloorTenants.length,listed,tag:shopsForFocus(key).filter(shop=>!shop.draftNode).length});
  console.debug('[KED1] building directory hydrated',{key,original:feature.previewFloorTenants.length,listed});
  return true;
 }
 return {applySelectedBuildingSource,setViewportVisible,restoreEditor,replaceCanvas,setDebugAnchors,setPreviewActive,setTagHidden,isTagHidden,scrollPaneAt,selectTappedBuildingAt,clearTappedBuilding,refreshPendingTags(){refreshEditorPending?.();},refreshPendingTenants,update,hitTest,openHit,canDispose:()=>canCloseEditor(),dispose(){if(!closeEditor())return false;layer.remove();entries=[];buildingByKey.clear();labelByKey.clear();return true;}};
}
