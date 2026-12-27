// Builder owns saved-tag policy. The host only dispatches generic element updates.
import {applyOsmTagChanges} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@8e89f9fe0c6c8f02d674ccb576f0ad83028d8ae2/komorebi3d/maps/osm-pending-changes.js?v=osm-base-changes-20261206';
import {readEditorOsmChange} from './osm-edit-storage.js?v=confirmed-save-20261227';
export function resolveSavedOverlay(state,saved){
 if(saved?.osmVersion!=null&&Number(state.version)>saved.osmVersion)return {applied:false,reason:'地図の方が新しい'};
 const tags=saved?.confirmedSource?{...saved.confirmedSource.tags}:saved?applyOsmTagChanges(state.baseTags,saved.changes):{...state.baseTags};
 const version=saved?.osmVersion??state.version;
 const same=Object.keys(tags).length===Object.keys(state.tags).length&&Object.entries(tags).every(([k,v])=>Object.hasOwn(state.tags,k)&&state.tags[k]===v);
 const position=state.position&&(saved?.position??state.osmSource);
 const point=position&&Number.isFinite(position.lat)&&Number.isFinite(position.lon)?{lat:position.lat,lon:position.lon}:null;
 const samePosition=!point||point.lat===state.position.lat&&point.lon===state.position.lon;
 return same&&samePosition&&version===state.version?{applied:true,noop:true}:{tags,version,...(point?{position:point}:{})};
}
export function createSavedOverlayBridge(host){
 return {notify(osm){
  if(typeof host.applyElementChange!=='function')return {applied:false,reason:'地図更新未接続'};
  const type=osm.type,id=String(osm.id);
  return host.applyElementChange({source:'new',type,id,resolve:state=>resolveSavedOverlay(state,readEditorOsmChange(type,id))});
 }};
}
