// Shared local-only OSM tag draft and confirmation logic.
// Never performs HTTP requests, writes to OSM, persists to storage, or claims a save.
const own=(value,key)=>Object.prototype.hasOwnProperty.call(value,key);

export function diffOsmTags(originalTags={},draftTags={}){
 const changes=Object.create(null);
 for(const key of new Set([...Object.keys(originalTags),...Object.keys(draftTags)])){
  if(own(originalTags,key)!==own(draftTags,key)||originalTags[key]!==draftTags[key])changes[key]=own(draftTags,key)?draftTags[key]:null;
 }
 return changes;
}
export function hasOsmTagChanges(originalTags={},draftTags={}){
 return Object.keys(diffOsmTags(originalTags,draftTags)).length>0;
}

export function buildOsmTagReview({osm,originalTags={},rows}={}){
 if(!osm||!['node','way','relation'].includes(osm.type)||!String(osm.id??'').trim())
  throw Error('OSM要素の情報が不正です。');
 if(!Array.isArray(rows))throw Error('タグ一覧が不正です。');
 const tags=Object.create(null);
 for(const row of rows){
  const key=String(row?.key??'').trim(),value=String(row?.value??'');
  if(!key){if(value.trim())throw Error('タグ名が空欄です');continue;}
  if(own(tags,key))throw Error('タグ名が重複しています: '+key);
  if(/[\u0000-\u001f=]/.test(key))throw Error('タグ名に使用できない文字が含まれています');
  tags[key]=value;
 }
 const changes=diffOsmTags(originalTags,tags);
 return {osm:{type:osm.type,id:String(osm.id),version:osm.version??null},tags,changes};
}

 // A coordinate-only review is a real edit even when the tag diff is empty.
 export function hasOsmReviewChanges(review){
  return Boolean(review&&(Object.keys(review.changes||{}).length||review.position));
 }
 export function withNodePositionReview(review,basePosition,position){
  if(review.osm.type!=='node'||!basePosition||!position||
     ![basePosition.lat,basePosition.lon,position.lat,position.lon].every(Number.isFinite)||
     Math.abs(basePosition.lat)>90||Math.abs(position.lat)>90||Math.abs(basePosition.lon)>180||Math.abs(position.lon)>180)
   throw Error('OSM node座標が不正です。');
  if(basePosition.lat===position.lat&&basePosition.lon===position.lon)return review;
  return {...review,basePosition:{lat:basePosition.lat,lon:basePosition.lon},position:{lat:position.lat,lon:position.lon}};
 }
