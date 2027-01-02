import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const b=readFileSync('komorebi3d/builder.js','utf8');
const l=readFileSync('komorebi3d/maps/map-labels.js','utf8');
const editorHost=readFileSync('komorebi3d/maps/builder-editor-host.js','utf8');
assert(l.includes('onBuildingSelected?.(selection)'));
assert(l.includes('applySelectedBuildingSource(feature)'));
assert(editorHost.includes('onBuildingSelected(side,selection)'));
assert(editorHost.includes('selectedSource.key===key?selectedSource:null'));
assert(editorHost.includes('layer(side)?.applySelectedBuildingSource(selection.building)'));
assert(editorHost.includes('clearSelectedSource()'));
const sync=b.slice(b.indexOf('function sync(){'),b.indexOf('function change(fn)'));
assert(!sync.includes('await '));
assert(sync.includes('view.setRenderMode(state.renderMode)'));
assert(sync.includes('void target.load(config)'));
assert(sync.includes('target.cancelStaleLoad()'));
assert(sync.includes('if(editorScreen||resume)return;'));
assert(b.includes('mountGameScrollGuard(view)'));
assert(b.includes('const instance=createWorldView('));
assert(b.includes("await instance.load({backend:'A',kind:'mvt',origin:MAP_ORIGINS[config.worldId]})"));
assert(!b.includes("await instance.load({backend:'A',origin:MAP_ORIGINS[state.worldId]})"));
assert(b.includes('worldView.render(camera(),{focus:'));
assert(b.includes('getMapViewState()'));
assert(b.includes('worldView?.dispose()'));
assert(!b.includes('createMapBuildSteps('));
assert(!b.includes('createRenderer('));
assert(b.includes('target.releaseMap()'));
assert(l.includes('!viewportVisible'));
assert(l.includes("host.querySelector('#panel-'+side.toLowerCase()+' > canvas')"));
assert(b.includes("renderMode:'B'"));
assert(b.includes("state.renderMode='compare'"));
assert(b.includes('independentPreview:true'));
assert(b.includes('editorConnection.restoreDetached('));
assert(b.includes('osmProductionOAuthReturn.then('));
assert(b.includes("state.renderMode=editorModeBefore||'B'"));
const paint=b.slice(b.indexOf('paint(){'),b.indexOf('function applyElementChange'));
assert(paint.includes('worldView?.getMapFeatures()'));
assert(paint.includes('features:features??[]'));
assert(b.includes('setMapVisible(v){change(()=>{state.mapVisible=Boolean(v);});}'));
assert(sync.includes('view.setMapVisible(!editorScreen&&state.mapVisible)'));
assert(sync.includes('paintVisibleMaps();'));
assert(b.includes('(!editorScreen&&!isCurrentMap())'));
console.log('Builder delegates map lifecycle, clipping and render resources to World View PASS');

const previewModule=readFileSync('komorebi3d/maps/builder-editor-preview-session.js','utf8');
const {createBuilderEditorPreview}=await import('data:text/javascript;base64,'+Buffer.from(previewModule).toString('base64'));
function checkPreview(factory,assert){
 let serial=0,callbacks=new Map(),registry=null,unsubscribed=0,applied=[],built=[];
 const p=factory({createPreview:(building,shops,draft)=>{const v={building,shops,draft,logoCandidates:['logo']};built.push(v);return v;},applyLogos:(v,ids)=>applied.push([v,ids]),preloadLogo:()=>true,subscribeRegistry:fn=>{registry=fn;return ()=>{registry=null;unsubscribed++;};},requestFrame:fn=>{callbacks.set(++serial,fn);return serial;},cancelFrame:id=>callbacks.delete(id)});
 const flush=()=>{for(const [id,fn] of [...callbacks]){callbacks.delete(id);fn();}};
 p.open({building:'one',shops:[]});assert(p.comparison.before===p.comparison.after,'initial compare');
 p.changeDraft({height:1});p.changeDraft({height:2});assert(callbacks.size===1,'coalesce');flush();assert(p.comparison.after.draft.height===2,'latest draft');assert(p.comparison.before.draft===null,'original retained');
 p.mergeGesture({yaw:1});p.mergeGesture({pitch:2});assert(p.gesture.yaw===1&&p.gesture.pitch===2,'gesture');
 p.refresh();assert(applied.some(([v,ids])=>v===p.comparison.after&&ids.includes('logo')),'logos');
 registry();p.refresh();assert(p.comparison.after.draft.height===2,'registry draft retained');
 p.changeDraft({height:3});p.close();assert(callbacks.size===0&&p.comparison===null&&Object.keys(p.gesture).length===0,'close cleanup');
 p.open({building:'two'});assert(p.comparison.before.building==='two','reopen');
 p.changeDraft({height:4});p.dispose();p.dispose();assert(callbacks.size===0&&registry===null&&unsubscribed===1&&p.comparison===null,'dispose cleanup');
 p.open({building:'three'});assert(p.comparison===null,'disposed cannot reopen');
}
checkPreview(createBuilderEditorPreview,(ok,msg)=>assert.ok(ok,msg));
console.log('Builder preview lifecycle checks PASS');

