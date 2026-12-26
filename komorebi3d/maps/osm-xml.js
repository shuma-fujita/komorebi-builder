// Shared XML and changeset metadata helpers. No network access.
import {buildOsmChangesetTags,OSM_CHANGESET_CREATED_BY} from './osm-changeset-tags.js?v=komorebi-builder-20261122';
export function parseOsmElement(xml,type,id,label='OSM'){
 const doc=new DOMParser().parseFromString(xml,'application/xml');
 if(doc.querySelector('parsererror'))throw Error('OSMから受信したXMLの解析に失敗しました。');
 const root=doc.documentElement,element=root?.querySelector(type);
 if(root?.tagName!=='osm'||!element||element.getAttribute('id')!==String(id))throw Error('指定した'+label+'要素が見つかりません。');
 const version=element.getAttribute('version');
 if(!version)throw Error(label+'要素のversionが取得できません。');
 const tags=Object.create(null);
 for(const tag of element.children)if(tag.tagName==='tag')tags[tag.getAttribute('k')]=tag.getAttribute('v');
 return {type,id:String(id),version,tags,element};
}
// Generate a changeset comment from actual tag differences; no user-facing comment UI.
export function buildOsmChangeComment(before,after,{basePosition,position}={}){
 const oldTags=before||{},newTags=after||{};
 const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
 const actions=[];
 for(const key of new Set([...Object.keys(oldTags),...Object.keys(newTags)])){
  const was=own(oldTags,key),now=own(newTags,key);
  if(was&&now&&String(oldTags[key])===String(newTags[key]))continue;
  if(!was&&now)actions.push({verb:'add',detail:key+' : '+String(newTags[key])});
  else if(was&&!now)actions.push({verb:'delete',detail:key});
  else if(was&&now)actions.push({verb:'update',detail:key+' : '+String(oldTags[key])+' → '+String(newTags[key])});
 }
 if(position){
  const next=normalizeReviewedNodePosition(position);
  if(!basePosition||![basePosition.lat,basePosition.lon].every(Number.isFinite)||Math.abs(basePosition.lat)>90||Math.abs(basePosition.lon)>180||next.lat!==position.lat||next.lon!==position.lon)throw Error('座標差分が不正です。');
  if(basePosition.lat!==next.lat||basePosition.lon!==next.lon)actions.push({verb:'update',detail:'position : '+basePosition.lat+','+basePosition.lon+' → '+next.lat+','+next.lon});
 }
 if(!actions.length)throw Error('変更されたOSMタグがありません。');
 const width=actions.length===1?0:Math.max(...actions.map(a=>a.verb.length));
 return actions.map(a=>(width?a.verb.padEnd(width,' '):a.verb)+' - '+a.detail).join('\n');
}
export function makeChangesetXml(comment,source=''){
 const doc=document.implementation.createDocument(null,'osm',null);
 doc.documentElement.setAttribute('version','0.6');
 const changeset=doc.createElement('changeset');doc.documentElement.appendChild(changeset);
 for(const [key,value] of Object.entries(buildOsmChangesetTags(comment,source))){
  const tag=doc.createElement('tag');tag.setAttribute('k',key);tag.setAttribute('v',value);changeset.appendChild(tag);
 }
 return new XMLSerializer().serializeToString(doc);
}
function makeElementDocument(item,changesetId,tags){
 const doc=document.implementation.createDocument(null,'osm',null);doc.documentElement.setAttribute('version','0.6');
 doc.documentElement.setAttribute('generator',OSM_CHANGESET_CREATED_BY);
 const element=doc.createElement(item.type);
 for(const key of ['id','lat','lon','visible']){
  const value=item.element.getAttribute(key);if(value!=null)element.setAttribute(key,value);
 }
 element.setAttribute('version',String(item.version));
 element.setAttribute('changeset',changesetId);
 for(const child of item.element.children){
  if(!['nd','member'].includes(child.tagName))continue;
  const clone=doc.importNode(child,true);
  element.appendChild(clone);
 }
 for(const [key,value] of Object.entries(tags)){
  const tag=doc.createElement('tag');tag.setAttribute('k',key);tag.setAttribute('v',String(value));element.appendChild(tag);
 }
 doc.documentElement.appendChild(element);
 return doc;
}
export function makeElementXmlWithTags(item,changesetId,tags){
 return new XMLSerializer().serializeToString(makeElementDocument(item,changesetId,tags));
}

