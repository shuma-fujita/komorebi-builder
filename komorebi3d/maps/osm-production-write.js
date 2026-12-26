// Production writer. Only reviewed changes are applied to the OSM element.
import {OSM_PRODUCTION} from './osm-environments.js?v=osm-production-only-20261219';
import {createOsmApi} from './osm-api.js?v=xml-review-20261225';
import {readOsmProductionToken,forgetOsmProductionToken} from './osm-production-auth.js?v=oauth-trace-20261226';
import {makeNodeCreatePayload,makeNodeCreateXml,buildOsmChangeComment,makeElementUpdatePreview,normalizeReviewedNodePosition} from './osm-xml.js?v=xml-review-20261225';
import {prepareOsmTagWrite} from './osm-tag-writer.js?v=xml-review-20261225';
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
function reviewedUpdateTarget(review){
 const osm={type:review?.osm?.type,id:String(review?.osm?.id??''),version:String(review?.osm?.version??'')};
 if(!['node','way','relation'].includes(osm.type)||!/^[1-9]\d*$/.test(osm.id)||!/^[1-9]\d*$/.test(osm.version))throw failure('review_required','本番OSMの対象・versionを確認し直してください。');
 return osm;
}
function reviewedChanges(review){
 if(!review.changes||typeof review.changes!=='object'||Array.isArray(review.changes))throw failure('review_required','確認済みの差分がありません。');
 return Object.assign(Object.create(null),review.changes);
}
// Build a faithful update from original map metadata; never request the OSM API.
function sourceElement(osm,source){
 if(!source)
  throw failure('review_required','地図原本・本番送信済みの確定OSM情報から編集元を取得できません。');
 if(source.type!==osm.type||String(source.id)!==osm.id)
  throw failure('review_required','編集対象と元OSM情報の種別・IDが一致しません。');
 if(String(source.version)!==osm.version)
  throw failure('review_required','元OSM情報のversionが一致しません（編集: '+osm.version+' / 元情報: '+String(source.version??'なし')+'）。');
 // Current extracts may omit visible; an explicit deletion is never editable.
 if(source.visible===false)throw failure('review_required','削除済みのOSM要素は編集できません。');
 if(source.visible!==undefined&&source.visible!==true)throw failure('review_required','元OSM要素のvisibleが不正です。');
 const original=copyTags(source.tags),element=document.createElement(osm.type);
 element.setAttribute('id',osm.id);
 if(source.visible===true)element.setAttribute('visible','true');
 if(osm.type==='node'){
  if(!Number.isFinite(source.lat)||!Number.isFinite(source.lon)||Math.abs(source.lat)>90||Math.abs(source.lon)>180)
   throw failure('review_required','元nodeの座標がありません。');
  element.setAttribute('lat',String(source.lat));element.setAttribute('lon',String(source.lon));
 }else if(osm.type==='way'){
  if(!Array.isArray(source.nodes)||source.nodes.length<2||source.nodes.some(ref=>!/^[1-9]\d*$/.test(String(ref))))
   throw failure('review_required','元wayの構成node IDがありません。');
  for(const ref of source.nodes){const nd=document.createElement('nd');nd.setAttribute('ref',String(ref));element.appendChild(nd);}
 }else{
  if(!Array.isArray(source.members)||source.members.some(m=>!['node','way','relation'].includes(m?.type)||
    !/^[1-9]\d*$/.test(String(m.ref))||typeof m.role!=='string'))
   throw failure('review_required','元relationのmemberがありません。');
  for(const m of source.members){const member=document.createElement('member');member.setAttribute('type',m.type);
   member.setAttribute('ref',String(m.ref));member.setAttribute('role',m.role);element.appendChild(member);}
 }
 return {type:osm.type,id:osm.id,version:osm.version,tags:original,element};
}
export function readOsmUpdatePreview(review,source){
 const osm=reviewedUpdateTarget(review),changes=reviewedChanges(review);
 const current=sourceElement(osm,source),base=copyTags(review.originalTags);
 if(!same(current.tags,base))throw failure('review_required','編集元タグと元OSMタグが一致しません。再確認してください。');
 const tags=copyTags(current.tags);
 for(const [name,value] of Object.entries(changes)){if(value===null)delete tags[name];else tags[name]=value;}
 if(review.position){
  if(osm.type!=='node'||!review.basePosition||review.basePosition.lat!==source.lat||review.basePosition.lon!==source.lon)
   throw failure('review_required','編集元座標と元OSM座標が一致しません。');
  const point=normalizeReviewedNodePosition(review.position);
  if(point.lat!==review.position.lat||point.lon!==review.position.lon)throw failure('review_required','確認済み座標が不正です。');
  current.element.setAttribute('lat',String(point.lat));current.element.setAttribute('lon',String(point.lon));
 }
 const preview=makeElementUpdatePreview(current,tags);
 const prepared=Object.freeze({type:osm.type,id:osm.id,version:osm.version,xml:preview.xml,
  baseTags:Object.freeze(copyTags(current.tags)),tags:Object.freeze(tags),changes:Object.freeze(changes),...(review.position?{basePosition:Object.freeze({...review.basePosition}),position:Object.freeze({...review.position})}:{})});
 return {...preview,prepared};
}
// Capture the exact geometry from the reviewed XML after a successful PUT.
function confirmedUpdateSource(element,osm,newVersion,tags){
 const source={type:osm.type,id:osm.id,version:Number(newVersion),tags};
 if(element.getAttribute('visible')==='true')source.visible=true;
 if(osm.type==='node'){source.lat=Number(element.getAttribute('lat'));source.lon=Number(element.getAttribute('lon'));}
 else if(osm.type==='way')source.nodes=Array.from(element.children).filter(e=>e.tagName==='nd').map(e=>e.getAttribute('ref'));
 else source.members=Array.from(element.children).filter(e=>e.tagName==='member').map(e=>({type:e.getAttribute('type'),ref:e.getAttribute('ref'),role:e.getAttribute('role')}));
 return source;
}
// review.originalTags must be the exact snapshot that the user reviewed, not a refreshed baseline.
export function validateReviewedOsmUpdate(review){
 const osm=reviewedUpdateTarget(review);
 const originalTags=copyTags(review.originalTags),tags=copyTags(review.tags);
 const changes=reviewedChanges(review);
 const snapshot=review.updateSnapshot;
 if(!snapshot||snapshot.type!==osm.type||snapshot.id!==osm.id||snapshot.version!==osm.version||
    typeof snapshot.xml!=='string'||!snapshot.changes||!same(snapshot.changes,changes))
  throw failure('review_required','送信内容を確認し直してください。');
 const baseTags=copyTags(snapshot.baseTags),submittedTags=copyTags(snapshot.tags);
 if(!same(baseTags,originalTags)||!same(submittedTags,tags))throw failure('review_required','確認済みタグと送信内容が一致しません。');
 const expected=Object.create(null);
 for(const k of new Set([...Object.keys(originalTags),...Object.keys(tags)]))if(originalTags[k]!==tags[k])expected[k]=own(tags,k)?tags[k]:null;
 if(!same(expected,changes))throw failure('review_required','確認済みタグ差分が一致しません。');
 const point=review.position,basePoint=review.basePosition;
 const samePoint=(a,b)=>Boolean(a&&b&&Number.isFinite(a.lat)&&Number.isFinite(a.lon)&&a.lat===b.lat&&a.lon===b.lon);
 if(point||basePoint||snapshot.position||snapshot.basePosition){
  if(osm.type!=='node'||!samePoint(point,snapshot.position)||!samePoint(basePoint,snapshot.basePosition)||samePoint(point,basePoint)||Math.abs(basePoint.lat)>90||Math.abs(basePoint.lon)>180||!samePoint(point,normalizeReviewedNodePosition(point)))throw failure('review_required','確認済み座標差分が一致しません。');
 }
 const item={...osm,tags:originalTags};
 const prepared=prepareOsmTagWrite(item,{osm,tags,position:point,basePosition:basePoint});
 // Parse only the frozen, reviewed XML. Never fetch or replace its version.
 const document=new DOMParser().parseFromString(snapshot.xml,'application/xml');
 const element=document.documentElement?.firstElementChild;
 if(document.querySelector('parsererror')||document.documentElement?.tagName!=='osm'||
    element?.tagName!==osm.type||element.getAttribute('id')!==osm.id||
    element.getAttribute('version')!==osm.version||element.getAttribute('changeset')!=='')
  throw failure('review_required','確認済みXMLが不正です。');
 const xmlTags=Object.create(null);
 for(const child of element.children)if(child.tagName==='tag'){const k=child.getAttribute('k');if(!k||own(xmlTags,k))throw failure('review_required','確認済みXMLのタグが不正です。');xmlTags[k]=child.getAttribute('v');}
 if(!same(xmlTags,submittedTags))throw failure('review_required','確認済みXMLのタグが一致しません。');
 if(point&&(!element.hasAttribute('lat')||!element.hasAttribute('lon')||Number(element.getAttribute('lat'))!==point.lat||Number(element.getAttribute('lon'))!==point.lon))throw failure('review_required','確認済みXMLの座標が一致しません。');
 return {osm,changes,baseTags,submittedTags,prepared,document,element,...(point?{position:point,basePosition:basePoint}:{})};
}
export async function sendOsmProductionTags(review,source=''){
 // Keep actual coordinate PUT disabled until confirmed persistence and OAuth resume are connected.
 if(review?.position||review?.updateSnapshot?.position)throw failure('review_required','座標変更の本番送信はまだ利用できません。');
 const {osm,changes,baseTags,submittedTags,prepared,document,element,position,basePosition}=validateReviewedOsmUpdate(review);
 const key=osm.type+'/'+osm.id;
 let token;
 try{token=readOsmProductionToken();}catch(_){throw failure('auth_required','本番OSMでOAuth認証してください。');}
 let updateChangeset=null,closeWarning=null;
 try{
  const result=await api.withChangeset({comment:prepared.comment,source,token,
   onCloseError:error=>{closeWarning=String(error.message||error);}
  },async changesetId=>{
   element.setAttribute('changeset',changesetId);
   const xml=new XMLSerializer().serializeToString(document);
   updateChangeset=changesetId;
   const newVersion=await api.write('/'+key,xml,token);
   return {changesetId,newVersion,elementUrl:OSM_PRODUCTION.origin+'/'+key};
  });
  return {...result,type:osm.type,id:osm.id,version:result.newVersion,changes,
  baseTags,tags:submittedTags,...(position?{position,basePosition}:{}),confirmedSource:confirmedUpdateSource(element,osm,result.newVersion,submittedTags),closeWarning};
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
   return {type:'node',id,version:1,changesetId,elementUrl:OSM_PRODUCTION.origin+'/node/'+id,lat:payload.osm.node.lat,lon:payload.osm.node.lon,tags,changes:tags,baseTags:{},confirmedSource:{type:'node',id,version:1,lat:payload.osm.node.lat,lon:payload.osm.node.lon,tags}};
  });
  return {...result,closeWarning};
 }catch(error){
  if(error.status===401)forgetOsmProductionToken(token);
  if(started)throw failure('uncertain','新規登録の結果を変更セットで確認してください。二重登録防止のため再送信は禁止しています。',{changesetId:started,elementUrl:OSM_PRODUCTION.origin+'/changeset/'+started,status:error.status});
  throw error;
 }
}