assert(b.includes('const snapshot=worldView?.getMapViewState()'));
assert(b.includes('return {...snapshot,identity:worldView,canvas,ready:true}'));
assert(b.includes('pickBuilding:(...args)=>worldView?.pickBuildingAt(...args)'));
assert(l.includes('camera.up??[0,1,0]'));
assert(l.includes('placeObjectPoint(focusedBuilding.pose,'));
assert(l.includes('vx*rx+vy*ry+vz*rz'));
console.log('Shared World curved camera and on-demand selection wiring PASS');

assert(b.includes('import {createMapMotion}'));
assert(b.includes('mapMotion=createMapMotion(coordinates'));
assert(b.includes('resetMapMotion();\nmountTestControlsPanel'));
assert(b.includes('createMapCoordinateFrame(MAP_ORIGINS[state.worldId])'));
const motionCode=b.slice(b.indexOf('function resetMapMotion(){'),b.indexOf('const adapter='));
const makeMotion=new Function('createMapCoordinateFrame','createMapMotion','createCoverageConstraint','mapCoverage','state','poseState','const MAP_ORIGINS={matsudo:{latitude:35.78444,longitude:139.90061},free:{latitude:35.7088,longitude:139.7744}};let mapMotion=null;\n'+motionCode+'\nreturn {resetMapMotion,moveWorldPose};');
const calls=[],resets=[],coverageCalls=[];
const pose={x:10,z:20,altitude:30,yaw:0,pitch:0},state={worldId:'matsudo'};
const coverage=()=>point=>point.lat===35;
const motion=makeMotion(origin=>origin,(tile,start,constrain)=>{resets.push({tile,start,constrain});return {snapshot:()=>({...start}),move(d){calls.push(d);return {x:11,z:22,height:33};}};},(tile,contains,previous)=>{coverageCalls.push({tile,contains,previous});return proposed=>contains({lat:35,lon:0})?{...proposed,height:Math.min(500,proposed.height)}:previous();},coverage,state,pose);
motion.resetMapMotion();assert.equal(resets[0].tile.latitude,35.78444);assert.deepEqual(resets[0].start,{x:10,z:20,height:30});
assert.equal(coverageCalls[0].tile,resets[0].tile);
assert.deepEqual(resets[0].constrain({x:2000,z:-2000,height:600}),{x:2000,z:-2000,height:500});
motion.moveWorldPose({moveX:1,moveY:1},.05);assert.deepEqual(calls[0],{east:4,south:4,up:0});assert.deepEqual([pose.x,pose.z,pose.altitude],[11,22,33]);
state.worldId='free';motion.resetMapMotion();assert.equal(resets[1].tile.latitude,35.7088);assert.deepEqual(resets[1].start,{x:11,z:22,height:33});
console.log('Builder shared map motion wiring PASS');

