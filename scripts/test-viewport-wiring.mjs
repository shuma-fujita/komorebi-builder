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

assert(b.includes("renderMode:'B'"));assert(b.includes("state.renderMode='compare'"));assert(b.includes("editorComparison?.[screen==='A'?'before':'after']"));assert(b.includes('ensureEditorRenderer'));assert(b.includes("state.renderMode=editorModeBefore||'B'"));assert(!b.includes('createRenderer(activeBackend'));

// Minimap must paint during generation, not only when world.ready becomes true.
const paint=b.slice(b.indexOf('paint(){'),b.indexOf('function syncReviewStorage'));
assert(!paint.includes('if(world?.ready)'));assert(paint.includes('world?.mapFeatures'));assert(paint.includes('features:features??[]'));assert(b.includes('setMapVisible(v){change(()=>{state.mapVisible=Boolean(v);});}'));assert(sync.includes('view.setMapVisible(state.mapVisible)'));assert(sync.includes('paintVisibleMaps();'));assert(b.includes('activeTile===tile&&activeSource===source'));

assert(b.includes('loadController?.abort()'));assert(b.includes('signal:controller.signal'));assert(b.includes('checkCurrent();\n   const result=steps.next(control)'));assert(b.includes('(!editorScreen&&!isCurrentMap())'));assert(b.includes('target.cancelStaleLoad()'));
