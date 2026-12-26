// Builder owns the editor's persistent writes and manual release.
import {normalizeOsmTagChangeRecord,osmTagChangeStorageKey,getSavedOsmTagChange,readOsmChange,writeOsmChange,osmChangeStorageKey,beginOsmCreation,confirmOsmCreation,listOsmChanges,applyOsmTagChanges} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@190cd72396c338cf3811f54e4e5b0557c1292588/komorebi3d/maps/osm-pending-changes.js?v=osm-base-changes-20261206';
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
 const result=saveEditorOsmChange({type:value.type,id:value.id,osmVersion:version,
  changes:value.changes,baseTags:value.baseTags,...(value.confirmedSource?{confirmedSource:value.confirmedSource}:{})},{onWarning});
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
  // Accumulate only when this PUT follows the same confirmed baseline.
  // If Geofabrik supplied a newer base, keep the newly submitted baseline instead.
  const priorTags=confirmed&&previous.baseTags!==null?applyOsmTagChanges(previous.baseTags,previous.changes):null;
  const carry=Boolean(priorTags&&value.baseTags&&value.osmVersion===previous.osmVersion+1&&
   Object.keys(priorTags).length===Object.keys(value.baseTags).length&&
   Object.entries(priorTags).every(([k,v])=>Object.hasOwn(value.baseTags,k)&&value.baseTags[k]===v));
  const operation=previous?.operation??value.operation??'modify';
  const position=operation==='create'&&value.confirmedSource?.type==='node'?
   {lat:value.confirmedSource.lat,lon:value.confirmedSource.lon}:value.position??previous?.position;
  const entry=writeOsmChange({
   ...value,operation,
   ...(position?{position}:{}),
   changes:{...(carry?previous.changes:{}),...value.changes},
   baseTags:carry?previous.baseTags:value.baseTags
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

 // Restore editor-only state from the shared record; no second persistent copy.
 export function restoreUnifiedBuildingDrafts(ownerKey,project,{storage=globalThis.localStorage}={}){
  const owner=String(ownerKey).replace(/^way:/,'');
  if(!/^[1-9]\d*$/.test(owner)||typeof project!=='function')return [];
  const prefix='draft/'+owner+'-';
  return listOsmChanges({storage}).filter(e=>e.type==='node'&&e.operation==='create'&&e.osmVersion===null&&e.id.startsWith(prefix)&&/^[A-Z]+$/.test(e.id.slice(prefix.length))).map(e=>{
   const tags=applyOsmTagChanges(e.baseTags,e.changes),draftName='node '+e.id.slice(prefix.length);
   const draftPoint=project(e.position);
   if(!Array.isArray(draftPoint)||draftPoint.length!==2||!draftPoint.every(Number.isFinite))throw Error('仮nodeの座標復元に失敗しました。');
   return {kind:'poi',osmType:'node',osmId:e.id,draftNode:true,draftPoint,draftName,name:tags.name?.trim()||tags['name:ja']?.trim()||draftName,tags,geo:e.position,...(e.createAttempt?{createAttempt:e.createAttempt}:{})};
  });
 }
 export function releaseUnifiedNodeDraft(id,{storage=globalThis.localStorage}={}){
  const entry=readOsmChange('node',id,storage);
  if(!entry||entry.osmVersion!==null||entry.operation!=='create'||entry.createAttempt)throw Error('削除できない仮nodeです。');
  const key=osmChangeStorageKey('node',id);
  storage.removeItem(key);
  if(storage.getItem(key)!==null)throw Error('削除確認に失敗しました。');
  return {key,removedKeys:[key]};
 }

 // Existing legacy records retain their original lifecycle until absorbed.
 export function readEditorOsmChange(type,id){
  return readOsmChange(type,id)||getSavedOsmTagChange(type,id);
 }
 export function saveEditorOsmChange(value){
  if(!readOsmChange(value.type,value.id)&&getSavedOsmTagChange(value.type,value.id))return saveStoredOsmTagChange(value);
  return saveUnifiedOsmEdit(value);
 }
 export function releaseEditorOsmChange(type,id){
  const entry=readOsmChange(type,id);
  if(!entry)return releaseStoredOsmTagChange(type,id);
  if(entry.operation==='create'||entry.createAttempt||entry.osmVersion!==null)throw Error('本番登録済みまたは登録結果未確認の記録は開放できません。');
  const key=osmChangeStorageKey(type,id);
  localStorage.removeItem(key);
  if(localStorage.getItem(key)!==null)throw Error('削除確認に失敗しました。');
  return {key,removedKeys:[key]};
 }
