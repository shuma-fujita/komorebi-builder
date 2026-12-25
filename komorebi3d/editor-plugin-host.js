// Public optional Builder module. Import from Builder Pages, not the Play source tree.
import {mountEditorHost} from './maps/builder-editor-host.js?v=ito-fix-20261220';
import {createMapLabels,oauthLoginResume} from './maps/map-labels.js?v=shared-review-notice-20261225';
import {createBuildingEditorPreviewTools} from './maps/building-editor-preview-host.js?v=logo-name-fallback-pinfix-20261220';
export {oauthLoginResume};
import {saveOsmLoginResume,captureOsmEditorPreviewSource,isOsmEditorPreviewSource} from './maps/osm-login-resume.js?v=draft-oauth-resume-20261225';
export {saveOsmLoginResume,captureOsmEditorPreviewSource,isOsmEditorPreviewSource};
import {recordConfirmedOsmTagChanges} from './maps/osm-edit-storage.js?v=persistent-storage-only-20261219';
import {createSavedOverlayBridge} from './maps/saved-overlay-bridge.js?v=persistent-storage-only-20261219';
// Confirmed creation geometry is a companion to the canonical OSM tag overlay.
 // Release it only against the immutable latest Geofabrik source, never a local overlay.
function reconcileCreatedNodes(host,side){
 const prefix='komorebi:floor-node-drafts:v1:';
 const keys=[];
 for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key?.startsWith(prefix))keys.push(key);}
 for(const key of keys){
  try{
   const raw=localStorage.getItem(key),records=JSON.parse(raw||'null');
   if(!Array.isArray(records))continue;
   const remaining=records.filter(record=>{
    const id=String(record?.createAttempt?.officialId??'');
    if(record?.draftNode!==true||!/^\d+$/.test(id)||id==='0')return true;
    const state=host.getElementState?.(side,'node',id),source=state?.osmSource;
    return !(state?.source==='new'&&source?.type==='node'&&String(source.id)===id&&Number.isSafeInteger(Number(source.version))&&Number(source.version)>=1);
   });
   if(remaining.length===records.length||localStorage.getItem(key)!==raw)continue;
   if(remaining.length)localStorage.setItem(key,JSON.stringify(remaining));else localStorage.removeItem(key);
   window.dispatchEvent(new CustomEvent('komorebi:local-storage-mutated'));
  }catch(error){console.warn('Geofabrik反映済み新規node記録の開放失敗',error);}
 }
}
export function mount(host){
 const {createBuildingEditorPreview,applyBuildingEditorPreviewLogos,buildingEditorCamera}=createBuildingEditorPreviewTools(host.worldPreview);
 const subscribeLogoRegistryEntries=host.worldPreview.subscribeLogoRegistryEntries;
 if(typeof subscribeLogoRegistryEntries!=='function')throw TypeError('Missing host World Registry subscription');
 const overlay=createSavedOverlayBridge(host);
 let changed=false;
 const connection=mountEditorHost({...host,
  getEditorContext:side=>host.captureGameState?.(side),
  getFloorTenants:host.getBuildingOccupants??host.getFloorTenants,
  buildTenantLayout:host.worldPreview.buildTenantLayout??host.buildTenantLayout,
  onOsmLoginRedirect:(value,editing,gesture)=>{
   const game=host.captureGameState?.(editing?.side);
   if(!game||!editing?.details)return false;
   const preview=captureOsmEditorPreviewSource(editing.details);
   const ownerKey=editing.details.building?.osmType+':'+editing.details.building?.osmId;
   if(!isOsmEditorPreviewSource(preview,ownerKey))return false;
   return saveOsmLoginResume({...value,game:{...game,gesture},editor:{...value.editor,ownerKey,preview}});
  },
  onConfirmedOsmTagSave:value=>{
   const result=recordConfirmedOsmTagChanges(value,{onWarning:message=>host.onDiagnostic?.({event:'save-warning',message})});
   changed=true;
   try{overlay.notify(result.entry);connection.refresh();}catch(error){console.warn('Confirmed OSM display update failed',error);}
   window.dispatchEvent(new CustomEvent('komorebi:local-storage-mutated'));
   return result;
  },
  onReviewStorageChange:change=>{changed=true;const result=overlay.notify(change.review.osm);connection.refresh();return result;},
  getProductionBaseTags:(side,item)=>host.getElementState?.(side,item.osmType,item.osmId)?.baseTags??null,
  getProductionOsmSource:(side,item)=>host.getElementState?.(side,item.osmType,item.osmId)?.osmSource??null,
  onEditing:(open,details,side)=>{if(!open&&changed){changed=false;connection.clearSelection();}host.onEditing?.(open,details,side);},
  createLabels:createMapLabels,previewOptions:{
  createPreview:(building,shops,draft,floorTenants,editorFacadeDecision)=>createBuildingEditorPreview(building,shops,host.createMeshGeometry,draft,draft?.floorDraft?'all':host.getTenantFacades?.()??'off',floorTenants,editorFacadeDecision),
  applyLogos:(preview,ids)=>applyBuildingEditorPreviewLogos(preview,ids,host.createMeshGeometry),
  preloadLogo:host.preloadLogo,subscribeRegistry:listener=>{
   // Read-only connections do not need the editor preview's Registry subscription.
   if(host.allowEditing?.()===false)return ()=>{};
   try{return subscribeLogoRegistryEntries(listener);}
   catch(error){console.warn('Optional editor Registry subscription unavailable',error);return ()=>{};}
  },
  requestFrame:requestAnimationFrame.bind(window),cancelFrame:cancelAnimationFrame.bind(window)
 }});
 // Builder owns the comparison camera; the host receives only a generic scene.
 let diagnosticAt=-Infinity,diagnosticText='';
 const reconciled={A:null,B:null};
 const frame=connection.frame.bind(connection);
 return Object.assign(connection,{notifySavedChange(osm){const result=overlay.notify(osm);connection.refresh();return result;},frame(){
  frame();
  for(const side of ['A','B']){
   const snapshot=host.getViewport?.(side);
   if(snapshot?.source!=='new'||!(snapshot.complete??snapshot.ready)||!snapshot.identity||reconciled[side]===snapshot.identity)continue;
   try{reconcileCreatedNodes(host,side);reconciled[side]=snapshot.identity;}catch(error){console.warn('新規node反映確認失敗',error);}
  }
  if(!connection.editing){diagnosticText='';diagnosticAt=-Infinity;return;}
  const now=performance.now();
  if(now-diagnosticAt<500)return;
  diagnosticAt=now;
  const comparison=connection.preview.comparison;
  if(!comparison||!host.onDiagnostic)return;
  const describe=p=>({key:p.ownerKey,candidates:p.logoCandidates||[],applied:[...(p.genericReady?.get(p.ownerKey)||[])],faces:[...new Set((p.texturedFaces||[]).filter(f=>f.ownerKey===p.ownerKey).map(f=>f.remoteLogoId||f.texture).filter(Boolean))],tenants:(p.sourceMap?.elements||[]).filter(e=>e.type==='node').map(e=>({id:e.id,name:e.tags?.name||e.tags?.brand||'',level:e.tags?.level??null}))});
  const before=describe(comparison.before),after=describe(comparison.after);
  const ids=[...new Set([...before.candidates,...after.candidates])];
  const map=host.getLogoDiagnostics?.(connection.editing.side,before.key,ids)??null;
  const resources=host.getLogoResourceDiagnostics?.(ids)??null;
  const data={map,before,after,resources};
  const signature=JSON.stringify(data);
  if(signature!==diagnosticText){diagnosticText=signature;host.onDiagnostic({event:'preview-logos',...data});}
 },getScene(side,width,height){
  const comparison=connection.preview.comparison;
  if(!connection.editing||!comparison)return null;
  const scene=side==='A'?comparison.before:comparison.after;
  const shared={...comparison.before,height:Math.max(comparison.before.height,comparison.after.height)};
  return {camera:{...buildingEditorCamera(shared,width/Math.max(1,height),connection.preview.gesture),fovDegrees:45,near:.1,far:2200},geometry:scene.geometry,texturedFaces:scene.texturedFaces||[]};
 }});
}
