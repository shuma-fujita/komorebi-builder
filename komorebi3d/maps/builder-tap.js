 // Builder's existing tap behavior, independent of the host app's input adapter.
export function mountBuilderTap({view,screens,isVisible,isEditorOpen,getCameraPointerCount,setBuildingTagHidden,clearTappedBuildings,onDiagnostic=()=>{}}){
function sameHit(a,b){
 const key=h=>{const o=h?.owner??h,t=h?.editItem??o;return o?.osmType&&o?.osmId&&t?.osmType&&t?.osmId?JSON.stringify([o.osmType,String(o.osmId),t.osmType,String(t.osmId)]):null;};
 const k=key(a);return a===b||(k!==null&&k===key(b));
}
function findLabelHit(x,y){
 for(const side of ['A','B'])if(isVisible(side)){
  const hit=screens[side].hit(x,y);if(hit)return {side,hit};
 }
 return null;
}
function tenantPaneAt(x,y){return ['A','B'].some(side=>isVisible(side)&&screens[side].pane(x,y));}
const pointers=new Map(),listeners=[];
 function listen(zone,event,handler){zone.addEventListener(event,handler);listeners.push([zone,event,handler]);}
for(const zone of [view.movePad,view.cameraPad]){
 listen(zone,'pointerdown',e=>{
  onDiagnostic({event:'down',zone:zone===view.cameraPad?'camera':'move'});
  if(isEditorOpen()||(!e.isPrimary&&e.pointerType!=='touch')||e.button!==0)return;
  const label=findLabelHit(e.clientX,e.clientY);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,label,maxDistance:0,blocked:tenantPaneAt(e.clientX,e.clientY)});
  if(pointers.size>1)for(const p of pointers.values())p.label=null;
  if(zone===view.cameraPad&&getCameraPointerCount()>1){
   clearTappedBuildings();for(const p of pointers.values())p.blocked=true;
  }
 });
 listen(zone,'pointermove',e=>{
  const p=pointers.get(e.pointerId);if(!p)return;
  p.maxDistance=Math.max(p.maxDistance,Math.hypot(e.clientX-p.x,e.clientY-p.y));
  if(p.maxDistance>8){p.blocked=true;if(zone===view.cameraPad&&!p.cameraCleared){p.cameraCleared=true;clearTappedBuildings();}}
 });
 listen(zone,'pointerup',e=>{
  const p=pointers.get(e.pointerId);pointers.delete(e.pointerId);
  onDiagnostic({event:'up',tracked:Boolean(p),blocked:Boolean(p?.blocked),distance:p?Math.max(p.maxDistance,Math.hypot(e.clientX-p.x,e.clientY-p.y)):null});
  if(!p||p.blocked||isEditorOpen()||Math.max(p.maxDistance,Math.hypot(e.clientX-p.x,e.clientY-p.y))>8)return;
  const current=findLabelHit(e.clientX,e.clientY);
  if(p.label){onDiagnostic({event:'edit-tap',side:p.label.side,match:sameHit(current?.hit,p.label.hit),target:(p.label.hit.editItem??p.label.hit).osmId});if(!pointers.size&&current?.side===p.label.side&&sameHit(current.hit,p.label.hit))screens[current.side].openHit(current.hit);return;}
  if(current)onDiagnostic({event:'edit-tap-no-down-hit'});
  if(current||tenantPaneAt(e.clientX,e.clientY))return;
  onDiagnostic({event:'tap-route',visibleA:isVisible('A'),visibleB:isVisible('B'),x:Math.round(e.clientX),y:Math.round(e.clientY),zone:zone===view.cameraPad?'camera':'move'});
  for(const side of ['A','B'])if(isVisible(side)&&screens[side].select(e.clientX,e.clientY)){
   const hidden=screens[side].isTagHidden();setBuildingTagHidden(hidden);
   onDiagnostic({event:'building-hit',side,hidden});
   if(!hidden)for(const other of ['A','B'])if(other!==side)screens[other].clearTappedBuilding();
   return;
  }
  onDiagnostic({event:'building-miss'});
  setBuildingTagHidden(true);
 });
 for(const event of ['pointercancel','lostpointercapture'])listen(zone,event,e=>{onDiagnostic({event,tracked:pointers.has(e.pointerId)});pointers.delete(e.pointerId);});
}
 return {clear(){pointers.clear();},dispose(){pointers.clear();for(const [zone,event,handler] of listeners)zone.removeEventListener(event,handler);listeners.length=0;}};
}