const entry=readFileSync('komorebi3d/editor-plugin-host.js','utf8');
assert(entry.includes('createEditorPreviewRenderer'));
assert(entry.includes('rendering?.close()'));
const isolatedRenderer=readFileSync('komorebi3d/maps/editor-preview-renderer.js','utf8');
assert(!/\b(loadMap|createWorldView|createMapBuildSteps)\b/.test(isolatedRenderer));
assert(isolatedRenderer.includes('r.facades?.dispose()'));assert(isolatedRenderer.includes('r.renderer?.dispose()'));
assert(entry.includes('if(host.allowEditing?.()===false)return ()=>{};'));
assert(entry.includes('Optional editor Registry subscription unavailable'));

// Execute the shared storage action callback with a stubbed editor, not a DOM.
const callbackStart=l.indexOf('onChange:change=>{',l.indexOf('const reviewStorageCheck=prependOsmReviewStorageCheck'));
const callbackEnd=l.indexOf('\n  }});',callbackStart);
assert(callbackStart>=0&&callbackEnd>callbackStart);
const makeStorageCallback=new Function('newNode','activeSource','renderTags','add','collect','onRefresh','syncProductionAuth','emitPreviewDraft','onReviewStorageChange','let productionDraft,pending;const refreshReviewJson=()=>onRefresh(pending);return '+l.slice(callbackStart+'onChange:'.length,callbackEnd)+'\n}');
let rendered=null,refreshed=null,refreshes=0,emits=0,notifies=0;const addStub={hidden:false};
const callback=makeStorageCallback(false,'production',tags=>{rendered=tags;},addStub,()=>({osm:{id:1},changes:{},tags:rendered}),pending=>{refreshed=pending;refreshes++;},()=>{},opts=>{assert.equal(opts.allowReview,true);emits++;},()=>{notifies++;return {applied:true};});
const reviewStub={originalTags:{level:'0',name:'店'},tags:{level:'10',name:'店'}};
assert.equal(callback({kind:'save',review:reviewStub}).applied,true);assert.equal(rendered.level,'10');assert.equal(refreshed.tags.level,'10');
assert.equal(callback({kind:'release',review:reviewStub}).applied,true);assert.equal(rendered.level,'0');assert.equal(refreshed.tags.level,'0');assert.equal(addStub.hidden,true);assert.equal(refreshes,2);assert.equal(emits,2);assert.equal(notifies,2);
const draftCallback=makeStorageCallback(true,'production',()=>assert.fail('draft must not enter existing OSM preview storage path'),{},()=>assert.fail('draft must not collect existing OSM review'),()=>assert.fail('draft must not refresh existing OSM review'),()=>{},()=>assert.fail('draft must not emit existing OSM preview'),()=>assert.fail('draft must not notify existing OSM storage'));
for(const kind of ['save','release'])assert.equal(draftCallback({kind,review:reviewStub}),undefined);
console.log('Shared editor storage save/release preview callback PASS');
console.log('Draft storage callback isolation PASS');


