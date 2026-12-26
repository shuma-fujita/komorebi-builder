// Temporary one-off recovery for the pre-v3 GU record. Remove after device verification.
export function buildGuRecovery(official,legacy,receipts){
 const id='14520886401',changeset='193781396';
 const tags={name:'GU',level:'4',brand:'GU','brand:wikidata':'Q5512642'};
 const same=(a,b)=>a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).length===Object.keys(b).length&&Object.entries(b).every(([k,v])=>Object.hasOwn(a,k)&&a[k]===v);
 if(!legacy||legacy.type!=='node'||String(legacy.id)!==id||legacy.osmVersion!==1||!same(legacy.baseTags,{})||!same(legacy.changes,tags))throw Error('旧v2のGU確定情報が一致しません。');
 const matches=receipts.filter(d=>d?.draftNode===true&&d.osmType==='node'&&String(d.createAttempt?.officialId)===id);
 if(matches.length!==1||String(matches[0].createAttempt.changesetId)!==changeset||!same(matches[0].tags,tags))throw Error('旧v1のGU登録情報が一致しません。');
 if(!official||official.type!=='node'||String(official.id)!==id)throw Error('OSM原本の種別・IDが一致しません。');
 if(official.version!==1)throw Error('OSM原本のversionが一致しません（取得: '+String(official.version??'なし')+' / 期待: 1）。');
 if(String(official.changeset)!==changeset)throw Error('OSM原本のchangesetが一致しません（取得: '+String(official.changeset??'なし')+'）。');
 if(official.visible!==undefined&&official.visible!==true)throw Error('OSM原本のvisibleが不正または削除済みです。');
 if(!same(official.tags,tags))throw Error('OSM原本のタグが登録時と一致しません：'+JSON.stringify(official.tags??null));
 const {lat,lon}=official;
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error('OSM原本の座標が不正です。');
 return {type:'node',id,operation:'create',osmVersion:1,position:{lat,lon},baseTags:{},changes:{...tags},confirmedSource:{type:'node',id,version:1,...(official.visible===true?{visible:true}:{}),lat,lon,tags:{...tags}}};
}
