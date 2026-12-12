// Public optional Builder module. Import from Builder Pages, not the Play source tree.
import {mountEditorHost} from './maps/builder-editor-host.js?v=preview-connection-v1';
import {createMapLabels,oauthLoginResume} from './maps/map-labels.js?v=preview-connection-v1';
import {createBuildingEditorPreview,applyBuildingEditorPreviewLogos,buildingEditorCamera} from './maps/building-editor-preview.js?v=builder-world-update-v1';
import {subscribeLogoRegistryEntries} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@551065b7cad6f345fe15d651ca4977abac8d043c/komorebi3d/maps/logo-registry-source.js?v=emission-settings-20261208';
export {oauthLoginResume,buildingEditorCamera};
export {saveOsmLoginResume,captureOsmEditorPreviewSource,isOsmEditorPreviewSource} from './maps/osm-login-resume.js';
export function mount(host){
 const connection=mountEditorHost({...host,createLabels:createMapLabels,previewOptions:{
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
 return Object.assign(connection,{getScene(side,width,height){
  const comparison=connection.preview.comparison;
  if(!connection.editing||!comparison)return null;
  const scene=side==='A'?comparison.before:comparison.after;
  const shared={...comparison.before,height:Math.max(comparison.before.height,comparison.after.height)};
  return {camera:{...buildingEditorCamera(shared,width/Math.max(1,height),connection.preview.gesture),fovDegrees:45,near:.1,far:2200},geometry:scene.geometry,texturedFaces:scene.texturedFaces||[]};
 }});
}