const previewToolsCode=readFileSync('komorebi3d/maps/building-editor-preview-host.js','utf8');
assert(!previewToolsCode.includes('komorebi-world@'));
assert(!entry.includes('import {subscribeLogoRegistryEntries}'));
const previewLayout=readFileSync('komorebi3d/maps/building-editor-layout.js','utf8');
const asData=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const {createBuildingEditorPreviewTools}=await import(asData(previewToolsCode.replace('./building-editor-layout.js?v=ratio-centered-20261121',asData(previewLayout))));
// Simulate two hosts with distinct Registry state. Only the selected host's
// operations may build geometry, determine logo candidates and apply them.
for(const hostName of ['play','builder']){
 const id='registry:'+hostName+':horizontal';let built=0,applied=0,placed=0;
 const world={DEFAULT_STOREY_HEIGHT_M:3,estimateBuildingHeight:n=>n*3,validBuildingHeight:Number.isFinite,createMapCoordinates:()=>({osmAt:()=>({lat:35,lon:139})}),placeObjectPoint:(_,point)=>{placed++;return point;},buildMap(map){built++;assert.equal(map.elements[1].tags.name,'shop');return {displayBatches:[{meshes:[{positions:[0,2,0]}],buildingSlices:[],genericLogoCandidates:[{osmKey:'way/1',ids:[id]}]}],mapFeatures:[{type:'building',osmType:'way',osmId:1,height:4,bounds:[0,4,0,4]}],texturedFaces:[]};},refreshRemoteLogoBuilding(preview,key,ids){applied++;assert.equal(key,'way/1');assert.deepEqual(ids,[id]);preview.genericReady.set(key,ids);return true;}};
 const {parseIntegerLevel}=await import(asData(readFileSync('.world-ci/komorebi3d/maps/osm-level-format.js','utf8')));
 const tools=createBuildingEditorPreviewTools(world,parseIntegerLevel);
 const feature={osmType:'way',osmId:1,height:4,bounds:[0,4,0,4],previewTile:{},previewSource:{type:'way',id:1,tags:{building:'yes'}}};
 const shop={kind:'poi',osmType:'node',osmId:2,x:1,z:1,tags:{name:'shop'}};
 const preview=tools.createBuildingEditorPreview(feature,[shop],mesh=>mesh);
 assert.deepEqual(preview.logoCandidates,[id]);assert.equal(built,1);
 assert.equal(tools.applyBuildingEditorPreviewLogos(preview,['registry:other:horizontal'],mesh=>mesh),false);assert.equal(applied,0);
 assert.equal(tools.applyBuildingEditorPreviewLogos(preview,[id],mesh=>mesh),true);assert.equal(applied,1);
 assert(tools.buildingEditorCamera(preview,1).eye.every(Number.isFinite));assert.equal(placed,1);
 const convenience={...shop,tags:{name:'shop',shop:'convenience',level:'0'}};
 for(const [level,count] of [['0;10','11'],['0,10',undefined],['0;;10',undefined],['10abc',undefined]]){
  const edited=tools.createBuildingEditorPreview(feature,[convenience],mesh=>mesh,{osmType:'node',osmId:2,tags:{...convenience.tags,level}});
  assert.equal(edited.sourceMap.elements[0].tags['building:levels'],count);
  assert.equal(edited.sourceMap.elements[1].tags.level,level);
  assert.equal(convenience.tags.level,'0');
 }
}
assert.throws(()=>createBuildingEditorPreviewTools({}),/host World/);
assert(b.includes('createMeshGeometry,worldPreview,isVisible'));
console.log('Host-owned preview generation, logo application and camera contract PASS');

assert(l.includes('sessionOsmSource=result.confirmedSource??sessionOsmSource'));assert(l.includes('structuredClone(getProductionOsmSource?.(item)'));assert(entry.indexOf('sessionGame=host.captureGameState?.(side)')<entry.indexOf('host.onEditing?.(true,details,side)'));console.log('Editor owns source and resume state before map release PASS');

const registryStart=entry.indexOf('subscribeRegistry:listener=>{')+'subscribeRegistry:'.length;
const registryEnd=entry.indexOf(',\n  requestFrame:',registryStart);
const makeRegistry=new Function('host','subscribeLogoRegistryEntries','return ('+entry.slice(registryStart,registryEnd)+')');
let started=0,subscribed=0,unsubscribed=0;
const startRegistry=makeRegistry({loadLogoRegistryCatalog:()=>{assert.equal(subscribed,1);started++;return Promise.resolve(null);}},()=>{subscribed++;return ()=>{unsubscribed++;};});
const stop=startRegistry(()=>{});await Promise.resolve();assert.equal(started,1);stop();assert.equal(unsubscribed,1);
const readOnly=makeRegistry({allowEditing:()=>false,loadLogoRegistryCatalog:()=>assert.fail('read only must not start Registry')},()=>assert.fail('read only must not subscribe'));readOnly(()=>{})();
assert(b.includes('worldPreview,isVisible,loadLogoRegistryCatalog'));
console.log('Detached editor starts shared Registry without normal map; read-only stays lazy PASS');

