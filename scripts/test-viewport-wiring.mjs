import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const b=readFileSync('komorebi3d/builder.js','utf8');
const l=readFileSync('komorebi3d/maps/map-labels.js','utf8');
const sync=b.slice(b.indexOf('function sync(){'),b.indexOf('function change(fn)'));
assert(!sync.includes('await '));assert(sync.includes('view.setRenderMode(state.renderMode)'));assert(sync.includes('void target.load(config)'));
assert.match(b,/finally\s*\{\s*loadController=null;\s*busy=false;\s*sync\(\);\s*\}/);
assert(b.includes('mountGameScrollGuard(view)'));
assert(l.includes('!viewportVisible'));assert(l.includes("host.querySelector('#panel-'+side.toLowerCase()+' > canvas')"));
console.log('Builder viewport wiring regression check PASS');

assert(b.includes("renderMode:'B'"));assert(b.includes("state.renderMode='compare'"));assert(b.includes("editorPreview.comparison?.[screen==='A'?'before':'after']"));assert(b.includes('ensureEditorRenderer'));assert(b.includes("state.renderMode=editorModeBefore||'B'"));assert(!b.includes('createRenderer(activeBackend'));

// Minimap must paint during generation, not only when world.ready becomes true.
const paint=b.slice(b.indexOf('paint(){'),b.indexOf('function syncReviewStorage'));
assert(!paint.includes('if(world?.ready)'));assert(paint.includes('world?.mapFeatures'));assert(paint.includes('features:features??[]'));assert(b.includes('setMapVisible(v){change(()=>{state.mapVisible=Boolean(v);});}'));assert(sync.includes('view.setMapVisible(state.mapVisible)'));assert(sync.includes('paintVisibleMaps();'));assert(b.includes('activeTile===tile&&activeSource===source'));

assert(b.includes('loadController?.abort()'));assert(b.includes('signal:controller.signal'));assert(b.includes('checkCurrent();\n   const result=steps.next(control)'));assert(b.includes('(!editorScreen&&!isCurrentMap())'));assert(b.includes('target.cancelStaleLoad()'));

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

assert(b.includes('coordinates:createMapCoordinates(map.tile)'));
assert(b.includes('mapCameraRenderPose(world?.coordinates,camera(),poseState.x,poseState.z)'));
assert(l.includes('camera.up??[0,1,0]'));
assert(l.includes('placeObjectPoint(focusedBuilding.pose,'));
assert(l.includes('vx*rx+vy*ry+vz*rz'));
console.log('Builder curved camera and label wiring PASS');
