import assert from 'node:assert/strict';
import {loadPublicLogoMappings,resolveLogoMapping} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@b8a781b6c23b21ca8041b6512d14933a8e2dddd1/komorebi3d/maps/logo-mappings.js?v=emission-settings-20261208';
import {saveLogoMapping,validLogoSelection,setLogoMapping} from '../komorebi3d/maps/logo-mapping-writer.js';

const file='komorebi3d/maps/logo-mappings.json';
const publicUrl='https://raw.githubusercontent.com/shuma-fujita/komorebi-world/main/'+file;
const apiUrl='https://api.github.com/repos/shuma-fujita/komorebi-world/contents/'+file;
const emission={enabled:true,mode:'logo',color:'original',intensity:1.5};
const data={version:3,logos:{Existing:{domain:'existing.example',match:['brand','name'],emission},'New Brand':{domain:'new.example',match:['brand','name'],emission}},stores:{},tags:{'amenity=post_office':{domain:'post.japanpost.jp',horizontal:{background:'#CC0000',reversed:false}}}};
const item={tags:{brand:'New Brand',name:'New Branch'},osmType:'node',osmId:123};
const unrelated={tags:{brand:'Another Brand',name:'Other Branch'},osmType:'node',osmId:456};
const display={horizontal:{background:'auto',reversed:false},symbol:{background:'#FFFFFF',reversed:false}};
let stored=structuredClone(data),calls=[];
const originalFetch=globalThis.fetch;
globalThis.fetch=async (input,options={})=>{
 const url=String(input),method=options.method||'GET';
 calls.push({url,method});
 if(url.startsWith(publicUrl+'?t=')){
  assert.equal(method,'GET');assert.equal(options.cache,'no-store');assert.equal(options.headers,undefined);
  return {ok:true,json:async()=>structuredClone(stored)};
 }
 assert.equal(options.headers?.Authorization,'Bearer test-token');
 if(method==='GET'){
  assert.equal(url,apiUrl+'?ref=main');
  return {ok:true,json:async()=>({sha:'fixture-blob',content:Buffer.from(JSON.stringify(stored)).toString('base64')})};
 }
 assert.equal(method,'PUT');assert.equal(url,apiUrl);
 const body=JSON.parse(options.body);
 assert.equal(body.branch,'main');assert.equal(body.sha,'fixture-blob');
 stored=JSON.parse(Buffer.from(body.content,'base64').toString('utf8'));
 return {ok:true};
};
try{
 assert.deepEqual(await loadPublicLogoMappings(),data);
 assert.equal(validLogoSelection({type:'logo-selected',version:2,domain:'new.example',logos:display}),true);
 const updated=await saveLogoMapping('test-token',item,'brand','new.example',display);
 assert.equal(resolveLogoMapping(updated,item),'new.example');
 assert.equal(resolveLogoMapping(updated,unrelated),'');
 assert.deepEqual(updated.logos.Existing,data.logos.Existing);
 assert.deepEqual(updated.tags,data.tags);
 assert.equal(resolveLogoMapping(updated,{tags:{amenity:'post_office'}}),'post.japanpost.jp');
 assert.deepEqual(updated.logos['New Brand'].horizontal,display.horizontal);
 assert.deepEqual(updated.logos['New Brand'].emission,emission);
 assert.deepEqual(await loadPublicLogoMappings(),updated);
 assert.deepEqual(calls.map(c=>c.method),['GET','GET','PUT','GET']);
 const prior=calls.length;
 await saveLogoMapping('test-token',item,'brand','new.example',display);
 assert.deepEqual(calls.slice(prior).map(c=>c.method),['GET']);
 const hidden=await saveLogoMapping('test-token',item,'store',false);
 assert.deepEqual(hidden.stores['node/123'],{hidden:true});
 assert.equal(resolveLogoMapping(hidden,item),'');
 assert.throws(()=>setLogoMapping(hidden,item,'brand',false));
 const restored=await saveLogoMapping('test-token',item,'store',null);
 assert.equal(resolveLogoMapping(restored,item),'new.example');
 const custom=setLogoMapping(hidden,item,'store','custom.example',display);
 assert.equal(custom.stores['node/123'].hidden,undefined);
 assert.equal(resolveLogoMapping(custom,item),'custom.example');
 console.log('World main logo mapping read, write, manual emission and unrelated mapping preservation PASS');
}finally{globalThis.fetch=originalFetch;}