const navStart=entry.indexOf('onOsmLoginRedirect:(value,editing,gesture)=>')+'onOsmLoginRedirect:'.length;
const navEnd=entry.indexOf(',\n  onConfirmedOsmTagSave:',navStart);
const navFactory=new Function('sessionGame','host','oauthLoginResume','captureOsmEditorPreviewSource','isOsmEditorPreviewSource','saveOsmLoginResume','rendering','connection','return ('+entry.slice(navStart,navEnd)+')');
for(const saved of [false,true]){
 const calls=[];const nav=navFactory({world:'builder'},{releaseMapForNavigation:()=>calls.push('map')},null,()=>({building:{}}),()=>true,()=>{calls.push('save');return saved;},{close:()=>calls.push('renderer')},{preview:{close:()=>calls.push('preview')}});
 assert.equal(nav({editor:{}},{side:'B',details:{building:{osmType:'way',osmId:1}}},{}),saved);
 assert.deepEqual(calls,saved?['save','renderer','preview','map']:['save']);
}
const editStart=b.indexOf('function onEdit('),editEnd=b.indexOf('const controls=',editStart);
const editEvents=[];const fakeScreens=Object.fromEntries(['A','B'].map(side=>[side,{releaseMap:()=>assert.fail('ordinary edit must retain maps'),resetFrameRate:()=>editEvents.push('reset:'+side)}]));
const editFactory=new Function('screens','state','input','document','notify','sync','let editorScreen=null,editorModeBefore=null;'+b.slice(editStart,editEnd)+';return onEdit;');
const editState={renderMode:'B'};const edit=editFactory(fakeScreens,editState,{pause:()=>editEvents.push('pause'),resume:()=>editEvents.push('resume')},{hidden:false},()=>{},()=>editEvents.push('sync'));
edit('B',true);assert.equal(editState.renderMode,'compare');edit('B',false);assert.equal(editState.renderMode,'B');assert.deepEqual(editEvents,['pause','reset:A','reset:B','sync','resume','sync']);
console.log('Ordinary edit retains map; only successful OAuth snapshot releases resources PASS');


// MVT saved edits must reconcile through World without invoking the JSON-only updater.
const mvtBranch=b.slice(b.indexOf("if(worldView.getMapViewState()?.source==='mvt'){"),b.indexOf("const current=getElementState(request.type,request.id);"));
assert(mvtBranch.includes('worldView.refreshSavedDrafts()'));
assert(mvtBranch.includes('return {applied:true,pending:true}'));
assert(b.indexOf("if(worldView.getMapViewState()?.source==='mvt'){")<b.indexOf('worldView.updateElement({type:request.type'));
assert(b.includes('function syncSavedDrafts(){worldView?.refreshSavedDrafts?.();}'));
const overlayBridge=readFileSync('komorebi3d/maps/saved-overlay-bridge.js','utf8');
assert(overlayBridge.includes('return host.applyElementChange('));
assert(overlayBridge.includes('readEditorOsmChange(type,id)'));
assert(entry.includes('onReviewStorageChange:change=>'));
assert(entry.includes('overlay.notify(change.review.osm)'));
assert(entry.includes('overlay.notify(result.entry)'));
console.log('Persisted MVT changes refresh World; legacy JSON updater stays isolated PASS');

