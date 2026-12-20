// Builder-owned editor preview state and lifecycle; host owns renderers.
export function createBuilderEditorPreview({createPreview,applyLogos,preloadLogo,subscribeRegistry,requestFrame,cancelFrame}){
 let details=null,comparison=null,gesture={},draftFrame=null,draft=null,pending=null,version=0,registryDirty=false,disposed=false;
 const readyLogos=new Set();
 function build(value=null){
  const p=createPreview(details?.building,details?.shops||[],value,details?.floorTenants??null,details?.editorFacadeDecision??null);
  if(p)applyLogos(p,[...readyLogos]);
  return p;
 }
 const unsubscribe=subscribeRegistry(()=>{if(details)registryDirty=true;});
 function close(){
  version++;
  if(draftFrame!==null)cancelFrame(draftFrame);
  draftFrame=null;pending=null;draft=null;details=null;comparison=null;gesture={};registryDirty=false;readyLogos.clear();
 }
 return {
  get comparison(){return comparison;},
  get gesture(){return gesture;},
  setGesture(value){if(!disposed)gesture=value||{};},
  mergeGesture(value){if(!disposed)gesture={...gesture,...value};},
  open(value){
   if(disposed)return;
   close();details=value;
   try{const before=build();comparison=before?{before,after:before}:null;}catch(error){console.warn('Editor preview failed',error);}
  },
  close,
  setFloorTenants(tenants){
   if(disposed||!details||!Array.isArray(tenants))return;
   details.floorTenants=tenants;
   registryDirty=true;
   if(!comparison){try{const before=build(),after=draft?build(draft):before;if(before&&after)comparison={before,after};}catch(error){console.warn('Editor floor preview failed',error);}}
  },
  changeDraft(value){
   if(disposed||!details||!comparison)return;
   pending=value;if(draftFrame!==null)return;
   const current=version;
   draftFrame=requestFrame(()=>{
    draftFrame=null;
    if(disposed||current!==version||!details)return;
    const next=pending;pending=null;
    try{const after=build(next);if(after){draft=next;comparison.after=after;}}catch(error){console.warn('Editor draft preview failed',error);}
   });
  },
  refresh(){
   if(disposed||!comparison)return;
   if(registryDirty){
    registryDirty=false;
    try{const before=build(),after=draft?build(draft):before;if(before&&after)comparison={before,after};}catch(error){console.warn('Editor registry refresh failed',error);}
   }
   const current=new Set([comparison.before,comparison.after]);
   const ids=new Set([...current].flatMap(p=>p?.logoCandidates||[])),newlyReady=[];
   for(const id of ids){
    if(readyLogos.has(id))continue;
    if(preloadLogo(id)){readyLogos.add(id);newlyReady.push(id);}
   }
   if(newlyReady.length)for(const p of current)applyLogos(p,newlyReady);
  },
  dispose(){if(disposed)return;disposed=true;close();unsubscribe();}
 };
}
