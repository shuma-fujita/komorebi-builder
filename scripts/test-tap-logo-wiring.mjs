import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync((p.startsWith('objects/')?'.world-ci/':'')+'komorebi3d/'+p,'utf8');
const b=read('builder.js');
for(const [path,pattern] of [
 ['builder.js',/map-facade-textures\.js\?v=startup-direct-20261207/],
 ['objects/buildings/brand-facade.js',/map-facade-textures\.js\?v=startup-direct-20261207/],
 ['objects/buildings/logos/osm-adapter.js',/map-facade-textures\.js\?v=startup-direct-20261207/],
 ['builder.js',/logo-registry-source\.js\?v=emission-settings-20261208/],
 ['builder.js',/map-logo-controller\.js/]
])assert.match(read(path),pattern,path);
const tap=read('maps/builder-tap.js');
assert(b.includes('mountBuilderEditor({createLabels:createMapLabels,previewOptions:'));
assert(tap.includes('setBuildingTagHidden(true)'));
assert(b.includes('editorLayer.current.setTagHidden(buildingTagHidden)'));
assert(tap.includes('screens[side].select(e.clientX,e.clientY)'));
assert(b.includes('clearTappedBuildings()'));
assert(!b.includes('if(!ready||busy||edit)return false'));
console.log('Builder tap and module identity checks PASS');

assert(b.includes('logos.start()'));assert(b.includes('logos.publishBatch(step.batch)'));assert(b.includes('logos.refresh()'));assert(!b.includes('function refreshLogos('));

// Verify the interaction contract and complete listener removal, without a browser.
const {mountBuilderTap}=await import('data:text/javascript;base64,'+Buffer.from(tap).toString('base64'));
const zone=()=>new EventTarget();
const view={movePad:zone(),cameraPad:zone()};
let selected=true,hidden=false,open=false,pinch=0,selects=0,clears=0,hit=null,opens=0;
const screen={hit:()=>hit,pane:()=>false,select:()=>{selects++;return selected;},isTagHidden:()=>hidden,clearTappedBuilding:()=>{clears++;}};
const args={view,screens:{A:screen,B:screen},isVisible:s=>s==='B',isEditorOpen:()=>open,getCameraPointerCount:()=>pinch,setBuildingTagHidden:v=>{hidden=v;},clearTappedBuildings:()=>{clears++;}};
const fire=(type,x=10,id=1)=>{const e=new Event(type);Object.assign(e,{pointerId:id,isPrimary:true,pointerType:'touch',button:0,clientX:x,clientY:10});view.cameraPad.dispatchEvent(e);};
const click=()=>{fire('pointerdown');fire('pointerup');};
screen.openHit=()=>{opens++;};
let connection=mountBuilderTap(args);
click();assert.equal(selects,1);assert.equal(hidden,false);assert.equal(clears,1);
selected=false;click();assert.equal(hidden,true);assert.equal(selects,2);
fire('pointerdown');fire('pointermove',30);fire('pointerup',30);assert.equal(selects,2);assert.equal(clears,2);
open=true;click();assert.equal(selects,2);open=false;
hit={};click();assert.equal(opens,1);assert.equal(selects,2);hit=null;
pinch=2;click();assert.equal(selects,2);pinch=0;
fire('pointerdown');connection.clear();fire('pointerup');assert.equal(selects,2);
connection.dispose();click();assert.equal(selects,2);
connection=mountBuilderTap(args);click();assert.equal(selects,3);connection.dispose();
console.log('Builder tap interaction and detach checks PASS');

const layerSource=read('maps/builder-editor-layer.js');
const {createBuilderEditorLayer}=await import('data:text/javascript;base64,'+Buffer.from(layerSource).toString('base64'));
function checkLayer(factory,assert){
 const created=[],disposed=[];
 const layer=factory((host,options)=>{
  const value={host,options,dispose(){disposed.push(value);}};
  created.push(value);return value;
 });
 assert(layer.current===null,'initially detached');
 const a=layer.attach('host-a',{screen:'A'});
 assert(layer.current===a&&a.options.screen==='A','attach forwards host and options');
 const b=layer.attach('host-b',{screen:'B'});
 assert(disposed.length===1&&disposed[0]===a&&layer.current===b,'replacement disposes prior layer');
 layer.detach();layer.detach();
 assert(disposed.length===2&&disposed[1]===b&&layer.current===null,'idempotent detach');
 const next=layer.attach('host-c',{screen:'A'});
 assert(next!==a&&layer.current===next&&created.length===3,'fresh reattach');
 layer.detach();
}
checkLayer(createBuilderEditorLayer,(ok,msg)=>assert.ok(ok,msg));
console.log('Builder editor layer lifecycle checks PASS');

