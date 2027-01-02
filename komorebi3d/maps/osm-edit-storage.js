import {diffOsmTags} from './osm-tag-review.js?v=node-cleanup-20261227';
// Builder owns the editor's persistent writes and manual release.
import {readOsmChange,writeOsmChange,osmChangeStorageKey,beginOsmCreation,confirmOsmCreation,listOsmChanges,applyOsmTagChanges,normalizeNodePosition,sameNodePosition} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@7a454cc6594ff0e7fd598d751b29118ac142f21c/komorebi3d/maps/osm-pending-changes.js?v=osm-base-changes-20261206';
export function recordConfirmedOsmTagChanges(value,{onWarning}={}){
 const version=Number(value?.version);
 if(!Number.isSafeInteger(version)||version<1)throw Error('OSM versionが不正です。');
 if(!value?.baseTags||typeof value.baseTags!=='object'||Array.isArray(value.baseTags))
  throw Error('本番OSM送信前のタグ一覧がありません。');
 const result=saveEditorOsmChange({type:value.type,id:value.id,osmVersion:version,
  changes:value.changes,baseTags:value.baseTags,...(value.position?{position:value.position,basePosition:value.basePosition}:{}),...(value.confirmedSource?{confirmedSource:value.confirmedSource}:{})},{onWarning});
 // Keep the existing post-API-success callback contract; the on-disk record
 // contains only osmVersion, while the scene patcher expects entry.version.
 return {...result,entry:{...result.entry,version:result.entry.osmVersion}};
}

 // Unified v3 storage adapter.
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
  // A successful PUT is authoritative. Local history is only an optional
  // baseline for cumulative differences, never a second approval of that PUT.
  const exact=value.confirmedSource;
  const accepted=exact&&value.osmVersion!==null;
  const {position:requested,basePosition:requestedBase,...rest}=value;
  let position,basePosition;
  if(operation==='create'){
   position=value.confirmedSource?.type==='node'?normalizeNodePosition(value.confirmedSource):requested??previous?.position;
  }else if(requested!==undefined||requestedBase!==undefined){
   if(value.type!=='node')throw Error('Only nodes may have a position change');
   position=normalizeNodePosition(requested);basePosition=normalizeNodePosition(requestedBase);
   if(carry&&previous.position){
    if(accepted||sameNodePosition(previous.position,basePosition))basePosition=previous.basePosition;
    else throw Error('Confirmed node baseline position mismatch');
   }
  }else if(carry&&previous.position){
   if(accepted){position=normalizeNodePosition(exact);basePosition=previous.basePosition;}
   else {
    if(!sameNodePosition(previous.position,value.confirmedSource))throw Error('Confirmed node position missing or changed');
    position=previous.position;basePosition=previous.basePosition;
   }
  }
  // Recompute the cumulative tag diff rather than retaining reverted changes.
  const baseTags=carry?previous.baseTags:value.baseTags;
  const finalTags=accepted?exact.tags:applyOsmTagChanges(value.baseTags,value.changes);
  const changes=diffOsmTags(baseTags||{},finalTags);
  // Keep a confirmed version marker even after all accumulated edits were reverted.
  // World currently requires a nonempty delta, so retain the explicit latest PUT
  // delta with its own baseline when the cumulative delta is empty.
  let storedBaseTags=baseTags,storedChanges=changes;
  if(operation==='modify'&&!Object.keys(changes).length&&(!position||sameNodePosition(position,basePosition))&&carry){
   storedBaseTags=value.baseTags;storedChanges=accepted?diffOsmTags(storedBaseTags,finalTags):value.changes;
   if(requested){position=requested;basePosition=requestedBase;}
  }
  const entry=writeOsmChange({
   ...rest,operation,
   ...(position?{position,...(operation==='modify'?{basePosition}:{})}:{}),
   changes:storedChanges,baseTags:storedBaseTags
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

 // All editor reads and writes use v3 only.
 export function readEditorOsmChange(type,id){
  return readOsmChange(type,id);
 }
 export function saveEditorOsmChange(value){
  return saveUnifiedOsmEdit(value);
 }
 export function releaseEditorOsmChange(type,id){
  const entry=readOsmChange(type,id);
  if(!entry)throw Error('開放対象のOSM変更がありません。');
  if(entry.operation==='create'||entry.createAttempt||entry.osmVersion!==null)throw Error('本番登録済みまたは登録結果未確認の記録は開放できません。');
  const key=osmChangeStorageKey(type,id);
  localStorage.removeItem(key);
  if(localStorage.getItem(key)!==null)throw Error('削除確認に失敗しました。');
  return {key,removedKeys:[key]};
 }
