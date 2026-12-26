// Select a verified OSM editing baseline, never a locally edited display element.
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const sameTags=(a,b)=>a&&b&&Object.keys(a).length===Object.keys(b).length&&Object.entries(a).every(([k,v])=>own(b,k)&&b[k]===v);
const positive=v=>/^[1-9]\d*$/.test(String(v))&&Number.isSafeInteger(Number(v));
const validPosition=({lat,lon}={})=>Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180;
const validVisible=source=>source.visible===undefined||source.visible===true;
function completeSource(source,type){
 if(!source||!positive(source.version)||!validVisible(source)||!source.tags||typeof source.tags!=='object'||Array.isArray(source.tags)||Object.entries(source.tags).some(([k,v])=>!k||/[\u0000-\u001f=]/.test(k)||typeof v!=='string'))return false;
 if(type==='node')return validPosition(source);
 if(type==='way')return Array.isArray(source.nodes)&&source.nodes.length>=2&&source.nodes.every(positive);
 return type==='relation'&&Array.isArray(source.members)&&source.members.every(m=>['node','way','relation'].includes(m?.type)&&positive(m.ref)&&typeof m.role==='string');
}
function confirmedTags(entry){
 if(!entry.baseTags||typeof entry.baseTags!=='object'||Array.isArray(entry.baseTags))return null;
 const tags=Object.assign(Object.create(null),entry.baseTags);
 for(const [k,v] of Object.entries(entry.changes||{})){if(v===null)delete tags[k];else tags[k]=v;}
 return tags;
}
export function resolveProductionEditSource(raw,entry,type,id){
 const matches=source=>source&&source.type===type&&String(source.id)===String(id);
 // Never bypass explicit deletion, invalid visibility or a mismatched identity.
 if(raw&&(!matches(raw)||!validVisible(raw)))return raw;
 if(!matches(entry)||!positive(entry.osmVersion)||!Number.isSafeInteger(entry.osmVersion))return raw??null;
 const version=entry.osmVersion;
 const rawVersion=raw&&positive(raw.version)?Number(raw.version):null;
 // A newer extract always takes precedence, even when incomplete: do not
 // silently fall back to an older version. Equal complete sources are valid.
 if(rawVersion!==null&&(rawVersion>version||rawVersion===version&&completeSource(raw,type)))return raw;
 const tags=confirmedTags(entry);
 if(!tags)return rawVersion===version?raw:null;
 const confirmed=entry.confirmedSource;
 if(matches(confirmed)&&confirmed.version===version&&completeSource(confirmed,type)&&sameTags(confirmed.tags,tags))return {...confirmed,tags};
 // A confirmed creation has exact submitted coordinates and tags in the v3 record.
 if(type==='node'&&entry.operation==='create'&&validPosition(entry.position??{})){
  const {lat,lon}=entry.position;
  const source={type,id:String(id),version,lat,lon,tags};
  if(completeSource(source,type))return source;
 }
 // Recover a historical successful tag-only update only from its exact preceding version.
 // Never guess the geometry when the source predates that version.
 if(rawVersion===version-1&&completeSource(raw,type)&&sameTags(raw.tags,entry.baseTags))
  return {...raw,version,tags};
 return rawVersion===version?raw:null;
}
