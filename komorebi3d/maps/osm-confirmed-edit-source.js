// Select a verified OSM editing baseline, never a locally edited display element.
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const sameTags=(a,b)=>a&&b&&Object.keys(a).length===Object.keys(b).length&&Object.entries(a).every(([k,v])=>own(b,k)&&b[k]===v);
const positive=v=>Number.isSafeInteger(Number(v))&&Number(v)>0;
function confirmedTags(entry){
 if(!entry.baseTags||typeof entry.baseTags!=='object'||Array.isArray(entry.baseTags))return null;
 const tags=Object.assign(Object.create(null),entry.baseTags);
 for(const [k,v] of Object.entries(entry.changes||{})){if(v===null)delete tags[k];else tags[k]=v;}
 return tags;
}
export function resolveProductionEditSource(raw,entry,type,id){
 const matches=source=>source&&source.type===type&&String(source.id)===String(id);
 if(raw&&(!matches(raw)||!positive(raw.version)||raw.visible===false))return raw;
 if(!matches(entry)||!positive(entry.osmVersion)||!Number.isSafeInteger(entry.osmVersion))return raw??null;
 const version=entry.osmVersion;
 if(raw&&Number(raw.version)>=version)return raw;
 const tags=confirmedTags(entry);
 if(!tags)return null;
 // A confirmed creation has exact submitted coordinates and tags in the v3 record.
 if(type==='node'&&entry.operation==='create'){
  const {lat,lon}=entry.position||{};
  if(Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180)
   return {type,id:String(id),version,lat,lon,tags};
 }
 const confirmed=entry.confirmedSource;
 if(matches(confirmed)&&confirmed.version===version&&sameTags(confirmed.tags,tags))return {...confirmed,tags};
 // Recover a historical successful tag-only update only from its exact preceding version.
 // Never guess the geometry when the source predates that version.
 if(raw&&Number(raw.version)===version-1&&sameTags(raw.tags,entry.baseTags))
  return {...raw,version,tags};
 return null;
}
