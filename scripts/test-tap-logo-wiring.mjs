import {worldSha} from './world-pin.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync((p.startsWith('objects/')?'.world-ci/':'')+'komorebi3d/'+p,'utf8');
const b=read('builder.js');
for(const [path,pattern] of [
 ['objects/buildings/brand-facade.js',/map-facade-textures\.js\?v=startup-direct-20261207/],
 ['objects/buildings/logos/osm-adapter.js',/map-facade-textures\.js\?v=startup-direct-20261207/],
 ['builder.js',/maps\/editor-world-access\.js/],
 ['builder.js',/createWorldView/]
])assert.match(read(path),pattern,path);
const worldViewCode=readFileSync('.world-ci/komorebi3d/world-view.js','utf8');
assert.match(worldViewCode,/map-facade-textures\.js\?v=startup-direct-20261207/);
assert.match(worldViewCode,/map-logo-controller\.js/);
// The shared access bundle must use the same Registry module instance as the running map.
const access=readFileSync('.world-ci/komorebi3d/maps/editor-world-access.js','utf8');
const controller=readFileSync('.world-ci/komorebi3d/maps/map-logo-controller.js','utf8');
const registrySpecifier=source=>source.match(/from ['"]([^'"]*logo-registry-source\.js[^'"]*)['"]/)?.[1];
assert.ok(registrySpecifier(access));
assert.equal(registrySpecifier(access),registrySpecifier(controller),'shared Registry module identity');
const tap=read('maps/builder-tap.js');
assert(b.includes('const editorConnection=mountEditor({'));
assert(tap.includes('setBuildingTagHidden(true)'));
assert(b.includes('editorConnection.clearSelection()'));
assert(tap.includes('screens[side].select(e.clientX,e.clientY)'));
assert(b.includes('clearTappedBuildings()'));
assert(!b.includes('if(!ready||busy||edit)return false'));
console.log('Builder tap and module identity checks PASS');

assert(!b.includes('logos.start()'));assert(!b.includes('logos.publishBatch(step.batch)'));assert(!b.includes('logos.refresh()'));
assert(worldViewCode.includes('logos.start()'));assert(worldViewCode.includes('logos.publishBatch(step.batch)'));assert(worldViewCode.includes('logos.refresh()'));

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
screen.hit=()=>({owner:{osmType:'way',osmId:123},editItem:{osmType:'node',osmId:456}});
click();assert.equal(opens,2,'fresh hit objects identify the same tenant');
let targetId=456;
screen.hit=()=>({owner:{osmType:'way',osmId:123},editItem:{osmType:'node',osmId:targetId}});
fire('pointerdown');targetId=789;fire('pointerup');assert.equal(opens,2,'different tenant must not open');
screen.hit=()=>hit;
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
const connectionSource=read('maps/builder-editor-connection.js').replace('./builder-editor-layer.js',asModule(layerSource)).replace(/\.\/builder-editor-preview-session\.js(?:\?[^'"\s]*)?/,asModule(read('maps/builder-editor-preview-session.js'))).replace(/\.\/builder-tap\.js(?:\?[^'"\s]*)?/,asModule(tap));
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


assert(b.includes('worldView.updateElement({type:request.type'));
assert(b.includes('worldView?.getElementState(type,id)'));
assert(b.includes('worldView?.refreshSavedDrafts?.()'));
assert(!b.includes('updateMapElement('));
assert(!b.includes('createMapBuildSteps('));
assert(worldViewCode.includes('updateMapElement(world,request,createMeshGeometry)'));
assert(!read('maps/saved-overlay-bridge.js').includes('tileId:'));
const shared=readFileSync('.world-ci/komorebi3d/maps/map-building-update.js','utf8');
assert(shared.includes('export function updateMapElement('));
const pins=[...new Set([b,read('maps/building-editor-preview-host.js'),read('maps/map-labels.js'),read('maps/logo-mapping-editor.js'),read('maps/osm-review-storage-check.js')].flatMap(code=>[...code.matchAll(/komorebi-world@([a-f0-9]{40})/g)].map(m=>m[1])))];
assert.deepEqual(pins,[worldSha]);
console.log('World-owned map updates, overlays, logos and module identity PASS');

const labelCode=read('maps/map-labels.js');
assert(labelCode.includes('if(!canCloseEditor())return false;'));
assert(labelCode.includes('canCloseEditor=()=>!productionBusy&&!loginBusy;'));
assert(labelCode.includes('dispose(){if(!closeEditor())return false;'));
const layerCode=read('maps/builder-editor-layer.js');
assert(layerCode.includes('if(current.dispose()===false)return false;'));
console.log('Editor busy-close guards PASS');

const hostSource=read('maps/builder-editor-host.js').replace(/\.\/builder-editor-connection\.js(?:\?[^'"\s]*)?/,asModule(connectionSource));
const {mountEditorHost}=await import(asModule(hostSource));
let mounted=0,removed=0,updates=0,reconciles=0,activeOptions,hostOpen=false;
const viewHost={movePad:new EventTarget(),cameraPad:new EventTarget()};
const snap={identity:{},source:'new',tileId:'0_0',ready:true,revision:1,canvas:{},labels:[],features:[],camera:{},focus:{}};
const host=mountEditorHost({surface:{},view:viewHost,getViewport:()=>snap,isVisible:side=>side==='B',getCameraPointerCount:()=>0,pickBuilding:()=>null,
 createLabels:(_,options)=>{mounted++;activeOptions=options;return {dispose(){removed++;return true;},setTagHidden(){},replaceCanvas(){},reconcileLabels(){reconciles++;},setBuildingFeatures(){},setViewportVisible(){},update(){updates++;},setPreviewActive(){},refreshPendingTags(){},refreshPendingTenants(){},restoreEditor(){options.onEditorStateChange(true,{});return true;}};},
 previewOptions:{createPreview:()=>null,applyLogos(){},preloadLogo:()=>false,subscribeRegistry:()=>()=>{},requestFrame:()=>1,cancelFrame(){}},onEditing:open=>{hostOpen=open;}});
host.frame();host.frame();assert.equal(mounted,1);assert.equal(updates,2);assert.equal(reconciles,0);
snap.revision++;host.frame();assert.equal(reconciles,0);
const retainedDrafts=activeOptions.draftBuildings;
retainedDrafts.set('way:123',{items:[{osmId:'draft/123-A'}]});
assert(host.restore('B',{},{}));assert(hostOpen);assert.equal(host.dispose(),false);
host.frame();assert.equal(updates,4);
activeOptions.onEditorStateChange(false);assert(!hostOpen);
snap.identity={};host.frame();assert.equal(mounted,2);assert.equal(removed,1);
assert.strictEqual(activeOptions.draftBuildings,retainedDrafts);
assert.equal(activeOptions.draftBuildings.get('way:123').items[0].osmId,'draft/123-A');
snap.tileId='1_0';host.frame();assert.notStrictEqual(activeOptions.draftBuildings,retainedDrafts);assert.equal(activeOptions.draftBuildings.size,0);
snap.tileId='0_0';host.frame();assert.strictEqual(activeOptions.draftBuildings,retainedDrafts);
assert(host.dispose());assert(host.dispose());host.frame();assert.equal(removed,4);
console.log('Optional host editor viewport lifecycle PASS');

const diag=[];const diagnosticZone=new EventTarget();const diagnosticTap=mountBuilderTap({view:{movePad:diagnosticZone,cameraPad:new EventTarget()},screens:{A:{hit:()=>null,pane:()=>false,select:()=>true,isTagHidden:()=>false},B:{clearTappedBuilding(){}}},isVisible:s=>s==='A',isEditorOpen:()=>false,getCameraPointerCount:()=>0,setBuildingTagHidden(){},clearTappedBuildings(){},onDiagnostic:e=>diag.push(e)});
for(const type of ['pointerdown','pointerup']){const e=new Event(type);Object.assign(e,{pointerId:1,isPrimary:true,pointerType:'touch',button:0,clientX:10,clientY:10});diagnosticZone.dispatchEvent(e);}
assert.deepEqual(diag.map(e=>e.event),['down','up','tap-route','building-hit']);diagnosticTap.dispose();

assert(!labelCode.includes('pickFocusedBuilding'));assert(!labelCode.includes('pickBuildingAtScreen'));assert(!hostSource.includes('snapshot.features'));assert(!hostSource.includes('snapshot.labels'));
assert(labelCode.includes('setBuildingFeatures([selection.building])'));
assert(labelCode.includes('selectedShops=null;setBuildingFeatures([]);setLabels([])'));
let pickedArgs=null,bulkCalls=0,selectionOptions;
const demand=mountEditorHost({surface:{},view:{movePad:new EventTarget(),cameraPad:new EventTarget()},getViewport:()=>({identity:snap.identity,source:'new',tileId:'0_0',ready:true,revision:1,canvas:snap.canvas,camera:{},focus:{}}),isVisible:s=>s==='B',getCameraPointerCount:()=>0,pickBuilding:(...args)=>{pickedArgs=args;return null;},createLabels:(_,options)=>{selectionOptions=options;return {dispose(){return true;},setTagHidden(){},replaceCanvas(){},reconcileLabels(){bulkCalls++;},setBuildingFeatures(){bulkCalls++;},setViewportVisible(){},update(){},refreshPendingTags(){},refreshPendingTenants(){}};},previewOptions:{createPreview:()=>null,applyLogos(){},preloadLogo:()=>false,subscribeRegistry:()=>()=>{},requestFrame:()=>1,cancelFrame(){}}});
demand.frame();demand.frame();assert.equal(bulkCalls,0);selectionOptions.pickBuilding(10,20,100,200);assert.deepEqual(pickedArgs,['B',10,20,100,200]);assert(demand.dispose());
console.log('On-demand host selection without bulk map copies PASS');

assert(labelCode.includes('if(!allowEditing()||!item.osmType||!item.osmId)return;'));
assert(labelCode.includes('if(event.target===mask)closeEditor();'));
assert(hostSource.includes('onEditing?.(open,details,side)'));
const publicEntry=readFileSync('komorebi3d/editor-plugin-host.js','utf8');
assert(publicEntry.includes('getScene(side,width,height)'));
assert(publicEntry.includes("side==='A'?comparison.before:comparison.after"));
assert(publicEntry.includes('buildingEditorCamera(shared,width/Math.max(1,height),connection.preview.gesture)'));
console.log('Public editor preview scene bridge PASS');

assert(b.includes('pickBuilding:(...args)=>worldView?.pickBuildingAt(...args)'));
assert(b.includes('getViewport:side=>screens[side]?.getViewport()'));
assert(!b.includes('world.labels.push(...(step.batch.labels||[]))'));
assert(!b.includes('lastMapPose=pose'));
assert(!b.includes('editorLayer.current.appendLabels('));
assert(!b.includes('editorLayer.current.setBuildingFeatures('));
assert(!b.includes('editorLayer.current.reconcileLabels('));
console.log('Standalone Builder on-demand World selection PASS');

// PAT fields support OS password AutoFill without persisting credentials in the app.
const logoEditor=read('maps/logo-mapping-editor.js');
assert(logoEditor.includes("token.type='password'"));
assert(logoEditor.includes("token.autocomplete='current-password'"));
assert(logoEditor.includes("token.id='github-pat';token.name='github-pat'"));
assert(logoEditor.includes("finally{token.value=''"));
assert(!/localStorage|sessionStorage/.test(logoEditor));
assert.equal((logoEditor.match(/type='password'/g)||[]).length,1);
assert(!/attachEmissionEditor|saveLogoEmission|emissionToken/.test(logoEditor));
console.log('Single PAT field, AutoFill attributes and credential clearing PASS');

// Preview-only numeric IDs must be stable within a render and never collide with official positive IDs.
const previewSource=read('maps/building-editor-preview-host.js');
const resolverSource=previewSource.slice(previewSource.indexOf('export function createPreviewIdentityResolver'),previewSource.indexOf('// The editor receives operations'));
const {createPreviewIdentityResolver}=await import('data:text/javascript;base64,'+Buffer.from(resolverSource).toString('base64'));
const previewId=createPreviewIdentityResolver();
const aId=previewId('node','draft/123-A'),bId=previewId('node','draft/123-B');
assert(Number.isSafeInteger(aId)&&aId<0);assert.notEqual(aId,bId);
assert.equal(previewId('node','draft/123-A'),aId);
assert.notEqual(previewId('way','draft/123-A'),aId);
assert.notEqual(previewId('node','draft/456-A'),aId);
assert(!previewSource.includes("-Number(String("));
assert(previewSource.includes("temporaryId('node',s.osmId)"));
assert(previewSource.includes("temporaryId(type,entry.id)"));
assert(previewSource.includes("temporaryId('node',draft.osmId)"));
console.log('Preview-only draft identity consistency PASS');