// Derive the update review from the same XML builder used by the actual PUT.
// Only the changeset is unresolved until the user sends.
export function makeElementUpdatePreview(item,tags){
 const doc=makeElementDocument(item,'',tags);
 const root=doc.documentElement,element=root.firstElementChild;
 const attributes=node=>Object.fromEntries(Array.from(node.attributes,a=>[a.name,a.value]));
 const data=attributes(element);
 for(const key of ['lat','lon','version']){
  if(Object.hasOwn(data,key)&&data[key]!==''&&Number.isFinite(Number(data[key]))&&
     (key!=='version'||Number.isSafeInteger(Number(data[key]))))data[key]=Number(data[key]);
 }
 if(data.visible==='true'||data.visible==='false')data.visible=data.visible==='true';
 data.changeset=null;
 for(const type of ['nd','member']){
  const children=Array.from(element.children).filter(child=>child.tagName===type);
  if(children.length)data[type]=children.map(attributes);
 }
 data.tag=Array.from(element.children).filter(child=>child.tagName==='tag').map(child=>({k:child.getAttribute('k'),v:child.getAttribute('v')}));
 return {xml:new XMLSerializer().serializeToString(doc),payload:{osm:{...attributes(root),[element.tagName]:data}}};
}

// Presentation only: OSM tag keys are unique. Keep the transmission data intact.
export function formatOsmReviewJson(payload){
 const osm=payload.osm,type=['node','way','relation'].find(key=>Object.hasOwn(osm,key));
 if(!type||!Array.isArray(osm[type].tag))throw Error('OSM確認データが不正です。');
 return JSON.stringify({osm:{...osm,[type]:{...osm[type],tag:Object.fromEntries(osm[type].tag.map(({k,v})=>[k,v]))}}},null,2);
}

 // New-node payload is the single source for both JSON review and XML serialization.
export function normalizeReviewedNodePosition(coordinates){
 const {lat,lon}=coordinates||{};
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error('OSM緯度・経度が不正です。');
 return {lat:Number(lat.toFixed(7)),lon:Number(lon.toFixed(7))};
}
export function makeNodeCreatePayload(coordinates,tags){
 const position=normalizeReviewedNodePosition(coordinates);
 const tag=Object.entries(tags).map(([k,v])=>{
  if(!k||typeof v!=='string'||/[\u0000-\u001f=]/.test(k)||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/.test(v))throw Error('OSMタグが不正です。');
  return {k,v};
 });
 return {osm:{version:'0.6',generator:OSM_CHANGESET_CREATED_BY,node:{...position,changeset:null,tag}}};
}
export function makeNodeCreateXml(payload,changesetId){
 if(!/^[1-9]\d*$/.test(String(changesetId)))throw Error('変更セットIDが不正です。');
 const {osm}=payload;
 const doc=document.implementation.createDocument(null,'osm',null);
 doc.documentElement.setAttribute('version',osm.version);
 doc.documentElement.setAttribute('generator',osm.generator);
 const node=doc.createElement('node');
 for(const key of ['lat','lon'])node.setAttribute(key,String(osm.node[key]));
 node.setAttribute('changeset',String(changesetId));
 for(const {k,v} of osm.node.tag){const tag=doc.createElement('tag');tag.setAttribute('k',k);tag.setAttribute('v',v);node.appendChild(tag);}
 doc.documentElement.appendChild(node);
 return new XMLSerializer().serializeToString(doc);
}
