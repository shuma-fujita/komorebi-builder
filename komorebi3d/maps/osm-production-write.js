// Production writer. Only the confirmed tag changes are applied to the OSM element.
import {OSM_PRODUCTION} from './osm-environments.js?v=osm-production-only-20261219';
import {createOsmApi} from './osm-api.js?v=node-create-20261220';
import {readOsmProductionToken,forgetOsmProductionToken} from './osm-production-auth.js?v=osm-persistent-login-20261219';
import {makeNodeCreatePayload,makeNodeCreateXml,buildOsmChangeComment,parseOsmElement} from './osm-xml.js?v=node-create-review-20261220';
import {prepareOsmTagWrite,writeReviewedOsmTags} from './osm-tag-writer.js?v=server-result-20261126';
const api=createOsmApi(OSM_PRODUCTION,{enableProductionWrites:true});
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const same=(a,b)=>Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>own(b,k)&&a[k]===b[k]);
function failure(code,message,details={}){
 return Object.assign(Error(message),{code,...details});
}
function copyTags(tags){
 if(!tags||typeof tags!=='object'||Array.isArray(tags))throw failure('review_required','タグ情報を確認し直してください。');
 const copy=Object.create(null);
 for(const [k,v] of Object.entries(tags)){
  if(!k||/[\u0000-\u001f=]/.test(k)||typeof v!=='string')throw failure('review_required','タグ名または値が不正です。');
  copy[k]=v;
 }
 return copy;
}
// review.originalTags must be the exact snapshot that the user reviewed, not a refreshed baseline.
export async function sendOsmProductionTags(review,source=''){
 const osm={type:review?.osm?.type,id:String(review?.osm?.id??''),version:String(review?.osm?.version??'')};
 if(!['node','way','relation'].includes(osm.type)||!/^[1-9]\d*$/.test(osm.id)||!/^[1-9]\d*$/.test(osm.version))throw failure('review_required','本番OSMの対象・versionを確認し直してください。');
 const key=osm.type+'/'+osm.id;
 const originalTags=copyTags(review.originalTags),tags=copyTags(review.tags);
 if(same(originalTags,tags))throw failure('no_changes','変更されたOSMタグがありません。');
 // Use the already confirmed changes without recomputing or comparing them.
 if(!review.changes||typeof review.changes!=='object'||Array.isArray(review.changes))throw failure('review_required','確認済みの差分がありません。');
 const changes=Object.assign(Object.create(null),review.changes);
 let token;
 try{token=readOsmProductionToken();}catch(_){throw failure('auth_required','本番OSMでOAuth認証してください。');}
 let updateChangeset=null,closeWarning=null;
 try{
  const xml=await api.read('/'+key,status=>'本番OSMの取得失敗 HTTP '+status);
  const current=parseOsmElement(xml,osm.type,osm.id,'本番');
  // Geometry comes from the fetched element. The version and baseline must
  // remain those of the reviewed draft; OSM alone decides version conflicts.
  const item={...current,version:osm.version,tags:originalTags};
  const prepared=prepareOsmTagWrite(item,{osm,tags});
  // OSM PUT replaces the full tag set. Preserve server tags that were not
  // edited, including tags omitted from the map or local-only overlays.
  // Never adopt current.version: stale reviews are rejected by OSM.
  const submittedTags=Object.assign(Object.create(null),current.tags);
  for(const [name,value] of Object.entries(changes)){
   if(value===null)delete submittedTags[name];else submittedTags[name]=value;
  }
  prepared.tags=copyTags(submittedTags);
  const result=await writeReviewedOsmTags({api,origin:OSM_PRODUCTION.origin,item,prepared,source,token,
   onUpdateStart:id=>{updateChangeset=id;},
   onCloseError:error=>{closeWarning=String(error.message||error);}
  });
  return {...result,type:osm.type,id:osm.id,version:result.newVersion,changes,
  baseTags:copyTags(current.tags),tags:submittedTags,closeWarning};
 }catch(error){
  const status=error.status;
  if(status===401){forgetOsmProductionToken(token);throw failure('auth_required','本番OSMの認証が切れました。再認証してください。',{status});}
  if(status===409||status===412||status===404||status===410)throw failure('conflict','本番OSMの対象またはversionが変更されました。最新データを確認してください。',{status});
  if(updateChangeset&&(!status||status>=500)){
   const details={changesetId:updateChangeset,elementUrl:OSM_PRODUCTION.origin+'/'+key,changesetUrl:OSM_PRODUCTION.origin+'/changeset/'+updateChangeset,closeWarning};
   throw failure('uncertain','送信結果が不明です: '+String(error.message||error)+'。OSMの編集履歴を確認できます。同じ編集時versionで手動再送信できます。',{...details,status});
  }
  throw error;
 }
}

 // Kept separate from updates: creation is not idempotent.
export async function sendOsmProductionNode(review,{source='',onCreateStart}={}){
 const tags=copyTags(review?.tags);
 const payload=review?.payload;
 const expected=makeNodeCreatePayload(payload?.osm?.node,tags);
 if(JSON.stringify(expected)!==JSON.stringify(payload)||!Object.keys(tags).length)
  throw failure('review_required','新規nodeの確認データが不正です。');
 if(typeof onCreateStart!=='function')throw failure('review_required','二重登録防止の記録処理がありません。');
 let token;
 try{token=readOsmProductionToken();}catch(_){throw failure('auth_required','本番OSMでOAuth認証してください。');}
 const createApi=createOsmApi(OSM_PRODUCTION,{enableProductionWrites:true,enableNodeCreate:true});
 let started=null,closeWarning=null;
 try{
  const result=await createApi.withChangeset({comment:buildOsmChangeComment({},tags),source,token,onCloseError:error=>{closeWarning=String(error.message||error);}},async changesetId=>{
   const xml=makeNodeCreateXml(payload,changesetId);
   await onCreateStart(changesetId);
   started=changesetId;
   const id=await createApi.write('/node/create',xml,token);
   if(!/^[1-9]\d*$/.test(id))throw Error('新規node IDが取得できません。');
   return {type:'node',id,version:1,changesetId,elementUrl:OSM_PRODUCTION.origin+'/node/'+id,lat:payload.osm.node.lat,lon:payload.osm.node.lon,tags,changes:tags,baseTags:{}};
  });
  return {...result,closeWarning};
 }catch(error){
  if(error.status===401)forgetOsmProductionToken(token);
  if(started)throw failure('uncertain','新規登録の結果を変更セットで確認してください。二重登録防止のため再送信は禁止しています。',{changesetId:started,elementUrl:OSM_PRODUCTION.origin+'/changeset/'+started,status:error.status});
  throw error;
 }
}