const asModule=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
const connectionSource=read('maps/builder-editor-connection.js').replace('./builder-editor-layer.js',asModule(layerSource)).replace('./builder-editor-preview-session.js',asModule(read('maps/builder-editor-preview-session.js'))).replace('./builder-tap.js',asModule(tap));
const {mountBuilderEditor}=await import(asModule(connectionSource));
function checkConnection(factory,assert,makeZone,fire){
 let closed=0,unsubscribed=0,selects=0,open=false,hostIdle=true;
 const screen={hit:()=>null,pane:()=>false,select:()=>{selects++;return false;},isTagHidden:()=>false,clearTappedBuilding(){}};
 const view={movePad:makeZone(),cameraPad:makeZone()};
 const args={createLabels:()=>({dispose(){closed++;}}),previewOptions:{createPreview:()=>({logoCandidates:[]}),applyLogos(){},preloadLogo:()=>false,subscribeRegistry:()=>()=>{unsubscribed++;},requestFrame:()=>1,cancelFrame(){}},tapOptions:{view,screens:{A:screen,B:screen},isVisible:s=>s==='B',isEditorOpen:()=>open,getCameraPointerCount:()=>0,setBuildingTagHidden(){},clearTappedBuildings(){}},canDetach:()=>hostIdle};
 const click=()=>{fire(view.cameraPad,'pointerdown');fire(view.cameraPad,'pointerup');};
 let connection=factory(args);
 connection.layers.A.attach(null,{});connection.layers.B.attach(null,{});
 click();assert(selects===1,'tap connected');
 open=true;assert(connection.dispose()===false&&closed===0,'open editor blocks detach');
 open=false;hostIdle=false;assert(connection.dispose()===false&&unsubscribed===0,'busy host blocks detach');
 hostIdle=true;assert(connection.dispose()===true&&closed===2&&unsubscribed===1,'idle detach releases both layers and preview');
 click();assert(selects===1,'detached tap ignored');
 assert(connection.dispose()===true&&closed===2&&unsubscribed===1,'idempotent detach');
 connection=factory(args);click();assert(selects===2,'fresh mount');
 assert(connection.dispose()===true&&unsubscribed===2,'second detach');
}
checkConnection(mountBuilderEditor,(ok,msg)=>assert.ok(ok,msg),()=>new EventTarget(),(target,type)=>{const event=new Event(type);Object.assign(event,{pointerId:1,isPrimary:true,pointerType:'touch',button:0,clientX:10,clientY:10});target.dispatchEvent(event);});
console.log('Builder integrated editor connection checks PASS');


const live=read('maps/map-live-osm-changes.js');
for(const name of ['localContext','rebuildOne','removeOriginalTriangles','ownerBuildings','updatePoiLabel'])assert(!live.includes('function '+name+'('),name+' must remain World-owned');
assert(b.includes('import {updateMapElement}'));
assert(b.includes('updateMapElement(world,{type,id,version,tags:target},createMeshGeometry)'));
assert(b.includes("if(activeSource!=='new'||activeTile!=='0_0')"));
assert(b.includes('logos.publishBatch({genericLogoCandidates:result.genericLogoCandidates,mapFeatures:[]})'));
assert(live.includes('updateMapElement(world,'));
const shared=readFileSync('.world-ci/komorebi3d/maps/map-building-update.js','utf8');
assert(shared.includes('export function updateMapElement('));
const pins=[...new Set([b,live,read('maps/building-editor-preview.js'),read('maps/map-labels.js'),read('maps/logo-mapping-editor.js'),read('maps/osm-review-storage-check.js')].flatMap(code=>[...code.matchAll(/komorebi-world@([a-f0-9]{40})/g)].map(m=>m[1])))];
assert.deepEqual(pins,['551065b7cad6f345fe15d651ca4977abac8d043c']);
console.log('Builder shared map update and World module identity PASS');

const labelCode=read('maps/map-labels.js');
assert(labelCode.includes('if(!canCloseEditor())return false;'));
assert(labelCode.includes('canCloseEditor=()=>!copyBusy&&!productionBusy&&!busy&&!loginBusy;'));
assert(labelCode.includes('dispose(){if(!closeEditor())return false;'));
const layerCode=read('maps/builder-editor-layer.js');
assert(layerCode.includes('if(current.dispose()===false)return false;'));
console.log('Editor busy-close guards PASS');