{
 const start=b.indexOf('function applyChange(request){'),end=b.indexOf('function syncSavedDrafts(){',start);
 assert(start>=0&&end>start);
 const factory=new Function('worldView','isCurrentMap','getElementState','activeWorld','busy','deferredReviewKeys',b.slice(start,end)+';return applyChange;');
 const request={type:'way',id:'42',resolve:()=>assert.fail('MVT must not resolve legacy JSON tags')};
 let refreshed=0,legacy=0;
 const view={ready:true,getMapViewState:()=>({source:'mvt'}),refreshSavedDrafts:()=>refreshed++,updateElement:()=>legacy++};
 const apply=factory(view,()=>true,()=>assert.fail('MVT must not access legacy element state'),'matsudo',false,new Map());
 assert.deepEqual(apply(request),{applied:true,pending:true});
 assert.equal(refreshed,1);assert.equal(legacy,0);
 assert.deepEqual(apply({...request,worldId:'free'}),{applied:false,reason:'地図が異なります'});
 assert.equal(refreshed,1);
 const queued=new Map(),loading=factory(view,()=>true,()=>null,'matsudo',true,queued);
 assert.equal(loading(request).applied,false);
 assert.equal(queued.get('way/42'),request);
 const latest={...request,resolve:()=>assert.fail('MVT should not use legacy resolver')};
 assert.equal(loading(latest).applied,false);
 assert.equal(queued.size,1,'repeated loading edits coalesce by OSM identity');
 assert.equal(queued.get('way/42'),latest,'latest saved edit wins while loading');
 assert.deepEqual(loading({...request,worldId:'free'}),{applied:false,reason:'地図が異なります'});
 assert.equal(queued.size,1,'wrong-world edit must not be queued');

 assert.equal(refreshed,1);
 const notReady=factory({...view,ready:false},()=>true,()=>null,'matsudo',false,new Map());
 assert.equal(notReady(request).applied,false);
 assert.equal(refreshed,1);
 const legacyUpdates=[];
 const legacyView={ready:true,getMapViewState:()=>({source:'json'}),updateElement:value=>{legacyUpdates.push(value);return {applied:true};}};
 const legacyApply=factory(legacyView,()=>true,()=>({version:1,tags:{name:'old'}}),'matsudo',false,new Map());
 assert.deepEqual(legacyApply({...request,resolve:()=>({version:2,tags:{name:'new'}})}),{applied:true});
 assert.deepEqual(legacyUpdates,[{type:'way',id:'42',version:2,tags:{name:'new'}}]);
 console.log('MVT saved changes refresh ready map, defer loading updates and reject wrong world PASS');
}



const dispatchStart=b.indexOf('function applyElementChange(request){');
const dispatchEnd=b.indexOf("window.addEventListener('komorebi:local-storage-deleted'",dispatchStart);
const dispatch=new Function('screens',b.slice(dispatchStart,dispatchEnd)+';return applyElementChange;');
const notified=[];
const applyBoth=dispatch({A:{applyChange:request=>{notified.push('A:'+request.type+'/'+request.id);return {applied:true,pending:true};}},B:{applyChange:request=>{notified.push('B:'+request.type+'/'+request.id);return {applied:true,pending:true};}}});
assert.deepEqual(applyBoth({type:'way',id:'42'}),{applied:true,pending:true});
assert.deepEqual(notified,['A:way/42','B:way/42'],'both A/B maps must receive saved edits');
const deletionStart=b.indexOf("window.addEventListener('komorebi:local-storage-deleted'");
const deletionEnd=b.indexOf('// Layout is synchronous;',deletionStart);
const deletionEvents=new Map(),deletionCalls=[];
new Function('window','screens','editorConnection','publish',b.slice(deletionStart,deletionEnd))(
 {addEventListener:(name,fn)=>deletionEvents.set(name,fn)},
 {A:{syncSavedDrafts:()=>deletionCalls.push('A')},B:{syncSavedDrafts:()=>deletionCalls.push('B')}},
 {notifySavedChange:osm=>deletionCalls.push(osm.type+'/'+osm.id),clearSelection:()=>deletionCalls.push('clear')},
 ()=>assert.fail('deletion should not publish errors')
);
const onDelete=deletionEvents.get('komorebi:local-storage-deleted');
onDelete({detail:{osm:{type:'way',id:'42'}}});
assert.deepEqual(deletionCalls,['way/42','clear']);
deletionCalls.length=0;
onDelete({detail:{key:'komorebi:floor-node-drafts:v1:42'}});
assert.deepEqual(deletionCalls,['A','B','clear']);
deletionCalls.length=0;
onDelete({detail:{key:'unrelated'}});
assert.deepEqual(deletionCalls,[],'unrelated deletion must not refresh maps');
onDelete({detail:{osm:{type:'node',id:'55'}}});
assert.deepEqual(deletionCalls,['node/55','clear'],'node deletion must forward to editor');

console.log('Saved edits reach both screens; OSM deletion and floor draft deletion refresh maps PASS');


