// Builder owns the editor's persistent writes and manual release.
import {normalizeOsmTagChangeRecord,osmTagChangeStorageKey,getSavedOsmTagChange,readOsmChange,writeOsmChange,osmChangeStorageKey,beginOsmCreation,confirmOsmCreation} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@85cb532b38ebed3d5148748735892c13e6703d58/komorebi3d/maps/osm-pending-changes.js?v=osm-base-changes-20261206';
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
 localStorage.setItem(key,payload);
 if(localStorage.getItem(key)!==payload)throw Error('保存内容の確認に失敗しました。');
 return {entry:record,key,persisted:true};
}
export function releaseStoredOsmTagChange(type,id){
 const key=osmTagChangeStorageKey(type,id);
 localStorage.removeItem(key);
 if(localStorage.getItem(key)!==null)throw Error('保存データを開放できません: '+key);
 return {key,removedKeys:[key]};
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

 // Unified storage adapter. Existing v2 callers remain unchanged until the
 // editor and overlay bridge can switch together.
 export function saveUnifiedOsmEdit(value,{storage=globalThis.localStorage}={}){
  const previous=readOsmChange(value.type,value.id,storage);
  const confirmed=previous?.osmVersion!=null;
  if(confirmed&&value.osmVersion===null)throw Error('本番送信済み記録を上書きできません。');
  const entry=writeOsmChange({
   ...value,
   operation:previous?.operation??value.operation??'modify',
   ...(previous?.position?{position:previous.position}:{}),
   changes:{...(confirmed?previous.changes:{}),...value.changes},
   baseTags:confirmed&&previous.baseTags!==null?previous.baseTags:value.baseTags
  },storage);
  return {entry,key:osmChangeStorageKey(entry.type,entry.id),persisted:true};
 }
 export function saveUnifiedNodeDraft({id,position,tags},options={}){
  return saveUnifiedOsmEdit({type:'node',id,position,operation:'create',osmVersion:null,changes:tags,baseTags:{}},options);
 }
 export function startUnifiedNodeSend(id,changesetId,{storage=globalThis.localStorage}={}){
  return beginOsmCreation(id,changesetId,storage);
 }
 export function finishUnifiedNodeSend(id,officialId,version,{storage=globalThis.localStorage}={}){
  const entry=confirmOsmCreation(id,officialId,version,storage);
  return {entry:{...entry,version:entry.osmVersion},key:osmChangeStorageKey(entry.type,entry.id),persisted:true};
 }
