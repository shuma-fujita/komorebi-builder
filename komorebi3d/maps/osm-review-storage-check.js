import {diffOsmTags} from './osm-tag-review.js?v=node-cleanup-20261227';
// Shared localStorage smoke-check controls; test and confirmed OSM edits
// now use the SAME key, release function and tag-change storage module.
// osmVersion=null is an unsent local review; this module does not send to OSM.
import {osmChangeStorageKey,listOsmChanges}
 from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@6575a61a9a88b68ad1aa5a172d520263ebd931db/komorebi3d/maps/osm-pending-changes.js?v=osm-base-changes-20261206';
import {saveEditorOsmChange,releaseEditorOsmChange,readEditorOsmChange} from './osm-edit-storage.js?v=confirmed-save-20261227';
const samePoint=(a,b)=>Boolean(a&&b&&Number.isFinite(a.lat)&&Number.isFinite(a.lon)&&a.lat===b.lat&&a.lon===b.lon);
const reviewKey=review=>osmChangeStorageKey(review?.osm?.type,review?.osm?.id);
function testPayload(review){
 const key=reviewKey(review);
 const previous=getOsmReviewStorageCheck(review.osm.type,review.osm.id);
 const current=review?.changes;
 if(!current||typeof current!=='object'||Array.isArray(current))
  throw Error('保存する変更内容が不正です。');
 if(previous?.osmVersion!==null&&previous?.osmVersion!==undefined)
  throw Error('本番OSM送信済みの反映待ちデータがあるため、動作確認で上書きできません。');
 const sourceVersion=Number(review.osm.version);
 if(!Number.isSafeInteger(sourceVersion)||sourceVersion<1||sourceVersion>=Number.MAX_SAFE_INTEGER)throw Error('元OSM versionがありません。');
 const releaseVersion=sourceVersion+1;
 const baseTags=previous?.baseTags||review.originalTags||null;
 const tags=review.tags;
 if(!baseTags||!tags)throw Error('編集前後のタグ一覧がありません。');
 const changes=diffOsmTags(baseTags,tags);
 const position=review.position,basePosition=review.basePosition;
 if((position||basePosition)&&(!samePoint(position,review.updateSnapshot?.position)||!samePoint(basePosition,review.updateSnapshot?.basePosition)||samePoint(position,basePosition)||(previous?.basePosition&&!samePoint(previous.basePosition,basePosition))))throw Error('座標変更の確認をやり直してください。');
 if(!Object.keys(changes).length&&!position)throw Error('保存する変更がありません。');
 return {key,record:{type:review.osm.type,id:String(review.osm.id),
  osmVersion:null,releaseVersion,changes,baseTags,...(position?{position,basePosition}:{})}};
}
export function getOsmReviewStorageCheck(type,id){
 return readEditorOsmChange(type,id);
}
export function getAllOsmReviewStorageChecks({onWarning}={}){
 return listOsmChanges({onWarning});
}
export function saveOsmReviewStorageCheck(review){
 const {record,key}=testPayload(review);
 const result=saveEditorOsmChange(record);
 if(record.position&&(!result.entry?.position||result.entry.position.lat!==record.position.lat||result.entry.position.lon!==record.position.lon))throw Error('座標保存の対応版Worldが必要です。');
 if(!result.persisted)throw Error('保存内容を読み取れません。');
 return result.key;
}
export function releaseOsmReviewStorageCheck(review){
 return releaseEditorOsmChange(review.osm.type,review.osm.id).key;
}
// Insert at the TOP of the confirmation UI. getReview returns only a
// currently displayed draft, never a production save-success callback.
export function prependOsmReviewStorageCheck(reviewPanel,{getReview,onChange,saveReview=saveOsmReviewStorageCheck,releaseReview=releaseOsmReviewStorageCheck,draftNode=false}={}){
 if(typeof getReview!=='function')throw Error('確認データの取得処理がありません。');
 const section=document.createElement('section');
 section.className='komo-review-storage-check';
 section.style.cssText='padding:10px 9px;margin:0 0 13px;background:rgba(255,176,68,.08);border:1px solid rgba(255,189,98,.65);border-radius:11px;';
 const heading=document.createElement('strong');
 heading.textContent='動作確認用｜localStorage';
 heading.style.cssText='display:block;margin:0 0 8px;color:#ffdf9d;font:700 12px/1.5 system-ui,-apple-system,sans-serif;';
 const buttons=document.createElement('div');
 buttons.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;';
 const makeButton=(text)=>{
  const button=document.createElement('button');button.type='button';button.textContent=text;
  button.style.cssText='min-width:0;min-height:49px;padding:9px 6px;border:1.5px solid #ffbd62;border-radius:9px;background:#483822;color:#ffe4ae;font:700 12px/1.35 system-ui,-apple-system,sans-serif;white-space:normal;overflow-wrap:anywhere;touch-action:manipulation;cursor:pointer;';
  return button;
 };
 const save=makeButton('ローカルストレージに保存');
 const release=makeButton(draftNode?'ローカルストレージから削除':'ローカルストレージ開放');
 const status=document.createElement('p');
 status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 status.style.cssText='min-height:1em;margin:8px 0 0;color:#ffd08a;font:11px/1.5 system-ui,-apple-system,sans-serif;overflow-wrap:anywhere;';
 const help=document.createElement('p');
 help.style.cssText='margin:7px 0 0;color:#b8cabe;font:10px/1.5 system-ui,-apple-system,sans-serif;';
 help.textContent=draftNode?'仮nodeの位置とタグを端末に保存します。削除すると保存済みの仮nodeを取り除きます。本番OSMには送信しません。':'新2kmの3Dへ一時反映します。保存・開放は動作確認専用で、本番OSMへの送信や正式なGeofabrik反映待ち記録にはなりません。';
 const invoke=(action,kind,okText)=>{
  let review;
  try{
   review=getReview();
   action(review);
  }catch(error){
   status.textContent='⚠ '+String(error?.message||error);
   status.style.color='#ffd08a';
   return;
  }
  status.style.color='#d0f6c7';
  status.textContent=okText;
  if(typeof onChange==='function'){
   try{
    const scene=onChange({kind,review});
    if(scene?.applied===false){
     status.style.color='#ffd08a';
     status.textContent=okText+' 3D反映は保留：'+String(scene.reason||'地図の読み込み待ち');
    }else if(scene?.applied===true)status.textContent=okText+' 3Dにも反映しました。';
   }catch(error){
    status.style.color='#ffd08a';
    status.textContent=okText+' ただし3D反映に失敗：'+String(error?.message||error);
   }
  }
 };
 save.addEventListener('click',()=>invoke(saveReview,'save','✅ 動作確認用データをlocalStorageへ保存しました。'));
 release.addEventListener('click',()=>invoke(releaseReview,'release','✅ 動作確認用データをlocalStorageから開放しました。'));
 buttons.append(save,release);
 section.append(heading,buttons,status,help);
 reviewPanel.prepend(section);
 return {section,clearStatus(){status.textContent='';}};
}