const editingStart=b.indexOf('async function prepareEditingHit(hit,{signal}={}){');
const editingEnd=b.indexOf('function getViewport(){',editingStart);
assert(editingStart>0&&editingEnd>editingStart);
const editingFactory=new Function('status','isCurrentMap','getWorldView','let worldView=getWorldView();'+b.slice(editingStart,editingEnd)+';return prepareEditingHit;');
const owner={osmType:'way',osmId:'123'},item={osmType:'node',osmId:'456'},hit={owner,editItem:item,editingTile:{publicationSha:'sha',x:1,y:2}};
let loaded=0,checked=0;
const instance={getMapViewState:()=>({source:'mvt'}),loadBuildingEditingSource:async(type,id,opts)=>{loaded++;assert.deepEqual([type,id],[owner.osmType,owner.osmId]);assert.equal(opts.editingTile,hit.editingTile);},getElementState:(type,id)=>{checked++;assert.deepEqual([type,id],[item.osmType,item.osmId]);return {osmSource:{type,id,version:7}};}};
const errors=[];
const prepare=editingFactory(message=>errors.push(message),()=>true,()=>instance);
assert.equal(await prepare(hit),hit);
assert.equal(loaded,1);assert.equal(checked,1);
const missingOriginal=editingFactory(message=>errors.push(message),()=>true,()=>({...instance,getElementState:()=>null}));
await assert.rejects(missingOriginal(hit),/編集原本を確認できません/);
assert(errors.some(x=>x.includes('編集原本取得失敗')));
const stale=editingFactory(()=>{},()=>false,()=>instance);
assert.equal(await stale(hit),null,'world switch must reject stale editing hits');
const aborted=editingFactory(()=>{},()=>true,()=>({...instance,loadBuildingEditingSource:async()=>{}}));
assert.equal(await aborted(hit,{signal:{aborted:true}}),null);
console.log('MVT editing resolves owner originals and rejects missing, stale or aborted sources PASS');

// A selection can become stale while its binary source is still in flight.
let completeLoad;
const pendingLoad=new Promise(resolve=>{completeLoad=resolve;});
let currentInstance=instance;
const delayedInstance={...instance,loadBuildingEditingSource:()=>pendingLoad};
currentInstance=delayedInstance;
const delayedFactory=new Function('status','isCurrentMap','getWorldView','let worldView=getWorldView();'+b.slice(editingStart,editingEnd)+';return {prepareEditingHit,setWorldView:next=>{worldView=next;}};');
const delayed=delayedFactory(()=>{},()=>true,()=>currentInstance);
const delayedHit=delayed.prepareEditingHit(hit);
delayed.setWorldView(instance);
completeLoad();
assert.equal(await delayedHit,null,'replaced World instance must invalidate an in-flight edit selection');
let currentMap=true;
const mapChangingInstance={...instance,loadBuildingEditingSource:()=>Promise.resolve()};
const mapChangingPrepare=editingFactory(()=>{},()=>currentMap,()=>mapChangingInstance);
const changingHit=mapChangingPrepare(hit);
currentMap=false;
assert.equal(await changingHit,null,'world switch during source loading must invalidate selection');
console.log('In-flight MVT editing rejects replaced World instances and switched maps PASS');



