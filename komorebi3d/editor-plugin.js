// Public optional Builder module. Import from Builder Pages, not the Play source tree.
import {mountEditorHost} from './maps/builder-editor-host.js?v=saved-overlay-v1';
import {createMapLabels,oauthLoginResume} from './maps/map-labels.js?v=storage-preview-sync-v1';
import {createBuildingEditorPreview,applyBuildingEditorPreviewLogos,buildingEditorCamera} from './maps/building-editor-preview.js?v=saved-overlay-v1';
import {subscribeLogoRegistryEntries} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@4dc1445ef8c1c8c37eeda8f2fb6bded172147c6e/komorebi3d/maps/logo-registry-source.js?v=emission-settings-20261208';
export {oauthLoginResume,buildingEditorCamera};
export {saveOsmLoginResume,captureOsmEditorPreviewSource,isOsmEditorPreviewSource} from './maps/osm-login-resume.js';
import {createSavedOverlayBridge} from './maps/saved-overlay-bridge.js?v=saved-overlay-v1';
export function mount(host){
 const overlay=createSavedOverlayBridge(host);
 let changed=false;
 const connection=mountEditorHost({...host,
  onReviewStorageChange:change=>{changed=true;const result=overlay.notify(change.review.osm);connection.refresh();return result;},
  getProductionBaseTags:(side,item)=>host.getElementState?.(side,item.osmType,item.osmId)?.baseTags??null,
  onEditing:(open,details,side)=>{if(!open&&changed){changed=false;connection.clearSelection();}host.onEditing?.(open,details,side);},
  createLabels:createMapLabels,previewOptions:{
  createPreview:(building,shops,draft)=>createBuildingEditorPreview(building,shops,host.createMeshGeometry,draft),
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
 const frame=connection.frame.bind(connection);
 return Object.assign(connection,{frame(){
  frame();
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
