import assert from 'node:assert/strict';
import {resolveSavedOverlay,createSavedOverlayBridge} from '../komorebi3d/maps/saved-overlay-bridge.js';
const base={name:'元',level:'1'},state={baseTags:base,tags:base,version:3};
assert.deepEqual(resolveSavedOverlay(state,{osmVersion:null,changes:{name:'新',level:null}}),{tags:{name:'新'},version:3});
assert.deepEqual(resolveSavedOverlay({...state,tags:{name:'新'}},null),{tags:base,version:3});
assert.deepEqual(resolveSavedOverlay(state,null),{applied:true,noop:true});
assert.equal(resolveSavedOverlay(state,{osmVersion:2,changes:{name:'古'}}).applied,false);
let request;const bridge=createSavedOverlayBridge({applyElementChange:r=>{request=r;return {applied:true};}});
assert.deepEqual(bridge.notify({type:'node',id:123}),{applied:true});assert.equal(request.source,'new');assert.equal(Object.hasOwn(request,'tileId'),false);assert.equal(request.id,'123');assert.equal(typeof request.resolve,'function');
console.log('Saved overlay bridge checks PASS');

assert.deepEqual(resolveSavedOverlay(state,{osmVersion:4,changes:{name:'新'},confirmedSource:{tags:{name:'確定',shop:'clothes'}}}),{tags:{name:'確定',shop:'clothes'},version:4});

const at={lat:35,lon:139},to={lat:35.0001,lon:139};
const pointState={...state,position:at,osmSource:at};
assert.deepEqual(resolveSavedOverlay(pointState,{osmVersion:null,changes:{},position:to}),{tags:base,version:3,position:to});
assert.deepEqual(resolveSavedOverlay({...pointState,position:to},null),{tags:base,version:3,position:at});
assert.deepEqual(resolveSavedOverlay({...pointState,position:to},{osmVersion:null,changes:{},position:to}),{applied:true,noop:true});

const missingHost=createSavedOverlayBridge({});
assert.deepEqual(missingHost.notify({type:'way',id:1}),{applied:false,reason:'地図更新未接続'});
const notified=[];
const forwarding=createSavedOverlayBridge({applyElementChange:request=>{notified.push(request);return {applied:true,pending:true};}});
for(const osm of [{type:'way',id:123},{type:'node',id:456},{type:'way',id:123}]){
 assert.deepEqual(forwarding.notify(osm),{applied:true,pending:true});
}
assert.deepEqual(notified.map(x=>[x.type,x.id]),[['way','123'],['node','456'],['way','123']]);
assert(notified.every(x=>x.source==='new'&&typeof x.resolve==='function'));
console.log('Saved overlay notifications preserve repeated save/delete events and missing-host failure PASS');