const restoreStart=b.indexOf("if(resume?.game?.world==='builder'){");
const restoreEnd=b.indexOf('function tick(',restoreStart);
assert(restoreStart>0);
const restoreLine=b.slice(restoreStart,b.indexOf('\n',restoreStart));
const validEditorScreen=screen=>screen==='A'||screen==='B'?screen:'B';
const restoreFactory=new Function('resume','defaults','poseState','adapter','clamp','validEditorScreen',`let state={...defaults};${restoreLine};return {state,poseState,adapter,resume};`);
const defaultsForResume={worldId:'matsudo',renderMode:'B'};
const restoreGame=game=>restoreFactory({game:{world:'builder',screen:'B',x:12,z:34,distance:150,yaw:1,pitch:.2,altitude:5,...game}},defaultsForResume,{x:0,z:0,distance:160,yaw:0,pitch:0,altitude:0},{zoomFactor:1},(n,min,max)=>Math.max(min,Math.min(max,n)),validEditorScreen);
const restoredFree=restoreGame({worldId:'free',tile:'-5_-5'});
assert.equal(restoredFree.state.worldId,'free');
assert.equal(restoredFree.state.renderMode,'B');
assert.equal(restoredFree.poseState.x,12);
assert.equal(restoredFree.poseState.z,34);
assert.equal(restoredFree.adapter.zoomFactor,150/160);
assert.equal(restoreGame({worldId:'matsudo',tile:'-6_-4'}).state.worldId,'matsudo','worldId must override legacy tile');
assert.equal(restoreGame({worldId:'invalid',tile:'-6_-4'}).state.worldId,'free','old OAuth snapshots remain readable');
assert.equal(restoreGame({worldId:'invalid',tile:'-5_-5'}).state.worldId,'matsudo');
assert.equal(restoreGame({screen:'compare'}).state.renderMode,'B','invalid saved screen must not restore compare mode');
assert.equal(restoreGame({screen:'A'}).state.renderMode,'A');
console.log('OAuth resume prioritizes MVT worldId and retains legacy snapshot compatibility PASS');

assert(b.includes('editorConnection.restoreDetached(validEditorScreen(saved.game.screen),saved.editor,saved.game.gesture)'));
console.log('OAuth editor restoration uses validated screen identity PASS');

assert(b.includes('const validEditorScreen=screen=>'));
assert.equal(validEditorScreen('compare'),'B');
assert.equal(validEditorScreen('A'),'A');



// KED1 is the only geometry authority after MVT selection; orbit uses rebuilt bounds.
const previewHost=readFileSync('komorebi3d/maps/building-editor-preview-host.js','utf8');
assert(l.includes("let selectedFeature=mapSource==='new'?null:sourceFeature;"));
assert(l.includes("const {pose:_displayPose,height:_displayHeight,bounds:_displayBounds,points:_displayPoints,...original}=sourceFeature;"));
assert(l.includes('sourceFeature.previewSource.geometry'));
assert(previewHost.includes("const rebuilt=result.mapFeatures.find("));
assert(previewHost.includes('pose:rebuilt.pose,centerX:(actualMinX+actualMaxX)/2'));
assert(previewHost.includes('height:Math.max(3,rebuilt.height)'));
assert(previewHost.includes('let previewHeight=validBuildingHeight(originalHeight)?originalHeight:estimateBuildingHeight('));
console.log('KED1-only editor preview geometry and orbit origin contract PASS');

// KED1 directory is hydrated only after explicit editor loading, never from MVT.
assert(l.includes('function ked1Directory(feature)'));
assert(l.includes("const registered=hydratedTenantsByBuilding.get(key)??(mapSource==='new'?ked1Directory(owner):null);"));
assert(l.includes('hydratedTenantsByBuilding.set(selectedKey,ked1Directory(sourceFeature)??[])'));
assert(l.includes("hydratedTenantsByBuilding.has(item.osmType+':'+item.osmId)"));
assert(l.includes("const draftCount=item.shopList.filter(s=>s.draftNode).length;"));
assert(l.includes("count.textContent=loaded?'入居施設 '+item.shopList.length+'件':'入居施設：未取得';"));
assert(l.includes("if(loaded&&draftCount){"));
assert(l.includes("draft.style.color='#ffd08a';"));
assert(l.includes("draft.textContent='（仮node'+draftCount+'件）';"));
assert(l.includes("count.append(' ',draft);"));
assert(!l.includes("KED1登録分 / 原本 "));
assert(l.includes('selectedFeature.previewFloorTenants:getFloorTenants(selectedFeature)'));
assert(l.includes('hydratedTenantsByBuilding.set(selectedKey,ked1Directory({osmId:selectedFeature.osmId,previewFloorTenants:floorTenants})??[])'));
assert(l.includes('details.shops=[...(hydratedTenantsByBuilding.get(selectedKey)??[]),...draftShops(selectedKey)]'));
assert(l.includes("mapSource==='new'&&hydratedTenantsByBuilding.has(selectedKey)"));
console.log('KED1 tenant directory, floor plan and count wiring PASS');
