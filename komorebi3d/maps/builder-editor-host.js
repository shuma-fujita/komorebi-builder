// Host-neutral integration of the existing Builder editor. No game boot or map loading.
import {mountBuilderEditor} from './builder-editor-connection.js?v=diagnostic-v1';

// Inject the actual label factory and preview implementation at the public entry.
// The host provides viewport snapshots and rendering, never OSM editor internals.
export function mountEditorHost({surface,view,getViewport,isVisible,getCameraPointerCount,
 createLabels,previewOptions,onEditing,onReviewStorageChange,onConfirmedOsmTagSave,
 getProductionBaseTags,onOsmLoginRedirect,canDetach=()=>true,allowEditing=()=>true,onDiagnostic=null,pickBuilding=null,getDebugAnchors=null}){
 const records={A:null,B:null},screens={},waiting={A:false,B:false};
 let editing=null,hidden=false,disposed=false;
 const report=event=>onDiagnostic?.(event);
 const layer=side=>connection.layers[side].current;
 for(const side of ['A','B'])screens[side]={
  hit:(x,y)=>layer(side)?.hitTest(x,y),
  pane:(x,y)=>layer(side)?.scrollPaneAt(x,y),
  select:(x,y)=>Boolean(layer(side)?.selectTappedBuildingAt(x,y)),
  openHit:hit=>allowEditing()&&layer(side)?.openHit(hit),
  isTagHidden:()=>layer(side)?.isTagHidden()??hidden,
  clearTappedBuilding:()=>layer(side)?.clearTappedBuilding()
 };
 const connection=mountBuilderEditor({createLabels,previewOptions,
  tapOptions:{view,screens,isVisible:side=>!disposed&&!editing&&isVisible(side)&&Boolean(records[side]),
   isEditorOpen:()=>Boolean(editing),getCameraPointerCount,onDiagnostic:report,
   setBuildingTagHidden(value){hidden=value;for(const side of ['A','B'])layer(side)?.setTagHidden(value);},
   clearTappedBuildings(){for(const side of ['A','B'])screens[side].clearTappedBuilding();}},
  canDetach});
 function sync(side,force=false){
  if(disposed||editing)return;
  const snapshot=isVisible(side)?getViewport(side):null;
  if(!snapshot?.ready){
   if(!waiting[side])report({event:'viewport',side,ready:false});waiting[side]=true;
   connection.layers[side].detach();records[side]=null;return;
  }
  waiting[side]=false;
  let record=records[side];
  if(!record||record.identity!==snapshot.identity||record.source!==snapshot.source||record.tileId!==snapshot.tileId){
   const current=connection.layers[side].attach(surface,{screen:side,mapSource:snapshot.source,
    pickBuilding:pickBuilding?(...args)=>pickBuilding(side,...args):null,allowEditing,
    onEditorStateChange(open,details){
     if(open){editing={side,details};connection.clearTap();connection.preview.open(details);}
     else if(editing?.side===side){editing=null;connection.preview.close();}
     for(const key of ['A','B'])layer(key)?.setPreviewActive(Boolean(editing));
     onEditing?.(open,details,side);
    },
    onEditorPreviewGesture:value=>connection.preview.mergeGesture(value),
    onEditorDraftChange:value=>connection.preview.changeDraft(value),
    onReviewStorageChange,onConfirmedOsmTagSave,
    getProductionBaseTags:item=>getProductionBaseTags?.(side,item),
    onOsmLoginRedirect:value=>onOsmLoginRedirect?.(value,editing,connection.preview.gesture)??false
   });
   current.setTagHidden(hidden);
   record=records[side]={identity:snapshot.identity,source:snapshot.source,tileId:snapshot.tileId,revision:null,canvas:null};
   force=true;
  }
  const current=layer(side);
  if(record.canvas!==snapshot.canvas){current.replaceCanvas(side,snapshot.canvas);record.canvas=snapshot.canvas;}
  if(force||record.revision!==snapshot.revision){
   if(!pickBuilding){current.reconcileLabels(snapshot.labels);current.setBuildingFeatures(snapshot.features);}
   record.revision=snapshot.revision;
   report({event:'viewport',side,ready:true,source:snapshot.source,tileId:snapshot.tileId,buildings:pickBuilding?'on-demand':snapshot.features.filter(f=>f.type==='building'&&f.osmId!=null).length,labels:pickBuilding?'on-demand':snapshot.labels.length});
  }
  if(getDebugAnchors)current.setDebugAnchors?.(getDebugAnchors());
  current.setViewportVisible(true);
  const stats=current.update(snapshot.camera,snapshot.focus);
  if(onDiagnostic)report({event:'draw',side,stats,hidden});
 }
 return {
  get editing(){return editing;},
  get preview(){return connection.preview;},
  frame(){if(disposed)return;if(editing){connection.preview.refresh();return;}for(const side of ['A','B'])sync(side);},
  clearSelection(){if(disposed)return;hidden=true;for(const side of ['A','B']){layer(side)?.clearTappedBuilding();layer(side)?.setTagHidden(true);}},
  refresh(){if(disposed)return;for(const side of ['A','B']){layer(side)?.refreshPendingTags();layer(side)?.refreshPendingTenants();sync(side,true);}},
  scrollPaneAt(x,y){if(disposed||editing)return null;for(const side of ['A','B'])if(isVisible(side)){const pane=screens[side].pane(x,y);if(pane)return pane;}return null;},
  restore(side,snapshot,gesture){if(disposed||editing||!allowEditing()||!['A','B'].includes(side))return false;sync(side);if(!layer(side)?.restoreEditor(snapshot))return false;connection.preview.setGesture(gesture||{});return true;},
  dispose(){if(disposed)return true;if(!connection.dispose())return false;disposed=true;records.A=records.B=null;return true;}
 };
}
