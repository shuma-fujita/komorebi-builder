// Host-neutral integration of the existing Builder editor. No game boot or map loading.
import {mountBuilderEditor} from './builder-editor-connection.js?v=tenant-count-orange-20270102';

// Inject the actual label factory and preview implementation at the public entry.
// The host provides viewport snapshots and rendering, never OSM editor internals.
export function mountEditorHost({surface,view,getViewport,isVisible,getCameraPointerCount,
 createLabels,previewOptions,onEditing,onReviewStorageChange,onConfirmedOsmTagSave,
 getProductionBaseTags,getProductionOsmSource,onOsmLoginRedirect,canDetach=()=>true,allowEditing=()=>true,onDiagnostic=null,pickBuilding,getBuildingFacadeDecision,getFloorTenants,buildTenantLayout,getEditorContext=null,getDebugAnchors=null,prepareEditingHit=null}){
 if(typeof pickBuilding!=='function')throw Error('Building selection provider is required');
 const records={A:null,B:null},screens={},waiting={A:false,B:false};
 // Unsaved floor drafts belong to the host session, not disposable viewport DOM.
 const draftSessions=new Map();
 // Editor layers are reattached after closing. Keep verified KED1 directory across that lifecycle.
 const tenantDirectoryCache=new Map();
 function draftsFor(snapshot){const key=JSON.stringify([snapshot.source,snapshot.tileId]);if(!draftSessions.has(key))draftSessions.set(key,new Map());return draftSessions.get(key);}
 let editing=null,hidden=false,disposed=false,opening=null;
 let selectedSource=null;
 function clearSelectedSource(){selectedSource?.controller.abort();selectedSource=null;}
 function onBuildingSelected(side,selection){
  clearSelectedSource();
  if(!prepareEditingHit||!allowEditing())return;
  const controller=new AbortController();
  const hit={owner:{osmType:selection.building.osmType,osmId:selection.building.osmId,source:selection.building},editingTile:selection.editingTile};
  const entry={side,key:selection.key,controller,hit,promise:null};
  selectedSource=entry;
  report({event:'ked1-fetch-start',side,building:entry.key});
  entry.promise=Promise.resolve().then(()=>prepareEditingHit(side,hit,{signal:controller.signal})).then(prepared=>{
   if(selectedSource!==entry||controller.signal.aborted||disposed||!prepared)return null;
   layer(side)?.applySelectedBuildingSource(selection.building);
   report({event:'ked1-fetch-success',side,building:entry.key,count:selection.building.previewFloorTenants?.length??null});
   return prepared;
  }).catch(error=>{
   if(selectedSource===entry&&!controller.signal.aborted)report({event:'ked1-fetch-error',side,building:entry.key,error:String(error)});
   return null;
  });
 }
 const report=event=>onDiagnostic?.(event);
 const layer=side=>connection.layers[side].current;
 for(const side of ['A','B'])screens[side]={
  hit:(x,y)=>layer(side)?.hitTest(x,y),
  pane:(x,y)=>layer(side)?.scrollPaneAt(x,y),
  select:(x,y)=>{const current=layer(side);if(!current){report({event:'pick-debug',side,reason:'editor-layer-missing'});return false;}return Boolean(current.selectTappedBuildingAt(x,y));},
  openHit:hit=>{
   report({event:'edit-request',side,target:(hit.editItem??hit.owner??hit).osmId,allowed:allowEditing(),busy:Boolean(opening)});
   if(!allowEditing()||opening)return false;
   if(!prepareEditingHit)return layer(side)?.openHit(hit);
   const record=records[side],current=layer(side);
   if(!record||!current)return false;
   const controller=new AbortController();
   opening=controller;
   const key=(hit.owner||hit)?.osmType+':'+(hit.owner||hit)?.osmId;
   const reusable=selectedSource?.side===side&&selectedSource.key===key?selectedSource:null;
   report({event:'edit-source-start',side,key,reuse:Boolean(reusable)});
   Promise.resolve().then(()=>reusable?reusable.promise:prepareEditingHit(side,hit,{signal:controller.signal})).then(prepared=>{
    report({event:'edit-source-result',side,prepared:Boolean(prepared),sameRecord:records[side]===record,sameLayer:layer(side)===current,visible:isVisible(side),aborted:controller.signal.aborted});
    if(!disposed&&!editing&&!controller.signal.aborted&&records[side]===record&&layer(side)===current&&allowEditing()&&isVisible(side)&&prepared)
     report({event:'edit-open-result',side,opened:current.openHit(hit)});
   }).catch(error=>{if(!controller.signal.aborted)report({event:'editing-source-error',side,error:String(error)});})
    .finally(()=>{if(opening===controller)opening=null;});
   return true;
  },
  isTagHidden:()=>layer(side)?.isTagHidden()??hidden,
  clearTappedBuilding:()=>layer(side)?.clearTappedBuilding()
 };
 const connection=mountBuilderEditor({createLabels,previewOptions,
  tapOptions:{view,screens,isVisible:side=>!disposed&&!editing&&isVisible(side)&&Boolean(records[side]),
   isEditorOpen:()=>Boolean(editing),getCameraPointerCount,onDiagnostic:report,
   setBuildingTagHidden(value){hidden=value;for(const side of ['A','B'])layer(side)?.setTagHidden(value);},
   clearTappedBuildings(){for(const side of ['A','B'])screens[side].clearTappedBuilding();}},
  canDetach});
 function sync(side,resume=null){
  if(disposed||editing)return;
  const snapshot=resume?{identity:resume,source:resume.mapSource,tileId:resume.preview?.building?.previewTile?.id,ready:true,canvas:side==='A'?view.canvasA:view.canvasB}:isVisible(side)?getViewport(side):null;
  if(!snapshot?.ready){
   if(!waiting[side])report({event:'viewport',side,ready:false});waiting[side]=true;
   connection.layers[side].detach();records[side]=null;return;
  }
  waiting[side]=false;
  let record=records[side];
  if(!record||record.identity!==snapshot.identity||record.source!==snapshot.source||record.tileId!==snapshot.tileId){
   const current=connection.layers[side].attach(surface,{screen:side,mapSource:snapshot.source,draftBuildings:draftsFor(snapshot),tenantDirectoryCache,
    pickBuilding:(...args)=>pickBuilding(side,...args),onBuildingSelected:selection=>onBuildingSelected(side,selection),requestOpenHit:hit=>screens[side].openHit(hit),allowEditing,
    getFloorTenants:getFloorTenants?feature=>getFloorTenants(side,feature):undefined,
    buildTenantLayout,editorContext:getEditorContext?.(side),onDiagnostic:report,onFloorTenants:tenants=>connection.preview.setFloorTenants(tenants),
    onEditorStateChange(open,details){
     if(open){details.editorFacadeDecision=details.editorFacadeDecision??getBuildingFacadeDecision?.(side,details.building)??null;editing={side,details};connection.clearTap();connection.preview.open(details);}
     else if(editing?.side===side){editing=null;connection.preview.close();}
     for(const key of ['A','B'])layer(key)?.setPreviewActive(Boolean(editing));
     onEditing?.(open,details,side);
     if(open){for(const key of ['A','B']){if(records[key])records[key].identity=null;if(key!==side){connection.layers[key].detach();records[key]=null;}}}
    },
    onEditorPreviewGesture:value=>connection.preview.mergeGesture(value),
    onEditorDraftChange:value=>connection.preview.changeDraft(value),
    onReviewStorageChange,onConfirmedOsmTagSave,
    getProductionBaseTags:item=>getProductionBaseTags?.(side,item),
    getProductionOsmSource:item=>getProductionOsmSource?.(side,item),
    onOsmLoginRedirect:value=>onOsmLoginRedirect?.(value,editing,connection.preview.gesture)??false
   });
   current.setTagHidden(hidden);
   record=records[side]={identity:snapshot.identity,source:snapshot.source,tileId:snapshot.tileId,canvas:null};
   report({event:'viewport',side,ready:true,source:snapshot.source,tileId:snapshot.tileId,buildings:'on-demand',labels:'on-demand'});
  }
  const current=layer(side);
  if(record.canvas!==snapshot.canvas){current.replaceCanvas(side,snapshot.canvas);record.canvas=snapshot.canvas;}
  if(getDebugAnchors)current.setDebugAnchors?.(getDebugAnchors());
  current.setViewportVisible(true);
  if(resume)return;
  const stats=current.update(snapshot.camera,snapshot.focus);
  if(onDiagnostic)report({event:'draw',side,stats,hidden});
 }
 return {
  get editing(){return editing;},
  get preview(){return connection.preview;},
  frame(){if(disposed)return;if(editing){connection.preview.refresh();return;}for(const side of ['A','B'])sync(side);},
  clearSelection(){if(disposed)return;opening?.abort();opening=null;clearSelectedSource();hidden=true;for(const side of ['A','B']){layer(side)?.clearTappedBuilding();layer(side)?.setTagHidden(true);}},
  refresh(){if(disposed)return;for(const side of ['A','B']){layer(side)?.refreshPendingTags();layer(side)?.refreshPendingTenants();sync(side);}},
  scrollPaneAt(x,y){if(disposed||editing)return null;for(const side of ['A','B'])if(isVisible(side)){const pane=screens[side].pane(x,y);if(pane)return pane;}return null;},
  restore(side,snapshot,gesture,detached=false){if(disposed||editing||!allowEditing()||!['A','B'].includes(side))return false;sync(side,detached?snapshot:null);if(!layer(side)?.restoreEditor(snapshot))return false;connection.preview.setGesture(gesture||{});return true;},
  dispose(){if(disposed)return true;if(!connection.dispose())return false;disposed=true;opening?.abort();opening=null;draftSessions.clear();records.A=records.B=null;return true;}
 };
}
