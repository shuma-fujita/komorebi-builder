// Builder owns all logo editing and authenticated writes. World owns schema and public data.
import {validLogoDomain,logoMappingKey,parseLogoMappings,parseEmission,getLogoMapping,displaySettings} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@229a2ff3fd23f60b8eb7e8b65df8b7797a3c3db6/komorebi3d/maps/logo-mappings.js?v=emission-settings-20261208';
const REPO_API='https://api.github.com/repos/shuma-fujita/komorebi-world';
const FILE='komorebi3d/maps/logo-mappings.json';
export const LOGO_PICKER_URL='https://shuma-fujita.github.io/chappy-devkit/logo-registry/index.html';
export const LOGO_PICKER_ORIGIN=new URL(LOGO_PICKER_URL).origin;
export function validLogoSelection(value){
 if(!value||typeof value!=='object'||value.type!=='logo-selected'||!validLogoDomain(value.domain))return false;
 if(value.version===1)return true; // Existing generic Picker messages stay valid.
 if(value.version!==2||!isPlain(value.logos)||
    Object.keys(value.logos).some(k=>!['horizontal','symbol'].includes(k)))return false;
 try{
  for(const type of ['horizontal','symbol']){
   if(!Object.hasOwn(value.logos,type))return false;
   displaySettings(value.logos,type);
  }
  return true;
 }catch{return false}
}
export function logoMappingScope(item){
 return logoMappingKey(item,'brand')?'brand':logoMappingKey(item,'name')?'name':'store';
}
const isPlain=value=>Boolean(value)&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;
const put=(map,key,value)=>Object.defineProperty(map,key,{value,enumerable:true,writable:true,configurable:true});
// Optional display is only supplied by the interactive editor Picker (v2).
// A legacy domain-only update preserves settings when the linked domain matches.
export function setLogoMapping(data,item,scope,domain,display=null){
 if(!['brand','name','store'].includes(scope))throw Error('設定範囲が不正です');
 const key=logoMappingKey(item,scope);
 if(!key)throw Error('この店舗には設定できる識別情報がありません');
 if(domain!==null&&!validLogoDomain(domain))throw Error('ドメインが不正です');
 const next=parseLogoMappings(data);
 let config=null;
 if(display!==null){
  if(!isPlain(display)||Object.keys(display).some(k=>!['horizontal','symbol'].includes(k)))
   throw Error('ロゴ表示設定が不正です');
  config={};
  for(const type of ['horizontal','symbol']){
   const value=displaySettings(display,type);
   if(value)config[type]=value;
  }
 }
 if(scope==='store'){
  if(domain===null)delete next.stores[key];
  else{
   const existing=Object.hasOwn(next.stores,key)?next.stores[key]:null;
   put(next.stores,key,{...(existing||{}),domain,...(config??{})});
  }
  return next;
 }
 const old=Object.hasOwn(next.logos,key)?next.logos[key]:null;
 if(domain===null){
  if(scope==='brand'||!old?.match.includes('brand'))delete next.logos[key];
  else put(next.logos,key,{...old,match:old.match.filter(kind=>kind!=='name')});
  return next;
 }
 if(old&&old.domain!==domain&&
    (scope==='name'&&old.match.includes('brand')||
     scope==='brand'&&!old.match.includes('brand')))
  throw Error('同じ名前のbrand/nameに別のロゴは設定できません。店舗個別設定を使用してください：'+key);
 const match=scope==='brand'?['brand','name']:
  old?.match.includes('brand')?['brand','name']:['name'];
 put(next.logos,key,{...(old||{}),domain,match,...(config??{})});
 return next;
}
export function setLogoEmission(data,item,scope,expectedDomain,emission){
 const next=parseLogoMappings(data),key=logoMappingKey(item,scope);
 if(!key||!validLogoDomain(expectedDomain)||getLogoMapping(next,item,scope)!==expectedDomain)
  throw Error('ロゴ紐付けが未設定または変更されています。再読み込みしてください');
 const entry=scope==='store'?next.stores[key]:next.logos[key];
 entry.emission=parseEmission(emission);
 return next;
}
function encodeBase64Unicode(str){
 const bytes=new TextEncoder().encode(str);let binary='';
 for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(binary);
}
export function saveLogoEmission(token,item,scope,domain,emission){
 const validated=parseEmission(emission);
 return updateLogoFile(token,item,scope,data=>setLogoEmission(data,item,scope,domain,validated),'Update logo emission');
}
export function saveLogoMapping(token,item,scope,domain,display=null){
 if(domain!==null&&!validLogoDomain(domain))throw Error('ドメインが不正です');
 return updateLogoFile(token,item,scope,data=>setLogoMapping(data,item,scope,domain,display),'Update logo mapping');
}
async function updateLogoFile(token,item,scope,mutate,message){
 const key=logoMappingKey(item,scope);
 if(!key)throw Error('設定対象が不正です');
 if(!token?.trim())throw Error('GitHub PATが必要です');
 const url=REPO_API+'/contents/'+FILE,headers={
  Accept:'application/vnd.github+json',Authorization:'Bearer '+token.trim(),
  'Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28'
 };
 // Always read the current main file before updating; GitHub verifies sha for conflicts.
 const current=await fetch(url+'?ref=main',{headers,cache:'no-store'});
 if(!current.ok)throw Error(current.status===401?'GitHub認証失敗 HTTP 401：PATの有効期限・入力内容を確認してください':current.status===403||current.status===404?'Worldへのアクセス権限を確認してください HTTP '+current.status:'GitHubの設定読み取りに失敗 HTTP '+current.status);
 const raw=await current.json();
 if(typeof raw.content!=='string'||typeof raw.sha!=='string')throw Error('GitHubファイル形式が不正です');
 const bytes=Uint8Array.from(atob(raw.content.replace(/\s/g,'')),ch=>ch.charCodeAt(0));
 const data=parseLogoMappings(JSON.parse(new TextDecoder().decode(bytes)));
 const updated=mutate(data);
 if(JSON.stringify(updated)===JSON.stringify(data))return data;
 const response=await fetch(url,{method:'PUT',headers,body:JSON.stringify({
  message:'common: '+message+' ('+scope+' '+key+')',
  sha:raw.sha,branch:'main',content:encodeBase64Unicode(JSON.stringify(updated,null,2)+'\n')
 })});
 if(!response.ok)throw Error(response.status===409?'GitHub mainが更新されました。再試行してください':response.status===401||response.status===403?'GitHub書き込み権限またはPATを確認してください':'GitHub保存失敗 HTTP '+response.status);
 return updated;
}
