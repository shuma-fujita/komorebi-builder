// Builder owns saved-tag policy. The host only dispatches generic element updates.
import {getSavedOsmTagChange,applyOsmTagChanges} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@4dc1445ef8c1c8c37eeda8f2fb6bded172147c6e/komorebi3d/maps/osm-pending-changes.js?v=osm-base-changes-20261206';
export function resolveSavedOverlay(state,saved){
 if(saved?.osmVersion!=null&&Number(state.version)>saved.osmVersion)return {applied:false,reason:'地図の方が新しい'};
 const tags=saved?applyOsmTagChanges(state.baseTags,saved.changes):{...state.baseTags};
 const version=saved?.osmVersion??state.version;
 const same=Object.keys(tags).length===Object.keys(state.tags).length&&Object.entries(tags).every(([k,v])=>Object.hasOwn(state.tags,k)&&state.tags[k]===v);
 return same&&version===state.version?{applied:true,noop:true}:{tags,version};
}
export function createSavedOverlayBridge(host){
 return {notify(osm){
  if(typeof host.applyElementChange!=='function')return {applied:false,reason:'地図更新未接続'};
  const type=osm.type,id=String(osm.id);
  return host.applyElementChange({source:'new',tileId:'0_0',type,id,resolve:state=>resolveSavedOverlay(state,getSavedOsmTagChange(type,id))});
 }};
}
