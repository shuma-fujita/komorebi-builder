import {parseIntegerLevel} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@e0aeae07e825015f6664b2edc91d7ad0aa159101/komorebi3d/maps/osm-level-format.js';
// Public optional Builder module. Import from Builder Pages, not the Play source tree.
import {mountEditorHost} from './maps/builder-editor-host.js?v=node-cleanup-20261227';
import {createMapLabels,oauthLoginResume,osmProductionOAuthReturn} from './maps/map-labels.js?v=strict-level-20261228';
import {createBuildingEditorPreviewTools} from './maps/building-editor-preview-host.js?v=strict-preview-level-20261228';
export {oauthLoginResume,osmProductionOAuthReturn};
import {saveOsmLoginResume,captureOsmEditorPreviewSource,isOsmEditorPreviewSource} from './maps/osm-login-resume.js?v=osm-level-20261227';
export {saveOsmLoginResume,captureOsmEditorPreviewSource,isOsmEditorPreviewSource};
import {recordConfirmedOsmTagChanges} from './maps/osm-edit-storage.js?v=version-release-20261227';
import {createSavedOverlayBridge} from './maps/saved-overlay-bridge.js?v=version-release-20261227';
import {createEditorPreviewRenderer} from './maps/editor-preview-renderer.js?v=isolated-preview-20261226';
export function mount(host){
 const rendering=host.independentPreview?createEditorPreviewRenderer({view:host.view,onError:(side,error)=>host.onPreviewError?.(side,error),onFrame:host.onPreviewFrame}):null;
 const {createBuildingEditorPreview,applyBuildingEditorPreviewLogos,buildingEditorCamera}=createBuildingEditorPreviewTools(host.worldPreview,parseIntegerLevel);
 const subscribeLogoRegistryEntries=host.worldPreview.subscribeLogoRegistryEntries;
 if(typeof subscribeLogoRegistryEntries!=='function')throw TypeError('Missing host World Registry subscription');
 const overlay=createSavedOverlayBridge(host);
 let changed=false,sessionGame=null,sessionTenantFacades=null;
 const connection=mountEditorHost({...host,
  getEditorContext:side=>host.captureGameState?.(side),
  getFloorTenants:host.getBuildingOccupants??host.getFloorTenants,
  buildTenantLayout:host.worldPreview.buildTenantLayout??host.buildTenantLayout,
  onOsmLoginRedirect:(value,editing,gesture)=>{
   const game=sessionGame??host.captureGameState?.(editing?.side)??oauthLoginResume?.game;
   if(!game||!editing?.details)return false;
   const preview=captureOsmEditorPreviewSource(editing.details);
   const ownerKey=editing.details.building?.osmType+':'+editing.details.building?.osmId;
   if(!isOsmEditorPreviewSource(preview,ownerKey))return false;
   if(!saveOsmLoginResume({...value,game:{...game,gesture},editor:{...value.editor,ownerKey,preview}}))return false;
   // Ordinary edits keep the map. Only a successfully saved navigation releases it.
   try{rendering?.close();connection.preview.close();host.releaseMapForNavigation?.();}catch(error){console.warn('Editor navigation resource release failed',error);}
   return true;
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
  onEditing:(open,details,side)=>{
   if(open){sessionGame=host.captureGameState?.(side)??oauthLoginResume?.game??null;sessionTenantFacades=host.getTenantFacades?.()??'off';host.onEditing?.(true,details,side);rendering?.open();}
   else{rendering?.close();sessionGame=null;sessionTenantFacades=null;if(changed){changed=false;connection.clearSelection();}host.onEditing?.(false,details,side);}
  },
  createLabels:createMapLabels,previewOptions:{
  createPreview:(building,shops,draft,floorTenants,editorFacadeDecision)=>createBuildingEditorPreview(building,shops,host.createMeshGeometry,draft,draft?.floorDraft?'all':sessionTenantFacades??host.getTenantFacades?.()??'off',floorTenants,editorFacadeDecision),
  applyLogos:(preview,ids)=>applyBuildingEditorPreviewLogos(preview,ids,host.createMeshGeometry),
  preloadLogo:rendering?id=>rendering.preloadLogo(id):host.preloadLogo,subscribeRegistry:listener=>{
   // Read-only connections do not need the editor preview's Registry subscription.
   if(host.allowEditing?.()===false)return ()=>{};
   try{
    const unsubscribe=subscribeLogoRegistryEntries(listener);
    // Start the running World's shared catalog even when no normal map exists.
    // Do not await remote metadata or create a separate Registry.
    void Promise.resolve().then(()=>host.loadLogoRegistryCatalog?.()).catch(error=>console.warn('Optional editor Registry initialization unavailable',error));
    return unsubscribe;
   }
   catch(error){console.warn('Optional editor Registry subscription unavailable',error);return ()=>{};}
  },
  requestFrame:requestAnimationFrame.bind(window),cancelFrame:cancelAnimationFrame.bind(window)
 }});
 // Builder owns the comparison camera; the host receives only a generic scene.
 let diagnosticAt=-Infinity,diagnosticText='';
 const frame=connection.frame.bind(connection);
 const restore=connection.restore.bind(connection);
 return Object.assign(connection,{restoreDetached(side,snapshot,gesture){if(!isOsmEditorPreviewSource(snapshot?.preview,snapshot?.ownerKey)||snapshot.screen!==side)return false;return restore(side,snapshot,gesture,true);},notifySavedChange(osm){const result=overlay.notify(osm);connection.refresh();return result;},frame(){
  frame();
  if(!connection.editing){diagnosticText='';diagnosticAt=-Infinity;return;}
  const now=performance.now();
  rendering?.frame((side,width,height)=>connection.getScene(side,width,height),now);
  if(now-diagnosticAt<500)return;
  diagnosticAt=now;
  const comparison=connection.preview.comparison;
  if(!comparison||!host.onDiagnostic)return;
  const describe=p=>({key:p.ownerKey,candidates:p.logoCandidates||[],applied:[...(p.genericReady?.get(p.ownerKey)||[])],faces:[...new Set((p.texturedFaces||[]).filter(f=>f.ownerKey===p.ownerKey).map(f=>f.remoteLogoId||f.texture).filter(Boolean))],tenants:(p.sourceMap?.elements||[]).filter(e=>e.type==='node').map(e=>({id:e.id,name:e.tags?.name||e.tags?.brand||'',level:e.tags?.level??null}))});
  const before=describe(comparison.before),after=describe(comparison.after);
  const ids=[...new Set([...before.candidates,...after.candidates])];
  const map=host.getLogoDiagnostics?.(connection.editing.side,before.key,ids)??null;
  const resources=rendering?rendering.getResourceDiagnostics(ids):host.getLogoResourceDiagnostics?.(ids)??null;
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
