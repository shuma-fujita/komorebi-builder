// Builder owns the editor's persistent writes and manual release.
import {normalizeOsmTagChangeRecord,osmTagChangeStorageKey,getSavedOsmTagChange,acceptPersistedOsmTagChange,retainUnpersistedOsmTagChange,acceptReleasedOsmTagChange} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@da95effb9ef655e65e81fe50d657ab9731b6164b/komorebi3d/maps/osm-pending-changes.js?v=osm-base-changes-20261206';
export function saveStoredOsmTagChange(value,{onWarning}={}){
 const incoming=normalizeOsmTagChangeRecord(value);
 const key=osmTagChangeStorageKey(incoming.type,incoming.id);
 const previous=getSavedOsmTagChange(incoming.type,incoming.id,{onWarning});
 if(incoming.osmVersion===null&&previous?.osmVersion!==null&&previous?.osmVersion!==undefined)
  throw Error('同じOSM要素に本番送信済みの反映待ち記録があります。動作確認で上書きできません。');
 if(incoming.osmVersion!==null&&previous?.osmVersion!==null&&previous?.osmVersion!==undefined&&
  incoming.osmVersion<previous.osmVersion)
  throw Error('新しい差分より古いOSM versionは登録できません。');
 const previousConfirmed=previous?.osmVersion!==null&&previous?.osmVersion!==undefined;
 const record=normalizeOsmTagChangeRecord(incoming.osmVersion!==null?{
  ...incoming,
  changes:{...(previousConfirmed?previous.changes:{}),...incoming.changes},
  baseTags:previousConfirmed&&previous.baseTags!==null?previous.baseTags:incoming.baseTags
 }:incoming);
 const payload=JSON.stringify(record);
 try{
  localStorage.setItem(key,payload);
  if(localStorage.getItem(key)!==payload)throw Error('保存内容の確認に失敗しました。');
  acceptPersistedOsmTagChange(record.type,record.id);
  return {entry:record,key,persisted:true};
 }catch(error){
  if(record.osmVersion===null)throw error; // A local smoke check must verify persistent storage.
  return retainUnpersistedOsmTagChange(record,{onWarning});
 }
}
export function releaseStoredOsmTagChange(type,id){
 const key=osmTagChangeStorageKey(type,id);
 localStorage.removeItem(key);
 if(localStorage.getItem(key)!==null)throw Error('保存データを開放できません: '+key);
 return acceptReleasedOsmTagChange(type,id);
}
export function recordConfirmedOsmTagChanges(value,{onWarning}={}){
 const version=Number(value?.version);
 if(!Number.isSafeInteger(version)||version<1)throw Error('OSM versionが不正です。');
 if(!value?.baseTags||typeof value.baseTags!=='object'||Array.isArray(value.baseTags))
  throw Error('本番OSM送信前のタグ一覧がありません。');
 const result=saveStoredOsmTagChange({type:value.type,id:value.id,osmVersion:version,
  changes:value.changes,baseTags:value.baseTags},{onWarning});
 // Keep the existing post-API-success callback contract; the on-disk record
 // contains only osmVersion, while the scene patcher expects entry.version.
 return {...result,entry:{...result.entry,version:result.entry.osmVersion}};
}
